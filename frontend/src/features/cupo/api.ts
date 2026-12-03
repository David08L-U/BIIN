import { api } from '../../services/api'
import type {
  EstadoSalidaOperador,
  RegistrarReporteCupoPayload,
  ReporteCupoRespuesta,
  RutaOperador,
  SalidaOperador,
} from './types'

export function listarRutasOperador(signal?: AbortSignal) {
  return api.get<RutaOperador[]>('/operador/rutas', signal)
}

export function listarSalidasOperador(
  filtros?: { fecha?: string; idRuta?: number },
  signal?: AbortSignal,
) {
  const params = new URLSearchParams()
  if (filtros?.fecha) params.set('fecha', filtros.fecha)
  if (filtros?.idRuta) params.set('idRuta', String(filtros.idRuta))
  const qs = params.toString()
  return api.get<SalidaOperador[]>(`/operador/salidas${qs ? `?${qs}` : ''}`, signal)
}

export function registrarReporteCupo(
  idSalida: number,
  payload: RegistrarReporteCupoPayload,
) {
  return api.post<ReporteCupoRespuesta>(`/operador/salidas/${idSalida}/cupo`, payload)
}

export function actualizarEstadoSalidaOperador(
  idSalida: number,
  estado: EstadoSalidaOperador,
) {
  return api.patch<SalidaOperador>(`/operador/salidas/${idSalida}/estado`, { estado })
}

export function listarUnidadesOperador(signal?: AbortSignal, incluirInactivas = false) { return api.get<import('./types').UnidadOperador[]>('/operador/unidades' + (incluirInactivas ? '?incluirInactivas=true' : ''), signal) }
export function crearSalidaOperador(payload: import('./types').CrearSalidaPayload) { return api.post<SalidaOperador>('/operador/salidas', payload) }

export function crearCombiOperador(payload: import('./types').GuardarCombiPayload) { return api.post<import('./types').UnidadOperador>('/operador/unidades', payload) }
export function actualizarCombiOperador(id: number, payload: import('./types').GuardarCombiPayload) { return api.put<import('./types').UnidadOperador>('/operador/unidades/' + id, payload) }

export function obtenerRutaOperador(id: number, signal?: AbortSignal) { return api.get<import('../transporte/types').RutaDetalle>('/rutas/' + id, signal) }
