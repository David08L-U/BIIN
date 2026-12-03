import { diasSemana } from '../../../utils/formatoDatos'
import type { HorarioVisitaColaborador } from '../types'

interface Props {
  horarios: HorarioVisitaColaborador[]
  cambiar: (horarios: HorarioVisitaColaborador[]) => void
}

/** Conserva varios turnos por día usando el mismo contrato de horarios de la API. */
export default function HorariosNegocio({ horarios, cambiar }: Props) {
  function actualizar(indice: number, campo: 'horaApertura' | 'horaCierre', valor: string) {
    cambiar(horarios.map((h, i) => i === indice ? { ...h, [campo]: valor } : h))
  }
  return <fieldset className="colab-fieldset colab-horarios">
    <legend>Horario semanal de atención</legend>
    <p className="colab-meta">Activa los días de atención y elige sus horarios en hora de Yucatán. Puedes agregar turnos si cierras a mediodía. Un cierre anterior a la apertura corresponde al día siguiente.</p>
    {[1, 2, 3, 4, 5, 6, 0].map(dia => {
      const turnos = horarios.map((horario, indice) => ({ horario, indice })).filter(t => t.horario.diaSemana === dia)
      const nombre = diasSemana[dia]
      return <fieldset key={dia} className="colab-dia">
        <legend>{nombre}</legend>
        <label className="colab-check"><input type="checkbox" checked={turnos.length > 0} onChange={e => cambiar(e.target.checked
          ? [...horarios, { diaSemana: dia, horaApertura: '09:00', horaCierre: '18:00' }]
          : horarios.filter(h => h.diaSemana !== dia))} />Abierto el {nombre}</label>
        {!turnos.length && <span className="colab-meta">Cerrado</span>}
        {turnos.map(({ horario, indice }, turno) => <div className="colab-turno" key={indice}>
          <label>Apertura<input aria-label={`Apertura de ${nombre}, turno ${turno + 1}`} type="time" required value={horario.horaApertura.slice(0, 5)} onChange={e => actualizar(indice, 'horaApertura', e.target.value)} /></label>
          <label>Cierre<input aria-label={`Cierre de ${nombre}, turno ${turno + 1}`} type="time" required value={horario.horaCierre.slice(0, 5)} onChange={e => actualizar(indice, 'horaCierre', e.target.value)} /></label>
          <button type="button" className="colab-btn-secundario" aria-label={`Quitar turno ${turno + 1} de ${nombre}`} onClick={() => cambiar(horarios.filter((_, i) => i !== indice))}>Quitar turno</button>
        </div>)}
        {turnos.length > 0 && <button type="button" className="colab-btn-secundario" onClick={() => cambiar([...horarios, { diaSemana: dia, horaApertura: '', horaCierre: '' }])}>Agregar turno de {nombre}</button>}
      </fieldset>
    })}
  </fieldset>
}
