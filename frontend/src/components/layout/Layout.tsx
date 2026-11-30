import { useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '../../features/auth/useAuth'
import { useScrollAlNavegar } from '../../hooks/useScrollAlNavegar'
import LogoBiin from '../ui/LogoBiin'

export default function Layout() {
  useScrollAlNavegar()

  const { usuario, cerrarSesion, tieneRol } = useAuth()
  const location = useLocation()
  const { pathname } = location
  const borradorFuente = /^\/rutas\/(izamal|valladolid|tekit|homun|ticul)(?:\/(?:itinerario|personalizar))?$/.test(pathname)
    ? `${pathname}${location.search}` : undefined
  const menu = useRef<HTMLDialogElement>(null)

  const abrirMenu = () => menu.current?.showModal()
  const cerrarMenu = () => menu.current?.close()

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
        <div className="biin-acceso">
          <main id="contenido" className="biin-contenido">
            <Outlet />
          </main>
        </div>
      </section>
    )
  }

  return (
    <section className="pagina">
      <div className="biin-acceso">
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
                  <span aria-hidden="true" className="biin-icon">
                    menu
                  </span>
                </button>

                <Link className="marca" to="/">
                  <LogoBiin tamaño="compacto" />
                  BIIN
                </Link>
              </header>
            )}

          <main id="contenido" className="biin-contenido">
            <Outlet context={{ abrirMenu }} />
          </main>
        </div>

        <nav className="biin-nav" aria-label="Navegación principal">
          <NavLink to="/" end>
            <span aria-hidden="true" className="biin-icon">
              home
            </span>
            <span>Inicio</span>
          </NavLink>

          <Link
            to="/rutas"
            className={pathname === '/recorridos' || /^\/rutas(?:\/|$)/.test(pathname) ? 'active' : undefined}
            aria-current={pathname === '/recorridos' || /^\/rutas(?:\/|$)/.test(pathname) ? 'page' : undefined}
          >
            <span aria-hidden="true" className="biin-icon">
              route
            </span>
            <span>Rutas</span>
          </Link>

          <NavLink to="/explorar" state={borradorFuente ? { borradorFuente } : undefined}>
            <span aria-hidden="true" className="biin-icon">
              explore
            </span>
            <span>Explorar</span>
          </NavLink>

          <NavLink to="/mi-viaje">
            <span aria-hidden="true" className="biin-icon">
              event_note
            </span>
            <span>Mi viaje</span>
          </NavLink>

          <NavLink to={esVistaPreviaPerfil ? '/vista-previa/perfil' : '/perfil'}>
            <span aria-hidden="true" className="biin-icon">
              person
            </span>
            <span>Perfil</span>
          </NavLink>
        </nav>
      </div>
    </section>
  )
}