import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ExplorarPage from '../../src/features/explorar/pages/ExplorarPage'
import MiViajePage from '../../src/features/mi-viaje/pages/MiViajePage'
import PerfilPage from '../../src/features/perfil/pages/PerfilPage'
import DetalleRutaPage from '../../src/features/transporte/pages/DetalleRutaPage'
import { contexto, itinerario, montar, pagina, ruta, simularApi } from './fixtures'

vi.mock('../../src/maps/MapaRecorrido', () => ({ default: () => <div>Mapa de prueba</div> }))
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

const favoritoDemo = (idRecurso = 701, tipo: 'ruta' | 'lugar' | 'negocio' | 'evento' = 'lugar', titulo = 'Cenote Santa Rosa') => ({
  idRecurso,
  tipo,
  titulo,
  descripcion: 'Descripción de prueba',
  localidad: 'Homún',
  municipio: 'Homún',
  fotoPrincipal: null,
  disponible: true,
  aviso: null,
  fechaGuardado: '2026-11-29T12:00:00Z',
})

describe('favoritos sincronizados con PostgreSQL (RF10 / CU-10 / RF01)', () => {
  it('visitante sin sesión consulta ruta y explorar libremente, y al pulsar favorito se le invita a iniciar sesión', async () => {
    const fetch = simularApi(url => url.pathname === '/api/rutas/901' ? ruta(901, 'Homún') : pagina([]))
    montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/901', contexto(null))
    const boton = await screen.findByRole('button', { name: 'Guardar ruta en favoritos' })
    fireEvent.click(boton)
    expect(screen.getByText(/Inicia sesión para guardar esta ruta/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute('href', '/login')
    expect(fetch.mock.calls.some(c => String(c[0]).includes('/api/favoritos'))).toBe(false)
  })

  it('viajero autenticado guarda y quita lugares desde Explorar usando la API real', async () => {
    const ids = new Set<number>()
    const fetch = simularApi((url, init) => {
      if (url.pathname === '/api/catalogos/localidades') return []
      if (url.pathname === '/api/favoritos/ids') return [...ids]
      if (url.pathname === '/api/favoritos/701' && init.method === 'POST') {
        ids.add(701)
        return favoritoDemo(701, 'lugar', 'Cenote Santa Rosa')
      }
      if (url.pathname === '/api/favoritos/701' && init.method === 'DELETE') {
        ids.delete(701)
        return new Response(null, { status: 204 })
      }
      return pagina([{
        idRecurso: 701, tipo: 'lugar', titulo: 'Cenote Santa Rosa', descripcion: 'Cenote',
        localidad: 'Homún', municipio: 'Homún', latitud: 20.7, longitud: -89.2,
        categorias: ['Cenote'], actualizadoEn: '2026-11-29T12:00:00Z',
      }])
    })

    montar(<ExplorarPage />, '/explorar', '/explorar')
    const guardar = await screen.findByRole('button', { name: 'Guardar Cenote Santa Rosa en favoritos' })
    await waitFor(() => expect(guardar).toBeEnabled())
    fireEvent.click(guardar)
    const quitar = await screen.findByRole('button', { name: 'Quitar Cenote Santa Rosa de favoritos' })
    expect(quitar).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Añadido a favoritos')).toHaveAttribute('aria-live', 'polite')
    fireEvent.click(quitar)
    expect(await screen.findByRole('button', { name: 'Guardar Cenote Santa Rosa en favoritos' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('Eliminado de favoritos')).toHaveAttribute('aria-live', 'polite')
    expect(fetch.mock.calls.some(c => c[0] === '/api/favoritos/701' && c[1]?.method === 'POST')).toBe(true)
    expect(fetch.mock.calls.some(c => c[0] === '/api/favoritos/701' && c[1]?.method === 'DELETE')).toBe(true)
  })

  it('espera la confirmación al quitar una ruta, bloquea duplicados y conserva el corazón ante un error', async () => {
    let responder!: (respuesta: Response) => void
    const fetch = simularApi((url, init) => {
      if (url.pathname === '/api/rutas/901') return ruta()
      if (url.pathname === '/api/favoritos/ids') return [901]
      if (init.method === 'DELETE') return new Promise<Response>(resolve => { responder = resolve })
      return pagina([])
    })
    montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/901')
    const quitar = await screen.findByRole('button', { name: 'Quitar ruta de favoritos' })
    fireEvent.click(quitar)
    fireEvent.click(quitar)
    expect(quitar).toBeDisabled()
    expect(quitar).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText('Eliminado de favoritos')).not.toBeInTheDocument()
    expect(fetch.mock.calls.filter(([, init]) => init?.method === 'DELETE')).toHaveLength(1)
    await act(async () => responder(new Response(JSON.stringify({ detail: 'No se pudo quitar' }), { status: 503 })))
    expect(screen.getByText('No se pudo quitar')).toBeInTheDocument()
    expect(quitar).toBeEnabled()
    expect(quitar).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(quitar)
    await act(async () => responder(new Response(null, { status: 204 })))
    expect(screen.getByText('Eliminado de favoritos')).toHaveAttribute('aria-live', 'polite')
    expect(screen.getByRole('button', { name: 'Guardar ruta en favoritos' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('MiViajePage lista favoritos del servidor, filtra por tipo y permite quitar', async () => {
    let favoritos = [
      favoritoDemo(901, 'ruta', 'Mérida a Homún'),
      favoritoDemo(701, 'lugar', 'Cenote Santa Rosa'),
    ]
    simularApi((url, init) => {
      if (url.pathname === '/api/itinerarios') return []
      if (url.pathname === '/api/favoritos') {
        const tipo = url.searchParams.get('tipo')
        return tipo ? favoritos.filter(f => f.tipo === tipo) : favoritos
      }
      if (url.pathname.startsWith('/api/favoritos/') && init.method === 'DELETE') {
        const id = Number(url.pathname.split('/').at(-1))
        favoritos = favoritos.filter(f => f.idRecurso !== id)
        return new Response(null, { status: 204 })
      }
      return []
    })

    montar(<MiViajePage />, '/mi-viaje', '/mi-viaje')
    expect(await screen.findByRole('heading', { name: 'Mérida a Homún' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Cenote Santa Rosa' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Lugares' }))
    expect(await screen.findByRole('heading', { name: 'Cenote Santa Rosa' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Mérida a Homún' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Quitar Cenote Santa Rosa de favoritos' }))
    expect(await screen.findByText('Todavía no tienes favoritos guardados en esta categoría.')).toBeInTheDocument()
  })

  it('PerfilPage muestra los favoritos sincronizados junto a los itinerarios', async () => {
    simularApi(url => {
      if (url.pathname === '/api/itinerarios') return [{ ...itinerario(), totalActividades: 2 }]
      if (url.pathname === '/api/favoritos') return [favoritoDemo(701, 'lugar', 'Cenote Santa Rosa')]
      return []
    })

    montar(<PerfilPage />, '/perfil', '/perfil')
    expect(await screen.findByRole('heading', { name: 'Favoritos guardados' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Abrir Cenote Santa Rosa' })).toHaveAttribute('href', '/explorar/lugar/701')
  })
})
