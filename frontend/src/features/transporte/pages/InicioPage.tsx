import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router'
import MapaInicio from '../components/MapaInicio'

// Datos de destinos del prototipo BIIN
const destinos = [
  {
    id: 'izamal',
    nombre: 'Izamal',
    descripcion: 'Ciudad de las Tres Culturas',
    tiempo: '1 h 15 min',
    precio: '$50',
    icono: 'temple_buddhist',
    directo: true,
    cenotes: false,
  },
  {
    id: 'valladolid',
    nombre: 'Valladolid',
    descripcion: 'Centro histórico y cenotes',
    tiempo: '2 h 10 min',
    precio: '$120',
    icono: 'church',
    directo: true,
    cenotes: true,
  },
  {
    id: 'tekit',
    nombre: 'Tekit',
    descripcion: 'Capital de la Guayabera',
    tiempo: '1 h 05 min',
    precio: '$45',
    icono: 'checkroom',
    directo: true,
    cenotes: false,
  },
  {
    id: 'homun',
    nombre: 'Homún',
    descripcion: 'Ruta de cenotes',
    tiempo: '55 min',
    precio: '$38',
    icono: 'water_drop',
    directo: false,
    cenotes: true,
  },
  {
    id: 'ticul',
    nombre: 'Ticul',
    descripcion: 'La Perla del Sur',
    tiempo: '1 h 30 min',
    precio: '$60',
    icono: 'museum',
    directo: true,
    cenotes: false,
  },
]

const categorias = [
  { titulo: 'Cenotes', detalle: 'Homún y alrededores', icono: 'water_drop', destino: '/rutas?tipo=cenotes' },
  { titulo: 'Pueblos y cultura', detalle: 'Izamal, Valladolid, Tekit', icono: 'temple_buddhist', destino: '/rutas?q=Izamal' },
  { titulo: 'Gastronomía', detalle: 'Cocina local y mercados', icono: 'restaurant', destino: '/explorar' },
  { titulo: 'Hospedaje', detalle: 'Hoteles y posadas', icono: 'hotel', destino: '/explorar' },
  { titulo: 'Todas las rutas', detalle: 'Horarios y tarifas', icono: 'directions_bus', destino: '/rutas' },
]

const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

