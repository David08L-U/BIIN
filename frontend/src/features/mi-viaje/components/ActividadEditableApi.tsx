import { useState, type FormEvent } from 'react'
import type { ActividadItinerarioDto, ActualizarActividadRequest } from '../api'
import { horarioDentroDelViaje } from '../plan/planApi'
import { aUtcYucatan, entradaYucatan, fechaHora } from '../../../utils/formatoDatos'

export default function ActividadEditableApi({ actividad, viaje, disabled, guardar, alCambiarBorrador }: { actividad: ActividadItinerarioDto; viaje: { inicio: string; fin: string }; disabled: boolean; guardar: (datos: ActualizarActividadRequest) => void; alCambiarBorrador?: (sucio: boolean) => void }) {
  const [inicio, setInicio] = useState(actividad.inicioPrevisto ? entradaYucatan(actividad.inicioPrevisto) : '')
  const [fin, setFin] = useState(actividad.finPrevisto ? entradaYucatan(actividad.finPrevisto) : '')
  const [notas, setNotas] = useState(actividad.notas ?? '')
  const [error, setError] = useState('')
  const actualizado = (campo: 'inicio' | 'fin' | 'notas', valor: string) => {
    const siguiente = { inicio, fin, notas, [campo]: valor }
    alCambiarBorrador?.(siguiente.inicio !== (actividad.inicioPrevisto ? entradaYucatan(actividad.inicioPrevisto) : '') ||
      siguiente.fin !== (actividad.finPrevisto ? entradaYucatan(actividad.finPrevisto) : '') ||
      siguiente.notas !== (actividad.notas ?? ''))
    if (campo === 'inicio') setInicio(valor)
    if (campo === 'fin') setFin(valor)
    if (campo === 'notas') setNotas(valor)
  }
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (Array.from(e.currentTarget.querySelectorAll('input')).some(input => input.validity.badInput)) {
      setError('Indica fechas y horas válidas.')
      return
    }
    const inicioUtc = inicio ? aUtcYucatan(inicio) : null
    const finUtc = fin ? aUtcYucatan(fin) : null
    if ((inicio && !inicioUtc) || (fin && !finUtc)) {
      setError('Indica fechas y horas válidas.')
      return
    }
    if (inicioUtc && finUtc && finUtc <= inicioUtc) {
      setError('El final debe ser posterior al inicio.')
      return
    }
    if (!horarioDentroDelViaje(inicioUtc, viaje) || !horarioDentroDelViaje(finUtc, viaje)) {
      setError('El horario debe quedar dentro de las fechas del viaje.')
      return
    }
    setError(''); guardar({ inicioPrevisto: inicioUtc, finPrevisto: finUtc, notas: notas.trim() || null })
  }
  return <form className="formulario-api" onSubmit={enviar} noValidate><fieldset disabled={disabled}><legend>Horarios y notas de {actividad.titulo}</legend>
    <p>Horario previsto: {fechaHora(actividad.inicioPrevisto)} — {fechaHora(actividad.finPrevisto)}</p>
    <label>Inicio en Yucatán<input type="datetime-local" min={`${viaje.inicio}T00:00`} max={`${viaje.fin}T23:59`} value={inicio} onChange={e => actualizado('inicio', e.target.value)} /></label><label>Fin en Yucatán<input type="datetime-local" min={`${viaje.inicio}T00:00`} max={`${viaje.fin}T23:59`} value={fin} onChange={e => actualizado('fin', e.target.value)} /></label>
    <label>Notas<textarea maxLength={500} value={notas} onChange={e => actualizado('notas', e.target.value)} /></label>
    {error && <p role="alert">{error}</p>}<button type="submit">Guardar actividad</button>
  </fieldset></form>
}
