import { describe, expect, it } from 'vitest'
import { proyectarVisita } from '../../src/features/mi-viaje/plan/modalidadVisita'
import { configuracionInicial } from '../../src/features/mi-viaje/plan/planApi'
import type { EtapaRecorrido } from '../../src/features/recorridos/types'

const etapa = (orden: number, duracionSugeridaMin: number): EtapaRecorrido => ({
  orden, idRecurso: orden, tipo: 'lugar', titulo: `Actividad ${orden}`, descripcion: null,
  duracionSugeridaMin, latitud: 21, longitud: -89, localidad: 'Destino', fotoPrincipal: null, disponible: true, aviso: null,
})

describe('ventanas de visita', () => {
  it('distingue 4 horas de 8 y señala el conflicto sin alterar las actividades', () => {
    const etapas = [etapa(1, 180), etapa(2, 120)]
    const medio = proyectarVisita('medio-dia', '2026-12-12', '09:00', etapas)
    const completo = proyectarVisita('dia-completo', '2026-12-12', '09:00', etapas)
    expect(medio.conflictos).toEqual([expect.stringContaining('Actividad 2 no cabe')])
    expect(completo.jornadas[0].etapas).toEqual(etapas)
    expect(completo.conflictos).toEqual([])
  })

  it('distribuye en días consecutivos y rechaza una ventana que cruza medianoche local', () => {
    const etapas = [etapa(1, 360), etapa(2, 180)]
    const fin = proyectarVisita('fin-de-semana', '2026-12-31', '09:00', etapas)
    expect(fin.jornadas.map(dia => [dia.fecha, dia.etapas[0].orden])).toEqual([['2026-12-31', 1], ['2027-01-01', 2]])
    expect(proyectarVisita('dia-completo', '2026-12-31', '19:00', etapas).conflictos).toHaveLength(1)
  })

  it('reparte visitas cortas en ambas jornadas y sugiere mañana si hoy ya no cabe la ventana', () => {
    const proyeccion = proyectarVisita('fin-de-semana', '2026-12-31', '09:00', [etapa(1, 30), etapa(2, 180)])
    expect(proyeccion.jornadas.map(dia => dia.etapas.map(e => e.orden))).toEqual([[1], [2]])
    const nocheYucatan = new Date('2026-12-02T01:45:00Z')
    expect(configuracionInicial(new URLSearchParams(), 'Homún', 480, nocheYucatan))
      .toMatchObject({ inicio: '2026-12-02', horaInicio: '09:00' })
  })

  it('conserva la fecha y el horario publicados de un evento o señala el conflicto', () => {
    const evento: EtapaRecorrido = {
      ...etapa(1, 45), tipo: 'evento',
      inicioPublicado: '2026-12-13T17:00:00Z', finPublicado: '2026-12-13T17:45:00Z',
    }
    const fin = proyectarVisita('fin-de-semana', '2026-12-12', '09:00', [evento])
    expect(fin.jornadas[0].etapas).toEqual([])
    expect(fin.jornadas[1].horarios[0]).toMatchObject({ inicio: '11:00', fin: '11:45', publicado: true })
    const medio = proyectarVisita('medio-dia', '2026-12-12', '09:00', [evento])
    expect(medio.conflictos[0]).toContain('horario publicado queda fuera')
    expect(medio.jornadas[0].etapas).toEqual([])
  })
})
