import type { ActividadItinerarioDto } from '../api'
import { puntosVisita } from './puntosItinerario'

const ANCHO = 960
const ALTO = 420
const TILE = 256
const proyectar = (lat: number, lon: number, zoom: number) => {
  const escala = TILE * 2 ** zoom
  const latRad = Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI / 180
  return { x: (lon + 180) / 360 * escala, y: (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * escala }
}

/** Compone teselas OSM en la imagen del PDF; los marcadores indican orden, no calles. */
export async function mapaEstatico(actividades: ActividadItinerarioDto[]): Promise<string | null> {
  const puntos = puntosVisita(actividades).filter(p => p.valida)
  if (!puntos.length) return null
  let zoom = 15
  for (; zoom > 0; zoom--) {
    const xy = puntos.map(p => proyectar(p.actividad.latitud!, p.actividad.longitud!, zoom))
    if (Math.max(...xy.map(p => p.x)) - Math.min(...xy.map(p => p.x)) < ANCHO - 110 &&
      Math.max(...xy.map(p => p.y)) - Math.min(...xy.map(p => p.y)) < ALTO - 110) break
  }
  const xy = puntos.map(p => proyectar(p.actividad.latitud!, p.actividad.longitud!, zoom))
  const centroX = (Math.min(...xy.map(p => p.x)) + Math.max(...xy.map(p => p.x))) / 2
  const centroY = (Math.min(...xy.map(p => p.y)) + Math.max(...xy.map(p => p.y))) / 2
  const izquierda = centroX - ANCHO / 2
  const arriba = centroY - ALTO / 2
  const lienzo = document.createElement('canvas')
  lienzo.width = ANCHO; lienzo.height = ALTO
  const ctx = lienzo.getContext('2d')
  if (!ctx) return null
  const x0 = Math.floor(izquierda / TILE), x1 = Math.floor((izquierda + ANCHO) / TILE)
  const y0 = Math.floor(arriba / TILE), y1 = Math.floor((arriba + ALTO) / TILE)
  try {
    const teselas = await Promise.all(Array.from({ length: (x1 - x0 + 1) * (y1 - y0 + 1) }, (_, i) => {
      const x = x0 + i % (x1 - x0 + 1), y = y0 + Math.floor(i / (x1 - x0 + 1))
      return cargarTesela(zoom, x, y).then(imagen => ({ imagen, x, y }))
    }))
    ctx.fillStyle = '#f7f4ef'; ctx.fillRect(0, 0, ANCHO, ALTO)
    teselas.forEach(({ imagen, x, y }) => ctx.drawImage(imagen, x * TILE - izquierda, y * TILE - arriba, TILE, TILE))
    puntos.forEach((p, i) => {
      const x = xy[i].x - izquierda, y = xy[i].y - arriba
      ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2)
      ctx.fillStyle = '#9a493a'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke()
      ctx.fillStyle = '#fff'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(p.etiqueta, x, y)
    })
    return lienzo.toDataURL('image/png')
  } catch { return null }
}

function cargarTesela(zoom: number, x: number, y: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const imagen = new Image()
    imagen.crossOrigin = 'anonymous'
    imagen.onload = () => resolve(imagen)
    imagen.onerror = reject
    imagen.src = `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`
  })
}
