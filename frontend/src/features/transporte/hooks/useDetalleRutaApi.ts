import { useConsultaApi } from '../../../hooks/useConsultaApi'
import { guardarRutaOffline, obtenerRutaOffline } from '../../../offline'
import { ApiError } from '../../../services/api'
import { idPositivo } from '../../../utils/consultaApi'
import { rutasApi } from '../api'
import { normalizarDestino } from '../datosRuta'
import type { RutaDetalle } from '../types'

async function obtenerRutaConRespaldoOffline(id: number, signal?: AbortSignal): Promise<RutaDetalle> {
  try {
    const ruta = await rutasApi.obtener(id, signal)
    void guardarRutaOffline(id, ruta.titulo, ruta).catch(() => {})
    return ruta
  } catch (error) {
    if (error instanceof ApiError && error.estado === 0) {
      const respaldo = await obtenerRutaOffline<RutaDetalle>(id)
      if (respaldo) return respaldo.datos
    }
    throw error
  }
}

export async function resolverRutaApi(referencia: string, signal?: AbortSignal) {
  const id = idPositivo(referencia)
  if (id !== null) return { ruta: await obtenerRutaConRespaldoOffline(id, signal), coincidencias: [] }
  // Compatibilidad con enlaces antiguos: resolver por la API, sin un mapa fijo de pueblos.
  if (!referencia || referencia.length > 100 || /^[-+\d]/.test(referencia)) throw new ApiError(400, 'El identificador de ruta no es válido.')
  const coincidencias = (await rutasApi.listar({ destino: referencia }, signal)).filter(r => normalizarDestino(r.destino) === normalizarDestino(referencia))
  if (!coincidencias.length) throw new ApiError(404, 'No encontramos una ruta publicada para ese destino.')
  if (coincidencias.length > 1) return { ruta: null, coincidencias }
  return { ruta: await obtenerRutaConRespaldoOffline(coincidencias[0].idRuta, signal), coincidencias: [] }
}
export function useDetalleRutaApi(referencia: string) {
  return useConsultaApi(`ruta:${referencia}`, signal => resolverRutaApi(referencia, signal))
}
