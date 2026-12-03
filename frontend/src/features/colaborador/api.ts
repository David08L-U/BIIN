import { api } from '../../services/api'
import type {
  ActualizarNegocioColaboradorPayload,
  CrearNegocioColaboradorPayload, MunicipioNegocio, LocalidadNegocio, CategoriaNegocio,
  NegocioColaborador,
} from './types'

export const colaboradorApi = {
  crearNegocio: (payload: CrearNegocioColaboradorPayload) => api.post<NegocioColaborador>('/colaborador/negocios', payload),
  municipios: (signal?: AbortSignal) => api.get<MunicipioNegocio[]>('/catalogos/municipios', signal),
  categorias: (signal?: AbortSignal) => api.get<CategoriaNegocio[]>('/catalogos/categorias', signal),
  localidades: (idMunicipio: number, busqueda: string, signal?: AbortSignal) =>
    api.get<LocalidadNegocio[]>('/catalogos/localidades?' + new URLSearchParams({ idMunicipio: String(idMunicipio), busqueda }), signal),
  listarMisNegocios: (signal?: AbortSignal) =>
    api.get<NegocioColaborador[]>('/colaborador/negocios', signal),

  actualizarNegocio: (id: number, payload: ActualizarNegocioColaboradorPayload) =>
    api.put<NegocioColaborador>(`/colaborador/negocios/${id}`, payload),

  cambiarEstadoDia: (id: number, abiertoHoy: boolean) =>
    api.patch<NegocioColaborador>(`/colaborador/negocios/${id}/estado-dia`, { abiertoHoy }),
}
