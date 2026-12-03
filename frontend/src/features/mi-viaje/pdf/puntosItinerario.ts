import type { ActividadItinerarioDto } from '../api'

export const actividadesOrdenadas = (actividades: ActividadItinerarioDto[]) =>
  [...actividades].sort((a, b) => a.orden - b.orden)

export const etiquetaVisita = (indice: number): string => {
  let numero = indice + 1
  let etiqueta = ''
  while (numero > 0) {
    numero--
    etiqueta = String.fromCharCode(65 + numero % 26) + etiqueta
    numero = Math.floor(numero / 26)
  }
  return etiqueta
}

export const coordenadaValida = (actividad: ActividadItinerarioDto) =>
  actividad.latitud !== null && actividad.longitud !== null &&
  Number.isFinite(actividad.latitud) && Number.isFinite(actividad.longitud) &&
  Math.abs(actividad.latitud) <= 90 && Math.abs(actividad.longitud) <= 180

export const puntosVisita = (actividades: ActividadItinerarioDto[]) =>
  actividadesOrdenadas(actividades).map((actividad, indice) => ({
    actividad,
    etiqueta: etiquetaVisita(indice),
    valida: coordenadaValida(actividad),
  }))
