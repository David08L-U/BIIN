import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PlanificadorPage from '../../src/features/mi-viaje/pages/PlanificadorPage'
import { montar, pagina, recorrido, resumenRecorrido, ruta, simularApi } from '../api/fixtures'

vi.mock('../../src/maps/MapaRecorrido', () => ({ default: () => <div>Mapa de prueba</div> }))
afterEach(() => vi.unstubAllGlobals())

describe('compatibilidad con los enlaces anteriores de tiempo de visita', () => {
  it.each([
    ['medio-dia', 'medio-dia', '4 horas'],
    ['dia-completo', 'dia-completo', '8 horas'],
    ['fin-semana', 'fin-de-semana', '2 jornadas consecutivas'],
  ])('abre %s y usa la estancia vigente al cambiar de modo', async (anterior, actual, horas) => {
    const fetch = simularApi(url => {
      if (url.pathname === '/api/rutas/901') return ruta()
      if (url.pathname === '/api/recorridos/551') return recorrido()
      return pagina([resumenRecorrido()])
    })
    montar(<PlanificadorPage modo="recomendado" />, '/rutas/:id/itinerario',
      `/rutas/901/itinerario?recorrido=551&inicio=2090-12-01&tiempo=${anterior}`)
    expect(await screen.findByLabelText('Duración de la visita')).toHaveValue(actual)
    expect(screen.getByText(new RegExp(`^Tiempo disponible .*?${horas}`))).toBeInTheDocument()
    const enlace = new URL(screen.getByRole('link', { name: 'Personalizado' }).getAttribute('href')!, 'https://biin.test')
    expect(enlace.searchParams.get('duracion')).toBe(actual)
    expect(enlace.searchParams.has('tiempo')).toBe(false)
    if (anterior === 'fin-semana') expect(screen.getByLabelText('Segunda jornada')).toHaveValue('2090-12-02')
    fireEvent.click(screen.getByRole('button', { name: 'Generar itinerario recomendado' }))
    expect(screen.getByRole('heading', { name: 'Vista previa del itinerario' })).toBeInTheDocument()
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
  })
})
