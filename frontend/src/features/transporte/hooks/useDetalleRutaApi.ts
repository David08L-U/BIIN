import { useConsultaApi } from '../../../hooks/useConsultaApi'
import { guardarRutaOffline, obtenerRutaOffline } from '../../../offline'
import { ApiError } from '../../../services/api'
import { idPositivo } from '../../../utils/consultaApi'
import { rutasApi } from '../api'
import { normalizarDestino } from '../datosRuta'
import type { RutaDetalle } from '../types'

export interface OrigenOfflineInfo {
  guardadoEn: string
  actualizadoEn: string
}

async function obtenerRutaConRespaldoOffline(
  id: number,
  signal?: AbortSignal,
): Promise<{ ruta: RutaDetalle; origenOffline: OrigenOfflineInfo | null }> {
  try {
    const ruta = await rutasApi.obtener(id, signal)
    void guardarRutaOffline(id, ruta.titulo, ruta, ruta.actualizadoEn).catch(() => {})
    return { ruta, origenOffline: null }
  } catch (error) {
    if (error instanceof ApiError && error.estado === 0) {
      const respaldo = await obtenerRutaOffline<RutaDetalle>(id)
      if (respaldo) {
        return {
          ruta: respaldo.datos,
          origenOffline: {
            guardadoEn: respaldo.guardadoEn,
            actualizadoEn: respaldo.actualizadoEn,
          },
        }
      }
    }
    throw error
  }
}

export async function resolverRutaApi(referencia: string, signal?: AbortSignal) {
  const id = idPositivo(referencia)
  if (id !== null) {
    const { ruta, origenOffline } = await obtenerRutaConRespaldoOffline(id, signal)
    return { ruta, coincidencias: [], origenOffline }
  }
  // Compatibilidad con enlaces antiguos: resolver por la API, sin un mapa fijo de pueblos.
  if (!referencia || referencia.length > 100 || /^[-+\d]/.test(referencia)) throw new ApiError(400, 'El identificador de ruta no es válido.')
  const coincidencias = (await rutasApi.listar({ destino: referencia }, signal)).filter(r => normalizarDestino(r.destino) === normalizarDestino(referencia))
  if (!coincidencias.length) throw new ApiError(404, 'No encontramos una ruta publicada para ese destino.')
  if (coincidencias.length > 1) return { ruta: null, coincidencias, origenOffline: null }
  const { ruta, origenOffline } = await obtenerRutaConRespaldoOffline(coincidencias[0].idRuta, signal)
  return { ruta, coincidencias: [], origenOffline }
}
export function useDetalleRutaApi(referencia: string) {
  return useConsultaApi(`ruta:${referencia}`, signal => resolverRutaApi(referencia, signal))
}
