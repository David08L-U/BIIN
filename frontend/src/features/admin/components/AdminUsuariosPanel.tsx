import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { adminApi } from '../api'
import type { RolAdmin, UsuarioAdmin } from '../types'

/** Gestión de usuarios, roles, activación y asignación de rutas a operadores (RF12 / CU-12). */
export default function AdminUsuariosPanel() {
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([])
  const [rolesDisponibles, setRolesDisponibles] = useState<RolAdmin[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)

  const [nombre, setNombre] = useState('')
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [rolInicial, setRolInicial] = useState('operador')
  const [rutasOperadorTexto, setRutasOperadorTexto] = useState('')
  const [negociosColaboradorTexto, setNegociosColaboradorTexto] = useState('')
  const [asignandoNegociosId, setAsignandoNegociosId] = useState<number | null>(null)
  const [negociosAsignarTexto, setNegociosAsignarTexto] = useState('')

  const cargar = useCallback(async () => {
    setError(null)
    try {
      const [us, rs] = await Promise.all([
        adminApi.usuarios.listar({ busqueda, tamano: 50 }),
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
      adminApi.usuarios.listar({ busqueda, tamano: 50 }),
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
      setAsignandoNegociosId(null)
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
        {error && <p className="admin-error" role="alert">{error}</p>}
        {mensaje && <p className="admin-status" role="status">{mensaje}</p>}

        <ul className="admin-list">
          {usuarios.map(u => (
            <li key={u.idUsuario} className="admin-item">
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
                      setAsignandoNegociosId(u.idUsuario)
                      setNegociosAsignarTexto('')
                    }}
                  >
                    Asignar negocios
                  </button>
                )}
              </div>
              {asignandoNegociosId === u.idUsuario && (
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
                    <button type="button" className="admin-btn" onClick={() => setAsignandoNegociosId(null)}>Cancelar</button>
                  </div>
                </form>
              )}
            </li>
          ))}
        </ul>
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
