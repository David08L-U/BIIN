import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import RutaOperacion from '../../src/features/cupo/pages/RutaOperacion'
import * as api from '../../src/features/cupo/api'
import type { RutaDetalle } from '../../src/features/transporte/types'
vi.mock('../../src/maps/MapaRecorrido', () => ({ default: () => <div>Mapa del recorrido</div> }))
const detalle: RutaDetalle = {
  idRuta: 1, codigo: 'MER-HOM', titulo: 'Mérida → Homún', descripcion: null, actualizadoEn: '', notaTarifa: '', fotografias: [],
  paradas: [], puntosRecorrido: [], tarifas: [], proximasSalidas: [],
  horarios: [
    { idHorario: 1, diaSemana: 1, horaSalida: '13:30:00', vigenteDesde: '2026-01-01', vigenteHasta: null },
    { idHorario: 2, diaSemana: 1, horaSalida: '15:30:00', vigenteDesde: '2026-01-01', vigenteHasta: '2026-02-01' },
  ],
  rutasRegreso: [{ idRuta: 2, codigo: 'HOM-MER', titulo: 'Regreso', origen: 'Homún', destino: 'Mérida', tarifaAproximada: null }],
}
const rutas = [{ idRuta: 1, codigo: 'MER-HOM', nombre: 'Ida', activa: true }]
function montar(asignarRegreso = false) {
  const programar = vi.fn(), cambiarRuta = vi.fn(), cambiarFecha = vi.fn()
  const servicios = { ...api, obtenerRutaOperador: vi.fn().mockResolvedValue(detalle) }
  render(<RutaOperacion idRuta={1} rutas={asignarRegreso ? [...rutas, { ...rutas[0], idRuta: 2 }] : rutas}
    fecha="2099-12-07" servicios={servicios} cambiarFecha={cambiarFecha} cambiarRuta={cambiarRuta} programar={programar} />)
  return { programar, cambiarRuta, cambiarFecha }
}
describe('recorrido y programación del operador', () => {
  it('precarga fecha y hora vigentes al asignar una combi', async () => {
    const { programar } = montar()
    await userEvent.click(await screen.findByRole('button', { name: 'Asignar combi a las 13:30' }))
    expect(programar).toHaveBeenCalledWith(1, '2099-12-07T13:30')
    expect(screen.queryByRole('button', { name: 'Asignar combi a las 15:30' })).not.toBeInTheDocument()
  })
  it('no ofrece operar el regreso sin asignación', async () => {
    montar()
    expect(await screen.findByText('Solicita al administrador la asignación de este sentido.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Operar regreso' })).not.toBeInTheDocument()
  })
  it('cambia al regreso cuando también está asignado', async () => {
    const { cambiarRuta } = montar(true)
    await userEvent.click(await screen.findByRole('button', { name: 'Operar regreso' }))
    expect(cambiarRuta).toHaveBeenCalledWith(2)
  })
})
