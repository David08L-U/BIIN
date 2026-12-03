import type { LatLngTuple, Map } from 'leaflet'

export function encuadrarUbicacion(mapa: Map, punto: LatLngTuple) {
  mapa.setView(punto, 17, { animate: false })
}
