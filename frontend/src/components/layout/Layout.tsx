import { useRef } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../../features/auth/useAuth'
import { useScrollAlNavegar } from '../../hooks/useScrollAlNavegar'
import LogoBiin from '../ui/LogoBiin'

export default function Layout() {
  useScrollAlNavegar()

  const { usuario, cerrarSesion, tieneRol } = useAuth()
  const location = useLocation()
  const navegar = useNavigate()
  const { pathname } = location
  const borradorFuente = /^\/rutas\/(izamal|valladolid|tekit|homun|ticul)(?:\/(?:itinerario|personalizar))?$/.test(pathname)
    ? `${pathname}${location.search}` : undefined
  const menu = useRef<HTMLDialogElement>(null)

  const abrirMenu = () => {
    if (!menu.current?.open) menu.current?.showModal()
  }
  const cerrarMenu = () => {
    if (menu.current?.open) menu.current.close()
  }
  const salir = () => {
    cerrarMenu()
    cerrarSesion()
    navegar('/login', { replace: true })
  }

  const esAcceso = pathname === '/login' || pathname === '/registro'
  const esVistaPreviaPerfil = import.meta.env.DEV && /^\/vista-previa\/perfil\/?$/.test(pathname)
  const esPerfil = /^\/perfil\/?$/.test(pathname) || esVistaPreviaPerfil

  const esFlujoIzamal =
    /^\/rutas\/izamal(?:\/(?:itinerario|personalizar))?\/?$/.test(pathname)

  const esDetalleValladolid =
    /^\/rutas\/valladolid(?:\/(?:itinerario|personalizar))?\/?$/.test(pathname)

  const esDetalleTekit =
    /^\/rutas\/tekit(?:\/(?:itinerario|personalizar))?\/?$/.test(pathname)

  const esDetalleHomun =
    /^\/rutas\/homun(?:\/(?:itinerario|personalizar))?\/?$/.test(pathname)

  const esDetalleTicul =
    /^\/rutas\/ticul(?:\/(?:itinerario|personalizar))?\/?$/.test(pathname)

  if (esAcceso) {
    return (
      <section className="pagina">
        <div className="biin-acceso biin-acceso--auth">
          <main id="contenido" className="biin-contenido">
            <Outlet />
          </main>
        </div>
      </section>
    )
  }

  return (
    <section className="pagina">
      <div className="biin-layout">
        <aside className="biin-sidebar">
          <div className="biin-sidebar-marca" aria-hidden="true">
            <span>BIIN</span>
          </div>

          <nav className="biin-nav" aria-label="Navegación principal">
            <NavLink to="/" end>
              <span aria-hidden="true" className="biin-icon">home</span>
              <span>Inicio</span>
            </NavLink>
            <Link
              to="/rutas"
              className={pathname === '/recorridos' || /^\/rutas(?:\/|$)/.test(pathname) ? 'active' : undefined}
              aria-current={pathname === '/recorridos' || /^\/rutas(?:\/|$)/.test(pathname) ? 'page' : undefined}
            >
              <span aria-hidden="true" className="biin-icon">route</span>
              <span>Rutas</span>
            </Link>
            <NavLink to="/explorar" state={borradorFuente ? { borradorFuente } : undefined}>
              <span aria-hidden="true" className="biin-icon">explore</span>
              <span>Explorar</span>
            </NavLink>
            <NavLink to="/mi-viaje">
              <span aria-hidden="true" className="biin-icon">event_note</span>
              <span>Mi viaje</span>
            </NavLink>
            <NavLink to={esVistaPreviaPerfil ? '/vista-previa/perfil' : '/perfil'}>
              <span aria-hidden="true" className="biin-icon">person</span>
              <span>Perfil</span>
            </NavLink>
            {tieneRol('operador') && (
              <NavLink to="/cupo">
                <span aria-hidden="true" className="biin-icon">directions_bus</span>
                <span>Reportar cupo</span>
              </NavLink>
            )}
            {tieneRol('administrador') && (
              <NavLink to="/admin">
                <span aria-hidden="true" className="biin-icon">admin_panel_settings</span>
                <span>Administración</span>
              </NavLink>
            )}
          </nav>

          {usuario && (
            <div className="biin-sidebar-cuenta">
              <span className="biin-sidebar-avatar" aria-hidden="true">
                {usuario.nombre.trim().charAt(0).toLocaleUpperCase()}
              </span>
              <span className="biin-sidebar-identidad">
                <strong>Sesión activa</strong>
                <small>Cuenta BIIN</small>
              </span>
              <button type="button" onClick={salir} aria-label="Cerrar sesión">
                <span aria-hidden="true" className="biin-icon">logout</span>
              </button>
            </div>
          )}
        </aside>

        <div className="biin-shell">
          {pathname !== '/' &&
            pathname !== '/rutas' &&
            !esFlujoIzamal &&
            !esDetalleValladolid &&
            !esDetalleTekit &&
            !esDetalleHomun &&
            !esDetalleTicul &&
            !esPerfil && (
              <header className="encabezado">
                <button
                  className="biin-icon-button"
                  onClick={abrirMenu}
                  aria-label="Abrir menú"
                >
                  <span aria-hidden="true" className="biin-icon">menu</span>
                </button>
                <Link className="marca" to="/" aria-label="BIIN">
                  <LogoBiin tamaño="compacto" />
                  <span>BIIN</span>
                </Link>
              </header>
            )}
          <main id="contenido" className="biin-contenido">
            <Outlet context={{ abrirMenu, usuario }} />
          </main>
        </div>
      </div>

      <dialog
        ref={menu}
        className="biin-menu"
        aria-label="Menú de navegación"
        onCancel={cerrarMenu}
        onClick={evento => {
          if (evento.target === evento.currentTarget) cerrarMenu()
        }}
      >
        <div className="biin-menu-top">
          <Link className="biin-sidebar-marca" to="/" onClick={cerrarMenu} aria-label="BIIN">
            <LogoBiin tamaño="compacto" />
            <span>BIIN</span>
          </Link>
          <button type="button" className="biin-icon-button" onClick={cerrarMenu} aria-label="Cerrar menú">
            <span aria-hidden="true" className="biin-icon">close</span>
          </button>
        </div>
        {usuario && <p className="biin-menu-saludo">Hola, {usuario.nombre}</p>}
        <nav aria-label="Navegación del menú">
          <Link to="/" onClick={cerrarMenu}>Inicio</Link>
          <Link to="/rutas" onClick={cerrarMenu}>Rutas</Link>
          <Link to="/explorar" onClick={cerrarMenu}>Explorar</Link>
          <Link to="/mi-viaje" onClick={cerrarMenu}>Mi viaje</Link>
          <Link to={esVistaPreviaPerfil ? '/vista-previa/perfil' : '/perfil'} onClick={cerrarMenu}>Perfil</Link>
          {tieneRol('operador') && <Link to="/cupo" onClick={cerrarMenu}>Reportar cupo</Link>}
          {tieneRol('administrador') && <Link to="/admin" onClick={cerrarMenu}>Administración</Link>}
        </nav>
        {usuario
          ? <button className="biin-menu-sesion" type="button" onClick={salir}>Cerrar sesión</button>
          : <Link className="biin-menu-sesion" to="/login" onClick={cerrarMenu}>Iniciar sesión</Link>}
      </dialog>
    </section>
  )
}