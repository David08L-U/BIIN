import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { diasSemana, moneda } from '../../../utils/formatoDatos'
import { adminApi } from '../api'
import type {
  LocalidadCatalogo,
  RutaAdminDetalle,
  RutaAdminResumen,
  TarifaAdmin,
  UbicacionAdmin,
} from '../types'

interface ParadaEditable {
  idUbicacion: number
  etiqueta: string
  permiteAbordar: boolean
  permiteDescender: boolean
}

interface PuntoEditable {
  latitud: string
  longitud: string
}

interface HorarioEditable {
  diaSemana: number
  horaSalida: string
  vigenteDesde: string
  vigenteHasta: string
}

/** Gestión de rutas, paradas ordenadas, trazo polyline, horarios y tarifas (RF12 / CU-12). */
export default function AdminRutasPanel() {
  const [rutas, setRutas] = useState<RutaAdminResumen[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)

  const [seleccionada, setSeleccionada] = useState<RutaAdminDetalle | null>(null)
  const [tarifas, setTarifas] = useState<TarifaAdmin[]>([])

  // Catálogo geográfico para elegir paradas sin escribir IDs ni CSV manual
  const [localidades, setLocalidades] = useState<LocalidadCatalogo[]>([])
  const [idLocalidadParada, setIdLocalidadParada] = useState('')
  const [ubicacionesLocalidad, setUbicacionesLocalidad] = useState<UbicacionAdmin[]>([])
  const [idUbicacionNueva, setIdUbicacionNueva] = useState('')

  // Formulario alta/edición de ruta
  const [codigo, setCodigo] = useState('')
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [activa, setActiva] = useState(true)

  // Editores estructurados de paradas, puntos, horarios y tarifas
  const [paradasEdit, setParadasEdit] = useState<ParadaEditable[]>([])
  const [puntosEdit, setPuntosEdit] = useState<PuntoEditable[]>([])
  const [puntosImportar, setPuntosImportar] = useState('')
  const [horariosEdit, setHorariosEdit] = useState<HorarioEditable[]>([])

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

  useEffect(() => {
    let cancelado = false
    adminApi.geografia
      .listarLocalidades()
      .then((locs) => {
        if (!cancelado && Array.isArray(locs)) {
          setLocalidades(locs)
          if (locs[0]) setIdLocalidadParada(actual => actual || String(locs[0].idLocalidad))
        }
      })
      .catch(() => {
        // Catálogo auxiliar opcional en pruebas donde no se simula geografía
      })
    return () => {
      cancelado = true
    }
  }, [])

  useEffect(() => {
    if (!idLocalidadParada) return
    let cancelado = false
    adminApi.geografia
      .listarUbicaciones(Number(idLocalidadParada))
      .then((ubs) => {
        if (!cancelado && Array.isArray(ubs)) {
          setUbicacionesLocalidad(ubs)
          setIdUbicacionNueva(ubs[0] ? String(ubs[0].idUbicacion) : '')
        }
      })
      .catch(() => {
        if (!cancelado) {
          setUbicacionesLocalidad([])
          setIdUbicacionNueva('')
        }
      })
    return () => {
      cancelado = true
    }
  }, [idLocalidadParada])

  function sincronizarEditores(det: RutaAdminDetalle) {
    setParadasEdit(
      det.paradas.map(p => ({
        idUbicacion: p.idUbicacion,
        etiqueta: `${p.localidad}${p.direccionReferencia ? ` — ${p.direccionReferencia}` : ''} (#${p.idUbicacion})`,
        permiteAbordar: p.permiteAbordar,
        permiteDescender: p.permiteDescender,
      })),
    )
    setPuntosEdit(
      det.puntos.map(p => ({
        latitud: String(p.latitud),
        longitud: String(p.longitud),
      })),
    )
    setHorariosEdit(
      det.horarios.map(h => ({
        diaSemana: h.diaSemana,
        horaSalida: h.horaSalida.slice(0, 5),
        vigenteDesde: h.vigenteDesde,
        vigenteHasta: h.vigenteHasta ?? '',
      })),
    )
  }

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
      sincronizarEditores(det)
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
    setParadasEdit([])
    setPuntosEdit([])
    setPuntosImportar('')
    setHorariosEdit([])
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

  function agregarParada() {
    const idUb = Number(idUbicacionNueva)
    if (!idUb) return
    const ub = ubicacionesLocalidad.find(u => u.idUbicacion === idUb)
    const etiqueta = ub
      ? `${ub.localidad}${ub.direccionReferencia ? ` — ${ub.direccionReferencia}` : ''} (#${ub.idUbicacion})`
      : `Ubicación #${idUb}`
    setParadasEdit(prev => [
      ...prev,
      { idUbicacion: idUb, etiqueta, permiteAbordar: true, permiteDescender: true },
    ])
  }

  function moverParada(indice: number, paso: number) {
    setParadasEdit(prev => {
      const copia = [...prev]
      const destino = indice + paso
      if (destino < 0 || destino >= copia.length) return prev
      ;[copia[indice], copia[destino]] = [copia[destino], copia[indice]]
      return copia
    })
  }

  async function guardarParadas() {
    if (!seleccionada) return
    setError(null)
    setMensaje(null)
    try {
      const paradas = paradasEdit.map(p => ({
        idUbicacion: p.idUbicacion,
        permiteAbordar: p.permiteAbordar,
        permiteDescender: p.permiteDescender,
      }))
      const actualizada = await adminApi.rutas.reemplazarParadas(seleccionada.idRuta, paradas)
      setSeleccionada(actualizada)
      sincronizarEditores(actualizada)
      setMensaje(`Paradas actualizadas (${actualizada.paradas.length}).`)
      await cargarLista()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar las paradas.')
    }
  }

  function importarPuntosMasivo() {
    const nuevos = puntosImportar
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(Boolean)
      .map(linea => {
        const [lat, lng] = linea.split(',').map(s => s.trim())
        return { latitud: lat ?? '', longitud: lng ?? '' }
      })
      .filter(p => p.latitud && p.longitud)
    if (!nuevos.length) return
    setPuntosEdit(prev => [...prev, ...nuevos])
    setPuntosImportar('')
  }

  async function guardarPuntos() {
    if (!seleccionada) return
    setError(null)
    setMensaje(null)
    try {
      const puntos = puntosEdit
        .filter(p => p.latitud.trim() && p.longitud.trim())
        .map(p => ({ latitud: Number(p.latitud), longitud: Number(p.longitud) }))
      const actualizada = await adminApi.rutas.reemplazarPuntos(seleccionada.idRuta, puntos)
      setSeleccionada(actualizada)
      sincronizarEditores(actualizada)
      setMensaje(`Trazo actualizado (${actualizada.puntos.length} puntos).`)
      await cargarLista()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el trazo.')
    }
  }

  function agregarHorario() {
    setHorariosEdit(prev => [
      ...prev,
      {
        diaSemana: 1,
        horaSalida: '08:00',
        vigenteDesde: new Date().toISOString().slice(0, 10),
        vigenteHasta: '',
      },
    ])
  }

  async function guardarHorarios() {
    if (!seleccionada) return
    setError(null)
    setMensaje(null)
    try {
      const horarios = horariosEdit.map(h => ({
        diaSemana: h.diaSemana,
        horaSalida: h.horaSalida.length === 5 ? `${h.horaSalida}:00` : h.horaSalida,
        vigenteDesde: h.vigenteDesde,
        vigenteHasta: h.vigenteHasta.trim() || null,
      }))
      const actualizada = await adminApi.rutas.reemplazarHorarios(seleccionada.idRuta, horarios)
      setSeleccionada(actualizada)
      sincronizarEditores(actualizada)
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
      if (seleccionada?.idRuta === idRuta) {
        setSeleccionada(res)
        sincronizarEditores(res)
      }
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
            <h3>Paradas ordenadas ({paradasEdit.length})</h3>
            <div className="admin-form admin-form--cols">
              <label>
                Localidad
                <select value={idLocalidadParada} onChange={e => setIdLocalidadParada(e.target.value)}>
                  <option value="">Selecciona localidad</option>
                  {localidades.map(l => (
                    <option key={l.idLocalidad} value={l.idLocalidad}>{l.nombre} ({l.municipio})</option>
                  ))}
                </select>
              </label>
              <label>
                Ubicación de parada
                <select value={idUbicacionNueva} onChange={e => setIdUbicacionNueva(e.target.value)}>
                  <option value="">Selecciona ubicación</option>
                  {ubicacionesLocalidad.map(u => (
                    <option key={u.idUbicacion} value={u.idUbicacion}>
                      #{u.idUbicacion} · {u.direccionReferencia ?? 'Sin referencia'}
                    </option>
                  ))}
                </select>
              </label>
              <div className="admin-actions" style={{ gridColumn: '1 / -1' }}>
                <button type="button" className="admin-btn" disabled={!idUbicacionNueva} onClick={agregarParada}>
                  + Agregar parada
                </button>
                <button type="button" className="admin-btn admin-btn--primario" onClick={() => void guardarParadas()}>
                  Guardar paradas
                </button>
              </div>
            </div>

            {paradasEdit.length === 0 ? (
              <p className="admin-meta">Aún no hay paradas agregadas para esta ruta.</p>
            ) : (
              <ul className="admin-list">
                {paradasEdit.map((p, idx) => (
                  <li key={`${p.idUbicacion}-${idx}`} className="admin-row-editor">
                    <div className="admin-item-head">
                      <strong>#{idx + 1} · {p.etiqueta}</strong>
                      <div className="admin-actions">
                        <button type="button" className="admin-btn" aria-label={`Subir parada ${idx + 1}`} disabled={idx === 0} onClick={() => moverParada(idx, -1)}>↑</button>
                        <button type="button" className="admin-btn" aria-label={`Bajar parada ${idx + 1}`} disabled={idx === paradasEdit.length - 1} onClick={() => moverParada(idx, 1)}>↓</button>
                        <button type="button" className="admin-btn" onClick={() => setParadasEdit(prev => prev.filter((_, i) => i !== idx))}>Quitar</button>
                      </div>
                    </div>
                    <div className="admin-actions">
                      <label className="admin-form-check">
                        <input
                          type="checkbox"
                          checked={p.permiteAbordar}
                          onChange={e => setParadasEdit(prev => prev.map((item, i) => i === idx ? { ...item, permiteAbordar: e.target.checked } : item))}
                        />
                        Permite abordar
                      </label>
                      <label className="admin-form-check">
                        <input
                          type="checkbox"
                          checked={p.permiteDescender}
                          onChange={e => setParadasEdit(prev => prev.map((item, i) => i === idx ? { ...item, permiteDescender: e.target.checked } : item))}
                        />
                        Permite descender
                      </label>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <h3>Horarios de salida ({horariosEdit.length})</h3>
            <div className="admin-actions">
              <button type="button" className="admin-btn" onClick={agregarHorario}>+ Agregar horario</button>
              <button type="button" className="admin-btn admin-btn--primario" onClick={() => void guardarHorarios()}>Guardar horarios</button>
            </div>
            {horariosEdit.length === 0 ? (
              <p className="admin-meta">Sin horarios registrados. Usa «+ Agregar horario» para capturar salidas confirmadas.</p>
            ) : (
              <ul className="admin-list">
                {horariosEdit.map((h, idx) => (
                  <li key={idx} className="admin-row-editor">
                    <div className="admin-row-editor-campos admin-form">
                      <label>
                        Día
                        <select
                          value={h.diaSemana}
                          onChange={e => setHorariosEdit(prev => prev.map((item, i) => i === idx ? { ...item, diaSemana: Number(e.target.value) } : item))}
                        >
                          {diasSemana.map((nombreDia, d) => (
                            <option key={d} value={d}>{nombreDia}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Hora de salida
                        <input
                          type="time"
                          value={h.horaSalida}
                          onChange={e => setHorariosEdit(prev => prev.map((item, i) => i === idx ? { ...item, horaSalida: e.target.value } : item))}
                        />
                      </label>
                      <label>
                        Vigente desde
                        <input
                          type="date"
                          value={h.vigenteDesde}
                          onChange={e => setHorariosEdit(prev => prev.map((item, i) => i === idx ? { ...item, vigenteDesde: e.target.value } : item))}
                        />
                      </label>
                      <label>
                        Vigente hasta (opcional)
                        <input
                          type="date"
                          value={h.vigenteHasta}
                          onChange={e => setHorariosEdit(prev => prev.map((item, i) => i === idx ? { ...item, vigenteHasta: e.target.value } : item))}
                        />
                      </label>
                    </div>
                    <div className="admin-actions">
                      <button type="button" className="admin-btn" onClick={() => setHorariosEdit(prev => prev.filter((_, i) => i !== idx))}>Quitar horario</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <h3>Trazo de recorrido ({puntosEdit.length} puntos)</h3>
            <div className="admin-actions">
              <button
                type="button"
                className="admin-btn"
                onClick={() => setPuntosEdit(prev => [...prev, { latitud: '', longitud: '' }])}
              >
                + Agregar punto
              </button>
              <button type="button" className="admin-btn admin-btn--primario" onClick={() => void guardarPuntos()}>
                Guardar trazo
              </button>
            </div>
            {puntosEdit.length > 0 && (
              <ul className="admin-list">
                {puntosEdit.map((pt, idx) => (
                  <li key={idx} className="admin-row-editor">
                    <div className="admin-row-editor-campos admin-form">
                      <label>
                        Latitud #{idx + 1}
                        <input
                          type="number"
                          step="0.000001"
                          placeholder="20.9674"
                          value={pt.latitud}
                          onChange={e => setPuntosEdit(prev => prev.map((item, i) => i === idx ? { ...item, latitud: e.target.value } : item))}
                        />
                      </label>
                      <label>
                        Longitud #{idx + 1}
                        <input
                          type="number"
                          step="0.000001"
                          placeholder="-89.6237"
                          value={pt.longitud}
                          onChange={e => setPuntosEdit(prev => prev.map((item, i) => i === idx ? { ...item, longitud: e.target.value } : item))}
                        />
                      </label>
                      <button type="button" className="admin-btn" onClick={() => setPuntosEdit(prev => prev.filter((_, i) => i !== idx))}>Quitar</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <details className="admin-detalles">
              <summary>Importar varios puntos GPS (latitud,longitud)</summary>
              <div className="admin-form" style={{ marginTop: 8 }}>
                <textarea
                  aria-label="Importar puntos de recorrido"
                  placeholder={'20.9674,-89.6237\n20.7397,-89.2856'}
                  value={puntosImportar}
                  onChange={e => setPuntosImportar(e.target.value)}
                />
                <div className="admin-actions">
                  <button type="button" className="admin-btn" onClick={importarPuntosMasivo}>
                    Añadir puntos a la lista
                  </button>
                </div>
              </div>
            </details>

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
