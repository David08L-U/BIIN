import { describe, expect, it } from 'vitest'
import { abiertoEnHorario, estadoNegocio, validarHorarios } from '../src/utils/estadoNegocio'
const turnos = [{ diaSemana: 6, horaApertura: '22:00', horaCierre: '02:00' }]
describe('estado de negocio en Yucatán', () => {
  it('cubre medianoche y excluye el cierre exacto', () => {
    expect(abiertoEnHorario(turnos, new Date('2026-12-06T07:59:00Z'))).toBe(true)
    expect(abiertoEnHorario(turnos, new Date('2026-12-06T08:00:00Z'))).toBe(false)
  })
  it('prioriza cierre manual y conserva datos desconocidos', () => {
    expect(estadoNegocio({ abiertoHoy: false, abiertoAhora: true })).toBe('Cerrado temporalmente hoy')
    expect(estadoNegocio({ horarios: [] })).toBe('Horario sin confirmar')
  })
  it('rechaza superposición entre sábado y domingo', () => {
    expect(validarHorarios([...turnos, { diaSemana: 0, horaApertura: '01:00', horaCierre: '03:00' }])).toBeTruthy()
    expect(validarHorarios([...turnos, { diaSemana: 0, horaApertura: '02:00', horaCierre: '03:00' }])).toBeNull()
  })
})
