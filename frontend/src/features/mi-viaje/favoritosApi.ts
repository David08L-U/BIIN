import { api } from '../../services/api'

/** Cliente HTTP alineado con FavoritosController (/api/favoritos, RF10 / CU-10). */

export type TipoRecursoFavorito = 'ruta' | 'negocio' | 'evento' | 'lugar'

export interface FavoritoDto {
  idRecurso: number
  tipo: TipoRecursoFavorito
  titulo: string
  descripcion: string | null
  localidad: string | null
  municipio: string | null
  fotoPrincipal: string | null
  disponible: boolean
  aviso: string | null
  fechaGuardado: string
}

export function esFavoritoDto(valor: unknown): valor is FavoritoDto {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    typeof (valor as FavoritoDto).idRecurso === 'number' &&
    typeof (valor as FavoritoDto).tipo === 'string' &&
    typeof (valor as FavoritoDto).titulo === 'string'
  )
}

export function rutaDeFavorito(favorito: Pick<FavoritoDto, 'idRecurso' | 'tipo'>): string {
  return favorito.tipo === 'ruta'
    ? `/rutas/${favorito.idRecurso}`
    : `/explorar/${favorito.tipo}/${favorito.idRecurso}`
}

export const favoritosApi = {
  listar: async (tipo?: TipoRecursoFavorito, signal?: AbortSignal): Promise<FavoritoDto[]> => {
    const query = tipo ? `?tipo=${encodeURIComponent(tipo)}` : ''
    const datos = await api.get<unknown>(`/favoritos${query}`, signal)
    return Array.isArray(datos) ? datos.filter(esFavoritoDto) : []
  },
  listarIds: async (signal?: AbortSignal): Promise<number[]> => {
    const datos = await api.get<unknown>('/favoritos/ids', signal)
    return Array.isArray(datos) ? datos.filter((id): id is number => typeof id === 'number') : []
  },
  agregar: (idRecurso: number) => api.post<FavoritoDto>(`/favoritos/${idRecurso}`),
  quitar: (idRecurso: number) => api.delete<void>(`/favoritos/${idRecurso}`),
}
