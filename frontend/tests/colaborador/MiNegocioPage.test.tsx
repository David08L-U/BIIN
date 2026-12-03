import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MiNegocioPage from '../../src/features/colaborador/pages/MiNegocioPage'
import { colaboradorApi } from '../../src/features/colaborador/api'
import type { NegocioColaborador } from '../../src/features/colaborador/types'
import { api, ApiError } from '../../src/services/api'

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
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(api, 'get').mockResolvedValue({ items: [], cantidad: 0, promedio: null })
  })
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
    await user.click(screen.getByRole('button', { name: 'Disponibilidad manual: activa' }))
    await waitFor(() => expect(diaSpy).toHaveBeenCalledWith(100, false))
    expect(await screen.findByRole('button', { name: 'Cerrado temporalmente' })).toBeInTheDocument()

    // Enviar cambios a revisión
    await user.click(screen.getByRole('button', { name: 'Enviar cambios a revisión' }))
    await waitFor(() => expect(actualizarSpy).toHaveBeenCalledTimes(1))
    expect(await screen.findByText(/Cambios enviados a revisión/i)).toBeInTheDocument()
  })


  it('edita días y horas y envía el mismo contrato de horarios al backend', async () => {
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([NEGOCIO_MOCK])
    const guardar = vi.spyOn(colaboradorApi, 'actualizarNegocio').mockResolvedValue(NEGOCIO_MOCK)
    const user = userEvent.setup()
    render(<MiNegocioPage />)
    expect(await screen.findByLabelText('Apertura de Lunes, turno 1')).toHaveValue('08:00')
    await user.click(screen.getByRole('checkbox', { name: 'Abierto el Lunes' }))
    expect(screen.queryByLabelText('Apertura de Lunes, turno 1')).not.toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: 'Abierto el Martes' }))
    await user.clear(screen.getByLabelText('Apertura de Martes, turno 1'))
    await user.type(screen.getByLabelText('Apertura de Martes, turno 1'), '10:00')
    await user.click(screen.getByRole('button', { name: 'Enviar cambios a revisión' }))
    await waitFor(() => expect(guardar).toHaveBeenCalledWith(100, expect.objectContaining({ horarios: [{ diaSemana: 2, horaApertura: '10:00:00', horaCierre: '18:00:00' }] })))
  })

  it('rechaza turnos sin duración antes de enviar cambios', async () => {
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([NEGOCIO_MOCK])
    const guardar = vi.spyOn(colaboradorApi, 'actualizarNegocio')
    const user = userEvent.setup()
    render(<MiNegocioPage />)
    const cierre = await screen.findByLabelText('Cierre de Lunes, turno 1')
    await user.clear(cierre)
    await user.type(cierre, '08:00')
    await user.click(screen.getByRole('button', { name: 'Enviar cambios a revisión' }))
    expect(await screen.findByText(/apertura y un cierre diferentes/)).toBeInTheDocument()
    expect(guardar).not.toHaveBeenCalled()
  })

  it('conserva varios turnos y detecta superposiciones antes de guardar', async () => {
    const horarios = [...NEGOCIO_MOCK.horarios, { diaSemana: 1, horaApertura: '23:00:00', horaCierre: '23:30:00' }]
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([{ ...NEGOCIO_MOCK, horarios }])
    const guardar = vi.spyOn(colaboradorApi, 'actualizarNegocio').mockResolvedValue(NEGOCIO_MOCK)
    const user = userEvent.setup()
    render(<MiNegocioPage />)
    const apertura = await screen.findByLabelText('Apertura de Lunes, turno 2')
    expect(apertura).toHaveValue('23:00')
    await user.clear(apertura)
    await user.type(apertura, '21:00')
    await user.click(screen.getByRole('button', { name: 'Enviar cambios a revisión' }))
    expect(await screen.findByText(/no deben superponerse/)).toBeInTheDocument()
    expect(guardar).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Quitar turno 2 de Lunes' }))
    await user.click(screen.getByRole('button', { name: 'Agregar turno de Lunes' }))
    const nuevo = screen.getByLabelText('Apertura de Lunes, turno 2')
    await user.type(nuevo, '23:00')
    await user.type(screen.getByLabelText('Cierre de Lunes, turno 2'), '23:30')
    await user.click(screen.getByRole('button', { name: 'Enviar cambios a revisión' }))
    await waitFor(() => expect(guardar).toHaveBeenCalledWith(100, expect.objectContaining({ horarios })))
  })

  it('muestra fotografía y horarios legibles y enlaza la ficha publicada sin repetir ubicación', async () => {
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([{ ...NEGOCIO_MOCK, fotografias: [{ idFotografia: 1, urlArchivo: '/comercio.jpg', textoAlternativo: 'Fachada de Cocina Kinich', orden: 1 }] }])
    render(<MiNegocioPage />)
    expect(await screen.findByRole('img', { name: 'Fachada de Cocina Kinich' })).toHaveAttribute('src', '/comercio.jpg')
    expect(screen.getByLabelText('Ubicación registrada')).toHaveValue('Izamal')
    expect(screen.getByRole('region', { name: 'Vista previa del horario semanal' })).toHaveTextContent('Lunes08:00 – 22:00')
    expect(screen.getByRole('link', { name: /Abrir ficha publicada/ })).toHaveAttribute('href', '/explorar/negocio/100')
    expect(screen.queryByText(/una línea: día 0-6/)).not.toBeInTheDocument()
  })

  it('crea desde el estado vacío con catálogos y selecciona el negocio pendiente', async () => {
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([])
    vi.spyOn(colaboradorApi, 'municipios').mockResolvedValue([{ idMunicipio: 1, nombre: 'Izamal' }])
    vi.spyOn(colaboradorApi, 'categorias').mockResolvedValue([{ idCategoria: 10, nombre: 'Gastronomía' }])
    vi.spyOn(colaboradorApi, 'localidades').mockResolvedValue([{ idLocalidad: 1, nombre: 'Izamal', idMunicipio: 1, municipio: 'Izamal' }])
    const crear = vi.spyOn(colaboradorApi, 'crearNegocio').mockResolvedValue({ ...NEGOCIO_MOCK, estadoRevision: 'pendiente', estadoPublicacion: 'pendiente', motivoRechazo: null })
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
    await waitFor(() => expect(crear).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'Cocina Kinich', idLocalidad: 1, idCategorias: [10], latitud: null, longitud: null,
      horarios: [{ diaSemana: 1, horaApertura: '09:00:00', horaCierre: '18:00:00' }] })))
    expect(await screen.findByText(/Negocio creado. En revisión por el admin/)).toBeInTheDocument()
    expect(screen.getByLabelText('Nombre del negocio')).toHaveValue('Cocina Kinich')
    expect(screen.getByText('En revisión por el admin')).toBeInTheDocument()
  })

  it('muestra aviso cuando el colaborador aún no tiene negocios asignados', async () => {
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([])
    render(<MiNegocioPage />)
    expect(await screen.findByText(/Aún no tienes negocios asignados/i)).toBeInTheDocument()
  })

  it('muestra indicadores y opiniones reales y conserva el acceso al editor', async () => {
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([NEGOCIO_MOCK])
    vi.mocked(api.get).mockResolvedValue({ cantidad: 1, promedio: 4, items: [{ idOpinion: 7, autor: 'Visitante de prueba', estrellas: 4, comentario: 'Comentario de prueba', fecha: '2026-12-01T18:00:00Z' }] })
    render(<MiNegocioPage />)
    expect(await screen.findByText('Comentario de prueba')).toBeInTheDocument()
    expect(screen.getByText('4 / 5')).toBeInTheDocument()
    expect(screen.getByText('80%')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Editar mi ficha/ })).toHaveAttribute('href', '#colab-edicion')
    expect(api.get).toHaveBeenCalledWith('/explorar/100/opiniones?pagina=1', expect.any(AbortSignal))
  })

  it('no consulta opiniones ni ofrece ficha pública para un negocio pendiente', async () => {
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([{ ...NEGOCIO_MOCK, estadoPublicacion: 'pendiente' }])
    render(<MiNegocioPage />)
    expect(await screen.findByText(/Las opiniones estarán disponibles/)).toBeInTheDocument()
    expect(api.get).not.toHaveBeenCalled()
    expect(screen.queryByRole('link', { name: /Abrir ficha publicada/ })).not.toBeInTheDocument()
  })

  it('distingue las opiniones no disponibles de una lista vacía y permite reintentar errores de red', async () => {
    vi.spyOn(colaboradorApi, 'listarMisNegocios').mockResolvedValue([NEGOCIO_MOCK])
    vi.mocked(api.get).mockRejectedValueOnce(new ApiError(503, 'No disponible')).mockResolvedValueOnce({ items: [], cantidad: 0, promedio: null })
    const user = userEvent.setup()
    render(<MiNegocioPage />)
    await user.click(await screen.findByRole('button', { name: 'Reintentar opiniones' }))
    expect(await screen.findByText('Aún no hay opiniones sobre tu negocio.')).toBeInTheDocument()
  })
})
