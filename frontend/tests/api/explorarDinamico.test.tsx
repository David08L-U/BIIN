import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ExplorarPage, { ExplorarDetallePage } from '../../src/features/explorar/pages/ExplorarPage'
import { contexto, itinerario, montar, pagina, simularApi } from './fixtures'

afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })
const contenido = { idRecurso: 721, titulo: '[PRUEBA] Jardín', descripcion: 'Sitio ficticio', actualizadoEn: '2026-11-27T18:00:00Z', ubicacion: { idLocalidad: 802, localidad: 'Nuevo destino', municipio: 'Municipio ficticio', direccionReferencia: null, latitud: 20.9, longitud: -89.6 }, categorias: [{ idCategoria: 1, nombre: 'Cultura' }], fotografias: [], costoAcceso: 0, condicionesAcceso: null, horarios: [] }
describe('exploración conectada', () => {
  it('consulta filtros y crea enlaces por tipo e id', async () => {
    const catalogo = [{ idLocalidad: 802, nombre: 'Homún', municipio: 'Homún' }, { idLocalidad: 803, nombre: 'Izamal', municipio: 'Izamal' }]
    const fetch = simularApi(url => url.pathname === '/api/catalogos/localidades'
      ? catalogo
      : url.pathname === '/api/lugares/721'
        ? contenido
        : pagina([{ ...contenido, tipo: 'lugar', localidad: 'Nuevo destino', categorias: ['Cultura'] }]))
    const { router } = montar(<ExplorarPage />, '/explorar', '/explorar?tipo=lugar', contexto(null), [
      { path: '/explorar/:tipo/:id', element: <ExplorarDetallePage /> },
    ])
    expect(await screen.findByRole('link', { name: 'Ver detalle de [PRUEBA] Jardín' })).toHaveAttribute('href', '/explorar/lugar/721?tipo=lugar')
    await screen.findByRole('option', { name: 'Homún · Homún' })
    expect(screen.queryByLabelText('Buscar contenido')).not.toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /hospedaje|hotel/i })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Buscar pueblo'), { target: { value: 'HOMUN' } })
    await screen.findByRole('option', { name: 'Homún · Homún' })
    expect(screen.queryByRole('option', { name: 'Izamal · Izamal' })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Pueblo o localidad'), { target: { value: '802' } })
    await waitFor(() => expect(fetch.mock.calls.some(c => {
      const { pathname, searchParams } = new URL(String(c[0]), 'https://biin.test')
      return pathname === '/api/explorar' && !searchParams.has('busqueda')
        && searchParams.get('idLocalidad') === '802' && searchParams.get('tipo') === 'lugar'
    })).toBe(true))
    fireEvent.click(await screen.findByRole('link', { name: 'Ver detalle de [PRUEBA] Jardín' }))
    fireEvent.click(await screen.findByRole('link', { name: /Volver a Explorar/ }))
    expect(router.state.location.search).toContain('tipo=lugar')
    expect(screen.getByLabelText('Pueblo o localidad')).toHaveValue('802')
    expect(screen.getByLabelText('Buscar pueblo')).toHaveValue('HOMUN')
    fireEvent.change(screen.getByLabelText('Buscar pueblo'), { target: { value: 'Sin coincidencia' } })
    expect(await screen.findByText('No hay contenidos publicados con esos filtros.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Ver detalle de/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(router.state.location.search).toBe('')
    expect(screen.queryByRole('option', { name: /Hospedaje/ })).not.toBeInTheDocument()
  })
  it('aplaza las portadas de detalle y conserva la foto correcta al regresar', async () => {
    const observadores: IntersectionObserverCallback[] = []
    class Observador {
      constructor(callback: IntersectionObserverCallback) { observadores.push(callback) }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', Observador)
    const fotografias = [
      { idFotografia: 2, orden: 2, urlArchivo: '/segunda.jpg' },
      { idFotografia: 1, orden: 1, urlArchivo: '/jardin.jpg', textoAlternativo: 'Entrada del jardín' },
    ]
    const recurso = { ...contenido, tipo: 'lugar', localidad: 'Nuevo destino', categorias: ['Cultura'] }
    const fetch = simularApi(url => {
      if (url.pathname === '/api/catalogos/localidades') return []
      if (url.pathname === '/api/lugares/721') return { ...contenido, fotografias }
      return pagina([
        recurso,
        { ...recurso, idRecurso: 722, titulo: 'Portada directa', fotoPrincipal: '/otro.jpg' },
        { ...recurso, idRecurso: 723, titulo: 'Sin portada', fotoPrincipal: null },
      ])
    })
    montar(<ExplorarPage />, '/explorar', '/explorar', contexto(null), [
      { path: '/explorar/:tipo/:id', element: <ExplorarDetallePage /> },
    ])
    expect(await screen.findByRole('img', { name: 'Portada directa' })).toHaveAttribute('src', '/otro.jpg')
    expect(screen.getByRole('img', { name: 'Sin portada' })).toHaveTextContent('Fotografía no disponible')
    expect(fetch.mock.calls.some(c => String(c[0]).includes('/api/lugares/'))).toBe(false)
    await waitFor(() => expect(observadores).toHaveLength(1))
    act(() => observadores.forEach(callback => callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)))
    expect(await screen.findByRole('img', { name: 'Entrada del jardín' })).toHaveAttribute('src', '/jardin.jpg')
    fireEvent.error(screen.getByRole('img', { name: 'Portada directa' }))
    expect(screen.getByRole('img', { name: 'Portada directa' })).toHaveTextContent('Fotografía no disponible')
    fireEvent.click(screen.getByRole('link', { name: 'Ver detalle de [PRUEBA] Jardín' }))
    expect(await screen.findByRole('img', { name: 'Entrada del jardín' })).toHaveAttribute('src', '/jardin.jpg')
    fireEvent.click(screen.getByRole('link', { name: /Volver a Explorar/ }))
    await screen.findByRole('heading', { name: 'Portada directa' })
    await waitFor(() => expect(observadores).toHaveLength(2))
    act(() => observadores.at(-1)!([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver))
    expect(await screen.findByRole('img', { name: 'Entrada del jardín' })).toHaveAttribute('src', '/jardin.jpg')
    expect(fetch.mock.calls.filter(c => c[0] === '/api/lugares/721')).toHaveLength(2)
    expect(fetch.mock.calls.some(c => c[0] === '/api/lugares/722')).toBe(false)
  })

  it('usa fotos históricas solo como respaldo del recurso publicado correspondiente', async () => {
    const titulo = 'Mercado Municipal de Izamal'
    const recurso = { ...contenido, tipo: 'lugar', titulo, localidad: 'Izamal', municipio: 'Izamal', fotoPrincipal: null }
    simularApi(url => url.pathname === '/api/catalogos/localidades' ? [] : pagina([
      recurso,
      { ...recurso, idRecurso: 722, fotoPrincipal: '/mercado-publicado.jpg' },
      { ...recurso, idRecurso: 723, municipio: 'Valladolid' },
      { ...recurso, idRecurso: 724, tipo: 'evento' },
    ]))
    montar(<ExplorarPage />, '/explorar', '/explorar', contexto(null))
    expect(await screen.findByRole('img', { name: 'Interior del Mercado Municipal de Izamal' })).toBeInTheDocument()
    const portadas = screen.getAllByRole('img', { name: titulo })
    expect(portadas[0]).toHaveAttribute('src', '/mercado-publicado.jpg')
    expect(portadas.slice(1)).toHaveLength(2)
    for (const portada of portadas.slice(1)) expect(portada).toHaveTextContent('Fotografía no disponible')
    expect(screen.getAllByRole('article')).toHaveLength(4)
  })

  it('permite reintentar el catálogo de localidades tras un error', async () => {
    let falla = true
    simularApi(url => url.pathname === '/api/catalogos/localidades'
      ? falla ? new Response(JSON.stringify({ detail: 'Catálogo no disponible' }), { status: 503 })
        : [{ idLocalidad: 802, nombre: 'Nuevo destino', municipio: 'Municipio ficticio' }]
      : pagina([]))
    montar(<ExplorarPage />, '/explorar', '/explorar', contexto(null))
    expect(await screen.findByRole('alert')).toHaveTextContent('Catálogo no disponible')
    expect(await screen.findByText('No hay contenidos publicados con esos filtros.')).toBeInTheDocument()
    falla = false
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('option', { name: 'Nuevo destino · Municipio ficticio' })).toBeInTheDocument()
  })

  it('muestra costo cero y foto ausente como datos distintos', async () => {
    simularApi(url => url.pathname === '/api/lugares/721' ? contenido : [])
    montar(<ExplorarDetallePage />, '/explorar/:tipo/:id', '/explorar/lugar/721', contexto(null))
    expect(await screen.findByRole('heading', { name: '[PRUEBA] Jardín' })).toBeInTheDocument()
    expect(screen.getByText(/Costo de acceso: \$0.00/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '[PRUEBA] Jardín' })).toHaveTextContent('Fotografía no disponible')
    expect(screen.getByRole('link', { name: 'Planear visita en Nuevo destino' })).toHaveAttribute('href', '/recorridos?localidad=802')
  })
  it('agrega el recurso real a un itinerario seleccionado de la cuenta', async () => {
    const fetch = simularApi((url, init) => url.pathname === '/api/lugares/721' ? contenido : init.method === 'POST' ? itinerario() : [{ ...itinerario(), totalActividades: 2 }])
    montar(<ExplorarDetallePage />, '/explorar/:tipo/:id', '/explorar/lugar/721', contexto(), [{ path: '/mi-viaje/:id', element: <h1>Viaje actualizado</h1> }])
    await screen.findByRole('option', { name: /Mi visita/ })
    fireEvent.change(screen.getByLabelText('Itinerario'), { target: { value: '345' } })
    fireEvent.click(screen.getByRole('button', { name: 'Agregar actividad al viaje' }))
    expect(await screen.findByRole('heading', { name: 'Viaje actualizado' })).toBeInTheDocument()
    const escritura = fetch.mock.calls.find(c => c[1]?.method === 'POST')!
    expect(escritura[0]).toBe('/api/itinerarios/345/actividades')
    expect(JSON.parse(escritura[1]!.body as string)).toEqual({ idRecurso: 721 })
  })
  it('omite campos antiguos de alojamiento al mostrar un comercio local', async () => {
    simularApi(() => ({ ...contenido, precioMinimoAprox: 100, precioMaximoAprox: 200, detallesGiro: { rangoPrecio: '$100–200', platillosDestacados: 'Panuchos', tarifaNocheDesde: 900, checkIn: '15:00', checkOut: '12:00', servicios: ['Alberca'], contactoReserva: 'reservas@ejemplo.test' } }))
    montar(<ExplorarDetallePage />, '/explorar/:tipo/:id', '/explorar/negocio/721', contexto(null))
    expect(await screen.findByText('Platillos destacados: Panuchos')).toBeInTheDocument()
    expect(screen.queryByText(/Tarifa por noche|Check-in|Check-out|Reservas:|Alberca/)).not.toBeInTheDocument()
  })
  it('rechaza un tipo o identificador no permitido sin hacer consultas', async () => {
    const fetch = simularApi(() => contenido)
    montar(<ExplorarDetallePage />, '/explorar/:tipo/:id', '/explorar/desconocido/0')
    expect(await screen.findByRole('alert')).toHaveTextContent('contenido no es válido')
    expect(fetch).not.toHaveBeenCalled()
  })
})
