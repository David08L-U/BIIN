import { useState } from 'react'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import { useAuth } from '../../auth/useAuth'
import { favoritosApi } from '../favoritosApi'

export function useIdsFavoritos(habilitado = true) {
  const { usuario, tieneRol } = useAuth()
  const idUsuario = usuario?.idUsuario
  const consultar = habilitado && idUsuario !== undefined && tieneRol('viajero')
  const consulta = useConsultaApi(`favoritos:${idUsuario}:${consultar}`, signal => consultar ? favoritosApi.listarIds(signal) : Promise.resolve([]))
  const [cambios, setCambios] = useState<{ idUsuario?: number; valores: Map<number, boolean> }>({ valores: new Map() })
  const ids = new Set(consulta.datos ?? [])
  if (cambios.idUsuario === idUsuario) {
    for (const [id, guardado] of cambios.valores) {
      if (guardado) ids.add(id)
      else ids.delete(id)
    }
  }
  function actualizar(id: number, guardado: boolean) {
    setCambios(previo => ({ idUsuario, valores: new Map(previo.idUsuario === idUsuario ? previo.valores : []).set(id, guardado) }))
  }
  return { ids: [...ids], actualizar, cargando: consultar && consulta.cargando }
}
