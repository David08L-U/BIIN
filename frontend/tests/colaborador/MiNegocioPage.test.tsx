import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MiNegocioPage from '../../src/features/colaborador/pages/MiNegocioPage'
import { colaboradorApi } from '../../src/features/colaborador/api'
import type { NegocioColaborador } from '../../src/features/colaborador/types'

const NEGOCIO_MOCK: NegocioColaborador = {
  idRecurso: 100,
  titulo: 'Cocina Kinich',
  descripcion: 'Cocina regional en Izamal.',
  telefono: '9991112233',
  precioMinimoAprox: 900,
  precioMaximoAprox: 1600,
  estadoPublicacion: 'publicado',
  estadoRevision: 'rechazado',
  motivoRechazo: 'Indica el horario de cocina.',
  abiertoHoy: true,
  detallesGiro: {
    rangoPrecio: '$120 – $280',
    platillosDestacados: 'Panuchos',
    horarioCocina: '08:00 a 21:00',
    aceptaTarjeta: true,
  },
  ubicacion: {
    idUbicacion: 1,
    direccionReferencia: 'Calle 30',
    latitud: 20.933,
    longitud: -89.018,
    localidad: 'Izamal',
    municipio: 'Izamal',
  },
  categorias: [{ idCategoria: 10, nombre: 'Gastronomía' }],
  fotografias: [],
  horarios: [{ diaSemana: 1, horaApertura: '08:00:00', horaCierre: '22:00:00' }],
  actualizadoEn: '2026-12-07T18:00:00Z',
}

describe('MiNegocioPage (Panel de Colaboradores)', () => {
  beforeEach(() => vi.restoreAllMocks())
  afterEach(() => vi.restoreAllMocks())

  it('muestra campos de restaurante, motivo de rechazo, switch de apertura y envía cambios a revisión', async () => {
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([NEGOCIO_MOCK])
    const diaSpy = vi.spyOn(colaboradorApi, 'cambiarEstadoDia').mockResolvedValue({
      ...NEGOCIO_MOCK,
      abiertoHoy: false,
    })
    const actualizarSpy = vi.spyOn(colaboradorApi, 'actualizarNegocio').mockResolvedValue({
      ...NEGOCIO_MOCK,
      abiertoHoy: false,
      estadoRevision: 'pendiente',
      motivoRechazo: null,
    })

    const user = userEvent.setup()
    render(<MiNegocioPage />)

    expect(await screen.findByText(/Motivo del administrador:/i)).toBeInTheDocument()
    expect(screen.getByText('Detalles de Restaurante / Comercio local')).toBeInTheDocument()
    expect(screen.queryByText(/hotel|hospedaje|check-in/i)).not.toBeInTheDocument()

    // Switch rápido Abierto hoy -> Cerrado temporalmente
    await user.click(screen.getByRole('button', { name: 'Abierto hoy' }))
    await waitFor(() => expect(diaSpy).toHaveBeenCalledWith(100, false))
    expect(await screen.findByRole('button', { name: 'Cerrado temporalmente' })).toBeInTheDocument()

    // Enviar cambios a revisión
    await user.click(screen.getByRole('button', { name: 'Enviar cambios a revisión' }))
    await waitFor(() => expect(actualizarSpy).toHaveBeenCalledTimes(1))
    expect(await screen.findByText(/Cambios enviados a revisión/i)).toBeInTheDocument()
  })

  it('muestra aviso cuando el colaborador aún no tiene negocios asignados', async () => {
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([])
    render(<MiNegocioPage />)
    expect(await screen.findByText(/Aún no tienes negocios asignados/i)).toBeInTheDocument()
  })
})
