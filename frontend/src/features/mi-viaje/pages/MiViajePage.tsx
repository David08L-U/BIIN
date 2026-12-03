import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import EliminarCopia from '../../../offline/EliminarCopia'
import { finalizarLimpieza, listarLimpiezasPendientes, marcarLimpiezaPendiente } from '../../../offline/limpiezaItinerarios'
import { useEstadoConexion } from '../../../offline/useEstadoConexion'
import EstadoConsulta from '../../../components/ui/EstadoConsulta'
import {
  formatearFechaActualizacionOffline,
  listarItinerariosOffline,
  listarRutasOffline,
  eliminarRutaOffline,
  listarRecorridosOffline,
  eliminarRecorridoOffline,
  eliminarItinerarioOffline,
  observarCopiasOffline,
  type RegistroOffline,
} from '../../../offline'
import { ApiError } from '../../../services/api'
import { itinerariosApi, type ItinerarioDetalleDto, type ItinerarioResumenDto } from '../api'
import { favoritosApi, rutaDeFavorito, type FavoritoDto, type TipoRecursoFavorito } from '../favoritosApi'
import { resumirDescripcionPublicada } from '../../../utils/descripcionPublicada'
import { fechaHora } from '../../../utils/formatoDatos'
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

interface ListaViajesResultado {
  items: ItinerarioResumenDto[]
  desdeOffline: boolean
}

async function listarItinerariosConRespaldoOffline(signal: AbortSignal): Promise<ListaViajesResultado> {
  try {
    const items = await itinerariosApi.listar(signal)
    return { items, desdeOffline: false }
  } catch (error) {
    if (error instanceof ApiError && error.estado === 0) return { items: [], desdeOffline: true }
    throw error
  }
}

export default function MiViajePage() {
  const { usuario } = useAuth()
  if (!usuario) return null
  return <MisViajes key={usuario.idUsuario} idUsuario={usuario.idUsuario} nombre={usuario.nombre} />
}

