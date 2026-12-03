import { aUtcYucatan, entradaYucatan, fechaValida } from '../../../utils/formatoDatos'
import type { CrearItinerarioRequest } from '../api'

type FechasViaje = { inicio: string; fin: string }
export interface ConfiguracionPlanApi extends FechasViaje { nombre: string; horaInicio: string }

export function configuracionInicial(parametros: URLSearchParams, titulo: string, ventanaMinutos = 0, ahora = new Date()): ConfiguracionPlanApi {
  const hoy = entradaYucatan(ahora.toISOString()).slice(0, 10)
  const siguienteHora = entradaYucatan(new Date(ahora.getTime() + 60 * 60_000).toISOString())
  const [hora, minuto] = siguienteHora.slice(11).split(':').map(Number)
  const ventanaAnochece = hora * 60 + minuto + ventanaMinutos >= 1440
  const manana = entradaYucatan(new Date(ahora.getTime() + 86400000).toISOString()).slice(0, 10)
  const fechaSugerida = ventanaAnochece && !parametros.has('hora') ? manana : siguienteHora.slice(0, 10)
  const inicio = parametros.get('inicio') ?? fechaSugerida
  return {
    nombre: parametros.get('nombre') ?? titulo,
    inicio,
    fin: parametros.get('fin') ?? inicio,
    horaInicio: parametros.get('hora') ?? (inicio === hoy && siguienteHora.slice(11) > '09:00' ? siguienteHora.slice(11) : '09:00'),
  }
}

export function validarPlanApi(config: ConfiguracionPlanApi, opciones: { usaHora?: boolean; fechasGuardadas?: FechasViaje; ahora?: Date } = {}): string[] {
  const { usaHora = true, fechasGuardadas, ahora = new Date() } = opciones
  const errores: string[] = []
  const hoy = entradaYucatan(ahora.toISOString()).slice(0, 10)
  const conservaFechas = config.inicio === fechasGuardadas?.inicio && config.fin === fechasGuardadas.fin
  if (config.nombre.trim().length < 2 || config.nombre.trim().length > 120) errores.push('El nombre debe tener entre 2 y 120 caracteres.')
  if (!fechaValida(config.inicio) || !fechaValida(config.fin)) errores.push('Indica fechas válidas.')
  else if (config.fin < config.inicio) errores.push('La fecha final no puede ser anterior al inicio.')
  else if (config.inicio < hoy && !conservaFechas) errores.push('La fecha de inicio no puede ser anterior a hoy en Yucatán.')
  else if ((Date.parse(`${config.fin}T12:00:00Z`) - Date.parse(`${config.inicio}T12:00:00Z`)) / 86400000 >= 60) errores.push('El itinerario puede durar como máximo 60 días.')
  if (usaHora) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(config.horaInicio)) errores.push('Indica una hora válida.')
    const inicioUtc = aUtcYucatan(`${config.inicio}T${config.horaInicio}`)
    if (config.inicio === hoy && inicioUtc && Date.parse(inicioUtc) < ahora.getTime()) errores.push('La hora de inicio ya pasó en Yucatán.')
  }
  return errores
}

export function horarioDentroDelViaje(horarioUtc: string | null, viaje: FechasViaje): boolean {
  if (!horarioUtc) return true
  const dia = entradaYucatan(horarioUtc).slice(0, 10)
  return dia >= viaje.inicio && dia <= viaje.fin
}

export const datosCrearPlan = (c: ConfiguracionPlanApi): CrearItinerarioRequest => ({ nombre: c.nombre.trim(), inicio: c.inicio, fin: c.fin })

/** Guarda el borrador en la URL para conservarlo al alternar modo o iniciar sesión. */
export function parametrosPlanApi(config: ConfiguracionPlanApi, seleccion: number[]): URLSearchParams {
  return new URLSearchParams({ nombre: config.nombre, inicio: config.inicio, fin: config.fin, hora: config.horaInicio, seleccion: seleccion.join(',') })
}
