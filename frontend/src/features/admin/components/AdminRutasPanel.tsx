import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { diasSemana, moneda } from '../../../utils/formatoDatos'
import { adminApi } from '../api'
import type { RutaAdminDetalle, RutaAdminResumen, TarifaAdmin } from '../types'

/** Gestión de rutas, paradas ordenadas, trazo polyline, horarios y tarifas (RF12 / CU-12). */
export default function AdminRutasPanel() {
  const [rutas, setRutas] = useState<RutaAdminResumen[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)

  const [seleccionada, setSeleccionada] = useState<RutaAdminDetalle | null>(null)
  const [tarifas, setTarifas] = useState<TarifaAdmin[]>([])

  // Formulario alta/edición de ruta
  const [codigo, setCodigo] = useState('')
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [activa, setActiva] = useState(true)

  // Formularios de paradas, puntos, horarios y tarifas
  const [paradasTexto, setParadasTexto] = useState('')
  const [puntosTexto, setPuntosTexto] = useState('')
  const [horariosTexto, setHorariosTexto] = useState('')
  const [tarifaOrigen, setTarifaOrigen] = useState('1')
  const [tarifaDestino, setTarifaDestino] = useState('2')
  const [tarifaMonto, setTarifaMonto] = useState('')
  const [tarifaDesde, setTarifaDesde] = useState(() => new Date().toISOString().slice(0, 10))

  const cargarLista = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const res = await adminApi.rutas.listar({ busqueda })
      setRutas(res.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar las rutas.')
    } finally {
      setCargando(false)
    }
  }, [busqueda])

  useEffect(() => {
    let cancelado = false
    adminApi.rutas
      .listar({ busqueda })
      .then((res) => {
        if (!cancelado) {
          setError(null)
          setRutas(res.items)
        }
      })
      .catch((e) => {
        if (!cancelado) {
          setError(e instanceof Error ? e.message : 'No se pudieron cargar las rutas.')
        }
      })
      .finally(() => {
        if (!cancelado) setCargando(false)
      })
    return () => {
      cancelado = true
    }
  }, [busqueda])

  async function abrirDetalle(idRuta: number, conservarMensaje = false) {
    setError(null)
    if (!conservarMensaje) setMensaje(null)
    try {
      const [det, tars] = await Promise.all([
        adminApi.rutas.obtener(idRuta),
        adminApi.tarifas.listar(idRuta),
      ])
      setSeleccionada(det)
      setTarifas(tars)
      setCodigo(det.codigo)
      setTitulo(det.titulo)
      setDescripcion(det.descripcion ?? '')
      setActiva(det.activa)
      setParadasTexto(
        det.paradas.map(p => `${p.idUbicacion},${p.permiteAbordar ? 1 : 0},${p.permiteDescender ? 1 : 0}`).join('\n'),
      )
      setPuntosTexto(det.puntos.map(p => `${p.latitud},${p.longitud}`).join('\n'))
      setHorariosTexto(
        det.horarios.map(h => `${h.diaSemana},${h.horaSalida.slice(0, 5)},${h.vigenteDesde},${h.vigenteHasta ?? ''}`).join('\n'),
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar el detalle de la ruta.')
    }
  }

  function nuevaRuta() {
    setSeleccionada(null)
    setTarifas([])
    setCodigo('')
    setTitulo('')
    setDescripcion('')
    setActiva(true)
    setParadasTexto('')
    setPuntosTexto('')
    setHorariosTexto('')
    setMensaje(null)
    setError(null)
  }

  async function guardarRuta(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMensaje(null)
    try {
      const payload = { codigo, titulo, descripcion: descripcion.trim() || null, activa }
      const guardada = seleccionada
        ? await adminApi.rutas.actualizar(seleccionada.idRuta, payload)
        : await adminApi.rutas.crear(payload)
      setMensaje(seleccionada ? `Ruta ${guardada.codigo} actualizada.` : `Ruta ${guardada.codigo} creada en estado pendiente.`)
      await cargarLista()
      await abrirDetalle(guardada.idRuta, true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la ruta.')
    }
  }

  async function guardarParadas() {
    if (!seleccionada) return
    setError(null)
    setMensaje(null)
    try {
      const paradas = paradasTexto
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(Boolean)
        .map(linea => {
          const [idStr, ab, desc] = linea.split(',').map(s => s.trim())
          return {
            idUbicacion: Number(idStr),
            permiteAbordar: ab === undefined ? true : ab !== '0',
            permiteDescender: desc === undefined ? true : desc !== '0',
          }
        })
      const actualizada = await adminApi.rutas.reemplazarParadas(seleccionada.idRuta, paradas)
      setSeleccionada(actualizada)
      setMensaje(`Paradas actualizadas (${actualizada.paradas.length}).`)
      await cargarLista()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar las paradas.')
    }
  }

  async function guardarPuntos() {
    if (!seleccionada) return
    setError(null)
    setMensaje(null)
    try {
      const puntos = puntosTexto
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(Boolean)
        .map(linea => {
          const [lat, lng] = linea.split(',').map(s => Number(s.trim()))
          return { latitud: lat, longitud: lng }
        })
      const actualizada = await adminApi.rutas.reemplazarPuntos(seleccionada.idRuta, puntos)
      setSeleccionada(actualizada)
      setMensaje(`Trazo actualizado (${actualizada.puntos.length} puntos).`)
      await cargarLista()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el trazo.')
    }
  }

  async function guardarHorarios() {
    if (!seleccionada) return
    setError(null)
    setMensaje(null)
    try {
      const horarios = horariosTexto
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(Boolean)
        .map(linea => {
          const [dia, hora, desde, hasta] = linea.split(',').map(s => s.trim())
          const horaNorm = hora.length === 5 ? `${hora}:00` : hora
          return {
            diaSemana: Number(dia),
            horaSalida: horaNorm,
            vigenteDesde: desde,
            vigenteHasta: hasta || null,
          }
        })
      const actualizada = await adminApi.rutas.reemplazarHorarios(seleccionada.idRuta, horarios)
      setSeleccionada(actualizada)
      setMensaje(`Horarios guardados (${actualizada.horarios.length}).`)
      await cargarLista()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar los horarios.')
    }
  }

  async function agregarTarifa(e: FormEvent) {
    e.preventDefault()
    if (!seleccionada) return
    setError(null)
    setMensaje(null)
    try {
      await adminApi.tarifas.crear(seleccionada.idRuta, {
        ordenOrigen: Number(tarifaOrigen),
        ordenDestino: Number(tarifaDestino),
        monto: Number(tarifaMonto),
        vigenteDesde: tarifaDesde,
        vigenteHasta: null,
      })
      setTarifaMonto('')
      setMensaje('Tarifa registrada.')
      setTarifas(await adminApi.tarifas.listar(seleccionada.idRuta))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la tarifa.')
    }
  }

  async function cambiarPublicacion(accion: 'publicar' | 'archivar', idRuta: number) {
    setError(null)
    setMensaje(null)
    try {
      const res = accion === 'publicar'
        ? await adminApi.rutas.publicar(idRuta)
        : await adminApi.rutas.archivar(idRuta)
      setMensaje(accion === 'publicar' ? `Ruta ${res.codigo} publicada.` : `Ruta ${res.codigo} archivada.`)
      await cargarLista()
      if (seleccionada?.idRuta === idRuta) setSeleccionada(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el estado de la ruta.')
    }
  }

  return (
    <div className="admin-grid-2">
      <section className="admin-card" aria-labelledby="admin-rutas-lista">
        <div className="admin-item-head">
          <h2 id="admin-rutas-lista">Rutas registradas ({rutas.length})</h2>
          <button type="button" className="admin-btn admin-btn--primario" onClick={nuevaRuta}>
            Nueva ruta
          </button>
        </div>

        <div className="admin-form">
          <label>
            Buscar ruta por código o título
            <input type="search" value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Ej. MER-HOM o Izamal" />
          </label>
        </div>

        {error && <p className="admin-error" role="alert">{error}</p>}
        {mensaje && <p className="admin-status" role="status">{mensaje}</p>}
        {cargando && <p className="admin-meta">Cargando rutas…</p>}

        <ul className="admin-list">
          {rutas.map(r => (
            <li key={r.idRuta} className="admin-item">
              <div className="admin-item-head">
                <strong>{r.codigo} · {r.titulo}</strong>
                <span className={`admin-badge ${r.estadoPublicacion === 'publicado' ? 'admin-badge--ok' : r.estadoPublicacion === 'pendiente' ? 'admin-badge--warn' : 'admin-badge--off'}`}>
                  {r.estadoPublicacion}
                </span>
              </div>
              <p className="admin-meta">
                {r.totalParadas} paradas · {r.totalPuntos} puntos · {r.totalHorarios} horarios · {r.activa ? 'Activa' : 'Inactiva'}
              </p>
              <div className="admin-actions">
                <button type="button" className="admin-btn" onClick={() => void abrirDetalle(r.idRuta)}>
                  Gestionar
                </button>
                {r.estadoPublicacion !== 'publicado' && (
                  <button type="button" className="admin-btn admin-btn--primario" onClick={() => void cambiarPublicacion('publicar', r.idRuta)}>
                    Publicar
                  </button>
                )}
                {r.estadoPublicacion !== 'archivado' && (
                  <button type="button" className="admin-btn" onClick={() => void cambiarPublicacion('archivar', r.idRuta)}>
                    Archivar
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="admin-card" aria-labelledby="admin-ruta-editor">
        <h2 id="admin-ruta-editor">{seleccionada ? `Editando ${seleccionada.codigo}` : 'Crear nueva ruta'}</h2>
        <form className="admin-form admin-form--cols" onSubmit={guardarRuta}>
          <label>
            Código único
            <input required value={codigo} onChange={e => setCodigo(e.target.value)} placeholder="Ej. MER-IZA" />
          </label>
          <label>
            Título
            <input required value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Mérida a Izamal" />
          </label>
          <label style={{ gridColumn: '1 / -1' }}>
            Descripción
            <textarea value={descripcion} onChange={e => setDescripcion(e.target.value)} placeholder="Punto de salida y observaciones" />
          </label>
          <label className="admin-form-check">
            <input type="checkbox" checked={activa} onChange={e => setActiva(e.target.checked)} />
            Ruta activa en operación
          </label>
          <div className="admin-actions" style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="admin-btn admin-btn--primario">
              {seleccionada ? 'Guardar cambios de ruta' : 'Crear ruta'}
            </button>
          </div>
        </form>

        {seleccionada && (
          <>
            <h3>Paradas ordenadas ({seleccionada.paradas.length})</h3>
            <p className="admin-meta">Formato por línea: <code>idUbicacion,abordar(1/0),descender(1/0)</code></p>
            <div className="admin-form">
              <textarea aria-label="Paradas ordenadas" value={paradasTexto} onChange={e => setParadasTexto(e.target.value)} />
              <div className="admin-actions">
                <button type="button" className="admin-btn" onClick={() => void guardarParadas()}>Guardar paradas</button>
              </div>
            </div>

            <h3>Trazo de recorrido ({seleccionada.puntos.length} puntos)</h3>
            <p className="admin-meta">Formato por línea: <code>latitud,longitud</code> (dentro de Yucatán)</p>
            <div className="admin-form">
              <textarea aria-label="Puntos de recorrido" value={puntosTexto} onChange={e => setPuntosTexto(e.target.value)} />
              <div className="admin-actions">
                <button type="button" className="admin-btn" onClick={() => void guardarPuntos()}>Guardar trazo</button>
              </div>
            </div>

            <h3>Horarios de salida ({seleccionada.horarios.length})</h3>
            <p className="admin-meta">Formato por línea: <code>dia(0=Dom..6=Sáb),HH:mm,vigenteDesde,vigenteHastaOpcional</code></p>
            {seleccionada.horarios.length > 0 && (
              <p className="admin-meta">
                Resumen: {seleccionada.horarios.slice(0, 4).map(h => `${diasSemana[h.diaSemana]} ${h.horaSalida.slice(0, 5)}`).join(' · ')}
              </p>
            )}
            <div className="admin-form">
              <textarea aria-label="Horarios de salida" value={horariosTexto} onChange={e => setHorariosTexto(e.target.value)} />
              <div className="admin-actions">
                <button type="button" className="admin-btn" onClick={() => void guardarHorarios()}>Guardar horarios</button>
              </div>
            </div>

            <h3>Tarifas por tramo ({tarifas.length})</h3>
            <form className="admin-form admin-form--cols" onSubmit={agregarTarifa}>
              <label>
                Orden origen
                <input type="number" min={1} required value={tarifaOrigen} onChange={e => setTarifaOrigen(e.target.value)} />
              </label>
              <label>
                Orden destino
                <input type="number" min={2} required value={tarifaDestino} onChange={e => setTarifaDestino(e.target.value)} />
              </label>
              <label>
                Monto (MXN)
                <input type="number" min={0} step="0.5" required value={tarifaMonto} onChange={e => setTarifaMonto(e.target.value)} />
              </label>
              <label>
                Vigente desde
                <input type="date" required value={tarifaDesde} onChange={e => setTarifaDesde(e.target.value)} />
              </label>
              <div className="admin-actions" style={{ gridColumn: '1 / -1' }}>
                <button type="submit" className="admin-btn admin-btn--secundario">Agregar tarifa</button>
              </div>
            </form>
            <ul className="admin-list">
              {tarifas.map(t => (
                <li key={t.idTarifa} className="admin-item">
                  <div className="admin-item-head">
                    <span>#{t.ordenOrigen} {t.localidadOrigen} → #{t.ordenDestino} {t.localidadDestino}</span>
                    <strong>{moneda(t.monto)}</strong>
                  </div>
                  <p className="admin-meta">
                    Vigencia: {t.vigenteDesde} {t.vigenteHasta ? `al ${t.vigenteHasta}` : '(abierta)'} · {t.vigenteHoy ? 'Vigente hoy' : 'No vigente'}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  )
}