function MisViajes({ idUsuario, nombre }: { idUsuario: number; nombre: string }) {
  const consulta = useConsultaApi(`mis-viajes:${idUsuario}`, signal => listarItinerariosConRespaldoOffline(signal))
  const [filtroFavoritos, setFiltroFavoritos] = useState<TipoRecursoFavorito | ''>('')
  const [rutasOffline, setRutasOffline] = useState<RegistroOffline[]>([])
  const [recorridosOffline, setRecorridosOffline] = useState<RegistroOffline[]>([])
  const [copias, setCopias] = useState<RegistroOffline<ItinerarioDetalleDto>[]>([])
  const [eliminados, setEliminados] = useState<number[]>([])
  const [limpiezaPendiente, setLimpiezaPendiente] = useState(() => listarLimpiezasPendientes(idUsuario))
  const [avisoCopia, setAvisoCopia] = useState('')
  const consultaFavoritos = useConsultaApi(
    `mis-favoritos:${idUsuario}:${filtroFavoritos}`,
    signal => favoritosApi.listar(filtroFavoritos || undefined, signal),
  )

  useEffect(() => {
    let cancelado = false
    const actualizar = () => void Promise.all([listarRutasOffline(), listarItinerariosOffline<ItinerarioDetalleDto>(idUsuario), listarRecorridosOffline()]).then(([rutas, itinerarios, recorridos]) => {
      if (!cancelado) { setRutasOffline(rutas); setCopias(itinerarios); setRecorridosOffline(recorridos) }
    })
    actualizar()
    const dejar = observarCopiasOffline(actualizar)
    return () => {
      cancelado = true
      dejar()
    }
  }, [idUsuario])

  const viajes = (consulta.datos?.items ?? []).filter(item => !eliminados.includes(item.idItinerario))
  const copiasDisponibles = copias.filter(copia => !eliminados.includes(copia.id))
  function confirmarEliminacion(id: number, falloLocal: boolean) {
    setEliminados(actuales => [...actuales, id])
    if (falloLocal) setLimpiezaPendiente(actuales => [...actuales, id])
    else setAvisoCopia('Itinerario eliminado de tu cuenta.')
    consulta.reintentar()
  }

  return <section className="plan plan-mis-viajes"><header className="mis-viajes-cabecera"><div><h1>Mis itinerarios</h1><p>Guardados en la cuenta de {nombre}.</p></div><Link className="plan-primario" to="/recorridos">Preparar otro itinerario</Link></header><EstadoConsulta consulta={consulta} />
    {consulta.datos?.desdeOffline && (
      <div className="offline-copia-aviso" role="status">
        <strong>Mostrando itinerarios guardados sin conexión</strong>
        Solo se muestran los itinerarios descargados previamente en este dispositivo.
      </div>
    )}
    {consulta.datos && !consulta.datos.desdeOffline && viajes.length === 0 && <p role="status">Todavía no tienes itinerarios guardados en tu cuenta.</p>}
    {viajes.length > 0 && <ul className="lista-viajes-api">{viajes.map(item => <li key={item.idItinerario} className="plan-tarjeta">
      <h2>{item.nombre}</h2>
      <p className="viaje-fechas"><span className="viaje-fechas-originales">{item.inicio} → {item.fin} · {item.totalActividades} actividades</span><span className="viaje-fechas-escritorio"><time dateTime={item.inicio}>{fechaViaje(item.inicio)}</time> → <time dateTime={item.fin}>{fechaViaje(item.fin)}</time><span className="viaje-actividades">{item.totalActividades} actividades</span></span></p>
      <p className="viaje-creado">
        Creado: <time dateTime={item.fechaCreacion}>{fechaHora(item.fechaCreacion)}</time>
      </p>
      <div className="viaje-acciones"><Link className="viaje-abrir" to={`/mi-viaje/${item.idItinerario}`}>Abrir y editar itinerario</Link><EliminarItinerario item={item} idUsuario={idUsuario} alEliminar={confirmarEliminacion} /></div>
    </li>)}</ul>}
    <p className="plan-nota">Los planes guardados en este dispositivo pueden consultarse sin conexión desde esta pantalla.</p>

    {avisoCopia && <p role="status">{avisoCopia}</p>}
    {limpiezaPendiente.map(id => <div key={id} role="alert">
      <p>El itinerario se eliminó de la cuenta, pero falló la limpieza de su copia local.</p>
      <EliminarCopia etiqueta="Reintentar limpieza local" eliminar={() => eliminarItinerarioOffline(idUsuario, id)} alEliminar={() => {
        finalizarLimpieza(idUsuario, id)
        setLimpiezaPendiente(actuales => actuales.filter(item => item !== id))
        setAvisoCopia('Copia eliminada de este dispositivo.')
      }} />
    </div>)}
    {consulta.datos?.desdeOffline && copiasDisponibles.length === 0 && <p role="status">No quedan itinerarios descargados en este dispositivo.</p>}
    {copiasDisponibles.length > 0 && <section className="favoritos-seccion">
      <h2>Itinerarios descargados ({copiasDisponibles.length})</h2>
      <ul className="lista-viajes-api">{copiasDisponibles.map(copia => <li key={copia.id} className="plan-tarjeta">
        <h3>{copia.titulo}</h3>
        <p>Guardada el {formatearFechaActualizacionOffline(copia.guardadoEn)}</p>
        <Link to={`/mi-viaje/${copia.id}`}>Abrir copia</Link>
        <EliminarCopia eliminar={() => eliminarItinerarioOffline(idUsuario, copia.id)} alEliminar={() => setAvisoCopia('Copia eliminada de este dispositivo.')} />
      </li>)}</ul>
    </section>}
    {recorridosOffline.length > 0 && <section className="favoritos-seccion">
      <h2>Recorridos descargados ({recorridosOffline.length})</h2>
      <ul className="lista-viajes-api">{recorridosOffline.map(copia => <li key={copia.id} className="plan-tarjeta">
        <h3>{copia.titulo}</h3><Link to={`/recorridos/${copia.id}/itinerario`}>Abrir recorrido</Link>
        <EliminarCopia eliminar={() => eliminarRecorridoOffline(copia.id)} alEliminar={() => setAvisoCopia('Copia eliminada de este dispositivo.')} />
      </li>)}</ul>
    </section>}
    {rutasOffline.length > 0 && (
      <section className="favoritos-seccion" aria-labelledby="rutas-offline-titulo">
        <h2 id="rutas-offline-titulo">Rutas guardadas sin conexión ({rutasOffline.length})</h2>
        <ul className="lista-viajes-api">
          {rutasOffline.map((ruta) => (
            <li key={ruta.id} className="plan-tarjeta">
              <h3>{ruta.titulo}</h3>
              <p className="viaje-creado">
                Guardada el {formatearFechaActualizacionOffline(ruta.guardadoEn)} · Actualizada el{' '}
                {formatearFechaActualizacionOffline(ruta.actualizadoEn)}
              </p>
              <div className="viaje-acciones">
                <Link className="viaje-abrir" to={`/rutas/${ruta.id}`}>Abrir ruta</Link>
                <EliminarCopia eliminar={() => eliminarRutaOffline(ruta.id)} alEliminar={() => setAvisoCopia('Copia eliminada de este dispositivo.')} />
              </div>
            </li>
          ))}
        </ul>
      </section>
    )}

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
            {fav.descripcion && <p>{resumirDescripcionPublicada(fav.descripcion)}</p>}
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
  const bloqueo = useRef(false)
  async function quitar() {
    if (bloqueo.current) return
    bloqueo.current = true; setOcupado(true); setError('')
    try { await favoritosApi.quitar(item.idRecurso); actualizar() }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo quitar de favoritos.') }
    finally { bloqueo.current = false; setOcupado(false) }
  }
  return <div className="viaje-eliminar"><button type="button" disabled={ocupado} aria-label={`Quitar ${item.titulo} de favoritos`} onClick={() => void quitar()}>{ocupado ? 'Quitando…' : 'Quitar'}</button>{error && <p role="alert">{error}</p>}</div>
}

