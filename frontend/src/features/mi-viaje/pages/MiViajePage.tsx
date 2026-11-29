import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import EstadoConsulta from '../../../components/ui/EstadoConsulta'
import { itinerariosApi, type ItinerarioResumenDto } from '../api'
import { favoritosApi, rutaDeFavorito, type FavoritoDto, type TipoRecursoFavorito } from '../favoritosApi'
import { fechaHora, moneda } from '../../../utils/formatoDatos'
import '../../../styles/planificador.css'

/** Presentación de fechas de calendario sin desplazarlas por la zona horaria. */
function fechaViaje(valor: string) {
  return new Date(`${valor}T12:00:00Z`).toLocaleDateString('es-MX', { dateStyle: 'long', timeZone: 'UTC' })
}

const ETIQUETAS_TIPO: Record<TipoRecursoFavorito, string> = {
  ruta: 'Ruta',
  lugar: 'Lugar',
  negocio: 'Gastronomía',
  evento: 'Evento',
}

export default function MiViajePage() {
  const { usuario } = useAuth()
  if (!usuario) return null
  return <MisViajes key={usuario.idUsuario} idUsuario={usuario.idUsuario} nombre={usuario.nombre} />
}

function MisViajes({ idUsuario, nombre }: { idUsuario: number; nombre: string }) {
  const consulta = useConsultaApi(`mis-viajes:${idUsuario}`, signal => itinerariosApi.listar(signal))
  const [filtroFavoritos, setFiltroFavoritos] = useState<TipoRecursoFavorito | ''>('')
  const consultaFavoritos = useConsultaApi(
    `mis-favoritos:${idUsuario}:${filtroFavoritos}`,
    signal => favoritosApi.listar(filtroFavoritos || undefined, signal),
  )

  return <section className="plan plan-mis-viajes"><h1>Mis itinerarios</h1><p>Guardados en la cuenta de {nombre}.</p><EstadoConsulta consulta={consulta} />
    {consulta.datos?.length === 0 && <p role="status">Todavía no tienes itinerarios guardados en tu cuenta.</p>}
    <ul className="lista-viajes-api">{consulta.datos?.map(item => <li key={item.idItinerario} className="plan-tarjeta">
      <h2>{item.nombre}</h2>
      <p className="viaje-fechas"><span className="viaje-fechas-originales">{item.inicio} → {item.fin} · {item.totalActividades} actividades</span><span className="viaje-fechas-escritorio"><time dateTime={item.inicio}>{fechaViaje(item.inicio)}</time> → <time dateTime={item.fin}>{fechaViaje(item.fin)}</time><span className="viaje-actividades">{item.totalActividades} actividades</span></span></p>
      <p className="viaje-presupuesto">Presupuesto: {moneda(item.presupuestoEstimado)}</p>
      <p className="viaje-creado">Creado: <time dateTime={item.fechaCreacion}>{fechaHora(item.fechaCreacion)}</time></p>
      <div className="viaje-acciones"><Link className="viaje-abrir" to={`/mi-viaje/${item.idItinerario}`}>Abrir y editar itinerario</Link><EliminarItinerario item={item} actualizar={consulta.reintentar} /></div>
    </li>)}</ul>
    <Link className="plan-primario" to="/recorridos">Preparar otro itinerario</Link><p className="plan-nota">Los planes antiguos guardados únicamente en este navegador no se han eliminado. Esta lista muestra los itinerarios del servidor.</p>

    <section id="favoritos" className="favoritos-seccion" aria-labelledby="mis-favoritos-titulo">
      <h2 id="mis-favoritos-titulo">Mis favoritos</h2>
      <p>Rutas, lugares, negocios y eventos guardados en tu cuenta de BIIN.</p>
      <div className="favoritos-filtros" role="group" aria-label="Filtrar favoritos por tipo">
        {([['', 'Todos'], ['ruta', 'Rutas'], ['lugar', 'Lugares'], ['negocio', 'Gastronomía'], ['evento', 'Eventos']] as const).map(([valor, etiqueta]) => (
          <button
            key={valor || 'todos'}
            type="button"
            className={filtroFavoritos === valor ? 'activo' : ''}
            aria-pressed={filtroFavoritos === valor}
            onClick={() => setFiltroFavoritos(valor)}
          >
            {etiqueta}
          </button>
        ))}
      </div>
      <EstadoConsulta consulta={consultaFavoritos} />
      {consultaFavoritos.datos?.length === 0 && <p role="status">Todavía no tienes favoritos guardados en esta categoría.</p>}
      <ul className="lista-viajes-api">
        {consultaFavoritos.datos?.map(fav => (
          <li key={fav.idRecurso} className="plan-tarjeta favorito-item">
            <p className="explorar-meta">{ETIQUETAS_TIPO[fav.tipo]}{fav.localidad ? ` · ${fav.localidad}` : ''}</p>
            <h3>{fav.titulo}</h3>
            {fav.descripcion && <p>{fav.descripcion}</p>}
            {!fav.disponible && fav.aviso && <p className="favorito-no-disponible" role="status">{fav.aviso}</p>}
            <p className="viaje-creado">Guardado: <time dateTime={fav.fechaGuardado}>{fechaHora(fav.fechaGuardado)}</time></p>
            <div className="viaje-acciones">
              <Link className="viaje-abrir" to={rutaDeFavorito(fav)}>Ver {fav.titulo}</Link>
              <QuitarFavorito item={fav} actualizar={consultaFavoritos.reintentar} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  </section>
}

function QuitarFavorito({ item, actualizar }: { item: FavoritoDto; actualizar: () => void }) {
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  async function quitar() {
    if (ocupado) return
    setOcupado(true); setError('')
    try { await favoritosApi.quitar(item.idRecurso); actualizar() }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo quitar de favoritos.') }
    finally { setOcupado(false) }
  }
  return <div className="viaje-eliminar"><button type="button" disabled={ocupado} onClick={() => void quitar()}>{ocupado ? 'Quitando…' : `Quitar ${item.titulo} de favoritos`}</button>{error && <p role="alert">{error}</p>}</div>
}

function EliminarItinerario({ item, actualizar }: { item: ItinerarioResumenDto; actualizar: () => void }) {
  const [confirmar, setConfirmar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [incierto, setIncierto] = useState(false)
  const bloqueo = useRef(false)
  async function eliminar() {
    if (bloqueo.current) return
    bloqueo.current = true; setOcupado(true); setError('')
    try { await itinerariosApi.eliminar(item.idItinerario); actualizar() }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo eliminar.'); setIncierto(true) }
    finally { bloqueo.current = false; setOcupado(false) }
  }
  return <div className="viaje-eliminar"><button type="button" onClick={() => setConfirmar(true)}>Eliminar itinerario</button>{confirmar && <div role="group" aria-label={`Eliminar ${item.nombre}`}><p>¿Eliminar el itinerario «{item.nombre}» de tu cuenta?</p><button type="button" disabled={ocupado} onClick={() => setConfirmar(false)}>Cancelar</button><button type="button" disabled={ocupado || incierto} onClick={() => void eliminar()}>{ocupado ? 'Eliminando…' : 'Confirmar eliminación'}</button></div>}{error && <p role="alert">{error} <button type="button" onClick={actualizar}>Recargar lista</button></p>}</div>
}
