import { useEffect, useState } from 'react'

type Horario = { diaSemana: number; horaApertura: string; horaCierre: string }
type Estado = { abiertoHoy?: boolean | null; abiertoAhora?: boolean | null; horarios?: Horario[] }

/** Hora civil de Yucatán, independiente de la zona del dispositivo. */
export function abiertoEnHorario(horarios: Horario[], ahora: Date): boolean | null {
  if (!horarios.length) return null
  const partes = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Merida', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(ahora)
  const valor = (tipo: string) => partes.find(p => p.type === tipo)?.value ?? ''
  const dia = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(valor('weekday'))
  const hora = valor('hour') + ':' + valor('minute') + ':' + valor('second')
  return horarios.some(h => {
    const apertura = h.horaApertura.length === 5 ? h.horaApertura + ':00' : h.horaApertura.slice(0, 8)
    const cierre = h.horaCierre.length === 5 ? h.horaCierre + ':00' : h.horaCierre.slice(0, 8)
    return cierre <= apertura
      ? (dia === h.diaSemana && hora >= apertura) || (dia === (h.diaSemana + 1) % 7 && hora < cierre)
      : dia === h.diaSemana && hora >= apertura && hora < cierre
  })
}

export function estadoNegocio(negocio: Estado, ahora = new Date()): string {
  if (negocio.abiertoHoy === false) return 'Cerrado temporalmente hoy'
  const abierto = negocio.horarios ? abiertoEnHorario(negocio.horarios, ahora) : negocio.abiertoAhora
  return abierto === true ? 'Abierto ahora' : abierto === false ? 'Cerrado por horario' : 'Horario sin confirmar'
}

/** Actualiza las vistas abiertas al pasar de un turno a otro. */
export function useHoraNegocio() {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const intervalo = window.setInterval(() => setAhora(new Date()), 30_000)
    return () => window.clearInterval(intervalo)
  }, [])
  return ahora
}

export function validarHorarios(horarios: Horario[]): string | null {
  const intervalos: Array<[number, number]> = []
  const minutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5))
  for (const h of horarios) {
    if (!h.horaApertura || !h.horaCierre || h.horaApertura === h.horaCierre) return 'Elige una apertura y un cierre diferentes para cada turno.'
    const inicio = h.diaSemana * 1440 + minutos(h.horaApertura)
    let fin = h.diaSemana * 1440 + minutos(h.horaCierre)
    if (fin <= inicio) fin += 1440
    if (intervalos.some(([a, b]) => [-10080, 0, 10080].some(offset => inicio < b + offset && fin > a + offset))) return 'Los turnos semanales no deben superponerse.'
    intervalos.push([inicio, fin])
  }
  return null
}
