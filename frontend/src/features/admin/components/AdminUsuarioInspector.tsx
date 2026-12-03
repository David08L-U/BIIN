import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { adminApi } from '../api'
import type {
  ContenidoAdmin,
  DetalleUsuarioAdmin,
  EstadoPublicacion,
  NegocioColaboradoAdmin,
  RolAdmin,
  RutaAdminResumen,
  RutaOperadaAdmin,
} from '../types'

interface Props {
  idUsuario: number
}

function etiquetaEstadoPublicacion(estado?: EstadoPublicacion): string {
  if (estado === 'publicado') return 'Publicado'
  if (estado === 'archivado') return 'Desactivado'
  return 'Pendiente'
}

function claseBadgePublicacion(estado?: EstadoPublicacion): string {
  if (estado === 'publicado') return 'admin-badge--ok'
  if (estado === 'archivado') return 'admin-badge--off'
  return 'admin-badge--warn'
}

function formatearFechaRegistro(iso: string): string {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return iso
  return fecha.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })
}

/** Pantalla completa de inspección de cuenta (/admin/usuarios/:idUsuario, RF12 / CU-12). */
export default function AdminUsuarioInspector({ idUsuario }: Props) {
  const [detalle, setDetalle] = useState<DetalleUsuarioAdmin | null>(null)
  const [rolesDisponibles, setRolesDisponibles] = useState<RolAdmin[]>([])
  const [catalogoNegocios, setCatalogoNegocios] = useState<ContenidoAdmin[]>([])
  const [catalogoRutas, setCatalogoRutas] = useState<RutaAdminResumen[]>([])
  const [negocioSeleccionado, setNegocioSeleccionado] = useState('')
  const [rutaSeleccionada, setRutaSeleccionada] = useState('')
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)

  const consultarTodo = useCallback(async (signal?: AbortSignal) => {
    const [usuario, roles, negocios, rutas] = await Promise.all([
      adminApi.usuarios.obtener(idUsuario, signal),
      adminApi.usuarios.listarRoles(signal).catch(() => [] as RolAdmin[]),
      adminApi.contenidos.listar({ tipo: 'negocio', tamano: 100 }, signal).catch(() => ({ items: [], total: 0, pagina: 1, tamano: 100 })),
      adminApi.rutas.listar({ tamano: 100 }, signal).catch(() => ({ items: [], total: 0, pagina: 1, tamano: 100 })),
    ])
    return { usuario, roles, negocios: negocios.items, rutas: rutas.items }
  }, [idUsuario])

  const recargar = useCallback(async () => {
    const datos = await consultarTodo()
    setDetalle(datos.usuario)
    setRolesDisponibles(datos.roles)
    setCatalogoNegocios(datos.negocios)
    setCatalogoRutas(datos.rutas)
  }, [consultarTodo])

  useEffect(() => {
    const controller = new AbortController()
    let activo = true
    consultarTodo(controller.signal)
      .then(datos => {
        if (activo) {
          setDetalle(datos.usuario)
          setRolesDisponibles(datos.roles)
          setCatalogoNegocios(datos.negocios)
          setCatalogoRutas(datos.rutas)
          setError(null)
          setCargando(false)
        }
      })
      .catch(err => {
        if (activo && !controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'No se pudo cargar el detalle del usuario.')
          setCargando(false)
        }
      })
    return () => {
      activo = false
      controller.abort()
    }
  }, [consultarTodo])

  const negociosAsignados = useMemo(() => detalle?.negociosColaborados ?? [], [detalle])
  const rutasAsignadas = useMemo(() => detalle?.rutasOperadas ?? [], [detalle])

  const negociosParaAgregar = useMemo(() => {
    const actuales = new Set(negociosAsignados.map(n => n.idNegocio))
    return catalogoNegocios.filter(n => !actuales.has(n.idRecurso))
  }, [catalogoNegocios, negociosAsignados])

  const rutasParaAgregar = useMemo(() => {
    const actuales = new Set(rutasAsignadas.map(r => r.idRuta))
    return catalogoRutas.filter(r => !actuales.has(r.idRuta))
  }, [catalogoRutas, rutasAsignadas])

  async function ejecutarAccion(accion: () => Promise<string>) {
    setError(null)
    setMensaje(null)
    setGuardando(true)
    try {
      const texto = await accion()
      await recargar()
      setMensaje(texto)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar la acción.')
    } finally {
      setGuardando(false)
    }
  }

  function alternarEstadoCuenta() {
    if (!detalle) return
    const nuevoEstado = !detalle.activo
    void ejecutarAccion(async () => {
      await adminApi.usuarios.cambiarEstado(detalle.idUsuario, nuevoEstado)
      return `Cuenta ${detalle.correo} ${nuevoEstado ? 'activada' : 'desactivada'}.`
    })
  }

  function alternarRol(rol: string) {
    if (!detalle) return
    const yaTiene = detalle.roles.includes(rol)
    const nuevos = yaTiene ? detalle.roles.filter(r => r !== rol) : [...detalle.roles, rol]
    if (nuevos.length === 0) {
      setError('Un usuario debe conservar al menos un rol.')
      return
    }
    void ejecutarAccion(async () => {
      await adminApi.usuarios.actualizarRoles(detalle.idUsuario, nuevos)
      return `Roles actualizados: ${nuevos.join(', ')}.`
    })
  }

  function agregarNegocio() {
    if (!detalle) return
    const idNuevo = Number(negocioSeleccionado)
    if (!Number.isInteger(idNuevo) || idNuevo <= 0) return
    const ids = [...negociosAsignados.map(n => n.idNegocio), idNuevo]
    void ejecutarAccion(async () => {
      await adminApi.usuarios.actualizarNegociosColaborador(detalle.idUsuario, ids)
      setNegocioSeleccionado('')
      return 'Negocio asignado correctamente.'
    })
  }

  function quitarNegocio(negocio: NegocioColaboradoAdmin) {
    if (!detalle) return
    const ids = negociosAsignados.filter(n => n.idNegocio !== negocio.idNegocio).map(n => n.idNegocio)
    void ejecutarAccion(async () => {
      await adminApi.usuarios.actualizarNegociosColaborador(detalle.idUsuario, ids)
      return `Se quitó "${negocio.titulo}" de esta cuenta.`
    })
  }

  function alternarEstadoNegocio(negocio: NegocioColaboradoAdmin) {
    const estaDesactivado = negocio.estadoPublicacion === 'archivado'
    void ejecutarAccion(async () => {
      if (estaDesactivado) {
        await adminApi.contenidos.publicar(negocio.idNegocio)
        return `Negocio "${negocio.titulo}" publicado.`
      }
      await adminApi.contenidos.archivar(negocio.idNegocio)
      return `Negocio "${negocio.titulo}" desactivado.`
    })
  }

  function agregarRuta() {
    if (!detalle) return
    const idNueva = Number(rutaSeleccionada)
    if (!Number.isInteger(idNueva) || idNueva <= 0) return
    const ids = [...rutasAsignadas.map(r => r.idRuta), idNueva]
    void ejecutarAccion(async () => {
      await adminApi.usuarios.actualizarRutasOperador(detalle.idUsuario, ids)
      setRutaSeleccionada('')
      return 'Ruta asignada correctamente.'
    })
  }

  function quitarRuta(ruta: RutaOperadaAdmin) {
    if (!detalle) return
    const ids = rutasAsignadas.filter(r => r.idRuta !== ruta.idRuta).map(r => r.idRuta)
    void ejecutarAccion(async () => {
      await adminApi.usuarios.actualizarRutasOperador(detalle.idUsuario, ids)
      return `Se quitó la ruta ${ruta.codigo} de esta cuenta.`
    })
  }

  function alternarEstadoRuta(ruta: RutaOperadaAdmin) {
    const estaDesactivada = !ruta.activa || ruta.estadoPublicacion === 'archivado'
    void ejecutarAccion(async () => {
      if (estaDesactivada) {
        await adminApi.rutas.publicar(ruta.idRuta)
        return `Ruta ${ruta.codigo} activada y publicada.`
      }
      await adminApi.rutas.archivar(ruta.idRuta)
      return `Ruta ${ruta.codigo} desactivada.`
    })
  }

  const mostrarNegocios = Boolean(detalle && (detalle.roles.includes('colaborador') || negociosAsignados.length > 0))
  const mostrarRutas = Boolean(detalle && (detalle.roles.includes('operador') || rutasAsignadas.length > 0))

  return (
    <div className="admin-inspector-vista">
      <header className="admin-inspector-top">
        <div>
          <p className="admin-eyebrow">USUARIOS Y ROLES · INSPECCIÓN DE CUENTA</p>
          <h1 id="admin-titulo">{detalle ? detalle.nombre : `Usuario #${idUsuario}`}</h1>
          {detalle && (
            <p className="admin-meta">
              {detalle.correo} · ID #{detalle.idUsuario} · Registro: {formatearFechaRegistro(detalle.fechaRegistro)}
            </p>
          )}
        </div>
        <div className="admin-actions">
          <Link className="admin-btn" to="/admin/usuarios">← Volver a usuarios</Link>
        </div>
      </header>

      {error && <p className="admin-error" role="alert">{error}</p>}
      {mensaje && <p className="admin-status" role="status">{mensaje}</p>}
      {cargando && <p role="status">Cargando información de la cuenta…</p>}

      {!cargando && detalle && (
        <div className="admin-grid-2">
          <div className="admin-inspector-col">
            <section className="admin-card" aria-labelledby="inspector-estado-titulo">
              <div className="admin-item-head">
                <h2 id="inspector-estado-titulo">Estado de la cuenta</h2>
                <span className={`admin-badge ${detalle.activo ? 'admin-badge--ok' : 'admin-badge--off'}`}>
                  {detalle.activo ? 'Activo' : 'Inactivo'}
                </span>
              </div>
              <p className="admin-meta">
                {detalle.activo
                  ? 'La cuenta puede iniciar sesión y operar con los permisos de sus roles.'
                  : 'La cuenta está desactivada y no puede iniciar sesión en BIIN.'}
              </p>
              <div className="admin-actions">
                <button
                  type="button"
                  className="admin-btn"
                  disabled={guardando}
                  onClick={alternarEstadoCuenta}
                >
                  {detalle.activo ? 'Desactivar cuenta' : 'Activar cuenta'}
                </button>
              </div>
            </section>

            <section className="admin-card" aria-labelledby="inspector-roles-titulo">
              <h2 id="inspector-roles-titulo">Roles de la cuenta</h2>
              <p className="admin-meta">Activa o retira roles. Toda cuenta conserva siempre el rol base de viajero.</p>
              <div className="admin-actions">
                {rolesDisponibles.map(r => (
                  <button
                    key={r.idRol}
                    type="button"
                    disabled={guardando}
                    className={`admin-btn ${detalle.roles.includes(r.nombre) ? 'admin-btn--primario' : ''}`}
                    aria-pressed={detalle.roles.includes(r.nombre)}
                    onClick={() => alternarRol(r.nombre)}
                  >
                    {r.nombre}
                  </button>
                ))}
              </div>
            </section>
          </div>

          <div className="admin-inspector-col">
            {mostrarNegocios && (
              <section className="admin-card" aria-labelledby="inspector-negocios-titulo">
                <h2 id="inspector-negocios-titulo">Negocios asignados ({negociosAsignados.length})</h2>
                {negociosAsignados.length === 0 ? (
                  <p className="admin-meta">Esta cuenta todavía no tiene negocios asignados.</p>
                ) : (
                  <ul className="admin-list" aria-label="Negocios pertenecientes al usuario">
                    {negociosAsignados.map(n => {
                      const estaDesactivado = n.estadoPublicacion === 'archivado'
                      return (
                        <li key={n.idNegocio} className="admin-item">
                          <div className="admin-item-head">
                            <strong>#{n.idNegocio} · {n.titulo}</strong>
                            <span className={`admin-badge ${claseBadgePublicacion(n.estadoPublicacion)}`}>
                              {etiquetaEstadoPublicacion(n.estadoPublicacion)}
                            </span>
                          </div>
                          <p className="admin-meta">
                            Revisión: {n.estadoRevision} · {n.abiertoHoy ? 'Abierto hoy' : 'Cerrado hoy'}
                          </p>
                          <div className="admin-actions">
                            <Link
                              className="admin-btn admin-btn--primario"
                              to={`/admin/usuarios/${detalle.idUsuario}/negocios/${n.idNegocio}`}
                            >
                              Inspeccionar y editar negocio
                            </Link>
                            <button
                              type="button"
                              className="admin-btn"
                              disabled={guardando}
                              onClick={() => alternarEstadoNegocio(n)}
                            >
                              {estaDesactivado ? 'Publicar negocio' : 'Desactivar negocio'}
                            </button>
                            {detalle.roles.includes('colaborador') && (
                              <button
                                type="button"
                                className="admin-btn"
                                disabled={guardando}
                                onClick={() => quitarNegocio(n)}
                              >
                                Quitar asignación
                              </button>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}

                {detalle.roles.includes('colaborador') && negociosParaAgregar.length > 0 && (
                  <div className="admin-inspector-asignar">
                    <label>
                      Asignar otro negocio
                      <select
                        value={negocioSeleccionado}
                        disabled={guardando}
                        onChange={e => setNegocioSeleccionado(e.target.value)}
                      >
                        <option value="">Selecciona un negocio…</option>
                        {negociosParaAgregar.map(n => (
                          <option key={n.idRecurso} value={n.idRecurso}>
                            #{n.idRecurso} · {n.titulo}{n.localidad ? ` (${n.localidad})` : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="admin-btn admin-btn--primario"
                      disabled={guardando || !negocioSeleccionado}
                      onClick={agregarNegocio}
                    >
                      Agregar negocio
                    </button>
                  </div>
                )}
              </section>
            )}

            {mostrarRutas && (
              <section className="admin-card" aria-labelledby="inspector-rutas-titulo">
                <h2 id="inspector-rutas-titulo">Rutas asignadas ({rutasAsignadas.length})</h2>
                {rutasAsignadas.length === 0 ? (
                  <p className="admin-meta">Este operador todavía no tiene rutas asignadas.</p>
                ) : (
                  <ul className="admin-list" aria-label="Rutas pertenecientes al usuario">
                    {rutasAsignadas.map(r => {
                      const estaDesactivada = !r.activa || r.estadoPublicacion === 'archivado'
                      return (
                        <li key={r.idRuta} className="admin-item">
                          <div className="admin-item-head">
                            <strong>{r.codigo} · {r.titulo}</strong>
                            <span className={`admin-badge ${estaDesactivada ? 'admin-badge--off' : 'admin-badge--ok'}`}>
                              {estaDesactivada ? 'Desactivada' : 'Activa'}
                            </span>
                          </div>
                          <div className="admin-actions">
                            <button
                              type="button"
                              className="admin-btn"
                              disabled={guardando}
                              onClick={() => alternarEstadoRuta(r)}
                            >
                              {estaDesactivada ? 'Activar ruta' : 'Desactivar ruta'}
                            </button>
                            {detalle.roles.includes('operador') && (
                              <button
                                type="button"
                                className="admin-btn"
                                disabled={guardando}
                                onClick={() => quitarRuta(r)}
                              >
                                Quitar asignación
                              </button>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}

                {detalle.roles.includes('operador') && rutasParaAgregar.length > 0 && (
                  <div className="admin-inspector-asignar">
                    <label>
                      Asignar otra ruta
                      <select
                        value={rutaSeleccionada}
                        disabled={guardando}
                        onChange={e => setRutaSeleccionada(e.target.value)}
                      >
                        <option value="">Selecciona una ruta…</option>
                        {rutasParaAgregar.map(r => (
                          <option key={r.idRuta} value={r.idRuta}>
                            {r.codigo} · {r.titulo}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="admin-btn admin-btn--primario"
                      disabled={guardando || !rutaSeleccionada}
                      onClick={agregarRuta}
                    >
                      Agregar ruta
                    </button>
                  </div>
                )}
              </section>
            )}

            {!mostrarNegocios && !mostrarRutas && (
              <section className="admin-card" aria-label="Sin pertenencias administrativas">
                <h2>Pertenencias</h2>
                <p className="admin-meta">
                  Esta cuenta no tiene negocios ni rutas asignadas. Si le asignas el rol <strong>colaborador</strong> u <strong>operador</strong>, aquí podrás gestionar sus negocios o rutas.
                </p>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
