import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PlanificadorPage from '../../src/features/mi-viaje/pages/PlanificadorPage'
import { cargarContextoPlanApi } from '../../src/features/mi-viaje/hooks/useContextoPlanApi'
import * as offline from '../../src/offline'
import { contexto, itinerario, montar, pagina, recorrido, resumenRecorrido, ruta, simularApi } from './fixtures'

vi.mock('../../src/maps/MapaRecorrido', () => ({ default: () => <div>Mapa de prueba</div> }))
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })
const entrada = '/rutas/901/itinerario?recorrido=551&inicio=2090-12-01&fin=2090-12-02&presupuesto=250'
function responder(url: URL, init: RequestInit) {
  if (init.method === 'POST') return itinerario()
  if (url.pathname === '/api/rutas/901') return ruta()
  if (url.pathname === '/api/recorridos/551') return recorrido()
  return pagina([resumenRecorrido()])
}
describe('pantalla compartida de planificación', () => {
  it('guarda el recomendado en el servidor y abre el id devuelto', async () => {
    const fetch = simularApi(responder)
    montar(<PlanificadorPage modo="recomendado" />, '/rutas/:id/itinerario', entrada, contexto(), [{ path: '/mi-viaje/:id', element: <h1>Viaje del servidor</h1> }])
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar itinerario en mi cuenta' }))
    expect(await screen.findByRole('heading', { name: 'Viaje del servidor' })).toBeInTheDocument()
    const escritura = fetch.mock.calls.find(c => c[0] === '/api/itinerarios/desde-recorrido/551' && c[1]?.method === 'POST')
    expect(escritura).toBeDefined()
    expect(JSON.parse(escritura![1]!.body as string)).not.toHaveProperty('presupuestoEstimado')
  })
  it('mantiene la configuración antes de pedir sesión sin crear itinerarios', async () => {
    const fetch = simularApi(responder)
    const { router } = montar(<PlanificadorPage modo="recomendado" />, '/rutas/:id/itinerario', entrada, contexto(null), [{ path: '/login', element: <h1>Acceso</h1> }])
    fireEvent.change(await screen.findByLabelText('Nombre del itinerario'), { target: { value: 'Mi borrador personal' } })
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión para guardar' }))
    await screen.findByRole('heading', { name: 'Acceso' })
    expect(router.state.location.state.desde).toContain('nombre=Mi+borrador+personal')
    expect(router.state.location.state.desde).not.toContain('presupuesto')
    expect(fetch.mock.calls.filter(c => c[1]?.method === 'POST')).toHaveLength(0)
  })
  it('permite quitar y reordenar etapas sin perder selección al alternar modo', async () => {
    simularApi(responder)
    const { router } = montar(<PlanificadorPage modo="personalizado" />, '/rutas/:id/itinerario', entrada)
    const orden = await screen.findByRole('heading', { name: 'Orden de visita' })
    fireEvent.change(screen.getByLabelText('Duración de la visita'), { target: { value: 'medio-dia' } })
    fireEvent.click(screen.getByRole('button', { name: 'Subir [PRUEBA] Cocina' }))
    expect(new URLSearchParams(router.state.location.search).get('seleccion')).toBe('2,1')
    expect(within(orden.parentElement!).getAllByRole('listitem')[0]).toHaveTextContent('Cocina')
    fireEvent.click(screen.getByLabelText('Seleccionar [PRUEBA] Museo'))
    expect(new URLSearchParams(router.state.location.search).get('seleccion')).toBe('2')
    expect(screen.getByRole('link', { name: 'Recomendado' }).getAttribute('href')).toContain('seleccion=2')
    expect(screen.getByRole('link', { name: 'Recomendado' }).getAttribute('href')).toContain('duracion=medio-dia')
  })
  it('mantiene dos fechas consecutivas y la selección al cambiar de modo sin escribir en la API', async () => {
    const fetch = simularApi(responder)
    montar(<PlanificadorPage modo="personalizado" />, '/rutas/:id/personalizar',
      '/rutas/901/personalizar?recorrido=551&duracion=fin-de-semana&inicio=2090-12-31&seleccion=2,1&hora=09:00')
    expect(await screen.findByLabelText('Segunda jornada')).toHaveValue('2091-01-01')
    fireEvent.click(screen.getByRole('button', { name: 'Generar mi itinerario personalizado' }))
    expect(screen.getByRole('heading', { name: 'Jornada 1 · 2090-12-31' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Jornada 2 · 2091-01-01' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Consejos de viaje BIIN' })).toBeInTheDocument()
    const href = screen.getByRole('link', { name: 'Recomendado' }).getAttribute('href')!
    const parametros = new URL(href, 'https://biin.test').searchParams
    expect(parametros.get('duracion')).toBe('fin-de-semana')
    expect(parametros.get('seleccion')).toBe('2,1')
    expect(screen.getByText(/requiere una actualización de la API/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Guardar itinerario en mi cuenta' })).not.toBeInTheDocument()
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
  })
  it('genera el recomendado con todas las etapas publicadas, aunque el borrador venga de personalizado', async () => {
    const datos = recorrido()
    datos.etapas[0].titulo = 'Cenote publicado'
    simularApi((url, init) => url.pathname === '/api/recorridos/551' ? datos : responder(url, init))
    montar(<PlanificadorPage modo="recomendado" />, '/rutas/:id/itinerario',
      `${entrada}&duracion=medio-dia&seleccion=2&hora=09:00`)
    fireEvent.click(await screen.findByRole('button', { name: 'Generar itinerario recomendado' }))
    const vista = screen.getByRole('heading', { name: 'Vista previa del itinerario' }).parentElement!
    expect(vista).toHaveTextContent('09:00–09:45 · Cenote publicado')
    expect(screen.getByRole('heading', { name: 'Cuida el cenote' })).toBeInTheDocument()
  })
  it.each([
    ['recomendado', 'Generar itinerario recomendado'],
    ['personalizado', 'Generar mi itinerario personalizado'],
  ] as const)('conserva el borrador vencido en modo %s y bloquea su generación', async (modo, boton) => {
    simularApi(responder)
    montar(<PlanificadorPage modo={modo} />, '/rutas/:id/itinerario',
      '/rutas/901/itinerario?recorrido=551&inicio=2020-01-01&duracion=medio-dia&hora=09:00')
    expect(await screen.findByLabelText('Fecha de inicio')).toHaveValue('2020-01-01')
    expect(screen.getByText(/La fecha del borrador ya pasó/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: boton }))
    expect(screen.getByRole('alert')).toHaveTextContent('anterior a hoy en Yucatán')
    expect(screen.queryByRole('heading', { name: 'Vista previa del itinerario' })).not.toBeInTheDocument()
  })
  it('revalida la fecha y la hora al generar con el formulario abierto', async () => {
    simularApi(responder)
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date('2026-12-02T05:40:00Z'))
      montar(<PlanificadorPage modo="recomendado" />, '/rutas/:id/itinerario',
        '/rutas/901/itinerario?recorrido=551&inicio=2026-12-01&duracion=medio-dia&hora=20:00')
      const boton = await screen.findByRole('button', { name: 'Generar itinerario recomendado' })
      fireEvent.click(boton)
      expect(screen.getByRole('alert')).toHaveTextContent('La hora de inicio ya pasó')
      vi.setSystemTime(new Date('2026-12-02T06:00:00Z'))
      act(() => window.dispatchEvent(new Event('focus')))
      expect(screen.getByLabelText('Fecha de inicio')).toHaveAttribute('min', '2026-12-02')
      fireEvent.click(boton)
      expect(screen.getByRole('alert')).toHaveTextContent('anterior a hoy en Yucatán')
      fireEvent.change(screen.getByLabelText('Fecha de inicio'), { target: { value: '2026-12-02' } })
      fireEvent.change(screen.getByLabelText('Hora de inicio en Yucatán'), { target: { value: '' } })
      fireEvent.click(boton)
      expect(screen.getByRole('alert')).toHaveTextContent('Indica una hora válida')
    } finally { vi.useRealTimers() }
  })
  it('guarda una estancia solo con capacidad confirmada y abre el itinerario que devuelve la API', async () => {
    const datos = recorrido()
    datos.etapas.forEach(etapa => { etapa.latitud = 21; etapa.longitud = -89 })
    const fetch = simularApi((url, init) => {
      if (url.pathname === '/api/itinerarios/por-jornadas/v1') return { version: 1 }
      if (url.pathname === '/api/recorridos/551') return datos
      if (init.method === 'POST') return { itinerario: itinerario(789), jornadas: [] }
      return responder(url, init)
    })
    const { router } = montar(<PlanificadorPage modo="personalizado" />, '/rutas/:id/itinerario',
      `${entrada}&duracion=medio-dia&seleccion=2,1&hora=09:00`, contexto(),
      [{ path: '/mi-viaje/:id', element: <h1>Viaje confirmado</h1> }])
    fireEvent.click(await screen.findByRole('button', { name: 'Generar mi itinerario personalizado' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar itinerario en mi cuenta' }))
    expect(await screen.findByRole('heading', { name: 'Viaje confirmado' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/mi-viaje/789')
    const escritura = fetch.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(escritura[0]).toBe('/api/itinerarios/por-jornadas/v1/desde-recorrido/551')
    expect(JSON.parse(escritura[1]!.body as string)).toMatchObject({
      modalidad: 'medio-dia', ordenesEtapas: [2, 1], modo: 'personalizado', idRuta: 901, horaInicioLocal: '09:00:00',
    })
  })
  it('rechaza un recorrido de otro destino antes de consultar sus etapas', async () => {
    const fetch = simularApi(responder)
    await expect(cargarContextoPlanApi('901', undefined, '999')).rejects.toThrow(/no pertenece/)
    expect(fetch.mock.calls.some(c => c[0] === '/api/recorridos/999')).toBe(false)
  })
  it('comunica ausencia de recomendaciones sin recuperar datos fijos', async () => {
    simularApi(url => url.pathname === '/api/rutas/901' ? ruta() : pagina([]))
    montar(<PlanificadorPage modo="recomendado" />, '/rutas/:id/itinerario', entrada.split('?')[0])
    expect(await screen.findByText('No hay recorridos publicados para este destino.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Guardar itinerario/ })).not.toBeInTheDocument()
  })
  it('rechaza crear una visita pasada aunque llegue en el enlace', async () => {
    const fetch = simularApi(responder)
    montar(<PlanificadorPage modo="personalizado" />, '/rutas/:id/itinerario', '/rutas/901/itinerario?recorrido=551&inicio=2020-12-01&fin=2020-12-02')
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar itinerario en mi cuenta' }))
    expect(screen.getByRole('alert')).toHaveTextContent('anterior a hoy en Yucatán')
    expect(fetch.mock.calls.some(c => c[1]?.method === 'POST')).toBe(false)
  })
  it('evita guardar fechas inválidas y selecciones sin actividades', async () => {
    const fetch = simularApi(responder)
    montar(<PlanificadorPage modo="personalizado" />, '/rutas/:id/itinerario', entrada)
    fireEvent.change(await screen.findByLabelText('Fecha final'), { target: { value: '2026-11-30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar itinerario en mi cuenta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('anterior')
    expect(fetch.mock.calls.filter(c => c[1]?.method === 'POST')).toHaveLength(0)
    fireEvent.change(screen.getByLabelText('Fecha final'), { target: { value: '2026-12-02' } })
    fireEvent.click(screen.getByLabelText('Seleccionar [PRUEBA] Museo'))
    fireEvent.click(screen.getByLabelText('Seleccionar [PRUEBA] Cocina'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar itinerario en mi cuenta' })).toBeDisabled())
  })
  it('muestra directamente las paradas y el mapa del recorrido guardado al abrir sin conexión', async () => {
    const spy = vi.spyOn(offline, 'obtenerRecorridoOffline').mockResolvedValue({
      id: 551,
      titulo: '[PRUEBA] Recorrido',
      datos: recorrido(),
      guardadoEn: '2026-12-02T16:00:00Z',
      actualizadoEn: '2026-12-02T16:00:00Z',
    })
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    try {
      montar(<PlanificadorPage modo="recomendado" />, '/recorridos/:idRecorrido/itinerario', '/recorridos/551/itinerario')
      const seccion = (await screen.findByRole('heading', { name: 'Paradas del recorrido guardado' })).parentElement!
      expect(screen.getByText(/Copia del recorrido sin conexión/)).toBeInTheDocument()
      expect(within(seccion).getByText(/\[PRUEBA\] Museo/)).toBeInTheDocument()
      expect(within(seccion).getAllByText(/\[PRUEBA\] Cocina/).length).toBeGreaterThanOrEqual(1)
      expect(screen.queryByRole('button', { name: 'Generar itinerario recomendado' })).not.toBeInTheDocument()
    } finally {
      spy.mockRestore()
    }
  })
})