function EliminarItinerario({ item, idUsuario, alEliminar }: { item: ItinerarioResumenDto; idUsuario: number; alEliminar: (id: number, falloLocal: boolean) => void }) {
  const { sinConexion } = useEstadoConexion()
  const [confirmar, setConfirmar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const bloqueo = useRef(false)
  async function eliminar() {
    if (bloqueo.current || sinConexion) return
    bloqueo.current = true; setOcupado(true); setError('')
    try {
      await itinerariosApi.eliminar(item.idItinerario)
      marcarLimpiezaPendiente(idUsuario, item.idItinerario)
      const falloLocal = await eliminarItinerarioOffline(idUsuario, item.idItinerario).then(() => false, () => true)
      if (!falloLocal) finalizarLimpieza(idUsuario, item.idItinerario)
      alEliminar(item.idItinerario, falloLocal)
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo eliminar.') }
    finally { bloqueo.current = false; setOcupado(false) }
  }
  return <div className="viaje-eliminar"><button type="button" onClick={() => setConfirmar(true)}>Eliminar itinerario</button>{confirmar && <div role="group" aria-label={`Eliminar ${item.nombre}`}><p>¿Eliminar el itinerario «{item.nombre}» de tu cuenta?</p><button type="button" disabled={ocupado} onClick={() => setConfirmar(false)}>Cancelar</button><button type="button" disabled={ocupado || sinConexion} onClick={() => void eliminar()}>{ocupado ? 'Eliminando…' : 'Confirmar eliminación'}</button></div>}{confirmar && sinConexion && <p role="status">Necesitas conexión para eliminar el itinerario de tu cuenta.</p>}{error && <p role="alert">{error}</p>}</div>
}
