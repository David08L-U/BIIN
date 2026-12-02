import { act, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PlanificadorPage from '../../src/features/mi-viaje/pages/PlanificadorPage'
import DetalleRutaPage from '../../src/features/transporte/pages/DetalleRutaPage'
import { montar, pagina, recorrido, resumenRecorrido, resumenRuta, ruta, simularApi } from './fixtures'

vi.mock('../../src/maps/MapaRecorrido', () => ({ default: () => <div>Mapa de prueba</div> }))
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

describe('un detalle para todos los destinos', () => {
  it('usa el respaldo fotografico del mismo lugar si falla la portada publicada', async () => {
    const titulo = 'Convento de San Antonio de Padua — Izamal'
    simularApi(url => {
      if (url.pathname === '/api/rutas/901') return ruta(901, 'Izamal')
      if (url.pathname === '/api/lugares/721') return {
        idRecurso: 721, titulo, descripcion: 'Convento publicado',
        ubicacion: { idLocalidad: 802, municipio: 'Izamal' },
        fotografias: [{ orden: 1, urlArchivo: '/foto-izamal.jpg' }],
      }
      if (url.pathname === '/api/explorar') return pagina([{ idRecurso: 721, tipo: 'lugar', titulo, fotoPrincipal: '/foto-izamal.jpg' }])
      if (url.pathname === '/api/recorridos/551') return recorrido(551, 'Izamal')
      return pagina([resumenRecorrido()])
    })
    montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/901')
    const tarjeta = await screen.findByRole('region', { name: 'Hacer mi itinerario' })
    const publicada = await within(tarjeta).findByRole('img', { name: titulo })
    expect(publicada).toHaveAttribute('src', '/foto-izamal.jpg')
    fireEvent.error(publicada)
    expect(within(tarjeta).getByRole('img', { name: 'Arcadas del convento de San Antonio de Padua en Izamal' })).toHaveAttribute('src', expect.stringContaining('izamal-convento'))
    expect(within(tarjeta).getByText('Lorena Allende · CC BY-SA 4.0')).toBeInTheDocument()
  })
  it.each(['Izamal', 'Valladolid', 'Tekit', 'Homún', 'Ticul', 'Destino adicional'])('lee %s del servidor con el mismo componente', async destino => {
    const fetch = simularApi(url => url.pathname === '/api/rutas/901' ? ruta(901, destino) : pagina([resumenRecorrido()]))
    montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/901')
    expect(await screen.findByRole('heading', { name: `[PRUEBA] Ruta a ${destino}` })).toBeInTheDocument()
    expect(fetch.mock.calls.some(c => c[0] === '/api/rutas/901')).toBe(true)
    expect(screen.getByRole('heading', { name: `Descubre ${destino} a tu ritmo` })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Hacer mi itinerario' })).toBeInTheDocument()
    const volver = screen.getByRole('link', { name: 'Volver al catálogo de rutas' })
    expect(volver).toHaveAttribute('href', '/rutas')
    expect(volver.querySelector('svg')).toHaveAttribute('stroke-width', '2.75')
    expect(await screen.findByRole('link', { name: 'Personalizar mi itinerario' })).toHaveAttribute('href', '/rutas/901/personalizar?recorrido=551&duracion=dia-completo')
    expect(screen.getByText('Sin tarifas vigentes publicadas.')).toBeInTheDocument()
  })
  it.each([
    ['Generar itinerario recomendado', 'itinerario', 'recomendado'],
    ['Personalizar mi itinerario', 'personalizar', 'personalizado'],
  ] as const)('abre %s con el destino y recorrido de la ruta', async (etiqueta, segmento, modo) => {
    const destino = 'Pueblo de prueba'
    const detalle = recorrido(777, destino)
    const resumen = { ...resumenRecorrido(777), localidadBase: destino }
    const fetch = simularApi(url => {
      if (url.pathname === '/api/rutas/902') return ruta(902, destino)
      if (url.pathname === '/api/recorridos/777') return detalle
      return pagina(url.searchParams.get('idLocalidadBase') === '802' ? [resumen] : [])
    })
    const { router } = montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/902', undefined, [
      { path: '/rutas/:id/' + segmento, element: <PlanificadorPage modo={modo} /> },
    ])
    fireEvent.change(await screen.findByLabelText('Duración de la visita'), { target: { value: 'fin-de-semana' } })
    fireEvent.click(screen.getByRole('link', { name: etiqueta }))
    expect(await screen.findByRole('heading', { name: detalle.titulo })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/rutas/902/' + segmento)
    expect(router.state.location.search).toBe('?recorrido=777&duracion=fin-de-semana')
    expect(fetch.mock.calls.some(c => c[0] === '/api/recorridos/777')).toBe(true)
  })
  it.each(['medio-dia', 'dia-completo', 'fin-de-semana'])('envía %s a ambos modos con el recorrido publicado', async duracion => {
    simularApi(url => url.pathname === '/api/rutas/901' ? ruta() : pagina([resumenRecorrido()]))
    montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/901')
    fireEvent.change(await screen.findByLabelText('Duración de la visita'), { target: { value: duracion } })
    expect(screen.getByRole('link', { name: 'Generar itinerario recomendado' })).toHaveAttribute('href', `/rutas/901/itinerario?recorrido=551&duracion=${duracion}`)
    expect(screen.getByRole('link', { name: 'Personalizar mi itinerario' })).toHaveAttribute('href', `/rutas/901/personalizar?recorrido=551&duracion=${duracion}`)
  })

  it('explica la ausencia de trazo aunque haya paradas publicadas', async () => {
    const datos = ruta()
    datos.puntosRecorrido = []
    simularApi(url => url.pathname === '/api/rutas/901' ? datos : pagina([]))
    montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/901')
    expect(await screen.findByText('No hay un recorrido por carretera publicado. El mapa muestra únicamente las paradas registradas.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Paradas publicadas' })).toBeInTheDocument()
    expect(screen.getByText('Mapa de prueba')).toBeInTheDocument()
  })
  it('identifica como estimado el trayecto sobre carreteras', async () => {
    const datos = ruta()
    datos.descripcion = 'Trayecto estimado sobre carreteras (OpenStreetMap).'
    datos.puntosRecorrido = [{ orden: 1, latitud: 20.9, longitud: -89.6 }, { orden: 2, latitud: 20.8, longitud: -89.5 }]
    simularApi(url => url.pathname === '/api/rutas/901' ? datos : pagina([]))
    montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/901')
    expect(await screen.findByText('Trayecto estimado sobre carreteras (OpenStreetMap). No es el recorrido confirmado del transportista.')).toBeInTheDocument()
  })
  it('actualiza el contenido cuando cambia el id de URL y sincroniza favoritos por API', async () => {
    const guardados = new Set<number>()
    simularApi((url, init) => {
      if (url.pathname === '/api/favoritos/ids') return [...guardados]
      if (url.pathname.startsWith('/api/favoritos/') && init.method === 'POST') {
        const id = Number(url.pathname.split('/').at(-1))
        guardados.add(id)
        return { idRecurso: id, tipo: 'ruta', titulo: '[PRUEBA] Ruta', descripcion: null, localidad: null, municipio: null, fotoPrincipal: null, disponible: true, aviso: null, fechaGuardado: '2026-11-29T12:00:00Z' }
      }
      return url.pathname.startsWith('/api/rutas/') ? ruta(Number(url.pathname.split('/').at(-1)), url.pathname.endsWith('901') ? 'Primero' : 'Segundo') : pagina([])
    })
    const { router } = montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/901')
    const favorito = await screen.findByRole('button', { name: 'Guardar ruta en favoritos' })
    fireEvent.click(favorito)
    expect(await screen.findByRole('button', { name: 'Quitar ruta de favoritos' })).toHaveAttribute('aria-pressed', 'true')
    await act(async () => router.navigate('/rutas/902'))
    expect(await screen.findByRole('heading', { name: '[PRUEBA] Ruta a Segundo' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: '[PRUEBA] Ruta a Primero' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar ruta en favoritos' })).toHaveAttribute('aria-pressed', 'false')
  })
  it('filtra los horarios recibidos de la API por día y conserva las vigencias', async () => {
    const datos = ruta()
    datos.horarios = [
      { idHorario: 501, diaSemana: 1, horaSalida: '09:20:00', vigenteDesde: '2020-01-01', vigenteHasta: '2020-12-31' },
      { idHorario: 502, diaSemana: 6, horaSalida: '16:40:00', vigenteDesde: '2027-01-01', vigenteHasta: null },
    ]
    simularApi(url => url.pathname === '/api/rutas/901' ? datos : pagina([resumenRecorrido()]))
    montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/901')
    const selector = await screen.findByRole('combobox', { name: 'Día de la semana' })
    fireEvent.change(selector, { target: { value: '1' } })
    expect(screen.getByText('09:20')).toBeInTheDocument()
    expect(screen.getByText('2020-12-31')).toBeInTheDocument()
    expect(screen.queryByText('16:40')).not.toBeInTheDocument()
    fireEvent.change(selector, { target: { value: '6' } })
    expect(screen.getByText('16:40')).toBeInTheDocument()
    expect(screen.getByText('2027-01-01')).toBeInTheDocument()
    expect(screen.queryByText('09:20')).not.toBeInTheDocument()
    expect(screen.getAllByText('Hora de Yucatán')).toHaveLength(1)
    expect(await screen.findByRole('link', { name: 'Generar itinerario recomendado' })).toHaveAttribute('href', '/rutas/901/itinerario?recorrido=551&duracion=dia-completo')
  })
  it('muestra 404 y permite reintentar sin inventar un destino', async () => {
    let falla = true
    simularApi(url => url.pathname.includes('/recorridos') ? pagina([]) : falla ? new Response(JSON.stringify({ detail: 'Ruta retirada' }), { status: 404 }) : ruta())
    montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/901')
    expect(await screen.findByRole('alert')).toHaveTextContent('Ruta retirada')
    expect(screen.queryByText(/Ciudad Amarilla/)).not.toBeInTheDocument()
    falla = false
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('heading', { name: '[PRUEBA] Ruta a Destino de prueba' })).toBeInTheDocument()
  })
  it('resuelve un enlace antiguo por API y pide elegir si hay varias rutas', async () => {
    simularApi(() => pagina([resumenRuta(901, 'Homún'), resumenRuta(902, 'Homún')]))
    montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/homun')
    expect(await screen.findByText('Elige la ruta de transporte:')).toBeInTheDocument()
    expect(screen.getAllByRole('link').filter(a => a.getAttribute('href')?.match(/^\/rutas\/90[12]$/))).toHaveLength(2)
  })
})
