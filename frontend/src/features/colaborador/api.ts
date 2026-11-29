import { api } from '../../services/api'
import type {
  ActualizarNegocioColaboradorPayload,
  NegocioColaborador,
} from './types'

export const colaboradorApi = {
  listarMisNegocios: (signal?: AbortSignal) =>
    api.get<NegocioColaborador[]>('/colaborador/negocios', signal),

  actualizarNegocio: (id: number, payload: ActualizarNegocioColaboradorPayload) =>
    api.put<NegocioColaborador>(`/colaborador/negocios/${id}`, payload),

  cambiarEstadoDia: (id: number, abiertoHoy: boolean) =>
    api.patch<NegocioColaborador>(`/colaborador/negocios/${id}/estado-dia`, { abiertoHoy }),
}
