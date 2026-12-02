import { aUtcYucatan, entradaYucatan, fechaValida } from '../../../utils/formatoDatos'
import type { EtapaRecorrido } from '../../recorridos/types'

export const modalidadesVisita = {
  'medio-dia': { etiqueta: 'Medio día · 4 horas', dias: 1, minutos: 240 },
  'dia-completo': { etiqueta: 'Día completo · 8 horas', dias: 1, minutos: 480 },
  'fin-de-semana': { etiqueta: 'Fin de semana · 2 días', dias: 2, minutos: 480 },
} as const

export type ModalidadVisita = keyof typeof modalidadesVisita
export const modalidadPredeterminada: ModalidadVisita = 'dia-completo'

export function horaJornada(minutos: number) {
  return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`
}

export function cabeVentana(hora: string, minutos: number) {
  const [h, m] = hora.split(':').map(Number)
  return h * 60 + m + minutos < 1440
}

export function leerModalidad(valor: string | null): ModalidadVisita | undefined {
  return valor && Object.hasOwn(modalidadesVisita, valor) ? valor as ModalidadVisita : undefined
}

export function leerModalidadEnlace(params: URLSearchParams): ModalidadVisita | undefined {
  if (params.has('duracion')) return leerModalidad(params.get('duracion'))
  const tiempoAnterior = params.get('tiempo')
  return leerModalidad(tiempoAnterior === 'fin-semana' ? 'fin-de-semana' : tiempoAnterior)
}

export function sumarDias(fecha: string, dias: number) {
  if (!fechaValida(fecha)) return fecha
  const utc = Date.parse(`${fecha}T12:00:00Z`)
  return Number.isFinite(utc) ? new Date(utc + dias * 86400000).toISOString().slice(0, 10) : fecha
}

// Misma estimación que CalculadoraTraslado del backend, sin asignar un servicio real.
function estimarTraslado(anterior: EtapaRecorrido, siguiente: EtapaRecorrido) {
  if (anterior.latitud === null || anterior.longitud === null || siguiente.latitud === null || siguiente.longitud === null) return null
  const rad = (grados: number) => grados * Math.PI / 180
  const lat = Math.sin(rad(siguiente.latitud - anterior.latitud) / 2)
  const lon = Math.sin(rad(siguiente.longitud - anterior.longitud) / 2)
  const a = lat ** 2 + Math.cos(rad(anterior.latitud)) * Math.cos(rad(siguiente.latitud)) * lon ** 2
  const km = 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a)))
  return km < 0.3 ? 0 : Math.ceil(km * 1.3 / 40 * 60)
}

function corteEntreJornadas(duraciones: number[], maximo: number) {
  const total = duraciones.reduce((a, b) => a + b, 0)
  let corte = -1
  let diferencia = Infinity
  let primerDia = 0
  for (let i = 1; i < duraciones.length; i++) {
    primerDia += duraciones[i - 1]
    const segundoDia = total - primerDia
    if (primerDia > maximo || segundoDia > maximo) continue
    const distancia = Math.abs(primerDia - segundoDia)
    if (distancia < diferencia) { corte = i; diferencia = distancia }
  }
  return corte
}

export function proyectarVisita(modalidad: ModalidadVisita, fecha: string, hora: string, etapas: EtapaRecorrido[]) {
  const regla = modalidadesVisita[modalidad]
  const jornadas = Array.from({ length: regla.dias }, (_, indice) => ({
    fecha: sumarDias(fecha, indice), minutos: 0, etapas: [] as EtapaRecorrido[],
    horarios: [] as { inicio: string; fin: string; traslado: number | null; publicado: boolean }[],
  }))
  const conflictos: string[] = []
  const [h, m] = hora.split(':').map(Number)
  if (!aUtcYucatan(`${fecha}T${hora}`) || !cabeVentana(hora, regla.minutos)) {
    conflictos.push('Elige una hora válida para que la ventana termine dentro del mismo día en Yucatán.')
    return { jornadas, conflictos }
  }
  const candidatas = etapas.flatMap(etapa => {
    const inicioPublicado = etapa.inicioPublicado ? entradaYucatan(etapa.inicioPublicado) : ''
    const finPublicado = etapa.finPublicado ? entradaYucatan(etapa.finPublicado) : ''
    const minutosHora = (valor: string) => Number(valor.slice(11, 13)) * 60 + Number(valor.slice(14, 16))
    const evento = etapa.tipo === 'evento'
    const publicado = evento && inicioPublicado && finPublicado && inicioPublicado.slice(0, 10) === finPublicado.slice(0, 10) && finPublicado > inicioPublicado
      ? { fecha: inicioPublicado.slice(0, 10), minuto: minutosHora(inicioPublicado), duracion: minutosHora(finPublicado) - minutosHora(inicioPublicado) }
      : null
    const duracion = evento ? publicado?.duracion : etapa.duracionSugeridaMin
    if (!etapa.disponible || !duracion || duracion < 0) {
      conflictos.push(`${etapa.titulo}: se requiere un horario o una duración publicada para asignarla a una jornada.`)
      return []
    }
    return [{ etapa, duracion, publicado }]
  })
  const corte = regla.dias === 2 ? corteEntreJornadas(candidatas.map(c => c.duracion), regla.minutos) : -1
  let dia = 0
  const inicioDia = h * 60 + m
  for (const [i, { etapa, duracion, publicado }] of candidatas.entries()) {
    if (publicado) {
      const diaPublicado = jornadas.findIndex(jornada => jornada.fecha === publicado.fecha)
      if (diaPublicado < dia || publicado.minuto < inicioDia || publicado.minuto + duracion > inicioDia + regla.minutos) {
        conflictos.push(`${etapa.titulo}: el horario publicado queda fuera de la jornada o del orden de visita.`)
        continue
      }
      dia = diaPublicado
    } else if (i === corte && dia === 0 && !candidatas.slice(i + 1).some(c => c.publicado?.fecha === fecha)) dia++
    let jornada = jornadas[dia]
    const anterior = jornada.etapas.at(-1)
    let traslado = anterior ? estimarTraslado(anterior, etapa) : 0
    if (!publicado && duracion <= regla.minutos && jornada.minutos + duracion + (traslado ?? 0) > regla.minutos && dia + 1 < jornadas.length) {
      jornada = jornadas[++dia]
      traslado = 0
    }
    const minutos = duracion + (traslado ?? 0)
    if (jornada.minutos + minutos > regla.minutos) {
      conflictos.push(`${etapa.titulo} no cabe en la ventana restante. Cambia la duración o ajusta las actividades.`)
      continue
    }
    if (traslado === null) conflictos.push(`Traslado hacia ${etapa.titulo}: faltan coordenadas para estimarlo.`)
    const inicioEstimado = inicioDia + jornada.minutos + (traslado ?? 0)
    const inicio = publicado?.minuto ?? inicioEstimado
    if (inicio < inicioEstimado) {
      conflictos.push(`${etapa.titulo}: el horario publicado se solapa con la visita o el traslado anterior.`)
      continue
    }
    jornada.horarios.push({ inicio: horaJornada(inicio), fin: horaJornada(inicio + duracion), traslado, publicado: !!publicado })
    jornada.etapas.push(etapa)
    jornada.minutos = inicio + duracion - inicioDia
  }
  return { jornadas, conflictos }
}
