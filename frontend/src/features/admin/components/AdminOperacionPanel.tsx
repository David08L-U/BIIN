import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { fechaHora } from '../../../utils/formatoDatos'
import { adminApi } from '../api'
import type { EstadoSalidaAdmin, RutaAdminResumen, SalidaAdmin, UnidadAdmin } from '../types'

/** Gestión de unidades (combis) y salidas programadas + generador automático (RF12 / CU-12). */
export default function AdminOperacionPanel() {
  const [unidades, setUnidades] = useState<UnidadAdmin[]>([])
  const [salidas, setSalidas] = useState<SalidaAdmin[]>([])
  const [rutas, setRutas] = useState<RutaAdminResumen[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)

  const [identificador, setIdentificador] = useState('')
  const [capacidad, setCapacidad] = useState('15')

  const [idRutaGen, setIdRutaGen] = useState('')
  const [idUnidadGen, setIdUnidadGen] = useState('')
  const [desde, setDesde] = useState(() => new Date().toISOString().slice(0, 10))
  const [hasta, setHasta] = useState(() => new Date(Date.now() + 6 * 86_400_000).toISOString().slice(0, 10))

  const consultarTodo = useCallback(async (signal?: AbortSignal) => {
    const [resU, resS, resR] = await Promise.allSettled([
      adminApi.operacion.listarUnidades(signal),
      adminApi.operacion.listarSalidas({ tamano: 30 }, signal),
      adminApi.rutas.listar({ tamano: 50 }, signal),
    ])

    const errores: string[] = []
    const u = resU.status === 'fulfilled' ? resU.value : null
    const s = resS.status === 'fulfilled' ? resS.value : null
    const r = resR.status === 'fulfilled' ? resR.value : null

    if (resU.status === 'rejected') {
      errores.push(resU.reason instanceof Error ? resU.reason.message : 'No se pudieron cargar las unidades.')
    }
    if (resS.status === 'rejected') {
      errores.push(resS.reason instanceof Error ? resS.reason.message : 'No se pudieron cargar las salidas.')
    }
    if (resR.status === 'rejected') {
      errores.push(resR.reason instanceof Error ? resR.reason.message : 'No se pudieron cargar las rutas.')
    }

    return { u, s, r, error: errores[0] ?? null }
  }, [])

  const cargar = useCallback(async () => {
    setError(null)
    const { u, s, r, error: err } = await consultarTodo()
    if (u) {
      setUnidades(u)
      const primeraActiva = u.find(x => x.activa)
      if (primeraActiva) setIdUnidadGen((actual) => actual || String(primeraActiva.idUnidad))
    }
    if (s) setSalidas(s.items)
    if (r) {
      setRutas(r.items)
      if (r.items[0]) setIdRutaGen((actual) => actual || String(r.items[0].idRuta))
    }
    setError(err)
    setCargando(false)
  }, [consultarTodo])

  useEffect(() => {
    const controller = new AbortController()
    let cancelado = false
    consultarTodo(controller.signal)
      .then(({ u, s, r, error: err }) => {
        if (cancelado || controller.signal.aborted) return
        if (u) {
          setUnidades(u)
          const primeraActiva = u.find(x => x.activa)
          if (primeraActiva) setIdUnidadGen((actual) => actual || String(primeraActiva.idUnidad))
        }
        if (s) setSalidas(s.items)
        if (r) {
          setRutas(r.items)
          if (r.items[0]) setIdRutaGen((actual) => actual || String(r.items[0].idRuta))
        }
        setError(err)
        setCargando(false)
      })
    return () => {
      cancelado = true
      controller.abort()
    }
  }, [consultarTodo])

  async function crearUnidad(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMensaje(null)
    try {
      const creada = await adminApi.operacion.crearUnidad({
        identificador,
        capacidad: Number(capacidad),
        activa: true,
      })
      setIdentificador('')
      setMensaje(`Unidad ${creada.identificador} registrada (${creada.capacidad} asientos).`)
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la unidad.')
    }
  }

  async function alternarUnidad(u: UnidadAdmin) {
    setError(null)
    setMensaje(null)
    try {
      await adminApi.operacion.cambiarEstadoUnidad(u.idUnidad, !u.activa)
      setMensaje(`Unidad ${u.identificador} ${!u.activa ? 'activada' : 'desactivada'}.`)
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar la unidad.')
    }
  }

  async function generarSalidas(e: FormEvent) {
    e.preventDefault()
    if (!idRutaGen || !idUnidadGen) return
    setError(null)
    setMensaje(null)
    try {
      const res = await adminApi.operacion.generarSalidas(Number(idRutaGen), {
        idUnidad: Number(idUnidadGen),
        desde,
        hasta,
        capacidadHabilitada: null,
      })
      setMensaje(`Se generaron ${res.salidasCreadas} salidas (${res.salidasOmitidasPorDuplicado} duplicadas omitidas).`)
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron generar las salidas.')
    }
  }

  async function cambiarEstadoSalida(idSalida: number, estado: EstadoSalidaAdmin) {
    setError(null)
    setMensaje(null)
    try {
      await adminApi.operacion.cambiarEstadoSalida(idSalida, estado)
      setMensaje(`Salida #${idSalida} actualizada a ${estado.replaceAll('_', ' ')}.`)
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el estado de la salida.')
    }
  }

  return (
    <div className="admin-grid-2">
      <section className="admin-card" aria-labelledby="admin-unidades-titulo">
        <h2 id="admin-unidades-titulo">Unidades / Combis ({unidades.length})</h2>
        {error && (
          <div className="admin-error" role="alert">
            <span>{error}</span>{' '}
            <button type="button" className="admin-btn" onClick={() => void cargar()}>Reintentar</button>
          </div>
        )}
        {mensaje && <p className="admin-status" role="status">{mensaje}</p>}

        <form className="admin-form admin-form--cols" onSubmit={crearUnidad}>
          <label>
            Identificador de unidad
            <input required value={identificador} onChange={e => setIdentificador(e.target.value)} placeholder="Ej. COMBI-10" />
          </label>
          <label>
            Capacidad (asientos)
            <input type="number" min={1} max={60} required value={capacidad} onChange={e => setCapacidad(e.target.value)} />
          </label>
          <div className="admin-actions" style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="admin-btn admin-btn--primario">Registrar unidad</button>
          </div>
        </form>

        {!cargando && unidades.length === 0 && (
          <p className="admin-meta">Aún no hay unidades registradas. Crea la primera arriba para programar salidas.</p>
        )}

        <ul className="admin-list">
          {unidades.map(u => (
            <li key={u.idUnidad} className="admin-item">
              <div className="admin-item-head">
                <strong>{u.identificador}</strong>
                <span className={`admin-badge ${u.activa ? 'admin-badge--ok' : 'admin-badge--off'}`}>
                  {u.activa ? 'Activa' : 'Inactiva'}
                </span>
              </div>
              <p className="admin-meta">Capacidad: {u.capacidad} asientos</p>
              <div className="admin-actions">
                <button type="button" className="admin-btn" onClick={() => void alternarUnidad(u)}>
                  {u.activa ? 'Desactivar' : 'Activar'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="admin-card" aria-labelledby="admin-salidas-titulo">
        <h2 id="admin-salidas-titulo">Salidas programadas ({salidas.length})</h2>

        <form className="admin-form admin-form--cols" onSubmit={generarSalidas}>
          <label>
            Ruta
            <select required value={idRutaGen} onChange={e => setIdRutaGen(e.target.value)}>
              <option value="">Selecciona una ruta</option>
              {rutas.map(r => <option key={r.idRuta} value={r.idRuta}>{r.codigo} · {r.titulo}</option>)}
            </select>
          </label>
          <label>
            Unidad activa
            <select required value={idUnidadGen} onChange={e => setIdUnidadGen(e.target.value)}>
              <option value="">Selecciona una unidad</option>
              {unidades.filter(u => u.activa).map(u => <option key={u.idUnidad} value={u.idUnidad}>{u.identificador} ({u.capacidad})</option>)}
            </select>
          </label>
          <label>
            Desde
            <input type="date" required value={desde} onChange={e => setDesde(e.target.value)} />
          </label>
          <label>
            Hasta
            <input type="date" required value={hasta} onChange={e => setHasta(e.target.value)} />
          </label>
          <div className="admin-actions" style={{ gridColumn: '1 / -1' }}>
            <button
              type="submit"
              className="admin-btn admin-btn--secundario"
              disabled={!idRutaGen || !idUnidadGen}
            >
              Generar salidas desde horarios
            </button>
          </div>
        </form>

        {!cargando && salidas.length === 0 && (
          <p className="admin-meta">Aún no hay salidas programadas.</p>
        )}

        <ul className="admin-list">
          {salidas.map(s => (
            <li key={s.idSalida} className="admin-item">
              <div className="admin-item-head">
                <strong>{s.codigoRuta} · {s.identificadorUnidad}</strong>
                <span className="admin-badge">{s.estado.replaceAll('_', ' ')}</span>
              </div>
              <p className="admin-meta">{fechaHora(s.salidaProgramada)} · Capacidad: {s.capacidadHabilitada}</p>
              <div className="admin-actions">
                {(['programada', 'en_curso', 'completada', 'cancelada'] as EstadoSalidaAdmin[]).map(est => (
                  <button
                    key={est}
                    type="button"
                    className="admin-btn"
                    disabled={s.estado === est}
                    onClick={() => void cambiarEstadoSalida(s.idSalida, est)}
                  >
                    {est.replaceAll('_', ' ')}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
