import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PlanificadorPage from '../../src/features/mi-viaje/pages/PlanificadorPage'
import DetalleRutaPage from '../../src/features/transporte/pages/DetalleRutaPage'
import { montar, pagina, recorrido, resumenRecorrido, resumenRuta, ruta, simularApi } from './fixtures'

vi.mock('../../src/maps/MapaRecorrido', () => ({ default: () => <div>Mapa de prueba</div> }))
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

describe('un detalle para todos los destinos', () => {
  it('integra la foto acreditada y las actividades disponibles dentro de la tarjeta', async () => {
    const detalle = recorrido(551, 'Izamal')
    detalle.etapas[1].disponible = false
    const foto = { orden: 1, urlArchivo: '/foto-izamal.jpg', textoAlternativo: 'Convento de Izamal' }
    simularApi(url => {
      if (url.pathname === '/api/rutas/901') return ruta(901, 'Izamal')
      if (url.pathname === '/api/recorridos/551') return detalle
      if (url.pathname === '/api/explorar') return pagina([{ idRecurso: 721, tipo: 'lugar', fotoPrincipal: foto.urlArchivo }])
      if (url.pathname === '/api/lugares/721') return {
        idRecurso: 721, titulo: foto.textoAlternativo, descripcion: 'Convento publicado.\nFotografía: Autora de prueba — CC BY 2.0',
        ubicacion: { idLocalidad: 802, municipio: 'Izamal' }, fotografias: [foto],
      }
      return pagina([resumenRecorrido()])
    })
    montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/901')
    const tarjeta = await screen.findByRole('region', { name: 'Hacer mi itinerario' })
    const imagen = await within(tarjeta).findByAltText(foto.textoAlternativo)
    fireEvent.load(imagen)
    expect(within(tarjeta).getByRole('img', { name: foto.textoAlternativo })).toHaveAttribute('src', foto.urlArchivo)
    expect(within(tarjeta).getByText(/Autora de prueba/, { selector: 'summary' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Ver foto completa/ })).not.toBeInTheDocument()
    expect(await within(tarjeta).findByText(detalle.etapas[0].titulo)).toBeInTheDocument()
    expect(within(tarjeta).queryByText(detalle.etapas[1].titulo)).not.toBeInTheDocument()
    fireEvent.error(imagen)
    expect(within(tarjeta).queryByRole('img')).not.toBeInTheDocument()
    expect(within(tarjeta).getByText('Descubre Izamal a tu ritmo').parentElement).not.toHaveClass('con-foto')
    expect(within(tarjeta).getByText('No se pudo cargar la fotografía de referencia de Izamal.')).toBeInTheDocument()
  })
  it('consulta Mérida en el regreso aunque la API entregue las paradas desordenadas', async () => {
    const regreso = ruta(14, 'Mérida')
    regreso.paradas[0] = { ...regreso.paradas[0], localidad: 'Izamal', idLocalidad: 3 }
    regreso.paradas[1] = { ...regreso.paradas[1], idLocalidad: 1 }
    regreso.paradas.reverse()
    const fetch = simularApi(url => url.pathname === '/api/rutas/14' ? regreso :
      pagina([{ ...resumenRecorrido(1), localidadBase: 'Izamal', idLocalidadBase: 3 }]))
    montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/14?recorrido=1')
    const tarjeta = await screen.findByRole('region', { name: 'Hacer mi itinerario' })
    expect(within(tarjeta).getByText('Descubre Mérida a tu ritmo')).toBeInTheDocument()
    fireEvent.load(within(tarjeta).getByAltText('Plaza Grande en Mérida, Yucatán'))
    expect(within(tarjeta).getByRole('img', { name: 'Plaza Grande en Mérida, Yucatán' })).toHaveAttribute('src', expect.stringContaining('merida-plaza-grande'))
    expect(within(tarjeta).getByText(/Sharon Hahn Darlin/, { selector: 'summary' })).toBeInTheDocument()
    expect(await within(tarjeta).findByText(/no hay recorridos sugeridos publicados/)).toBeInTheDocument()
    expect(within(tarjeta).getByRole('button', { name: 'Itinerario recomendado en Mérida' })).toBeDisabled()
    expect(within(tarjeta).getByRole('button', { name: 'Personalizar mi itinerario' })).toBeDisabled()
    const solicitudes = fetch.mock.calls.map(([entrada]) => new URL(String(entrada), 'https://biin.test'))
    expect(solicitudes.filter(url => url.pathname === '/api/recorridos').map(url => url.searchParams.get('idLocalidadBase'))).toEqual(['1'])
    expect(solicitudes.some(url => url.pathname.startsWith('/api/recorridos/'))).toBe(false)
  })
  it.each(['Izamal', 'Valladolid', 'Tekit', 'Homún', 'Ticul', 'Destino adicional'])('lee %s del servidor con el mismo componente', async destino => {
    const fetch = simularApi(url => url.pathname === '/api/rutas/901' ? ruta(901, destino) : pagina([resumenRecorrido()]))
    montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/901')
    expect(await screen.findByRole('heading', { name: `[PRUEBA] Ruta a ${destino}` })).toBeInTheDocument()
    expect(fetch.mock.calls.some(c => c[0] === '/api/rutas/901')).toBe(true)
    const tarjeta = screen.getByRole('region', { name: 'Hacer mi itinerario' })
    expect(within(tarjeta).getByText(`Descubre ${destino} a tu ritmo`)).toBeInTheDocument()
    const volver = screen.getByRole('link', { name: 'Volver al catálogo de rutas' })
    expect(volver).toHaveAttribute('href', '/rutas')
    expect(volver.querySelector('svg')).toHaveAttribute('stroke-width', '2.75')
    expect(await screen.findByRole('link', { name: 'Personalizar mi itinerario' })).toHaveAttribute('href', '/rutas/901/personalizar?recorrido=551&duracion=dia-completo')
    expect(screen.queryByRole('heading', { name: 'Tarifas aproximadas' })).not.toBeInTheDocument()
    expect(screen.queryByText('Sin tarifas vigentes publicadas.')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Tarifa del recorrido completo' })).toBeInTheDocument()
  })
  it.each([
    ['Itinerario recomendado en Pueblo de prueba', 'itinerario', 'recomendado'],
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
    fireEvent.click(await screen.findByRole('radio', { name: /Fin de semana/ }))
    expect(router.state.location.pathname).toBe('/rutas/902')
    const continuar = await screen.findByRole('link', { name: etiqueta })
    expect(continuar.querySelector('svg')).toHaveAttribute('stroke-width', '2.5')
    fireEvent.click(continuar)
    expect(await screen.findByRole('heading', { name: detalle.titulo })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/rutas/902/' + segmento)
    expect(router.state.location.search).toBe('?recorrido=777&duracion=fin-de-semana')
    expect(fetch.mock.calls.some(c => c[0] === '/api/recorridos/777')).toBe(true)
  })
  it.each([['medio-dia', /Medio día/], ['dia-completo', /Día completo/], ['fin-de-semana', /Fin de semana/]])('envía %s a ambos modos con el recorrido publicado', async (duracion, etiqueta) => {
    simularApi(url => url.pathname === '/api/rutas/901' ? ruta() : pagina([resumenRecorrido()]))
    montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/901')
    const opcion = await screen.findByRole('radio', { name: etiqueta })
    fireEvent.click(opcion)
    expect(opcion).toBeChecked()
    expect(await screen.findByRole('link', { name: 'Itinerario recomendado en Destino de prueba' })).toHaveAttribute('href', `/rutas/901/itinerario?recorrido=551&duracion=${duracion}`)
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
    await waitFor(() => expect(favorito).toBeEnabled())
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
    expect(await screen.findByRole('link', { name: 'Itinerario recomendado en Destino de prueba' })).toHaveAttribute('href', '/rutas/901/itinerario?recorrido=551&duracion=dia-completo')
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
