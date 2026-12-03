import { afterEach, describe, expect, it, vi } from 'vitest'
import { itinerario } from './fixtures'
import { crearDefinicionPdf, generarPdfItinerario } from '../../src/features/mi-viaje/pdf/generarPdfItinerario'
import { puntosVisita } from '../../src/features/mi-viaje/pdf/puntosItinerario'

afterEach(() => vi.unstubAllGlobals())

describe('PDF del itinerario confirmado', () => {
  it('mantiene el orden A, B, C y descarta coordenadas ausentes o inválidas', () => {
    const datos = itinerario()
    datos.actividades = [
      { ...datos.actividades[0], orden: 2, latitud: null, longitud: null },
      { ...datos.actividades[1], orden: 1, latitud: 20.9, longitud: -89.6 },
      { ...datos.actividades[0], idActividad: 1003, orden: 3, latitud: 120, longitud: -89.6 },
    ]
    expect(puntosVisita(datos.actividades).map(p => [p.etiqueta, p.actividad.idActividad, p.valida]))
      .toEqual([['A', 1002, true], ['B', 1001, false], ['C', 1003, false]])
  })

  it('genera un PDF real, con acentos, fechas de Yucatán, avisos y varias páginas', async () => {
    const datos = itinerario()
    datos.nombre = '[PRUEBA] Visita histórica de Mérida y pueblos cercanos '.repeat(3)
    datos.actividades = Array.from({ length: 24 }, (_, i) => ({
      ...datos.actividades[0], idActividad: 2000 + i, orden: i + 1,
      titulo: `[PRUEBA] Actividad ${i + 1} · Café y música de Yucatán`,
      inicioPrevisto: '2026-12-01T15:30:00Z', finPrevisto: '2026-12-01T16:15:00Z',
      notas: 'Llevar agua y confirmar disponibilidad. '.repeat(8),
    }))
    datos.advertencias = [{ tipo: 'conflicto_horario', mensaje: 'Horario por confirmar.', idActividades: [2000] }]
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })))
    const definicion = await crearDefinicionPdf(datos)
    expect(JSON.stringify(definicion.content)).toContain('Ubicación no disponible')
    expect(JSON.stringify(definicion.content)).toContain('Horario por confirmar')
    expect(JSON.stringify(definicion.content)).toContain('1 de diciembre de 2026')
    const blob = await generarPdfItinerario(datos)
    expect(blob.type).toBe('application/pdf')
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect(new TextDecoder().decode(bytes.slice(0, 8))).toMatch(/^%PDF-/)
    expect(bytes.length).toBeGreaterThan(5000)
    expect((new TextDecoder('latin1').decode(bytes).match(/\/Type\s*\/Page\b/g) || []).length).toBeGreaterThan(1)
  })
})
