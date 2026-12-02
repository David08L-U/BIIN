import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import FormularioPlanApi from '../../src/features/mi-viaje/components/FormularioPlanApi'
import { configuracionInicial, datosCrearPlan, finPorTiempo, parametrosPlanApi, type TiempoItinerario } from '../../src/features/mi-viaje/plan/planApi'

function Formulario() {
  const [config, cambiar] = useState(() => configuracionInicial(new URLSearchParams('inicio=2026-12-04'), 'Visita'))
  return <FormularioPlanApi config={config} cambiar={cambiar} />
}
describe('tiempo de visita de la API', () => {
  it('sincroniza fechas y anuncia hospedaje exclusivamente al seleccionar fin de semana', () => {
    render(<Formulario />)
    const aviso = 'En caso necesario, será lo mejor tener un hospedaje'
    expect(screen.queryByText(aviso)).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Tiempo del itinerario'), { target: { value: 'fin-semana' } })
    expect(screen.getByRole('status')).toHaveTextContent(aviso)
    expect(screen.getByLabelText('Fecha final')).toHaveValue('2026-12-06')
    fireEvent.change(screen.getByLabelText('Fecha de inicio'), { target: { value: '2026-12-05' } })
    expect(screen.getByLabelText('Fecha final')).toHaveValue('2026-12-06')
    for (const tiempo of ['medio-dia', 'dia-completo']) {
      fireEvent.change(screen.getByLabelText('Tiempo del itinerario'), { target: { value: tiempo } })
      expect(screen.queryByText(aviso)).not.toBeInTheDocument()
      expect(screen.getByLabelText('Fecha final')).toHaveValue('2026-12-05')
    }
  })
  it.each<TiempoItinerario>(['medio-dia', 'dia-completo', 'fin-semana'])('conserva %s en URL y traduce al contrato existente', tiempo => {
    const config = configuracionInicial(new URLSearchParams(`inicio=2026-12-04&tiempo=${tiempo}&fin=2026-12-25`), 'Visita')
    expect(config.fin).toBe(finPorTiempo(config.inicio, tiempo))
    expect(configuracionInicial(parametrosPlanApi(config, [2, 1], true), 'Otro')).toEqual(config)
    expect(datosCrearPlan(config)).toEqual({ nombre: 'Visita', inicio: '2026-12-04', fin: config.fin, presupuestoEstimado: null })
  })
  it('calcula cruces de mes y año y conserva itinerarios antiguos de fechas libres', () => {
    expect(finPorTiempo('2027-12-31', 'fin-semana')).toBe('2028-01-02')
    const config = configuracionInicial(new URLSearchParams('inicio=2026-12-01&fin=2026-12-10'), 'Anterior')
    expect(config.fin).toBe('2026-12-10')
    expect(config.tiempo).toBeUndefined()
  })
})
