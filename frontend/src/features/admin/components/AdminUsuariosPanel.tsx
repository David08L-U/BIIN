import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { adminApi } from '../api'
import type { RolAdmin, UsuarioAdmin } from '../types'

const GRUPOS_ROLES = [
  { rol: 'viajero', titulo: 'Viajeros' },
  { rol: 'colaborador', titulo: 'Colaboradores' },
  { rol: 'administrador', titulo: 'Administradores' },
  { rol: 'operador', titulo: 'Operadores' },
] as const

type FiltroGrupoRol = 'todos' | (typeof GRUPOS_ROLES)[number]['rol']

const ROLES_CONOCIDOS = new Set<string>(GRUPOS_ROLES.map(g => g.rol))

/** Gestión de usuarios, roles, activación y asignación de rutas a operadores (RF12 / CU-12). */
export default function AdminUsuariosPanel() {
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([])
  const [rolesDisponibles, setRolesDisponibles] = useState<RolAdmin[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [filtroGrupo, setFiltroGrupo] = useState<FiltroGrupoRol>('todos')
  const [error, setError] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)

  const [nombre, setNombre] = useState('')
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [rolInicial, setRolInicial] = useState('operador')
  const [rutasOperadorTexto, setRutasOperadorTexto] = useState('')
  const [negociosColaboradorTexto, setNegociosColaboradorTexto] = useState('')
  const [asignandoNegociosClave, setAsignandoNegociosClave] = useState<string | null>(null)
  const [negociosAsignarTexto, setNegociosAsignarTexto] = useState('')

  const cargar = useCallback(async () => {
    setError(null)
    try {
      const [us, rs] = await Promise.all([
        adminApi.usuarios.listar({ busqueda, tamano: 100 }),
        adminApi.usuarios.listarRoles(),
      ])
      setUsuarios(us.items)
      setRolesDisponibles(rs)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los usuarios.')
    }
  }, [busqueda])

  useEffect(() => {
    let cancelado = false
    Promise.all([
      adminApi.usuarios.listar({ busqueda, tamano: 100 }),
      adminApi.usuarios.listarRoles(),
    ])
      .then(([us, rs]) => {
        if (!cancelado) {
          setError(null)
          setUsuarios(us.items)
          setRolesDisponibles(rs)
        }
      })
      .catch((e) => {
        if (!cancelado) {
          setError(e instanceof Error ? e.message : 'No se pudieron cargar los usuarios.')
        }
      })
    return () => {
      cancelado = true
    }
  }, [busqueda])

  const grupos = useMemo(() => {
    const base = GRUPOS_ROLES.map(g => ({
      rol: g.rol as string,
      titulo: g.titulo as string,
      usuarios: usuarios.filter(u => u.roles.includes(g.rol)),
    }))
    const otros = usuarios.filter(u => !u.roles.some(r => ROLES_CONOCIDOS.has(r)))
    if (otros.length > 0) {
      base.push({ rol: 'otros', titulo: 'Otros roles', usuarios: otros })
    }
    return base
  }, [usuarios])

  const gruposVisibles = useMemo(
    () => (filtroGrupo === 'todos' ? grupos : grupos.filter(g => g.rol === filtroGrupo)),
    [grupos, filtroGrupo],
  )

  async function crearUsuario(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMensaje(null)
    try {
      const idRutas = rutasOperadorTexto
        .split(',')
        .map(s => Number(s.trim()))
        .filter(n => Number.isInteger(n) && n > 0)
      const idNegocios = negociosColaboradorTexto
        .split(',')
        .map(s => Number(s.trim()))
        .filter(n => Number.isInteger(n) && n > 0)
      const creado = await adminApi.usuarios.crear({
        nombre,
        correo,
        contrasena,
        roles: [rolInicial],
        idRutas: rolInicial === 'operador' && idRutas.length > 0 ? idRutas : undefined,
        idNegocios: rolInicial === 'colaborador' && idNegocios.length > 0 ? idNegocios : undefined,
      })
      setNombre('')
      setCorreo('')
      setContrasena('')
      setRutasOperadorTexto('')
      setNegociosColaboradorTexto('')
      setMensaje(`Usuario ${creado.correo} creado con rol ${creado.roles.join(', ')}.`)
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el usuario.')
    }
  }

  async function alternarEstado(u: UsuarioAdmin) {
    setError(null)
    setMensaje(null)
    try {
      await adminApi.usuarios.cambiarEstado(u.idUsuario, !u.activo)
      setMensaje(`Cuenta ${u.correo} ${!u.activo ? 'activada' : 'desactivada'}.`)
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el estado de la cuenta.')
    }
  }

  async function alternarRol(u: UsuarioAdmin, rol: string) {
    setError(null)
    setMensaje(null)
    const yaTiene = u.roles.includes(rol)
    const nuevos = yaTiene ? u.roles.filter(r => r !== rol) : [...u.roles, rol]
    if (nuevos.length === 0) {
      setError('Un usuario debe conservar al menos un rol.')
      return
    }
    try {
      await adminApi.usuarios.actualizarRoles(u.idUsuario, nuevos)
      setMensaje(`Roles de ${u.correo} actualizados: ${nuevos.join(', ')}.`)
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron actualizar los roles.')
    }
  }

  async function guardarNegociosColaborador(e: FormEvent, idUsuario: number) {
    e.preventDefault()
    setError(null)
    setMensaje(null)
    try {
      const ids = negociosAsignarTexto
        .split(',')
        .map(s => Number(s.trim()))
        .filter(n => Number.isInteger(n) && n > 0)
      await adminApi.usuarios.actualizarNegociosColaborador(idUsuario, ids)
      setMensaje(`Negocios asignados actualizados para el usuario #${idUsuario}.`)
      setAsignandoNegociosClave(null)
      setNegociosAsignarTexto('')
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron asignar los negocios.')
    }
  }

  return (
    <div className="admin-grid-2">
      <section className="admin-card" aria-labelledby="admin-usuarios-lista">
        <h2 id="admin-usuarios-lista">Usuarios ({usuarios.length})</h2>
        <div className="admin-form">
          <label>
            Buscar por nombre o correo
            <input type="search" value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="correo@biin.mx" />
          </label>
        </div>

        <div className="admin-subtabs" role="tablist" aria-label="Filtrar usuarios por rol">
          <button
            type="button"
            role="tab"
            aria-selected={filtroGrupo === 'todos'}
            onClick={() => setFiltroGrupo('todos')}
          >
            Todos ({usuarios.length})
          </button>
          {GRUPOS_ROLES.map(g => {
            const conteo = grupos.find(item => item.rol === g.rol)?.usuarios.length ?? 0
            return (
              <button
                key={g.rol}
                type="button"
                role="tab"
                aria-selected={filtroGrupo === g.rol}
                onClick={() => setFiltroGrupo(g.rol)}
              >
                {g.titulo} ({conteo})
              </button>
            )
          })}
        </div>

        {error && <p className="admin-error" role="alert">{error}</p>}
        {mensaje && <p className="admin-status" role="status">{mensaje}</p>}

        <div className="admin-grupos-usuarios">
          {gruposVisibles.map(grupo => (
            <details key={grupo.rol} className="admin-grupo-usuarios" open>
              <summary className="admin-grupo-usuarios-head">
                <span className="admin-grupo-usuarios-titulo">{grupo.titulo}</span>
                <span className="admin-badge">{grupo.usuarios.length}</span>
              </summary>
              {grupo.usuarios.length === 0 ? (
                <p className="admin-meta">No hay cuentas en este grupo.</p>
              ) : (
                <ul className="admin-list" aria-label={`Lista de ${grupo.titulo}`}>
                  {grupo.usuarios.map(u => {
                    const claveFila = `${grupo.rol}-${u.idUsuario}`
                    return (
                      <li key={claveFila} className="admin-item">
                        <div className="admin-item-head">
                          <strong>{u.nombre}</strong>
                          <span className={`admin-badge ${u.activo ? 'admin-badge--ok' : 'admin-badge--off'}`}>
                            {u.activo ? 'Activo' : 'Inactivo'}
                          </span>
                        </div>
                        <p className="admin-meta">
                          {u.correo} · Roles: {u.roles.join(', ')}
                          {u.totalRutasOperadas > 0 ? ` · ${u.totalRutasOperadas} rutas asignadas` : ''}
                          {(u.totalNegociosColaborados ?? 0) > 0 ? ` · ${u.totalNegociosColaborados} negocios asignados` : ''}
                        </p>
                        <div className="admin-actions">
                          <button type="button" className="admin-btn" onClick={() => void alternarEstado(u)}>
                            {u.activo ? 'Desactivar' : 'Activar'}
                          </button>
                          {rolesDisponibles.map(r => (
                            <button
                              key={r.idRol}
                              type="button"
                              className={`admin-btn ${u.roles.includes(r.nombre) ? 'admin-btn--primario' : ''}`}
                              aria-pressed={u.roles.includes(r.nombre)}
                              onClick={() => void alternarRol(u, r.nombre)}
                            >
                              {r.nombre}
                            </button>
                          ))}
                          {u.roles.includes('colaborador') && (
                            <button
                              type="button"
                              className="admin-btn admin-btn--secundario"
                              onClick={() => {
                                setAsignandoNegociosClave(claveFila)
                                setNegociosAsignarTexto('')
                              }}
                            >
                              Asignar negocios
                            </button>
                          )}
                        </div>
                        {asignandoNegociosClave === claveFila && (
                          <form className="admin-form" onSubmit={e => void guardarNegociosColaborador(e, u.idUsuario)}>
                            <label>
                              IDs de negocios asignados (separados por coma; vacío para quitar)
                              <input
                                value={negociosAsignarTexto}
                                onChange={e => setNegociosAsignarTexto(e.target.value)}
                                placeholder="Ej. 10, 14"
                              />
                            </label>
                            <div className="admin-actions">
                              <button type="submit" className="admin-btn admin-btn--primario">Guardar asignación</button>
                              <button type="button" className="admin-btn" onClick={() => setAsignandoNegociosClave(null)}>Cancelar</button>
                            </div>
                          </form>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </details>
          ))}
        </div>
      </section>

      <section className="admin-card" aria-labelledby="admin-usuarios-alta">
        <h2 id="admin-usuarios-alta">Crear cuenta administrativa / operador</h2>
        <form className="admin-form" onSubmit={crearUsuario}>
          <label>
            Nombre completo
            <input required value={nombre} onChange={e => setNombre(e.target.value)} />
          </label>
          <label>
            Correo electrónico
            <input type="email" required value={correo} onChange={e => setCorreo(e.target.value)} />
          </label>
          <label>
            Contraseña inicial (mín. 8 caracteres)
            <input type="password" minLength={8} required value={contrasena} onChange={e => setContrasena(e.target.value)} />
          </label>
          <label>
            Rol inicial
            <select value={rolInicial} onChange={e => setRolInicial(e.target.value)}>
              <option value="operador">operador</option>
              <option value="administrador">administrador</option>
              <option value="colaborador">colaborador</option>
              <option value="viajero">viajero</option>
            </select>
          </label>
          {rolInicial === 'operador' && (
            <label>
              IDs de rutas asignadas (separados por coma, opcional)
              <input value={rutasOperadorTexto} onChange={e => setRutasOperadorTexto(e.target.value)} placeholder="1, 2" />
            </label>
          )}
          {rolInicial === 'colaborador' && (
            <label>
              IDs de negocios asignados (separados por coma, opcional)
              <input value={negociosColaboradorTexto} onChange={e => setNegociosColaboradorTexto(e.target.value)} placeholder="10, 14" />
            </label>
          )}
          <div className="admin-actions">
            <button type="submit" className="admin-btn admin-btn--primario">Crear usuario</button>
          </div>
        </form>
      </section>
    </div>
  )
}
