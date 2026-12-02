import { api } from '../../services/api'
import { consultaApi, todasLasPaginas } from '../../utils/consultaApi'
import type { PaginaResultado } from '../../types/paginacion'
import type { Fotografia } from '../transporte/types'
import type { ContenidoDetalle, RecursoPublicado, TipoContenido } from './types'

const endpoints: Record<TipoContenido, string> = { lugar: 'lugares', negocio: 'negocios', evento: 'eventos' }
export const esTipoContenido = (valor: string | undefined): valor is TipoContenido =>
  valor === 'lugar' || valor === 'negocio' || valor === 'evento'

export const portadaPublicada = (fotos: Fotografia[]) => [...fotos].sort((a, b) => a.orden - b.orden)[0]

export const contenidosApi = {
  localidades: (busqueda: string, signal?: AbortSignal) =>
    api.get<{ idLocalidad: number; nombre: string; municipio: string }[]>(`/catalogos/localidades${consultaApi({ busqueda })}`, signal),
  listar: (filtros: { busqueda?: string; tipo?: TipoContenido; idLocalidad?: number } = {}, signal?: AbortSignal) => todasLasPaginas(pagina =>
    api.get<PaginaResultado<RecursoPublicado>>(`/explorar${consultaApi({ ...filtros, pagina, tamano: 100 })}`, signal)),
  obtener: (tipo: TipoContenido, id: number, signal?: AbortSignal) =>
    api.get<ContenidoDetalle>(`/${endpoints[tipo]}/${id}`, signal),
}
