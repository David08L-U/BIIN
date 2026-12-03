import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { diasSemana } from '../../../utils/formatoDatos'
import { adminApi } from '../api'
import type {
  ContenidoAdmin,
  EstadoEventoAdmin,
  HorarioVisitaAdmin,
  LocalidadCatalogo,
  NegocioPendienteRevision,
  TipoRecursoAdmin,
  UbicacionAdmin,
} from '../types'

type FiltroContenido = 'todos' | 'pendientes' | 'negocio' | 'lugar' | 'evento'

/** Panel administrativo de contenidos: cola de revisión, catálogo filtrado por tipo y alta con catálogos reales (RF12 / CU-12). */
export default function AdminContenidosPanel({ idSolicitud }: { idSolicitud?: number } = {}) {
  const [contenidos, setContenidos] = useState<ContenidoAdmin[]>([])
  const [pendientesRevision, setPendientesRevision] = useState<NegocioPendienteRevision[]>([])
  const [localidades, setLocalidades] = useState<LocalidadCatalogo[]>([])
  const [ubicaciones, setUbicaciones] = useState<UbicacionAdmin[]>([])
  const [motivoRechazoPorId, setMotivoRechazoPorId] = useState<Record<number, string>>({})
  const [filtro, setFiltro] = useState<FiltroContenido>(idSolicitud ? 'pendientes' : 'todos')
  const [busqueda, setBusqueda] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)

  const [editandoId, setEditandoId] = useState<number | null>(null)
  const [tipoNuevo, setTipoNuevo] = useState<'lugar' | 'negocio' | 'evento'>('lugar')
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [idLocalidadSel, setIdLocalidadSel] = useState('')
  const [idUbicacion, setIdUbicacion] = useState('1')
  const [costo, setCosto] = useState('')
  const [inicioEvento, setInicioEvento] = useState('2026-12-20T18:00:00-06:00')
  const [finEvento, setFinEvento] = useState('2026-12-20T21:00:00-06:00')
  const [fotoInicial, setFotoInicial] = useState<File | null>(null)

  // Subida de fotografía rápida para lugares/eventos
  const [idFotoRecurso, setIdFotoRecurso] = useState<number | null>(null)
  const [fotoUrl, setFotoUrl] = useState('')
  const [fotoArchivo, setFotoArchivo] = useState<File | null>(null)
  const [fotoAlt, setFotoAlt] = useState('')

  // Horarios visuales para lugares
  const [idHorariosRecurso, setIdHorariosRecurso] = useState<number | null>(null)
  const [horariosEdit, setHorariosEdit] = useState<HorarioVisitaAdmin[]>([
    { diaSemana: 1, horaApertura: '09:00', horaCierre: '18:00' },
  ])

  const cargar = useCallback(async () => {
    setError(null)
    try {
      const [res, pend, locs] = await Promise.all([
        adminApi.contenidos.listar({ tamano: 100 }),
        adminApi.contenidos.listarPendientesRevision().catch(() => [] as NegocioPendienteRevision[]),
        adminApi.geografia.listarLocalidades().catch(() => [] as LocalidadCatalogo[]),
      ])
      setContenidos(res.items)
      setPendientesRevision(pend)
      setLocalidades(locs)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los contenidos.')
    }
  }, [])

  useEffect(() => {
    let cancelado = false
    Promise.all([
      adminApi.contenidos.listar({ tamano: 100 }),
      adminApi.contenidos.listarPendientesRevision().catch(() => [] as NegocioPendienteRevision[]),
      adminApi.geografia.listarLocalidades().catch(() => [] as LocalidadCatalogo[]),
    ])
      .then(([res, pend, locs]) => {
        if (!cancelado) {
          setError(null)
          setContenidos(res.items)
          setPendientesRevision(pend)
          setLocalidades(locs)
        }
      })
      .catch((e) => {
        if (!cancelado) {
          setError(e instanceof Error ? e.message : 'No se pudieron cargar los contenidos.')
        }
      })
    return () => {
      cancelado = true
    }
  }, [])

  useEffect(() => {
    const idLoc = Number(idLocalidadSel)
    if (!idLoc) return
    const controller = new AbortController()
    adminApi.geografia.listarUbicaciones(idLoc, controller.signal)
      .then(lista => {
        if (!controller.signal.aborted) {
          setUbicaciones(lista)
          if (lista.length > 0) setIdUbicacion(String(lista[0].idUbicacion))
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [idLocalidadSel])

  const conteos = useMemo(() => ({
    todos: contenidos.length,
    pendientes: pendientesRevision.length,
    negocio: contenidos.filter(c => c.tipo === 'negocio').length,
    lugar: contenidos.filter(c => c.tipo === 'lugar').length,
    evento: contenidos.filter(c => c.tipo === 'evento').length,
  }), [contenidos, pendientesRevision])

  const contenidosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return contenidos.filter(c => {
      if (filtro !== 'todos' && filtro !== 'pendientes' && c.tipo !== (filtro as TipoRecursoAdmin)) return false
      if (!q) return true
      return (
        c.titulo.toLowerCase().includes(q) ||
        (c.localidad ?? '').toLowerCase().includes(q) ||
        c.creador.toLowerCase().includes(q)
      )
    })
  }, [contenidos, filtro, busqueda])

  function iniciarEdicion(c: ContenidoAdmin) {
    if (c.tipo !== 'lugar' && c.tipo !== 'negocio' && c.tipo !== 'evento') return
    setEditandoId(c.idRecurso)
    setTipoNuevo(c.tipo)
    setTitulo(c.titulo)
    setDescripcion(c.descripcion ?? '')
    setCosto('')
    setFotoInicial(null)
    setError(null)
    setMensaje(null)
  }

  function cancelarEdicion() {
    setEditandoId(null)
    setTitulo('')
    setDescripcion('')
    setCosto('')
    setFotoInicial(null)
  }

  async function guardarContenido(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMensaje(null)
    try {
      const idUb = Number(idUbicacion)
      const desc = descripcion.trim() || null
      const monto = costo.trim() ? Number(costo) : null
      let guardado: ContenidoAdmin
      if (tipoNuevo === 'lugar') {
        const datos = { titulo, descripcion: desc, idUbicacion: idUb, costoAcceso: monto, condicionesAcceso: null, idCategorias: [] }
        guardado = editandoId
          ? await adminApi.contenidos.actualizarLugar(editandoId, datos)
          : await adminApi.contenidos.crearLugar(datos)
      } else if (tipoNuevo === 'negocio') {
        const datos = { titulo, descripcion: desc, idUbicacion: idUb, telefono: null, precioMinimoAprox: monto, precioMaximoAprox: monto, idCategorias: [] }
        guardado = editandoId
          ? await adminApi.contenidos.actualizarNegocio(editandoId, datos)
          : await adminApi.contenidos.crearNegocio(datos)
      } else {
        const datos = { titulo, descripcion: desc, idUbicacion: idUb, inicio: inicioEvento, fin: finEvento, costoEntrada: monto, contactoOrganizador: null, idCategorias: [] }
        guardado = editandoId
          ? await adminApi.contenidos.actualizarEvento(editandoId, datos)
          : await adminApi.contenidos.crearEvento(datos)
      }
      if (fotoInicial) {
        await adminApi.contenidos.subirFotoArchivo(guardado.idRecurso, fotoInicial, guardado.titulo)
      }
      setMensaje(
        editandoId
          ? `Contenido «${guardado.titulo}» actualizado.`
          : `Contenido «${guardado.titulo}» creado como pendiente.`,
      )
      cancelarEdicion()
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el contenido.')
    }
  }

  async function guardarHorarios(e: FormEvent) {
    e.preventDefault()
    if (!idHorariosRecurso) return
    setError(null)
    setMensaje(null)
    try {
      await adminApi.contenidos.reemplazarHorarios(
        idHorariosRecurso,
        horariosEdit.map(h => ({
          diaSemana: Number(h.diaSemana),
          horaApertura: h.horaApertura.length === 5 ? `${h.horaApertura}:00` : h.horaApertura,
          horaCierre: h.horaCierre.length === 5 ? `${h.horaCierre}:00` : h.horaCierre,
        })),
      )
      setMensaje(`Horarios de visita actualizados para el recurso #${idHorariosRecurso}.`)
      setIdHorariosRecurso(null)
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron actualizar los horarios.')
    }
  }

  async function accionar(fn: () => Promise<unknown>, ok: string) {
    setError(null)
    setMensaje(null)
    try {
      await fn()
      setMensaje(ok)
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar la acción.')
    }
  }

  async function subirFoto(e: FormEvent) {
    e.preventDefault()
    if (!idFotoRecurso) return
    setError(null)
    setMensaje(null)
    try {
      if (fotoArchivo) {
        await adminApi.contenidos.subirFotoArchivo(idFotoRecurso, fotoArchivo, fotoAlt)
      } else if (fotoUrl.trim()) {
        await adminApi.contenidos.agregarFotoUrl(idFotoRecurso, { urlArchivo: fotoUrl.trim(), textoAlternativo: fotoAlt })
      } else {
        setError('Selecciona una imagen o escribe una URL.')
        return
      }
      setFotoUrl('')
      setFotoArchivo(null)
      setFotoAlt('')
      setMensaje(`Fotografía agregada al recurso #${idFotoRecurso}.`)
      setIdFotoRecurso(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo agregar la fotografía.')
    }
  }

  return (
    <div className="admin-grid-2">
      <section className="admin-card" aria-labelledby="admin-contenidos-lista">
        <h2 id="admin-contenidos-lista">Catálogo de contenidos ({contenidos.length})</h2>

        <div className="admin-form">
          <label>
            Buscar por título, localidad o creador
            <input
              type="search"
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              placeholder="Ej. Izamal, cenote, restaurante…"
            />
          </label>
        </div>

        <div className="admin-subtabs" role="tablist" aria-label="Filtrar contenidos por sección">
          <button type="button" role="tab" aria-selected={filtro === 'todos'} onClick={() => setFiltro('todos')}>
            Todos ({conteos.todos})
          </button>
          <button type="button" role="tab" aria-selected={filtro === 'pendientes'} onClick={() => setFiltro('pendientes')}>
            Por revisar ({conteos.pendientes})
          </button>
          <button type="button" role="tab" aria-selected={filtro === 'negocio'} onClick={() => setFiltro('negocio')}>
            Negocios ({conteos.negocio})
          </button>
          <button type="button" role="tab" aria-selected={filtro === 'lugar'} onClick={() => setFiltro('lugar')}>
            Lugares ({conteos.lugar})
          </button>
          <button type="button" role="tab" aria-selected={filtro === 'evento'} onClick={() => setFiltro('evento')}>
            Eventos ({conteos.evento})
          </button>
        </div>

        {error && <p className="admin-error" role="alert">{error}</p>}
        {mensaje && <p className="admin-status" role="status">{mensaje}</p>}

        {(filtro === 'todos' || filtro === 'pendientes') && pendientesRevision.length > 0 && (
          <div className="admin-card">
            <h3>Solicitudes pendientes de revisión ({pendientesRevision.length})</h3>
            <ul className="admin-list">
              {pendientesRevision.map(p => (
                <li
                  key={p.idRecurso}
                  className={`admin-item ${p.idRecurso === idSolicitud ? 'admin-solicitud-seleccionada' : ''}`}
                  tabIndex={p.idRecurso === idSolicitud ? -1 : undefined}
                  ref={elemento => {
                    if (elemento && p.idRecurso === idSolicitud) {
                      elemento.scrollIntoView?.({ block: 'center' })
                      elemento.focus({ preventScroll: true })
                    }
                  }}
                >
                  <div className="admin-item-head">
                    <strong>#{p.idRecurso} · {p.titulo}</strong>
                    <span className="admin-badge admin-badge--warn">pendiente revisión</span>
                  </div>
                  <p className="admin-meta">
                    {p.localidad} · {p.categorias.join(', ') || 'Negocio'} · {p.abiertoHoy ? 'Abierto hoy' : 'Cerrado hoy'}
                  </p>
                  {p.descripcion && <p className="admin-meta">{p.descripcion}</p>}
                  <div className="admin-form">
                    <label>
                      Motivo de rechazo (opcional)
                      <input
                        value={motivoRechazoPorId[p.idRecurso] ?? ''}
                        onChange={e =>
                          setMotivoRechazoPorId(prev => ({ ...prev, [p.idRecurso]: e.target.value }))
                        }
                        placeholder="Ej. Completa los horarios de atención"
                      />
                    </label>
                  </div>
                  <div className="admin-actions">
                    <Link className="admin-btn" to={`/admin/negocios/${p.idRecurso}`}>
                      Inspeccionar negocio
                    </Link>
                    <button
                      type="button"
                      className="admin-btn admin-btn--primario"
                      onClick={() =>
                        void accionar(
                          () => adminApi.contenidos.aprobarNegocio(p.idRecurso),
                          `Cambios de «${p.titulo}» aprobados y publicados.`,
                        )
                      }
                    >
                      Aprobar y publicar
                    </button>
                    <button
                      type="button"
                      className="admin-btn"
                      onClick={() =>
                        void accionar(
                          () =>
                            adminApi.contenidos.rechazarNegocio(
                              p.idRecurso,
                              motivoRechazoPorId[p.idRecurso]?.trim() || null,
                            ),
                          `Cambios de «${p.titulo}» rechazados.`,
                        )
                      }
                    >
                      Rechazar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {filtro === 'pendientes' && pendientesRevision.length === 0 && (
          <p className="admin-meta">No hay solicitudes pendientes de revisión.</p>
        )}

        {filtro !== 'pendientes' && (
          <ul className="admin-list" aria-label="Lista de contenidos">
            {contenidosFiltrados.map(c => (
              <li key={c.idRecurso} className="admin-item admin-usuario-card">
                <div className="admin-usuario-card-info">
                  <div className="admin-item-head">
                    <strong>#{c.idRecurso} · {c.titulo}</strong>
                    <span className={`admin-badge ${c.estadoPublicacion === 'publicado' ? 'admin-badge--ok' : c.estadoPublicacion === 'pendiente' ? 'admin-badge--warn' : 'admin-badge--off'}`}>
                      {c.tipo} · {c.estadoPublicacion}
                    </span>
                  </div>
                  <p className="admin-meta">
                    {c.localidad ?? 'Sin localidad'} · Creado por {c.creador}
                  </p>
                </div>

                <div className="admin-actions">
                  {c.tipo === 'negocio' ? (
                    <Link className="admin-btn admin-btn--primario" to={`/admin/negocios/${c.idRecurso}`}>
                      Inspeccionar
                    </Link>
                  ) : (
                    <>
                      {c.estadoPublicacion !== 'publicado' ? (
                        <button type="button" className="admin-btn admin-btn--primario" onClick={() => void accionar(() => adminApi.contenidos.publicar(c.idRecurso), `«${c.titulo}» publicado.`)}>
                          Publicar
                        </button>
                      ) : (
                        <button type="button" className="admin-btn" onClick={() => void accionar(() => adminApi.contenidos.archivar(c.idRecurso), `«${c.titulo}» desactivado.`)}>
                          Desactivar
                        </button>
                      )}
                      <button type="button" className="admin-btn" onClick={() => iniciarEdicion(c)}>
                        Editar
                      </button>
                      <button type="button" className="admin-btn" onClick={() => setIdFotoRecurso(c.idRecurso)}>
                        Foto
                      </button>
                      {c.tipo === 'lugar' && (
                        <button type="button" className="admin-btn" onClick={() => setIdHorariosRecurso(c.idRecurso)}>
                          Horarios
                        </button>
                      )}
                      {c.tipo === 'evento' && (
                        <button type="button" className="admin-btn" onClick={() => void accionar(() => adminApi.contenidos.cambiarEstadoEvento(c.idRecurso, 'cancelado' as EstadoEventoAdmin), `Evento «${c.titulo}» cancelado.`)}>
                          Cancelar evento
                        </button>
                      )}
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="admin-card" aria-labelledby="admin-contenidos-alta">
        <h2 id="admin-contenidos-alta">
          {editandoId ? `Editar contenido #${editandoId}` : 'Registrar nuevo contenido'}
        </h2>
        <form className="admin-form admin-form--cols" onSubmit={guardarContenido}>
          <label>
            Tipo
            <select
              value={tipoNuevo}
              disabled={editandoId !== null}
              onChange={e => setTipoNuevo(e.target.value as 'lugar' | 'negocio' | 'evento')}
            >
              <option value="lugar">Lugar turístico</option>
              <option value="negocio">Negocio gastronómico</option>
              <option value="evento">Evento cultural</option>
            </select>
          </label>

          {localidades.length > 0 ? (
            <label>
              Localidad
              <select value={idLocalidadSel} onChange={e => setIdLocalidadSel(e.target.value)}>
                <option value="">Selecciona localidad…</option>
                {localidades.map(l => (
                  <option key={l.idLocalidad} value={l.idLocalidad}>
                    {l.nombre} ({l.municipio})
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label>
              ID de ubicación
              <input type="number" min={1} required value={idUbicacion} onChange={e => setIdUbicacion(e.target.value)} />
            </label>
          )}

          {ubicaciones.length > 0 && (
            <label style={{ gridColumn: '1 / -1' }}>
              Ubicación registrada
              <select value={idUbicacion} onChange={e => setIdUbicacion(e.target.value)}>
                {ubicaciones.map(u => (
                  <option key={u.idUbicacion} value={u.idUbicacion}>
                    #{u.idUbicacion} · {u.direccionReferencia || `${u.localidad} (${u.latitud.toFixed(4)}, ${u.longitud.toFixed(4)})`}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label style={{ gridColumn: '1 / -1' }}>
            Título
            <input required value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Ej. Cenote Santa Rosa" />
          </label>
          <label style={{ gridColumn: '1 / -1' }}>
            Descripción
            <textarea value={descripcion} onChange={e => setDescripcion(e.target.value)} />
          </label>
          <label>
            Costo / precio aproximado (MXN)
            <input type="number" min={0} step="0.01" value={costo} onChange={e => setCosto(e.target.value)} placeholder="Opcional" />
          </label>
          <label>
            Fotografía principal (opcional)
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setFotoInicial(e.target.files?.[0] ?? null)} />
          </label>
          {tipoNuevo === 'evento' && (
            <>
              <label>
                Inicio del evento
                <input value={inicioEvento} onChange={e => setInicioEvento(e.target.value)} />
              </label>
              <label>
                Fin del evento
                <input value={finEvento} onChange={e => setFinEvento(e.target.value)} />
              </label>
            </>
          )}
          <div className="admin-actions" style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="admin-btn admin-btn--primario">
              {editandoId ? 'Guardar cambios' : 'Crear contenido'}
            </button>
            {editandoId && (
              <button type="button" className="admin-btn" onClick={cancelarEdicion}>
                Cancelar
              </button>
            )}
          </div>
        </form>

        {idFotoRecurso && (
          <form className="admin-form" onSubmit={subirFoto}>
            <h3>Agregar fotografía al recurso #{idFotoRecurso}</h3>
            <label>
              Subir archivo (JPG, PNG o WEBP, máx. 5 MB)
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setFotoArchivo(e.target.files?.[0] ?? null)} />
            </label>
            <label>
              O pegar URL de fotografía
              <input type="url" value={fotoUrl} onChange={e => setFotoUrl(e.target.value)} placeholder="https://..." />
            </label>
            <label>
              Texto alternativo
              <input required value={fotoAlt} onChange={e => setFotoAlt(e.target.value)} placeholder="Descripción de la imagen" />
            </label>
            <div className="admin-actions">
              <button type="submit" className="admin-btn admin-btn--primario">Guardar fotografía</button>
              <button type="button" className="admin-btn" onClick={() => setIdFotoRecurso(null)}>Cerrar</button>
            </div>
          </form>
        )}

        {idHorariosRecurso && (
          <form className="admin-form" onSubmit={guardarHorarios}>
            <div className="admin-item-head">
              <h3>Horarios del recurso #{idHorariosRecurso}</h3>
              <button
                type="button"
                className="admin-btn"
                onClick={() => setHorariosEdit(prev => [...prev, { diaSemana: 1, horaApertura: '09:00', horaCierre: '18:00' }])}
              >
                + Agregar día
              </button>
            </div>
            {horariosEdit.map((h, idx) => (
              <div key={`${h.diaSemana}-${idx}`} className="admin-horario-fila">
                <select
                  aria-label={`Día ${idx + 1}`}
                  value={h.diaSemana}
                  onChange={e => setHorariosEdit(prev => prev.map((item, i) => (i === idx ? { ...item, diaSemana: Number(e.target.value) } : item)))}
                >
                  {diasSemana.map((nombreDia, d) => <option key={nombreDia} value={d}>{nombreDia}</option>)}
                </select>
                <input
                  type="time"
                  aria-label={`Apertura ${idx + 1}`}
                  value={h.horaApertura}
                  onChange={e => setHorariosEdit(prev => prev.map((item, i) => (i === idx ? { ...item, horaApertura: e.target.value } : item)))}
                />
                <input
                  type="time"
                  aria-label={`Cierre ${idx + 1}`}
                  value={h.horaCierre}
                  onChange={e => setHorariosEdit(prev => prev.map((item, i) => (i === idx ? { ...item, horaCierre: e.target.value } : item)))}
                />
                <button
                  type="button"
                  className="admin-btn"
                  onClick={() => setHorariosEdit(prev => prev.filter((_, i) => i !== idx))}
                >
                  Quitar
                </button>
              </div>
            ))}
            <div className="admin-actions">
              <button type="submit" className="admin-btn admin-btn--primario">Guardar horarios</button>
              <button type="button" className="admin-btn" onClick={() => setIdHorariosRecurso(null)}>Cerrar</button>
            </div>
          </form>
        )}
      </section>
    </div>
  )
}
