import Volver from '../../../components/ui/Volver'
import { Link, useLocation } from 'react-router'
import FotografiaPublicada from '../../../components/ui/FotografiaPublicada'
import CreditosFotografia from '../../../components/ui/CreditosFotografia'
import { separarDescripcionPublicada } from '../../../utils/descripcionPublicada'
import MapaRecorrido from '../../../maps/MapaRecorrido'
import { BotonGuardarOffline, formatearFechaActualizacionOffline } from '../../../offline'
import { fechaHora, moneda } from '../../../utils/formatoDatos'
import type { RutaDetalle } from '../types'
import { ordenarParadas, tarifaCompleta } from '../datosRuta'
import type { OrigenOfflineInfo } from '../hooks/useDetalleRutaApi'
import { useFavoritoRuta } from '../hooks/useFavoritoRuta'
import HorariosRuta from './HorariosRuta'
import TarifasRuta from './TarifasRuta'
import SalidasRuta from './SalidasRuta'
import FotoDestino from '../../recorridos/components/FotoDestino'
import RecorridosDestino from '../../recorridos/components/RecorridosDestino'
import '../../../styles/destino.css'

/** Una sola composición para cualquier ruta publicada; sin variantes por pueblo. RF03 / CU-03 / RF11. */
export default function DetalleRutaPublicada({
  ruta,
  origenOffline = null,
}: {
  ruta: RutaDetalle
  origenOffline?: OrigenOfflineInfo | null
}) {
  const ubicacion = useLocation()
  const paradas = ordenarParadas(ruta)
  const destino = paradas.at(-1)
  const origen = paradas.find(p => p.permiteAbordar)
  const foto = [...ruta.fotografias].sort((a, b) => a.orden - b.orden)[0]
  const descripcion = separarDescripcionPublicada(ruta.descripcion)
  const { favorito, ocupado, requiereSesion, alternarFavorito, aviso } = useFavoritoRuta(ruta.idRuta)
  const desde = `${ubicacion.pathname}${ubicacion.search}${ubicacion.hash}`
  return <article className="destino-detalle" aria-labelledby="destino-titulo">
    <header className="destino-barra"><Volver to="/rutas" nombre="Volver al catálogo de rutas" />
      <span className="destino-estado-salida">{ruta.codigo}</span>
      <button type="button" className="destino-boton-icono destino-favorito" aria-label={favorito ? 'Quitar ruta de favoritos' : 'Guardar ruta en favoritos'} aria-pressed={favorito} disabled={ocupado} onClick={() => void alternarFavorito()}><span className="biin-icon" aria-hidden="true">{favorito ? 'favorite' : 'favorite_border'}</span></button>
    </header>
    {aviso && (
      <p className="destino-nota-favorito" role="status">
        {aviso}
        {requiereSesion && <> <Link to="/login" state={{ desde }}>Iniciar sesión</Link></>}
      </p>
    )}
    {origenOffline && (
      <div className="offline-copia-aviso" role="status">
        <strong>Mostrando copia guardada sin conexión</strong>
        Guardada el {formatearFechaActualizacionOffline(origenOffline.guardadoEn)} · Datos actualizados el{' '}
        {formatearFechaActualizacionOffline(origenOffline.actualizadoEn)}. El cupo en vivo no está disponible sin internet.
      </div>
    )}
    <div className="destino-presentacion"><h1 id="destino-titulo">{ruta.titulo}</h1><p>{descripcion.texto || 'Sin descripción publicada.'}</p></div>
    <div className="destino-metricas">
      <section className="destino-tarjeta destino-metrica destino-metrica-precio"><h2>Tarifa del recorrido completo</h2><p className="destino-valor"><strong>{moneda(tarifaCompleta(ruta))}</strong></p><p>{ruta.notaTarifa}</p></section>
      <section className="destino-tarjeta destino-metrica"><h2>Paradas publicadas</h2><p className="destino-valor"><strong>{paradas.length}</strong></p><p>{paradas[0]?.localidad} → {destino?.localidad}</p></section>
    </div>
    <p className="destino-nota-datos">Información publicada · Actualizada: <time dateTime={ruta.actualizadoEn}>{fechaHora(ruta.actualizadoEn)}</time></p>
    <BotonGuardarOffline coleccion="rutas" id={ruta.idRuta} titulo={ruta.titulo} datos={ruta} actualizadoEn={ruta.actualizadoEn} />
    <section className="destino-tarjeta destino-terminal"><span className="destino-icono-terminal biin-icon" aria-hidden="true">directions_bus</span><div><p className="destino-sobretitulo">Punto de abordaje</p><h2>{origen?.localidad ?? 'Sin confirmar'}</h2><p>{origen?.direccionReferencia ?? 'Sin dirección de abordaje publicada.'}</p></div></section>
    <div className="destino-distribucion">
    <section className="destino-tarjeta destino-recorrido"><header className="destino-recorrido-cabecera"><h2>Mapeo de ruta y paradas</h2></header>
      <MapaRecorrido paradas={paradas.map(p => ({ ...p, nombre: p.localidad }))} trazo={[...ruta.puntosRecorrido].sort((a, b) => a.orden - b.orden)} />
      {ruta.puntosRecorrido.length >= 2 && descripcion.texto.includes('Trayecto estimado sobre carreteras') && <p className="destino-nota-recorrido">Trayecto estimado sobre carreteras (OpenStreetMap). No es el recorrido confirmado del transportista.</p>}
      {ruta.puntosRecorrido.length < 2 && <p className="destino-nota-recorrido">No hay un recorrido por carretera publicado. El mapa muestra únicamente las paradas registradas.</p>}
      {paradas.length ? <ol className="destino-paradas">{paradas.map((p, indice) => <li key={p.orden} className={`destino-parada destino-parada-${indice === 0 ? 'origen' : indice === paradas.length - 1 ? 'destino' : 'intermedia'}`}><span className="destino-marcador" aria-hidden="true" /><div><strong>{p.localidad}</strong><p>{p.direccionReferencia ?? 'Sin referencia publicada.'}</p><small>{[p.permiteAbordar && 'Permite abordar', p.permiteDescender && 'Permite descender'].filter(Boolean).join(' · ') || 'Parada de referencia'}</small></div></li>)}</ol> : <p>Sin paradas publicadas.</p>}
    </section>
    <div className="destino-servicios"><HorariosRuta horarios={ruta.horarios} /><TarifasRuta ruta={ruta} /><SalidasRuta salidas={ruta.proximasSalidas} /></div>
    </div>
    {(foto || descripcion.creditos) && <section className="destino-tarjeta destino-cultura">
      {foto && <FotografiaPublicada src={foto.urlArchivo} alt={foto.textoAlternativo || ruta.titulo} />}
      <CreditosFotografia texto={descripcion.creditos} />
    </section>}
    <section className="destino-tarjeta destino-planificador" aria-labelledby="crear-itinerario-destino">
      {destino && <FotoDestino idLocalidad={destino.idLocalidad} nombre={destino.localidad} />}
      <div className="destino-planificador-cuerpo">
        <h2 id="crear-itinerario-destino">Hacer mi itinerario</h2>
        <p>Elige cuánto tiempo quieres quedarte y cómo prefieres organizar tu visita.</p>
        <RecorridosDestino idLocalidad={destino?.idLocalidad} idRuta={ruta.idRuta} />
      </div>
    </section>
  </article>
}
