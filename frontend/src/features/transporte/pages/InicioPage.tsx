import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import MapaInicio from '../components/MapaInicio'

import EstadoConsulta from '../../../components/ui/EstadoConsulta'
import LogoBiin from '../../../components/ui/LogoBiin'
import { useCatalogoRutasApi } from '../hooks/useCatalogoRutasApi'
import { fechaHora, moneda } from '../../../utils/formatoDatos'

export default function InicioPage() {
  const contexto = useOutletContext<{
    abrirMenu: () => void
  }>()
  const { usuario, cargando, tieneRol } = useAuth()

  const destinoAcceso = cargando
    ? '/perfil'
    : !usuario
      ? '/login'
      : tieneRol('administrador')
        ? '/admin'
        : tieneRol('operador')
          ? '/cupo'
          : tieneRol('colaborador')
            ? '/mi-negocio'
            : '/perfil'
  const etiquetaAcceso = cargando
    ? '…'
    : !usuario
      ? 'Entrar'
      : tieneRol('administrador')
        ? 'Admin'
        : tieneRol('operador')
          ? 'Cupo'
          : tieneRol('colaborador')
            ? 'Mi negocio'
            : usuario.nombre.split(' ')[0]

  const navegar = useNavigate()

  const [busqueda, setBusqueda] = useState('')
  const [busquedaDiferida, setBusquedaDiferida] = useState('')
  const [filtro, setFiltro] = useState<
    'todas' | 'directos' | 'cenotes'
  >('todas')

  useEffect(() => {
    const limpio = busqueda.trim()
    if (!limpio) {
      const t = window.setTimeout(() => setBusquedaDiferida(''), 0)
      return () => window.clearTimeout(t)
    }
    const timer = window.setTimeout(() => setBusquedaDiferida(limpio), 280)
    return () => window.clearTimeout(timer)
  }, [busqueda])

  const consulta = useCatalogoRutasApi(busquedaDiferida, filtro)
  const lista = (consulta.datos ?? []).map(r => ({ id: r.idRuta, nombre: r.destino, descripcion: r.titulo, tiempo: r.proximaSalida ? `Salida: ${fechaHora(r.proximaSalida)}` : 'Salida sin confirmar', precio: moneda(r.tarifaAproximada), icono: 'directions_bus' }))

  function buscar(evento: FormEvent) {
    evento.preventDefault()

    navegar(
      `/rutas${
        busqueda.trim()
          ? `?q=${encodeURIComponent(busqueda.trim())}`
          : ''
      }`,
    )
  }

  return (
    <section className="inicio-pagina">
      <div className="inicio-mapa" role="region" aria-label="Mapa de Inicio">
        <MapaInicio />

        <form
          className="inicio-buscador"
          onSubmit={buscar}
        >
          <button
            className="biin-icon-button"
            type="button"
            onClick={contexto?.abrirMenu}
            aria-label="Abrir menú"
          >
            <span aria-hidden="true" className="biin-icon">
              menu
            </span>
          </button>

          <label className="inicio-busqueda">
            <span aria-hidden="true" className="biin-icon">
              search
            </span>

            <input
              aria-label="Buscar rutas o destinos"
              placeholder="Buscar rutas o destinos"
              value={busqueda}
              onChange={evento =>
                setBusqueda(evento.target.value)
              }
            />

            <button
              className="inicio-marca-badge"
              type="submit"
              aria-label="Buscar destino"
            >
              <LogoBiin />
            </button>
          </label>

          <Link className="inicio-acceso-btn" to={destinoAcceso}>
            {etiquetaAcceso}
          </Link>
        </form>

      </div>

      <aside className="inicio-panel">
        <div className="inicio-tirador" />

        <h1>{tieneRol('colaborador') ? 'Tu negocio en BIIN' : '¿A dónde viajaremos hoy?'}</h1>
        <p>
          {tieneRol('colaborador') ? 'Gestiona tu ficha, precios, productos y apertura del día.' : 'Explora las rutas y encuentra tu próxima parada'}
        </p>

        <div className="inicio-acciones">
          <Link
            to={tieneRol('colaborador') ? '/mi-negocio' : '/rutas'}
            className="inicio-accion-principal"
          >
            <span aria-hidden="true" className="biin-icon">
              alt_route
            </span>
            {tieneRol('colaborador') ? 'Mi negocio' : 'Rutas'}
          </Link>

          <Link
            to={tieneRol('colaborador') ? '/explorar' : '/recorridos'}
            className="inicio-accion-secundaria"
          >
            <span aria-hidden="true" className="biin-icon">
              calendar_month
            </span>
            {tieneRol('colaborador') ? 'Explorar' : 'Itinerario'}
          </Link>
        </div>
      </aside>

      <section className="inicio-rutas">
        <div className="inicio-rutas-titulo">
          <h2>Rutas publicadas</h2>
          <Link to="/rutas">Ver todas</Link>
        </div>

        <p>
          Elige un destino para consultar su recorrido y
          planear tu viaje.
        </p>

        <div
          className="inicio-filtros"
          aria-label="Filtrar rutas"
        >
          {(['todas', 'directos', 'cenotes'] as const).map(
            opcion => (
              <button
                key={opcion}
                className={
                  filtro === opcion ? 'activo' : ''
                }
                aria-pressed={filtro === opcion}
                onClick={() => setFiltro(opcion)}
              >
                {opcion === 'todas'
                  ? 'Todas'
                  : opcion === 'directos'
                    ? 'Sin paradas intermedias'
                    : 'Cenotes'}
              </button>
            ),
          )}
        </div>

        <p className="inicio-datos-aviso">
          Información publicada. Confirma horarios y tarifas antes de viajar.
        </p>

        <EstadoConsulta consulta={consulta} />
        <div className="inicio-lista-rutas">
          {lista.map(destino => (
            <Link
              key={destino.id}
              to={`/rutas/${destino.id}`}
              aria-label={`Ver ruta a ${destino.nombre}`}
              className="inicio-ruta-card"
            >
              <span className="inicio-ruta-icono">
                <span
                  aria-hidden="true"
                  className="biin-icon"
                >
                  {destino.icono}
                </span>
              </span>

              <span className="inicio-ruta-info">
                <strong>{destino.nombre}</strong>
                <small>{destino.descripcion}</small>

                <span className="inicio-ruta-meta">
                  ◷ {destino.tiempo}
                  <b>Desde {destino.precio}</b>
                </span>
              </span>

              <span
                aria-hidden="true"
                className="biin-icon inicio-ruta-ver"
              >
                chevron_right
              </span>
            </Link>
          ))}
        </div>

        {consulta.datos?.length === 0 && (
          <p className="inicio-sin-rutas" role="status">
            No hay rutas para esta búsqueda y filtro.
          </p>
        )}
      </section>
    </section>
  )
}
