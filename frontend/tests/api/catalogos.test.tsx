import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import RutasPage from '../../src/features/transporte/pages/RutasPage'
import InicioPage from '../../src/features/transporte/pages/InicioPage'
import PlanificadorPage from '../../src/features/mi-viaje/pages/PlanificadorPage'
import MiViajePage from '../../src/features/mi-viaje/pages/MiViajePage'
import { contexto, montar, pagina, recorrido, resumenRecorrido, resumenRuta, simularApi } from './fixtures'

vi.mock('../../src/features/transporte/components/MapaInicio', () => ({ default: () => <div>Mapa de Inicio</div> }))
vi.mock('../../src/maps/MapaRecorrido', () => ({ default: () => <div>Mapa de visita</div> }))
afterEach(() => vi.unstubAllGlobals())

describe('catálogos publicados', () => {
  it('muestra un destino adicional y enlaces con ids de la API', async () => {
    simularApi(() => pagina([resumenRuta(1234, 'Destino adicional')]))
    montar(<RutasPage />, '/rutas', '/rutas')
    expect(await screen.findByRole('link', { name: 'Ver ruta a Destino adicional' })).toHaveAttribute('href', '/rutas/1234')
    expect(screen.queryByText('Izamal')).not.toBeInTheDocument()
  })
  it('combina búsqueda del servidor con filtros del catálogo completo', async () => {
    const fetch = simularApi(() => pagina([{ ...resumenRuta(1, 'A'), totalParadas: 2 }, { ...resumenRuta(2, 'B'), totalParadas: 5 }]))
    montar(<RutasPage />, '/rutas', '/rutas')
    await screen.findByRole('link', { name: 'Ver ruta a B' })
    fireEvent.click(screen.getByRole('button', { name: 'Sin paradas intermedias' }))
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Ver ruta a B' })).not.toBeInTheDocument())
    expect(await screen.findByRole('link', { name: 'Ver ruta a A' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Buscar rutas o destinos'), { target: { value: 'Homún & Mérida' } })
    await waitFor(() => expect(fetch.mock.calls.some(c => new URL(String(c[0]), 'https://biin.test').searchParams.get('busqueda') === 'Homún & Mérida')).toBe(true))
  })
  it('distingue un catálogo vacío de un error de conexión', async () => {
    simularApi(() => pagina([]))
    montar(<RutasPage />, '/rutas', '/rutas')
    expect(await screen.findByRole('heading', { name: 'No encontramos rutas' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
  it('Inicio usa los mismos ids sin tarifas del prototipo', async () => {
    simularApi(() => pagina([{ ...resumenRuta(555, 'Nuevo pueblo'), tarifaAproximada: 7.5 }]))
    montar(<InicioPage />, '/', '/')
    expect(await screen.findByRole('link', { name: 'Ver ruta a Nuevo pueblo' })).toHaveAttribute('href', '/rutas/555')
    expect(screen.getByText(/7.50/)).toBeInTheDocument()
  })
  const rutasPlan = [
    { path: '/recorridos', element: <PlanificadorPage modo="recomendado" /> },
    { path: '/recorridos/personalizar', element: <PlanificadorPage modo="personalizado" /> },
  ] as const

  it.each([['/', 'Itinerario'], ['/mi-viaje', 'Preparar otro itinerario']])('abre la configuración desde %s', async (path, enlace) => {
    simularApi(url => url.pathname === '/api/rutas' ? pagina([resumenRuta()]) : [])
    montar(path === '/' ? <InicioPage /> : <MiViajePage />, path, path, undefined, [...rutasPlan])
    fireEvent.click(await screen.findByRole('link', { name: enlace }))
    expect(await screen.findByRole('heading', { name: 'Configura tu visita' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Pueblo' })).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Generar itinerario recomendado' })).toBeDisabled()
    expect(screen.queryByRole('heading', { name: 'Elige tu recorrido' })).not.toBeInTheDocument()
  })

  it('conserva localidad, dos jornadas, hora y selección entre modos y al reconstruir el formulario', async () => {
    const fetch = simularApi(url => {
      if (url.pathname === '/api/catalogos/localidades') return [{ idLocalidad: 802, nombre: 'Izamal', municipio: 'Izamal' }]
      if (url.pathname === '/api/recorridos/777') return recorrido(777, 'Izamal')
      if (url.pathname === '/api/recorridos') return pagina([resumenRecorrido(777)])
      return new Response(null, { status: 404 })
    })
    const { router, unmount } = montar(rutasPlan[0].element, '/recorridos', '/recorridos?inicio=2090-12-20&hora=09:00', undefined, [rutasPlan[1]])
    await screen.findByRole('option', { name: 'Izamal' })
    fireEvent.change(screen.getByLabelText('Pueblo'), { target: { value: '802' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Generar itinerario recomendado' })).toBeEnabled())
    fireEvent.change(screen.getByLabelText('Duración de la visita'), { target: { value: 'fin-de-semana' } })
    expect(screen.getByLabelText('Segunda jornada')).toHaveValue('2090-12-21')
    expect(screen.queryByRole('heading', { name: 'Vista previa del itinerario' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Personalizado' }))
    fireEvent.click(await screen.findByRole('button', { name: /Subir.*Cocina/ }))
    expect(new URLSearchParams(router.state.location.search).get('seleccion')).toBe('2,1')
    const entrada = router.state.location.pathname + router.state.location.search
    unmount()
    montar(rutasPlan[1].element, '/recorridos/personalizar', entrada, undefined, [rutasPlan[0]])
    expect(await screen.findByRole('button', { name: /Bajar.*Cocina/ })).toBeEnabled()
    expect(screen.getByLabelText('Pueblo')).toHaveValue('802')
    expect(screen.getByLabelText('Hora de inicio en Yucatán')).toHaveValue('09:00')
    fireEvent.click(screen.getByRole('button', { name: 'Generar mi itinerario personalizado' }))
    expect(await screen.findByRole('heading', { name: 'Vista previa del itinerario' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Consejos de viaje BIIN' })).toBeInTheDocument()
    expect(fetch.mock.calls.some(c => String(c[0]).includes('idLocalidadBase=802'))).toBe(true)
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
  })

  it('abre el enlace de Explorar con su localidad y rechaza una fecha pasada del borrador', async () => {
    simularApi(url => url.pathname === '/api/catalogos/localidades' ? [{ idLocalidad: 802, nombre: 'Izamal', municipio: 'Izamal' }] :
      url.pathname === '/api/recorridos/777' ? recorrido(777, 'Izamal') : pagina([resumenRecorrido(777)]))
    montar(rutasPlan[0].element, '/recorridos', '/recorridos?localidad=802&inicio=2020-01-01&hora=09:00')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Generar itinerario recomendado' })).toBeEnabled())
    expect(screen.getByLabelText('Pueblo')).toHaveValue('802')
    fireEvent.click(screen.getByRole('button', { name: 'Generar itinerario recomendado' }))
    expect(screen.getByRole('alert')).toHaveTextContent('anterior a hoy en Yucatán')
  })

  it('conserva el pueblo y la estancia para volver del acceso cuando la API admite guardar', async () => {
    const detalle = recorrido(777, 'Izamal')
    detalle.etapas.forEach(e => { e.latitud = 21; e.longitud = -89 })
    const fetch = simularApi(url => {
      if (url.pathname === '/api/catalogos/localidades') return [{ idLocalidad: 802, nombre: 'Izamal', municipio: 'Izamal' }]
      if (url.pathname === '/api/recorridos/777') return detalle
      if (url.pathname === '/api/itinerarios/por-jornadas/v1') return { version: 1 }
      return pagina([resumenRecorrido(777)])
    })
    const { router } = montar(rutasPlan[0].element, '/recorridos',
      '/recorridos?localidad=802&inicio=2090-12-20&hora=09:00&duracion=medio-dia', contexto(null),
      [{ path: '/login', element: <h1>Acceso de prueba</h1> }])
    await waitFor(() => expect(screen.getByRole('button', { name: 'Generar itinerario recomendado' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Generar itinerario recomendado' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Iniciar sesión para guardar' }))
    expect(await screen.findByRole('heading', { name: 'Acceso de prueba' })).toBeInTheDocument()
    const regreso = new URL(router.state.location.state.desde, 'https://biin.test')
    expect(regreso.pathname).toBe('/recorridos')
    expect(Object.fromEntries(regreso.searchParams)).toMatchObject({ localidad: '802', duracion: 'medio-dia', inicio: '2090-12-20', hora: '09:00' })
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
  })
})
