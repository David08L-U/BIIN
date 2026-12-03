import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { adminApi } from '../api'
import type { ContenidoAdmin, EstadoEventoAdmin, NegocioPendienteRevision, TipoRecursoAdmin } from '../types'

/** Gestión de Lugares, Negocios y Eventos + publicación, cola de aprobación de colaboradores y fotografías (RF12 / CU-12 / 17.2.3). */
export default function AdminContenidosPanel({ idSolicitud }: { idSolicitud?: number } = {}) {
  const [contenidos, setContenidos] = useState<ContenidoAdmin[]>([])
  const [pendientesRevision, setPendientesRevision] = useState<NegocioPendienteRevision[]>([])
  const [motivoRechazoPorId, setMotivoRechazoPorId] = useState<Record<number, string>>({})
  const [filtroTipo, setFiltroTipo] = useState<TipoRecursoAdmin | ''>('')
  const [error, setError] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)

  const [editandoId, setEditandoId] = useState<number | null>(null)
  const [tipoNuevo, setTipoNuevo] = useState<'lugar' | 'negocio' | 'evento'>('lugar')
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [idUbicacion, setIdUbicacion] = useState('1')
  const [costo, setCosto] = useState('')
  const [inicioEvento, setInicioEvento] = useState('2026-12-20T18:00:00-06:00')
  const [finEvento, setFinEvento] = useState('2026-12-20T21:00:00-06:00')

  // Subida y eliminación de fotografía
  const [idFotoRecurso, setIdFotoRecurso] = useState<number | null>(null)
  const [fotoUrl, setFotoUrl] = useState('')
  const [fotoArchivo, setFotoArchivo] = useState<File | null>(null)
  const [fotoAlt, setFotoAlt] = useState('')
  const [idFotoEliminar, setIdFotoEliminar] = useState('')

  // Horarios de visita (negocios / lugares)
  const [idHorariosRecurso, setIdHorariosRecurso] = useState<number | null>(null)
  const [horariosTexto, setHorariosTexto] = useState('1,09:00,18:00\n2,09:00,18:00')

  const cargar = useCallback(async () => {
    setError(null)
    try {
      const [res, pend] = await Promise.all([
        adminApi.contenidos.listar({ tipo: filtroTipo, tamano: 50 }),
        adminApi.contenidos.listarPendientesRevision().catch(() => [] as NegocioPendienteRevision[]),
      ])
      setContenidos(res.items)
      setPendientesRevision(pend)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los contenidos.')
    }
  }, [filtroTipo])

  useEffect(() => {
    let cancelado = false
    Promise.all([
      adminApi.contenidos.listar({ tipo: filtroTipo, tamano: 50 }),
      adminApi.contenidos.listarPendientesRevision().catch(() => [] as NegocioPendienteRevision[]),
    ])
      .then(([res, pend]) => {
        if (!cancelado) {
          setError(null)
          setContenidos(res.items)
          setPendientesRevision(pend)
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
  }, [filtroTipo])

  function iniciarEdicion(c: ContenidoAdmin) {
    if (c.tipo !== 'lugar' && c.tipo !== 'negocio' && c.tipo !== 'evento') return
    setEditandoId(c.idRecurso)
    setTipoNuevo(c.tipo)
    setTitulo(c.titulo)
    setDescripcion(c.descripcion ?? '')
    setCosto('')
    setError(null)
    setMensaje(null)
  }

  function cancelarEdicion() {
    setEditandoId(null)
    setTitulo('')
    setDescripcion('')
    setCosto('')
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
      const horarios = horariosTexto
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(Boolean)
        .map(linea => {
          const [diaStr, apertura, cierre] = linea.split(',').map(s => s.trim())
          return {
            diaSemana: Number(diaStr),
            horaApertura: apertura.length === 5 ? `${apertura}:00` : apertura,
            horaCierre: cierre.length === 5 ? `${cierre}:00` : cierre,
          }
        })
      await adminApi.contenidos.reemplazarHorarios(idHorariosRecurso, horarios)
      setMensaje(`Horarios de visita actualizados para el recurso #${idHorariosRecurso}.`)
      setIdHorariosRecurso(null)
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron actualizar los horarios.')
    }
  }

  async function quitarFotoPorId(e: FormEvent) {
    e.preventDefault()
    if (!idFotoRecurso || !idFotoEliminar.trim()) return
    setError(null)
    setMensaje(null)
    try {
      await adminApi.contenidos.quitarFoto(idFotoRecurso, Number(idFotoEliminar))
      setIdFotoEliminar('')
      setMensaje(`Fotografía #${idFotoEliminar} eliminada del recurso #${idFotoRecurso}.`)
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar la fotografía.')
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
      } else {
        await adminApi.contenidos.agregarFotoUrl(idFotoRecurso, { urlArchivo: fotoUrl, textoAlternativo: fotoAlt })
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
        <div className="admin-item-head">
          <h2 id="admin-contenidos-lista">Contenidos ({contenidos.length})</h2>
          <select aria-label="Filtrar contenidos por tipo" value={filtroTipo} onChange={e => setFiltroTipo(e.target.value as TipoRecursoAdmin | '')}>
            <option value="">Todos</option>
            <option value="lugar">Lugares</option>
            <option value="negocio">Negocios</option>
            <option value="evento">Eventos</option>
          </select>
        </div>
        {error && <p className="admin-error" role="alert">{error}</p>}
        {mensaje && <p className="admin-status" role="status">{mensaje}</p>}

        {pendientesRevision.length > 0 && (
          <div className="admin-card" style={{ marginBottom: '1rem' }}>
            <h3>Pendientes de revisión de colaboradores ({pendientesRevision.length})</h3>
            <ul className="admin-list">
              {pendientesRevision.map(p => (
                <li key={p.idRecurso} className={`admin-item ${p.idRecurso === idSolicitud ? 'admin-solicitud-seleccionada' : ''}`} tabIndex={p.idRecurso === idSolicitud ? -1 : undefined} ref={elemento => { if (elemento && p.idRecurso === idSolicitud) { elemento.scrollIntoView?.({ block: 'center' }); elemento.focus({ preventScroll: true }) } }}>
                  <div className="admin-item-head">
                    <strong>#{p.idRecurso} · {p.titulo}</strong>
                    <span className="admin-badge admin-badge--warn">pendiente revisión</span>
                  </div>
                  <p className="admin-meta">
                    {p.localidad} · {p.categorias.join(', ') || 'Negocio'} · {p.abiertoHoy ? 'Abierto hoy' : 'Cerrado hoy'}
                  </p>
                  {p.descripcion && <p className="admin-meta">{p.descripcion}</p>}
                  <label style={{ display: 'block', margin: '0.5rem 0' }}>
                    Motivo de rechazo (opcional)
                    <input
                      value={motivoRechazoPorId[p.idRecurso] ?? ''}
                      onChange={e =>
                        setMotivoRechazoPorId(prev => ({ ...prev, [p.idRecurso]: e.target.value }))
                      }
                      placeholder="Ej. Completa los horarios de atención"
                    />
                  </label>
                  <div className="admin-actions">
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

        <ul className="admin-list">
          {contenidos.map(c => (
            <li key={c.idRecurso} className="admin-item">
              <div className="admin-item-head">
                <strong>#{c.idRecurso} · {c.titulo}</strong>
                <span className={`admin-badge ${c.estadoPublicacion === 'publicado' ? 'admin-badge--ok' : c.estadoPublicacion === 'pendiente' ? 'admin-badge--warn' : 'admin-badge--off'}`}>
                  {c.tipo} · {c.estadoPublicacion}
                </span>
              </div>
              <p className="admin-meta">{c.localidad ?? 'Sin localidad'} · Creado por {c.creador}</p>
              <div className="admin-actions">
                {c.estadoPublicacion !== 'publicado' && (
                  <button type="button" className="admin-btn admin-btn--primario" onClick={() => void accionar(() => adminApi.contenidos.publicar(c.idRecurso), `«${c.titulo}» publicado.`)}>
                    Publicar
                  </button>
                )}
                {c.estadoPublicacion !== 'archivado' && (
                  <button type="button" className="admin-btn" onClick={() => void accionar(() => adminApi.contenidos.archivar(c.idRecurso), `«${c.titulo}» archivado.`)}>
                    Archivar
                  </button>
                )}
                {(c.tipo === 'lugar' || c.tipo === 'negocio' || c.tipo === 'evento') && (
                  <button type="button" className="admin-btn" onClick={() => iniciarEdicion(c)}>
                    Editar
                  </button>
                )}
                {(c.tipo === 'lugar' || c.tipo === 'negocio') && (
                  <button type="button" className="admin-btn" onClick={() => setIdHorariosRecurso(c.idRecurso)}>
                    Horarios
                  </button>
                )}
                <button type="button" className="admin-btn" onClick={() => setIdFotoRecurso(c.idRecurso)}>
                  Fotos
                </button>
                {c.tipo === 'evento' && (
                  <button type="button" className="admin-btn" onClick={() => void accionar(() => adminApi.contenidos.cambiarEstadoEvento(c.idRecurso, 'cancelado' as EstadoEventoAdmin), `Evento «${c.titulo}» cancelado.`)}>
                    Cancelar evento
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="admin-card" aria-labelledby="admin-contenidos-alta">
        <h2 id="admin-contenidos-alta">
          {editandoId ? `Editar contenido #${editandoId}` : 'Nuevo contenido'}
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
          <label>
            ID de ubicación
            <input type="number" min={1} required value={idUbicacion} onChange={e => setIdUbicacion(e.target.value)} />
          </label>
          <label style={{ gridColumn: '1 / -1' }}>
            Título
            <input required value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Ej. Cenote Santa Rosa" />
          </label>
          <label style={{ gridColumn: '1 / -1' }}>
            Descripción
            <textarea value={descripcion} onChange={e => setDescripcion(e.target.value)} />
          </label>
          <label>
            Costo / precio aprox. (MXN)
            <input type="number" min={0} value={costo} onChange={e => setCosto(e.target.value)} />
          </label>
          {tipoNuevo === 'evento' && (
            <>
              <label>
                Inicio (ISO con zona)
                <input required value={inicioEvento} onChange={e => setInicioEvento(e.target.value)} />
              </label>
              <label>
                Fin (ISO con zona)
                <input required value={finEvento} onChange={e => setFinEvento(e.target.value)} />
              </label>
            </>
          )}
          <div className="admin-actions" style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="admin-btn admin-btn--primario">
              {editandoId ? 'Guardar cambios' : 'Crear contenido'}
            </button>
            {editandoId && (
              <button type="button" className="admin-btn" onClick={cancelarEdicion}>
                Cancelar edición
              </button>
            )}
          </div>
        </form>

        {idHorariosRecurso && (
          <form className="admin-form" onSubmit={guardarHorarios}>
            <h3>Horarios de visita del recurso #{idHorariosRecurso}</h3>
            <label>
              Una línea por horario: diaSemana(1-7),HH:mm,HH:mm
              <textarea
                rows={4}
                value={horariosTexto}
                onChange={e => setHorariosTexto(e.target.value)}
                placeholder="1,09:00,18:00"
              />
            </label>
            <div className="admin-actions">
              <button type="submit" className="admin-btn admin-btn--secundario">Guardar horarios</button>
              <button type="button" className="admin-btn" onClick={() => setIdHorariosRecurso(null)}>Cancelar</button>
            </div>
          </form>
        )}

        {idFotoRecurso && (
          <>
            <form className="admin-form" onSubmit={subirFoto}>
              <h3>Agregar fotografía al recurso #{idFotoRecurso}</h3>
              <label>
                Subir imagen (JPG, PNG o WEBP, máx. 5 MB)
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setFotoArchivo(e.target.files?.[0] ?? null)} />
              </label>
              <label>
                O indicar URL de fotografía
                <input value={fotoUrl} onChange={e => setFotoUrl(e.target.value)} placeholder="/uploads/contenidos/... o https://..." disabled={fotoArchivo !== null} />
              </label>
              <label>
                Texto alternativo (obligatorio, RNF06)
                <input required minLength={3} value={fotoAlt} onChange={e => setFotoAlt(e.target.value)} placeholder="Describe lo que se ve en la fotografía" />
              </label>
              <div className="admin-actions">
                <button type="submit" className="admin-btn admin-btn--secundario">Guardar fotografía</button>
                <button type="button" className="admin-btn" onClick={() => setIdFotoRecurso(null)}>Cerrar</button>
              </div>
            </form>

            <form className="admin-form" onSubmit={quitarFotoPorId}>
              <h3>Quitar fotografía del recurso #{idFotoRecurso}</h3>
              <label>
                ID de fotografía a eliminar
                <input type="number" min={1} required value={idFotoEliminar} onChange={e => setIdFotoEliminar(e.target.value)} placeholder="Ej. 12" />
              </label>
              <div className="admin-actions">
                <button type="submit" className="admin-btn">Quitar fotografía</button>
              </div>
            </form>
          </>
        )}
      </section>
    </div>
  )
}
