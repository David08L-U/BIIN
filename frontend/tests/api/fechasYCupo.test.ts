import { describe, expect, it } from 'vitest'
import { aUtcYucatan, entradaYucatan, fechaValida, moneda } from '../../src/utils/formatoDatos'
import { configuracionInicial, validarPlanApi, datosCrearPlan, horarioDentroDelViaje, parametrosPlanApi } from '../../src/features/mi-viaje/plan/planApi'
import { cupoVigente, tarifaCompleta } from '../../src/features/transporte/datosRuta'
import type { SalidaConCupo } from '../../src/features/transporte/types'
import { ruta } from './fixtures'

const config = { nombre: 'Visita de prueba', inicio: '2026-12-01', fin: '2026-12-02', horaInicio: '09:00' }
describe('fechas, importes y disponibilidad', () => {
  it('convierte Yucatán a UTC sin depender de la zona del navegador', () => {
    expect(aUtcYucatan('2026-12-01T09:30')).toBe('2026-12-01T15:30:00.000Z')
    expect(entradaYucatan('2026-12-02T02:15:00Z')).toBe('2026-12-01T20:15')
  })
  it.each(['2026-02-30', '2026-13-01', 'no-fecha'])('rechaza la fecha imposible %s', f => expect(fechaValida(f)).toBe(false))
  it('acepta año bisiesto, ignora presupuestos antiguos y conserva el formato de tarifas', () => {
    expect(fechaValida('2028-02-29')).toBe(true)
    const desdeUrl = configuracionInicial(new URLSearchParams('presupuesto=250'), config.nombre)
    expect(datosCrearPlan(desdeUrl)).not.toHaveProperty('presupuestoEstimado')
    expect(moneda(0)).not.toBe('Sin confirmar')
    expect(moneda(null)).toBe('Sin confirmar')
  })
  it('rechaza crear fechas pasadas y permite editar los datos de un viaje histórico con sus fechas originales', () => {
    const ahora = new Date('2026-12-01T16:00:00Z')
    const anterior = { ...config, inicio: '2020-01-01', fin: '2020-01-02' }
    expect(validarPlanApi(anterior, { ahora })).toContain('La fecha de inicio no puede ser anterior a hoy en Yucatán.')
    expect(validarPlanApi(anterior, { ahora, usaHora: false, fechasGuardadas: anterior })).toEqual([])
    expect(validarPlanApi({ ...config, fin: '2026-11-30' }, { ahora })).toContain('La fecha final no puede ser anterior al inicio.')
    expect(validarPlanApi({ ...config, fin: '2027-03-01' }, { ahora })).toContain('El itinerario puede durar como máximo 60 días.')
  })
  it('usa medianoche de Yucatán y valida la hora solo cuando se usa', () => {
    const antes = new Date('2026-12-01T05:59:59Z')
    const despues = new Date('2026-12-01T06:00:00Z')
    const ayerUtc = { ...config, inicio: '2026-11-30', fin: '2026-11-30' }
    expect(validarPlanApi(ayerUtc, { ahora: antes, usaHora: false })).toEqual([])
    expect(validarPlanApi(ayerUtc, { ahora: despues, usaHora: false })).not.toEqual([])
    expect(validarPlanApi(config, { ahora: antes })).toEqual([])
    expect(validarPlanApi(config, { ahora: despues })).toEqual([])
    const tarde = new Date('2026-12-01T15:00:01Z')
    expect(validarPlanApi(config, { ahora: tarde })).toContain('La hora de inicio ya pasó en Yucatán.')
    expect(validarPlanApi({ ...config, horaInicio: '25:00' }, { ahora: tarde })).toContain('Indica una hora válida.')
    expect(validarPlanApi({ ...config, horaInicio: '25:00' }, { ahora: tarde, usaHora: false })).toEqual([])
  })
  it('valida los límites inclusivos de las actividades en el calendario de Yucatán', () => {
    expect(horarioDentroDelViaje('2026-12-01T05:59:00Z', config)).toBe(false)
    expect(horarioDentroDelViaje('2026-12-01T06:00:00Z', config)).toBe(true)
    expect(horarioDentroDelViaje('2026-12-03T05:59:00Z', config)).toBe(true)
    expect(horarioDentroDelViaje('2026-12-03T06:00:00Z', config)).toBe(false)
  })
  it('conserva selección y fechas del borrador al cambiar de modo', () => {
    const params = parametrosPlanApi(config, [2, 1])
    expect(params.get('seleccion')).toBe('2,1')
    expect(params.get('inicio')).toBe('2026-12-01')
  })
  it('no presenta una tarifa parcial como precio de toda la ruta', () => {
    const r = ruta(); r.tarifas = [{ idTarifa: 1, idRuta: r.idRuta, ordenOrigen: 1, localidadOrigen: 'A', ordenDestino: 99, localidadDestino: 'B', monto: 10, vigenteDesde: '2020-01-01', vigenteHasta: null }]
    expect(tarifaCompleta(r)).toBeNull()
    r.tarifas[0].ordenDestino = 2; r.tarifas[0].monto = 0
    expect(tarifaCompleta(r)).toBe(0)
  })
  it('considera cero asientos como reporte válido y descarta reportes vencidos', () => {
    const salida: SalidaConCupo = { idSalida: 1, idRuta: 901, unidad: 'PRUEBA', salidaProgramada: '2026-12-01T15:00:00Z', capacidadHabilitada: 10, estadoSalida: 'programada', estadoCupo: 'vigente', asientosDisponibles: 0, registradoEn: '2026-12-01T14:00:00Z', validoHasta: '2026-12-01T14:10:00Z' }
    expect(cupoVigente(salida, Date.parse('2026-12-01T14:05:00Z'))).toBe(true)
    expect(cupoVigente(salida, Date.parse('2026-12-01T14:10:00Z'))).toBe(false)
    expect(cupoVigente({ ...salida, estadoSalida: 'cancelada' }, Date.parse('2026-12-01T14:05:00Z'))).toBe(false)
  })
})
