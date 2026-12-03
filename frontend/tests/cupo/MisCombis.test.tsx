import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MisCombis from '../../src/features/cupo/pages/MisCombis'
import * as api from '../../src/features/cupo/api'

const combi = { idUnidad: 1, identificador: 'COMBI-01', capacidad: 15, activa: true, esPropia: true }
function servicios() {
  return { ...api, listarUnidadesOperador: vi.fn().mockResolvedValue([combi]),
    crearCombiOperador: vi.fn().mockResolvedValue({ ...combi, idUnidad: 2, identificador: 'COMBI-02' }),
    actualizarCombiOperador: vi.fn().mockResolvedValue({ ...combi, activa: false }) }
}

describe('gestión de combis del operador', () => {
  it('registra una combi propia y la agrega a la lista', async () => {
    const servicio = servicios()
    const user = userEvent.setup()
    render(<MisCombis servicios={servicio} cerrar={() => {}} />)
    await screen.findByText('COMBI-01')
    await user.click(screen.getByRole('button', { name: '+ Registrar combi' }))
    await user.type(screen.getByLabelText('Identificador de la combi'), 'COMBI-02')
    await user.click(screen.getByRole('button', { name: 'Guardar combi' }))
    expect(await screen.findByText('COMBI-02')).toBeInTheDocument()
    expect(servicio.crearCombiOperador).toHaveBeenCalledWith({ identificador: 'COMBI-02', capacidad: 15, activa: true })
  })
  it('edita disponibilidad y muestra errores sin perder el formulario', async () => {
    const servicio = servicios()
    servicio.actualizarCombiOperador.mockRejectedValueOnce(new Error('La combi tiene salidas pendientes.'))
    const user = userEvent.setup()
    render(<MisCombis servicios={servicio} cerrar={() => {}} />)
    await user.click(await screen.findByRole('button', { name: 'Editar COMBI-01' }))
    await user.click(screen.getByLabelText('Disponible para salidas'))
    await user.click(screen.getByRole('button', { name: 'Guardar combi' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('La combi tiene salidas pendientes.')
    expect(screen.getByLabelText('Identificador de la combi')).toHaveValue('COMBI-01')
    await user.click(screen.getByRole('button', { name: 'Guardar combi' }))
    expect(await screen.findByText('15 asientos · Inactiva')).toBeInTheDocument()
    expect(servicio.actualizarCombiOperador).toHaveBeenCalledWith(1, { identificador: 'COMBI-01', capacidad: 15, activa: false })
  })
  it('muestra las unidades compartidas sin permitir su edición', async () => {
    const servicio = servicios()
    servicio.listarUnidadesOperador.mockResolvedValue([{ ...combi, esPropia: false }])
    render(<MisCombis servicios={servicio} cerrar={() => {}} />)
    await screen.findByText('COMBI-01')
    expect(screen.getByText('Unidad compartida del administrador')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar COMBI-01' })).not.toBeInTheDocument()
  })
})
