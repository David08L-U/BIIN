import { useEffect } from 'react'
import { CircleMarker, Polyline, Popup, Tooltip, useMap } from 'react-leaflet'
import MapaBase from './MapaBase'

export interface CoordenadaPublicada { latitud: number; longitud: number; nombre?: string; etiqueta?: string; permiteAbordar?: boolean; permiteDescender?: boolean }
const valida = (p: CoordenadaPublicada) => Number.isFinite(p.latitud) && Number.isFinite(p.longitud) && Math.abs(p.latitud) <= 90 && Math.abs(p.longitud) <= 180
const colorAbordaje = '#352219'
const colorDescenso = '#d99520'

function Encuadre({ puntos }: { puntos: [number, number][] }) {
  const mapa = useMap()
  useEffect(() => { mapa.fitBounds(puntos, { padding: [24, 24], maxZoom: 15 }) }, [mapa, puntos])
  return null
}
/** El trazo solo se dibuja si la API lo devuelve; nunca une visitas como si fueran calles. RF03. */
export default function MapaRecorrido({ paradas, trazo = [], etiquetasVisita = false }: {
  paradas: CoordenadaPublicada[]; trazo?: CoordenadaPublicada[]; etiquetasVisita?: boolean
}) {
  const marcadores = paradas.filter(valida)
  const linea = trazo.filter(valida).map(p => [p.latitud, p.longitud] as [number, number])
  const puntos = [...marcadores.map(p => [p.latitud, p.longitud] as [number, number]), ...linea]
  const esRuta = marcadores.some(p => p.permiteAbordar || p.permiteDescender)
  if (!puntos.length) return <p role="status">No hay coordenadas publicadas para mostrar el mapa.</p>
  return <div className="mapa-publicado" role="region" aria-label="Mapa de ubicaciones publicadas">
    <MapaBase centro={puntos[0]} alto="var(--alto-mapa-publicado, 280px)" zoom={10}>
      <Encuadre puntos={puntos} />
      {linea.length > 1 && <Polyline positions={linea} pathOptions={{ color: '#805638' }} />}
      {marcadores.map((p, i) => {
        const tipo = p.permiteAbordar && !p.permiteDescender ? 'Abordaje' : p.permiteDescender && !p.permiteAbordar ? 'Descenso' : 'Parada'
        const color = tipo === 'Abordaje' ? colorAbordaje : tipo === 'Descenso' ? colorDescenso : '#805638'
        return <CircleMarker key={`${p.latitud}:${p.longitud}:${i}`} center={[p.latitud, p.longitud]} radius={8} pathOptions={{ color: '#fff', weight: 2, fillColor: color, fillOpacity: 1 }}><Popup>{etiquetasVisita ? p.etiqueta : i + 1}. {p.nombre ?? 'Ubicación publicada'}{esRuta && ` · ${tipo}`}</Popup>{etiquetasVisita && <Tooltip permanent direction="top">{p.etiqueta}</Tooltip>}</CircleMarker>
      })}
    </MapaBase>
    {esRuta && <p className="mapa-leyenda"><span><i className="mapa-leyenda-punto mapa-leyenda-abordaje" aria-hidden="true" /> Café: abordar</span><span><i className="mapa-leyenda-punto mapa-leyenda-descenso" aria-hidden="true" /> Amarillo: descender</span></p>}
  </div>
}
