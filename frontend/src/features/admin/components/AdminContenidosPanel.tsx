import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { adminApi } from '../api'
import type {
  CategoriaCatalogo,
  ContenidoAdmin,
  LocalidadCatalogo,
  NegocioPendienteRevision,
  TipoRecursoAdmin,
  UbicacionAdmin,
} from '../types'

type FiltroContenido = 'todos' | 'pendientes' | 'negocio' | 'lugar' | 'evento'

function aIsoDesdeLocal(valor: string): string {
  const d = new Date(valor)
  return Number.isNaN(d.getTime()) ? valor : d.toISOString()
}

/** Panel administrativo de contenidos: cola de revisión, catálogo limpio con acceso al editor visual y alta completa (RF12 / CU-12). */
export default function AdminContenidosPanel({ idSolicitud }: { idSolicitud?: number } = {}) {
  const [contenidos, setContenidos] = useState<ContenidoAdmin[]>([])
  const [pendientesRevision, setPendientesRevision] = useState<NegocioPendienteRevision[]>([])
  const [localidades, setLocalidades] = useState<LocalidadCatalogo[]>([])
  const [ubicaciones, setUbicaciones] = useState<UbicacionAdmin[]>([])
  const [categoriasCatalogo, setCategoriasCatalogo] = useState<CategoriaCatalogo[]>([])
  const [motivoRechazoPorId, setMotivoRechazoPorId] = useState<Record<number, string>>({})
  const [filtro, setFiltro] = useState<FiltroContenido>(idSolicitud ? 'pendientes' : 'todos')
  const [busqueda, setBusqueda] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)
  const [creadoReciente, setCreadoReciente] = useState<{ id: number; tipo: 'lugar' | 'negocio' | 'evento'; titulo: string } | null>(null)

  const [tipoNuevo, setTipoNuevo] = useState<'lugar' | 'negocio' | 'evento'>('lugar')
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [idLocalidadSel, setIdLocalidadSel] = useState('')
  const [idUbicacion, setIdUbicacion] = useState('1')
  const [costo, setCosto] = useState('')
  const [condicionesAcceso, setCondicionesAcceso] = useState('')
  const [contactoOrganizador, setContactoOrganizador] = useState('')
  const [inicioEvento, setInicioEvento] = useState('2026-12-20T18:00')
  const [finEvento, setFinEvento] = useState('2026-12-20T21:00')
  const [idsCategorias, setIdsCategorias] = useState<number[]>([])
  const [fotoInicial, setFotoInicial] = useState<File | null>(null)

  const cargar = useCallback(async () => {
    setError(null)
    try {
      const [res, pend, locs, cats] = await Promise.all([
        adminApi.contenidos.listar({ tamano: 100 }),
        adminApi.contenidos.listarPendientesRevision().catch(() => [] as NegocioPendienteRevision[]),
        adminApi.geografia.listarLocalidades().catch(() => [] as LocalidadCatalogo[]),
        adminApi.geografia.listarCategorias().catch(() => [] as CategoriaCatalogo[]),
      ])
      setContenidos(res.items)
      setPendientesRevision(pend)
      setLocalidades(locs)
      setCategoriasCatalogo(cats)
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
      adminApi.geografia.listarCategorias().catch(() => [] as CategoriaCatalogo[]),
    ])
      .then(([res, pend, locs, cats]) => {
        if (!cancelado) {
          setError(null)
          setContenidos(res.items)
          setPendientesRevision(pend)
          setLocalidades(locs)
          setCategoriasCatalogo(cats)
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

  async function guardarContenido(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMensaje(null)
    setCreadoReciente(null)
    try {
      const idUb = Number(idUbicacion)
      const desc = descripcion.trim() || null
      const monto = costo.trim() ? Number(costo) : null
      let guardado: ContenidoAdmin
      if (tipoNuevo === 'lugar') {
        guardado = await adminApi.contenidos.crearLugar({
          titulo: titulo.trim(),
          descripcion: desc,
          idUbicacion: idUb,
          costoAcceso: monto,
          condicionesAcceso: condicionesAcceso.trim() || null,
          idCategorias: idsCategorias,
        })
      } else if (tipoNuevo === 'negocio') {
        guardado = await adminApi.contenidos.crearNegocio({
          titulo: titulo.trim(),
          descripcion: desc,
          idUbicacion: idUb,
          telefono: null,
          precioMinimoAprox: monto,
          precioMaximoAprox: monto,
          idCategorias: idsCategorias,
        })
      } else {
        guardado = await adminApi.contenidos.crearEvento({
          titulo: titulo.trim(),
          descripcion: desc,
          idUbicacion: idUb,
          inicio: aIsoDesdeLocal(inicioEvento),
          fin: aIsoDesdeLocal(finEvento),
          costoEntrada: monto,
          contactoOrganizador: contactoOrganizador.trim() || null,
          idCategorias: idsCategorias,
        })
      }
      if (fotoInicial) {
        await adminApi.contenidos.subirFotoArchivo(guardado.idRecurso, fotoInicial, guardado.titulo)
      }
      setMensaje(`Contenido «${guardado.titulo}» creado como pendiente.`)
      setCreadoReciente({ id: guardado.idRecurso, tipo: tipoNuevo, titulo: guardado.titulo })
      setTitulo('')
      setDescripcion('')
      setCosto('')
      setCondicionesAcceso('')
      setContactoOrganizador('')
      setIdsCategorias([])
      setFotoInicial(null)
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el contenido.')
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

  function rutaEditor(tipo: TipoRecursoAdmin, idRecurso: number): string {
    if (tipo === 'negocio') return `/admin/negocios/${idRecurso}`
    if (tipo === 'evento') return `/admin/eventos/${idRecurso}`
    return `/admin/lugares/${idRecurso}`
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
        {mensaje && (
          <div className="admin-status" role="status">
            {mensaje}{' '}
            {creadoReciente && (
              <Link to={rutaEditor(creadoReciente.tipo, creadoReciente.id)}>
                Abrir editor y vista previa →
              </Link>
            )}
          </div>
        )}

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
                  <Link
                    className="admin-btn admin-btn--primario"
                    aria-label={`Inspeccionar y editar ${c.titulo}`}
                    to={rutaEditor(c.tipo, c.idRecurso)}
                  >
                    Inspeccionar y editar
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="admin-card" aria-labelledby="admin-contenidos-alta">
        <h2 id="admin-contenidos-alta">Registrar nuevo contenido</h2>
        <form className="admin-form admin-form--cols" onSubmit={guardarContenido}>
          <label>
            Tipo
            <select
              value={tipoNuevo}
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
            Título visible
            <input required value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Ej. Cenote Santa Rosa" />
          </label>
          <label style={{ gridColumn: '1 / -1' }}>
            Descripción para viajeros
            <textarea rows={3} value={descripcion} onChange={e => setDescripcion(e.target.value)} />
          </label>

          <label>
            {tipoNuevo === 'evento' ? 'Costo de entrada (MXN)' : tipoNuevo === 'lugar' ? 'Costo de acceso (MXN)' : 'Precio aproximado (MXN)'}
            <input type="number" min={0} step="1" value={costo} onChange={e => setCosto(e.target.value)} placeholder="Vacío = entrada libre" />
          </label>
          <label>
            Fotografía principal (opcional)
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setFotoInicial(e.target.files?.[0] ?? null)} />
          </label>

          {tipoNuevo === 'lugar' && (
            <label style={{ gridColumn: '1 / -1' }}>
              Condiciones / recomendaciones de acceso (opcional)
              <textarea rows={2} value={condicionesAcceso} onChange={e => setCondicionesAcceso(e.target.value)} placeholder="Ej. Chaleco obligatorio, pago en efectivo…" />
            </label>
          )}

          {tipoNuevo === 'evento' && (
            <>
              <label>
                Inicio del evento
                <input type="datetime-local" required value={inicioEvento} onChange={e => setInicioEvento(e.target.value)} />
              </label>
              <label>
                Fin del evento
                <input type="datetime-local" required value={finEvento} onChange={e => setFinEvento(e.target.value)} />
              </label>
              <label style={{ gridColumn: '1 / -1' }}>
                Contacto del organizador (opcional)
                <input value={contactoOrganizador} onChange={e => setContactoOrganizador(e.target.value)} placeholder="Teléfono, correo o redes" />
              </label>
            </>
          )}

          {categoriasCatalogo.length > 0 && (
            <div style={{ gridColumn: '1 / -1' }}>
              <span className="admin-meta"><strong>Categorías</strong></span>
              <div className="admin-categorias-chips">
                {categoriasCatalogo.map(c => {
                  const activa = idsCategorias.includes(c.idCategoria)
                  return (
                    <button
                      key={c.idCategoria}
                      type="button"
                      aria-pressed={activa}
                      className={`admin-btn ${activa ? 'admin-btn--primario' : ''}`}
                      onClick={() => setIdsCategorias(prev => prev.includes(c.idCategoria) ? prev.filter(id => id !== c.idCategoria) : [...prev, c.idCategoria])}
                    >
                      {c.nombre}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div className="admin-actions" style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="admin-btn admin-btn--primario">
              Crear contenido
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
