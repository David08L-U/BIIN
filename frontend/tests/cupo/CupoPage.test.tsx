import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CupoPage from '../../src/features/cupo/pages/CupoPage'
import * as cupoApi from '../../src/features/cupo/api'
import type { RutaOperador, SalidaOperador } from '../../src/features/cupo/types'

const RUTAS_MOCK: RutaOperador[] = [
  { idRuta: 1, codigo: 'MER-HOM', nombre: 'Mérida - Homún', activa: true },
  { idRuta: 2, codigo: 'MER-IZA', nombre: 'Mérida - Izamal', activa: true },
]

const SALIDAS_MOCK: SalidaOperador[] = [
  {
    idSalida: 100,
    idRuta: 1,
    codigoRuta: 'MER-HOM',
    nombreRuta: 'Mérida - Homún',
    idUnidad: 5,
    unidad: 'COMBI-01',
    salidaProgramada: '2026-12-07T18:30:00Z',
    capacidadHabilitada: 15,
    estado: 'programada',
    estadoCupo: 'no_confirmado',
    asientosDisponibles: null,
    reporteRegistradoEn: null,
    reporteValidoHasta: null,
  },
]

describe('CupoPage (RF04 / CU-04)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(cupoApi, 'obtenerRutaOperador').mockRejectedValue(new Error('Sin recorrido de prueba'))
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('carga rutas y salidas asignadas y permite reportar asientos en 2 clics', async () => {
    vi.spyOn(cupoApi, 'listarRutasOperador').mockResolvedValue(RUTAS_MOCK)
    vi.spyOn(cupoApi, 'listarSalidasOperador').mockResolvedValue(SALIDAS_MOCK)
    const registrarSpy = vi.spyOn(cupoApi, 'registrarReporteCupo').mockResolvedValue({
      idReporte: 77,
      idSalida: 100,
      idAutor: 10,
      asientosDisponibles: 6,
      capacidadHabilitada: 15,
      registradoEn: '2026-12-07T18:00:00Z',
      validoHasta: '2026-12-07T18:30:00Z',
      estadoCupo: 'confirmado',
    })

    const user = userEvent.setup()
    render(<CupoPage />)

    expect(await screen.findByText('Mérida - Homún')).toBeInTheDocument()
    expect(screen.getByText('Cupo sin confirmar')).toBeInTheDocument()

    const botonSeis = screen.getByRole('button', { name: /6\s*libres/i })
    await user.click(botonSeis)

    await waitFor(() => {
      expect(registrarSpy).toHaveBeenCalledWith(100, {
        asientosDisponibles: 6,
        vigenciaMinutos: 30,
      })
    })

    expect(await screen.findByText(/Cupo actualizado para MER-HOM.*6 asientos disponibles/i)).toBeInTheDocument()
    expect(screen.getByText(/6 libres · hasta/i)).toBeInTheDocument()
  })

  it('permite cambiar el estado de la salida a en_curso', async () => {
    vi.spyOn(cupoApi, 'listarRutasOperador').mockResolvedValue([RUTAS_MOCK[0]])
    vi.spyOn(cupoApi, 'listarSalidasOperador').mockResolvedValue(SALIDAS_MOCK)
    const estadoSpy = vi.spyOn(cupoApi, 'actualizarEstadoSalidaOperador').mockResolvedValue({
      ...SALIDAS_MOCK[0],
      estado: 'en_curso',
    })

    const user = userEvent.setup()
    render(<CupoPage />)

    const botonIniciar = await screen.findByRole('button', { name: 'Registrar salida' })
    await user.click(botonIniciar)

    await waitFor(() => {
      expect(estadoSpy).toHaveBeenCalledWith(100, 'en_curso')
    })

    expect(await screen.findByText(/Estado de salida MER-HOM actualizado a "En curso"/i)).toBeInTheDocument()
  })

  it('muestra estado vacío cuando el operador no tiene salidas próximas', async () => {
    vi.spyOn(cupoApi, 'listarRutasOperador').mockResolvedValue([])
    vi.spyOn(cupoApi, 'listarSalidasOperador').mockResolvedValue([])

    render(<CupoPage />)

    expect(await screen.findByText(/Aún no tienes rutas asignadas/i)).toBeInTheDocument()
  })

  it('registra llegada únicamente cuando la combi está en curso', async () => {
    vi.spyOn(cupoApi, 'listarRutasOperador').mockResolvedValue(RUTAS_MOCK)
    vi.spyOn(cupoApi, 'listarSalidasOperador').mockResolvedValue([{ ...SALIDAS_MOCK[0], estado: 'en_curso' }])
    const cambiar = vi.spyOn(cupoApi, 'actualizarEstadoSalidaOperador').mockResolvedValue({ ...SALIDAS_MOCK[0], estado: 'finalizada' })
    const user = userEvent.setup()
    render(<CupoPage />)
    await user.click(await screen.findByRole('button', { name: 'Registrar llegada' }))
    await waitFor(() => expect(cambiar).toHaveBeenCalledWith(100, 'finalizada'))
    expect(screen.queryByRole('button', { name: 'Registrar llegada' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancelar salida' })).not.toBeInTheDocument()
  })

  it('filtra movimientos y no permite registrar llegada antes de salir', async () => {
    vi.spyOn(cupoApi, 'listarRutasOperador').mockResolvedValue(RUTAS_MOCK)
    vi.spyOn(cupoApi, 'listarSalidasOperador').mockResolvedValue(SALIDAS_MOCK)
    const user = userEvent.setup()
    render(<CupoPage />)
    await screen.findByRole('button', { name: 'Registrar salida' })
    expect(screen.queryByRole('button', { name: 'Registrar llegada' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Llegadas/ }))
    expect(screen.getByText('Sin movimientos en esta categoría')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Todos los movimientos/ }))
    expect(screen.getByRole('button', { name: 'Registrar salida' })).toBeInTheDocument()
  })
  it('permite al operador asignar una combi a una salida de su ruta', async () => {
    vi.spyOn(cupoApi, 'listarRutasOperador').mockResolvedValue(RUTAS_MOCK)
    vi.spyOn(cupoApi, 'listarSalidasOperador').mockResolvedValueOnce([]).mockResolvedValue(SALIDAS_MOCK)
    vi.spyOn(cupoApi, 'listarUnidadesOperador').mockResolvedValue([{ idUnidad: 5, identificador: 'COMBI-01', capacidad: 15 }])
    const crear = vi.spyOn(cupoApi, 'crearSalidaOperador').mockResolvedValue(SALIDAS_MOCK[0])
    const user = userEvent.setup()
    render(<CupoPage />)
    const abrir = await screen.findByRole('button', { name: '+ Asignar salida' })
    await waitFor(() => expect(abrir).toBeEnabled())
    await user.click(abrir)
    await screen.findByRole('option', { name: 'COMBI-01 · 15 asientos' })
    await user.selectOptions(screen.getByLabelText('Combi'), '5')
    const horario = screen.getByLabelText('Fecha y hora de salida')
    await user.type(horario, '2026-12-07T12:30')
    await user.click(screen.getByRole('button', { name: 'Guardar salida' }))
    await waitFor(() => expect(crear).toHaveBeenCalledWith({ idRuta: 1, idUnidad: 5, salidaProgramada: '2026-12-07T18:30:00.000Z' }))
    expect(await screen.findByRole('button', { name: 'Registrar salida' })).toBeInTheDocument()
  })

})
