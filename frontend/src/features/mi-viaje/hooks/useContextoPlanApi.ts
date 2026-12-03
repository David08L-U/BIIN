import { useConsultaApi } from '../../../hooks/useConsultaApi'
import { ApiError } from '../../../services/api'
import { idPositivo } from '../../../utils/consultaApi'
import { resolverRutaApi } from '../../transporte/hooks/useDetalleRutaApi'
import { ordenarParadas } from '../../transporte/datosRuta'
import { obtenerRecorridoOffline } from '../../../offline'
import type { RecorridoDetalle } from '../../recorridos/types'
import { listarRecorridosDeLocalidad, recorridosApi } from '../../recorridos/api'

export interface OrigenOfflineRecorrido {
  guardadoEn: string
  actualizadoEn: string
}

export async function cargarContextoPlanApi(referenciaRuta: string | undefined, referenciaRecorrido: string | undefined, seleccionRecorrido: string | null, signal?: AbortSignal, idLocalidad?: number) {
  if (referenciaRecorrido !== undefined) {
    const id = idPositivo(referenciaRecorrido)
    if (id === null) throw new ApiError(400, 'El identificador del recorrido no es válido.')
    let origenOffline: OrigenOfflineRecorrido | null = null
    const recorrido = await recorridosApi.obtener(id, signal).catch(async error => {
      if (error instanceof ApiError && error.estado === 0) {
        const copia = await obtenerRecorridoOffline<RecorridoDetalle>(id)
        if (copia) {
          origenOffline = { guardadoEn: copia.guardadoEn, actualizadoEn: copia.actualizadoEn }
          return copia.datos
        }
      }
      throw error
    })
    return { ruta: null, opciones: [], recorrido, origenOffline }
  }
  const transporte = referenciaRuta === undefined ? null : await resolverRutaApi(referenciaRuta, signal)
  const ruta = transporte?.ruta ?? null
  if (transporte && !ruta) throw new ApiError(400, `Hay ${transporte.coincidencias.length} rutas para ese destino. Elige una desde el catálogo de rutas.`)
  const localidad = ruta ? ordenarParadas(ruta).at(-1)?.idLocalidad : idLocalidad
  const opciones = localidad ? await listarRecorridosDeLocalidad(localidad, signal) : []
  const elegido = seleccionRecorrido === null ? opciones[0]?.idRecorrido : idPositivo(seleccionRecorrido)
  if (seleccionRecorrido !== null && !opciones.some(r => r.idRecorrido === elegido)) throw new ApiError(404, 'Ese recorrido no pertenece al destino seleccionado o ya no está publicado.')
  const recorrido = elegido ? await recorridosApi.obtener(elegido, signal) : null
  if (recorrido && recorrido.idLocalidadBase !== localidad) throw new ApiError(404, 'El recorrido cambió de destino. Vuelve a elegirlo.')
  return { ruta, opciones, recorrido, origenOffline: null as OrigenOfflineRecorrido | null }
}
export function useContextoPlanApi(ruta: string | undefined, recorrido: string | undefined, seleccion: string | null, localidad?: number) {
  return useConsultaApi(`plan:${ruta}:${recorrido}:${seleccion}:${localidad}`, signal => cargarContextoPlanApi(ruta, recorrido, seleccion, signal, localidad))
}
