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
  precioMinimoAprox: 120,
  precioMaximoAprox: 280,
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
  actividad: {
    promedioCalificacion: 4.8,
    totalOpiniones: 2,
    totalFavoritos: 14,
    opinionesRecientes: [
      {
        idOpinion: 1,
        autor: 'David Canche',
        fecha: '2026-12-06T16:00:00Z',
        comentario: 'Excelente cochinita y atención rápida.',
        estrellas: 5,
        fotos: [],
      },
    ],
  },
}

describe('MiNegocioPage (Panel de Colaboradores)', () => {
  beforeEach(() => vi.restoreAllMocks())
  afterEach(() => vi.restoreAllMocks())

  it('muestra el tablero resumido sin formulario abierto por defecto, KPIs reales, switch rápido y editor bajo demanda', async () => {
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

    // Vista resumen inicial: no despliega el formulario por defecto
    expect(await screen.findByText(/Motivo del administrador:/i)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByText(/hotel|hospedaje|check-in/i)).not.toBeInTheDocument()

    // KPIs y reseñas conectadas
    expect(screen.getByText('4.8')).toBeInTheDocument()
    expect(screen.getByText('14')).toBeInTheDocument()
    expect(screen.getByText('David Canche')).toBeInTheDocument()
    expect(screen.getByText(/Excelente cochinita/i)).toBeInTheDocument()

    // Switch rápido Abierto hoy -> Cerrado hoy
    await user.click(screen.getByRole('button', { name: /Abierto hoy/i }))
    await waitFor(() => expect(diaSpy).toHaveBeenCalledWith(100, false))
    expect(await screen.findByRole('button', { name: /Cerrado hoy/i })).toBeInTheDocument()

    // Abrir editor de ficha bajo demanda y enviar cambios a revisión
    await user.click(screen.getByRole('button', { name: 'Editar ficha' }))
    expect(screen.getByRole('dialog', { name: /Editar ficha del negocio/i })).toBeInTheDocument()
    expect(screen.getByText('Detalles de Restaurante / Comercio local')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Enviar cambios a revisión' }))
    await waitFor(() => expect(actualizarSpy).toHaveBeenCalledTimes(1))
    expect(await screen.findByText(/Cambios enviados a revisión/i)).toBeInTheDocument()
  })

  it('edita días y horas desde el modal de horarios y envía el mismo contrato al backend', async () => {
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([NEGOCIO_MOCK])
    const guardar = vi.spyOn(colaboradorApi, 'actualizarNegocio').mockResolvedValue(NEGOCIO_MOCK)
    const user = userEvent.setup()
    render(<MiNegocioPage />)

    await user.click(await screen.findByRole('button', { name: 'Ajustar horarios' }))
    expect(await screen.findByLabelText('Apertura de Lunes, turno 1')).toHaveValue('08:00')
    await user.click(screen.getByRole('checkbox', { name: 'Abierto el Lunes' }))
    expect(screen.queryByLabelText('Apertura de Lunes, turno 1')).not.toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: 'Abierto el Martes' }))
    await user.clear(screen.getByLabelText('Apertura de Martes, turno 1'))
    await user.type(screen.getByLabelText('Apertura de Martes, turno 1'), '10:00')
    await user.click(screen.getByRole('button', { name: 'Guardar horarios' }))
    await waitFor(() =>
      expect(guardar).toHaveBeenCalledWith(
        100,
        expect.objectContaining({
          horarios: [{ diaSemana: 2, horaApertura: '10:00:00', horaCierre: '18:00:00' }],
        }),
      ),
    )
  })

  it('rechaza turnos sin duración antes de enviar cambios', async () => {
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([NEGOCIO_MOCK])
    const guardar = vi.spyOn(colaboradorApi, 'actualizarNegocio')
    const user = userEvent.setup()
    render(<MiNegocioPage />)

    await user.click(await screen.findByRole('button', { name: 'Ajustar horarios' }))
    const cierre = await screen.findByLabelText('Cierre de Lunes, turno 1')
    await user.clear(cierre)
    await user.type(cierre, '08:00')
    await user.click(screen.getByRole('button', { name: 'Guardar horarios' }))
    expect(await screen.findByText(/apertura y un cierre diferentes/)).toBeInTheDocument()
    expect(guardar).not.toHaveBeenCalled()
  })

  it('conserva varios turnos y detecta superposiciones antes de guardar', async () => {
    const horarios = [...NEGOCIO_MOCK.horarios, { diaSemana: 1, horaApertura: '23:00:00', horaCierre: '23:30:00' }]
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([{ ...NEGOCIO_MOCK, horarios }])
    const guardar = vi.spyOn(colaboradorApi, 'actualizarNegocio').mockResolvedValue(NEGOCIO_MOCK)
    const user = userEvent.setup()
    render(<MiNegocioPage />)

    await user.click(await screen.findByRole('button', { name: 'Ajustar horarios' }))
    const apertura = await screen.findByLabelText('Apertura de Lunes, turno 2')
    expect(apertura).toHaveValue('23:00')
    await user.clear(apertura)
    await user.type(apertura, '21:00')
    await user.click(screen.getByRole('button', { name: 'Guardar horarios' }))
    expect(await screen.findByText(/no deben superponerse/)).toBeInTheDocument()
    expect(guardar).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Quitar turno 2 de Lunes' }))
    await user.click(screen.getByRole('button', { name: 'Agregar turno de Lunes' }))
    const nuevo = screen.getByLabelText('Apertura de Lunes, turno 2')
    await user.type(nuevo, '23:00')
    await user.type(screen.getByLabelText('Cierre de Lunes, turno 2'), '23:30')
    await user.click(screen.getByRole('button', { name: 'Guardar horarios' }))
    await waitFor(() => expect(guardar).toHaveBeenCalledWith(100, expect.objectContaining({ horarios })))
  })

  it('muestra fotografía principal, horario semanal y enlace a la ficha pública', async () => {
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([
      {
        ...NEGOCIO_MOCK,
        fotografias: [{ idFotografia: 1, urlArchivo: '/comercio.jpg', textoAlternativo: 'Fachada de Cocina Kinich', orden: 1 }],
      },
    ])
    render(<MiNegocioPage />)
    expect(await screen.findByRole('img', { name: 'Fachada de Cocina Kinich' })).toHaveAttribute('src', '/comercio.jpg')
    expect(screen.getByRole('list', { name: 'Horario semanal publicado' })).toHaveTextContent(/Lunes.*08:00 – 22:00/)
    expect(screen.getByRole('link', { name: /Ver ficha pública/ })).toHaveAttribute('href', '/explorar/negocio/100')
  })

  it('crea desde el estado vacío con catálogos y muestra el negocio pendiente en el tablero', async () => {
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([])
    vi.spyOn(colaboradorApi, 'municipios').mockResolvedValue([{ idMunicipio: 1, nombre: 'Izamal' }])
    vi.spyOn(colaboradorApi, 'categorias').mockResolvedValue([{ idCategoria: 10, nombre: 'Gastronomía' }])
    vi.spyOn(colaboradorApi, 'localidades').mockResolvedValue([{ idLocalidad: 1, nombre: 'Izamal', idMunicipio: 1, municipio: 'Izamal' }])
    const crear = vi.spyOn(colaboradorApi, 'crearNegocio').mockResolvedValue({
      ...NEGOCIO_MOCK,
      estadoRevision: 'pendiente',
      estadoPublicacion: 'pendiente',
      motivoRechazo: null,
    })
    const user = userEvent.setup()
    render(<MiNegocioPage />)
    await user.click(await screen.findByRole('button', { name: 'Crear mi primer negocio' }))
    await user.type(await screen.findByLabelText('Nombre del negocio'), 'Cocina Kinich')
    await user.selectOptions(screen.getByLabelText('Municipio'), '1')
    await waitFor(() => expect(screen.getByLabelText('Pueblo / localidad')).not.toBeDisabled())
    await user.selectOptions(screen.getByLabelText('Pueblo / localidad'), '1')
    await user.click(screen.getByRole('checkbox', { name: 'Gastronomía' }))
    await user.click(screen.getByRole('checkbox', { name: 'Abierto el Lunes' }))
    await user.click(screen.getByRole('button', { name: 'Crear negocio y enviar a revisión' }))
    await waitFor(() =>
      expect(crear).toHaveBeenCalledWith(
        expect.objectContaining({
          titulo: 'Cocina Kinich',
          idLocalidad: 1,
          idCategorias: [10],
          latitud: null,
          longitud: null,
          horarios: [{ diaSemana: 1, horaApertura: '09:00:00', horaCierre: '18:00:00' }],
        }),
      ),
    )
    expect(await screen.findByText(/Negocio creado. En revisión por el admin/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Cocina Kinich' })).toBeInTheDocument()
    expect(screen.getByText('En revisión por el admin')).toBeInTheDocument()
  })

  it('muestra aviso cuando el colaborador aún no tiene negocios asignados', async () => {
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([])
    render(<MiNegocioPage />)
    expect(await screen.findByText(/Aún no tienes negocios asignados/i)).toBeInTheDocument()
  })
})
