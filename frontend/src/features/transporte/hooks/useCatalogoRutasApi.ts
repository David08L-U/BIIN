import { useConsultaApi } from '../../../hooks/useConsultaApi'
import { contenidosApi } from '../../explorar/api'
import { rutasApi } from '../api'
import { normalizarDestino } from '../datosRuta'

/** RF02: filtros sobre el catálogo completo publicado, sin limitarse a cinco destinos. */
export function useCatalogoRutasApi(busqueda = '', filtro = 'todas', destino = '') {
  return useConsultaApi(`catalogo:${busqueda}:${filtro}:${destino}`, async signal => {
    const rutas = await rutasApi.listar({ busqueda: busqueda.trim(), destino }, signal)
    if (filtro === 'directos') {
      return rutas.filter(r => r.totalParadas === 2)
    }
    if (filtro === 'cenotes') {
      const destinosConCenotes = new Set<string>()
      try {
        const cenotes = await contenidosApi.listar({ tipo: 'lugar', busqueda: 'cenote' }, signal)
        for (const lugar of cenotes) {
          if (lugar.localidad) destinosConCenotes.add(normalizarDestino(lugar.localidad))
          if (lugar.municipio) destinosConCenotes.add(normalizarDestino(lugar.municipio))
        }
      } catch {
        // Si falla la consulta auxiliar de cenotes, se mantiene el filtro por texto de ruta.
      }
      return rutas.filter(r => {
        const texto = normalizarDestino(`${r.titulo} ${r.descripcion ?? ''}`)
        if (texto.includes('cenote')) return true
        const origenNorm = normalizarDestino(r.origen)
        const destinoNorm = normalizarDestino(r.destino)
        return destinosConCenotes.has(origenNorm) || destinosConCenotes.has(destinoNorm)
      })
    }
    return rutas
  })
}
