import { useRef } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../../features/auth/useAuth'
import { useScrollAlNavegar } from '../../hooks/useScrollAlNavegar'
import { IndicadorOffline, useInstalacionPwa } from '../../offline'
import { SelectorIdioma } from '../../i18n/SelectorIdioma'
import LogoBiin from '../ui/LogoBiin'
import '../../styles/layout-inicio.css'

function inicialesUsuario(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return 'U'
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase()
}

export default function Layout() {
  useScrollAlNavegar()

  const { usuario, cargando, cerrarSesion, tieneRol } = useAuth()
  const { puedeInstalar, mostrarGuiaIos, instalando, instalar } = useInstalacionPwa()
  const esNegocio = tieneRol('colaborador')
  const location = useLocation()
  const navegar = useNavigate()
  const { pathname } = location
  const esVistaPreviaOperador = import.meta.env.DEV && pathname === '/vista-previa/operador'
  const esOperador = tieneRol('operador') || esVistaPreviaOperador
  const rutaOperacion = esVistaPreviaOperador ? '/vista-previa/operador' : '/cupo'
  const borradorFuente = /^\/rutas\/(izamal|valladolid|tekit|homun|ticul)(?:\/(?:itinerario|personalizar))?$/.test(pathname)
    ? `${pathname}${location.search}` : undefined
  const menu = useRef<HTMLDialogElement>(null)

  const abrirMenu = () => menu.current?.showModal()
  const cerrarMenu = () => menu.current?.close()

  const esAdministracion = /^\/admin(?:\/|$)/.test(pathname)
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
      <main id="contenido" className="biin-acceso">
        <SelectorIdioma />
        <Outlet />
      </main>
    )
  }

  // El panel tiene cabecera y navegación propias; no hereda las del sitio público.
  if (esAdministracion) {
    return <div className="biin-admin-shell">
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <IndicadorOffline />
      <main id="contenido"><Outlet /></main>
    </div>
  }

  return (
    <div className="biin-shell">
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>

      <IndicadorOffline />

      {!esFlujoIzamal &&
        !esDetalleValladolid &&
        !esDetalleTekit &&
        !esDetalleHomun &&
        !esDetalleTicul &&
        !esPerfil && (
          <header className="biin-cabecera-simple">
            <button
              className="biin-icon-button"
              onClick={abrirMenu}
              aria-label="Abrir menú"
            >
              <span aria-hidden="true" className="biin-icon notranslate" translate="no">
                menu
              </span>
            </button>

            <Link className="marca-logo" to={esNegocio ? '/mi-negocio' : esOperador ? rutaOperacion : '/'}>
              <LogoBiin tamaño="compacto" />
            </Link>

            {cargando ? (
              <span className="biin-sesion-cargando" aria-live="polite">Cargando…</span>
            ) : usuario ? (
              <Link className="biin-cuenta-btn" to="/perfil">
                <span className="biin-cuenta-avatar" aria-hidden="true">
                  {inicialesUsuario(usuario.nombre)}
                </span>
                <span className="biin-cuenta-nombre">{usuario.nombre}</span>
              </Link>
            ) : (
              <Link className="biin-cuenta-btn biin-cuenta-btn--acceso" to="/login">
                Entrar
              </Link>
            )}
          </header>
        )}

      <main id="contenido" className="biin-contenido">
        <Outlet context={{ abrirMenu }} />
      </main>

      <nav className="biin-nav" aria-label="Navegación principal">
        {esOperador && <NavLink to={rutaOperacion}><span className="biin-icon notranslate" translate="no" aria-hidden="true">directions_bus</span><span>Mi operación</span></NavLink>}
        {esNegocio ? <NavLink to="/mi-negocio"><span className="biin-icon notranslate" translate="no" aria-hidden="true">storefront</span><span>Mi negocio</span></NavLink> : !esOperador && <>
        <NavLink to="/" end>
          <span aria-hidden="true" className="biin-icon notranslate" translate="no">
            home
          </span>
          <span>Inicio</span>
        </NavLink>

        <Link
          to="/rutas"
          className={/^\/rutas(?:\/|$)/.test(pathname) ? 'active' : undefined}
          aria-current={/^\/rutas(?:\/|$)/.test(pathname) ? 'page' : undefined}
        >
          <span aria-hidden="true" className="biin-icon notranslate" translate="no">
            route
          </span>
          <span>Rutas</span>
        </Link>

        </>}
        <NavLink to="/explorar" state={borradorFuente ? { borradorFuente } : undefined}>
          <span aria-hidden="true" className="biin-icon notranslate" translate="no">
            explore
          </span>
          <span>Explorar</span>
        </NavLink>

        {!esNegocio && !esOperador && <>
        <Link
          to="/mi-viaje"
          className={/^\/(?:mi-viaje|recorridos)(?:\/|$)/.test(pathname) ? 'active' : undefined}
          aria-current={/^\/(?:mi-viaje|recorridos)(?:\/|$)/.test(pathname) ? 'page' : undefined}
        >
          <span aria-hidden="true" className="biin-icon notranslate" translate="no">
            event_note
          </span>
          <span>Mi viaje</span>
        </Link>

        </>}
        <NavLink to={esVistaPreviaPerfil ? '/vista-previa/perfil' : '/perfil'}>
          <span aria-hidden="true" className="biin-icon notranslate" translate="no">
            person
          </span>
          <span>Perfil</span>
        </NavLink>

        {tieneRol('administrador') && (
          <NavLink to="/admin">
            <span aria-hidden="true" className="biin-icon notranslate" translate="no">
              admin_panel_settings
            </span>
            <span>Admin</span>
          </NavLink>
        )}
      </nav>

      <dialog
        ref={menu}
        className="biin-menu"
        aria-label="Menú BIIN"
        onClick={e => {
          if (e.target === e.currentTarget) cerrarMenu()
        }}
      >
        <div className="biin-menu-top">
          <LogoBiin tamaño="compacto" />

          <button
            className="biin-icon-button"
            onClick={cerrarMenu}
            aria-label="Cerrar menú"
          >
            <span aria-hidden="true" className="biin-icon notranslate" translate="no">
              close
            </span>
          </button>
        </div>

        <p className="biin-menu-saludo">
          {usuario
            ? `Hola, ${usuario.nombre}`
            : 'Tu guía para viajar por Yucatán'}
        </p>

        <nav aria-label="Menú lateral" onClick={cerrarMenu}>
          {esOperador && <><Link to="/cupo">Mi operación</Link><Link to="/explorar">Explorar plataforma pública</Link></>}
          {esNegocio ? <><Link to="/mi-negocio">Mi negocio</Link><Link to="/explorar">Explorar plataforma pública</Link></> : !esOperador && <>
          <Link to="/">Inicio / mapa</Link>
          <Link to="/rutas">Explorar rutas</Link>
          <Link to="/explorar">Explorar Yucatán</Link>
          <Link to="/recorridos">Recorridos sugeridos</Link>
          <Link to="/mi-viaje">Mi viaje</Link>
          </>}
          <Link to="/perfil">Mi perfil</Link>
          <Link to="/asistente">Asistente BIIN</Link>

          {tieneRol('operador') && (
            <Link to="/cupo">Salidas y llegadas</Link>
          )}

          {tieneRol('administrador') && (
            <Link to="/admin">Administración</Link>
          )}
        </nav>

        <SelectorIdioma variante="configuracion" />

        {puedeInstalar && (
          <button
            type="button"
            className="biin-menu-instalar"
            disabled={instalando}
            onClick={() => {
              void instalar().finally(cerrarMenu)
            }}
          >
            {instalando ? 'Instalando…' : 'Instalar app BIIN'}
          </button>
        )}

        {mostrarGuiaIos && (
          <p className="biin-menu-ios-pwa">
            En iPhone o iPad: toca <strong>Compartir</strong> y elige{' '}
            <strong>Agregar a pantalla de inicio</strong> para abrir BIIN sin conexión.
          </p>
        )}

        {usuario ? (
          <button
            className="biin-menu-sesion"
            onClick={() => {
              cerrarSesion()
              cerrarMenu()
              navegar('/login', { replace: true, state: null })
            }}
          >
            Cerrar sesión
          </button>
        ) : (
          <>
            <Link
              className="biin-menu-sesion"
              to="/login"
              onClick={cerrarMenu}
            >
              Iniciar sesión
            </Link>
            <p className="biin-menu-operacion">
              ¿Eres checador, administrador o negocio afiliado?{' '}
              <Link to="/login" onClick={cerrarMenu}>
                Acceso al panel
              </Link>
            </p>
          </>
        )}
      </dialog>
    </div>
  )
}