export default function InicioPage() {
  const { abrirMenu, usuario } = useOutletContext<{
    abrirMenu: () => void
    usuario?: { nombre: string } | null
  }>()

  const navegar = useNavigate()

  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState<'todas' | 'directos' | 'cenotes'>('todas')

  const lista = destinos.filter(
    destino =>
      normalizar(
        `${destino.nombre} ${destino.descripcion}`,
      ).includes(normalizar(busqueda)) &&
      (filtro !== 'directos' || destino.directo) &&
      (filtro !== 'cenotes' || destino.cenotes),
  )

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
    <section className="pagina pagina-inicio">
      <div className="biin-acceso inicio-acceso" role="region" aria-label="Página de inicio">
        <div className="inicio-escritorio">
          <section className="inicio-hero" aria-labelledby="inicio-titulo-escritorio">
            <p className="inicio-eyebrow">BIIN · RUTAS Y TRANSPORTE PÚBLICO EN YUCATÁN</p>
            <h1 id="inicio-titulo-escritorio">¿A dónde quieres ir?</h1>
            <p className="inicio-descripcion">
              Consulta combis, horarios publicados y destinos de Yucatán sin necesidad de auto.
            </p>
            <form className="inicio-busqueda-escritorio" onSubmit={buscar}>
              <label>
                <span>Origen</span>
                <input aria-label="Origen" value="Mérida (Centro, San Juan...)" readOnly />
              </label>
              <label>
                <span>Destino</span>
                <input
                  aria-label="Destino"
                  placeholder="Homún, Izamal, Valladolid, Tekit..."
                  value={busqueda}
                  onChange={evento => setBusqueda(evento.target.value)}
                />
              </label>
              <button type="submit">
                <span aria-hidden="true" className="biin-icon">search</span>
                Buscar rutas
              </button>
            </form>
          </section>

          <nav className="inicio-categorias" aria-label="Explorar por categoría">
            {categorias.map(categoria => (
              <Link key={categoria.titulo} to={categoria.destino}>
                <span aria-hidden="true" className="biin-icon">{categoria.icono}</span>
                <strong>{categoria.titulo}</strong>
                <small>{categoria.detalle}</small>
              </Link>
            ))}
          </nav>
        </div>

        <div className="biin-shell inicio-mapa-movil">
          <MapaInicio />

          <form className="biin-buscador" onSubmit={buscar}>
            <button
              className="biin-icon-button"
              type="button"
              onClick={abrirMenu}
              aria-label="Abrir menú"
            >
              <span aria-hidden="true" className="biin-icon">
                menu
              </span>
            </button>

            <div className="biin-busqueda">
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
                className="boton boton--primario"
                type="submit"
                aria-label="Buscar destino"
              >
                <span aria-hidden="true" className="biin-icon">arrow_forward</span>
              </button>
            </div>
            <Link className="inicio-entrar" to={usuario ? '/perfil' : '/login'}>
              {usuario ? 'Mi cuenta' : 'Entrar'}
            </Link>
          </form>
        </div>

        <aside className="inicio-acciones-movil">
          <div className="tarjeta" aria-label="Panel de acciones">
            <h1>¿A dónde viajaremos hoy?</h1>
            <p>
              Explora las rutas y encuentra tu próxima parada
            </p>

            <div className="biin-acciones">
              <Link
                to="/rutas"
                className="boton boton--secundario"
              >
                <span aria-hidden="true" className="biin-icon">
                  alt_route
                </span>
                Rutas
              </Link>

              <Link
                to="/recorridos"
                className="boton boton--secundario"
              >
                <span aria-hidden="true" className="biin-icon">
                  calendar_month
                </span>
                Itinerario
              </Link>
            </div>
          </div>
        </aside>

        <section className="grid-catalogo grid-inicio" aria-label="Rutas disponibles">
          <div className="biin-rutas-titulo">
            <h2>
              <span className="inicio-titulo-movil">Rutas publicadas</span>
              <span className="inicio-titulo-escritorio">Recomendados para tu viaje en Yucatán</span>
            </h2>
            <Link to="/rutas">Ver todas</Link>
          </div>

          <p>
            Elige un destino y confirma horarios y tarifas antes de abordar.
          </p>

          <div className="biin-filtros" aria-label="Filtrar rutas">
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
                      ? 'Directos'
                      : 'Cenotes'}
                </button>
              ),
            )}
          </div>

          <p className="estado">
            Tarifas y tiempos del prototipo, pendientes de
            validar.
          </p>

          <div className="melanie-lista-rutas">
            {lista.map(destino => (
              <Link
                key={destino.id}
                to={`/rutas?destino=${destino.id}`}
                aria-label={`Ver ruta a ${destino.nombre}`}
                className="tarjeta tarjeta-catalogo"
              >
                <span className="biin-icono-ruta">
                  <span
                    aria-hidden="true"
                    className="biin-icon"
                  >
                    {destino.icono}
                  </span>
                </span>

                <span className="biin-ruta-info">
                  <strong>{destino.nombre}</strong>
                  <small>{destino.descripcion}</small>

                  <span className="biin-ruta-meta">
                    ◷ {destino.tiempo}
                    <b>Desde {destino.precio}</b>
                  </span>
                </span>

                <span
                  aria-hidden="true"
                  className="biin-icon ruta-ver"
                >
                  chevron_right
                </span>
              </Link>
            ))}
          </div>

          {!lista.length && (
            <p className="mensaje-error" role="status">
              No hay rutas para esta búsqueda y filtro.
            </p>
          )}
        </section>
      </div>
    </section>
  )
}