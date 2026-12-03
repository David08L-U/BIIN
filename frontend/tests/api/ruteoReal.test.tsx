import { render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { router as configurado } from '../../src/app/router'
import { AuthContext } from '../../src/features/auth/authContextValor'
import { contexto, pagina, recorrido, resumenRecorrido, ruta, simularApi } from './fixtures'

vi.mock('../../src/maps/MapaRecorrido', () => ({ default: () => <div>Mapa de prueba</div> }))
vi.mock('../../src/features/transporte/components/MapaInicio', () => ({ default: () => <div>Mapa de Inicio</div> }))
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

describe('rutas reales de la aplicación', () => {
  it.each([
    ['/rutas/901/itinerario?recorrido=551', 'Tu itinerario recomendado'],
    ['/rutas/901/personalizar?recorrido=551', 'Personalizar itinerario'],
    ['/recorridos/551/itinerario', 'Tu itinerario recomendado'],
    ['/recorridos/551/personalizar', 'Personalizar itinerario'],
  ])('monta el planificador compartido en %s', async (url, titulo) => {
    simularApi(u => u.pathname === '/api/rutas/901' ? ruta() : u.pathname === '/api/recorridos/551' ? recorrido() : pagina([resumenRecorrido()]))
    const router = createMemoryRouter(configurado.routes, { initialEntries: [url] })
    render(<AuthContext.Provider value={contexto()}><RouterProvider router={router} /></AuthContext.Provider>)
    expect(await screen.findByRole('heading', { name: titulo }, { timeout: 4000 })).toBeInTheDocument()
    const navegacion = screen.getByRole('navigation', { name: 'Navegación principal' })
    expect(within(navegacion).queryByRole('button', { name: 'Cambiar a inglés' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cambiar a inglés', hidden: true })).toBeInTheDocument()
  })
  it('protege el detalle de itinerarios y conserva retorno a la cuenta', async () => {
    const fetch = simularApi(() => [])
    const router = createMemoryRouter(configurado.routes, { initialEntries: ['/mi-viaje/345'] })
    render(<AuthContext.Provider value={contexto(null)}><RouterProvider router={router} /></AuthContext.Provider>)
    expect(await screen.findByRole('heading', { name: 'Ingresa a tu cuenta' }, { timeout: 4000 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cambiar a inglés' })).toBeInTheDocument()
    expect(router.state.location.state.desde).toBe('/mi-viaje/345')
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([
    '/explorar',
    '/explorar/lugares',
    '/explorar/lugar',
    '/explorar/negocios',
    '/explorar/eventos',
    '/explorar/lugares/homun',
  ])('resuelve sin 404 el nivel jerárquico %s', async (url) => {
    simularApi(u => u.pathname === '/api/catalogos/localidades'
      ? [{ idLocalidad: 802, nombre: 'Homún', municipio: 'Homún' }]
      : pagina([]))
    const router = createMemoryRouter(configurado.routes, { initialEntries: [url] })
    render(<AuthContext.Provider value={contexto(null)}><RouterProvider router={router} /></AuthContext.Provider>)
    expect(await screen.findByRole('heading', { name: 'Explorar lugares' }, { timeout: 4000 })).toBeInTheDocument()
  })

  it.each([
    '/explorar/lugares/721',
    '/explorar/lugares/homun/721',
  ])('abre el detalle de contenido en ruta jerárquica %s', async (url) => {
    simularApi(u => u.pathname === '/api/lugares/721'
      ? {
          idRecurso: 721, titulo: '[PRUEBA] Cenote Homún', descripcion: 'Sitio real', actualizadoEn: '2026-12-01T12:00:00Z',
          ubicacion: { idLocalidad: 802, localidad: 'Homún', municipio: 'Homún', direccionReferencia: null, latitud: 20.74, longitud: -89.28 },
          categorias: [{ idCategoria: 1, nombre: 'Cenote' }], fotografias: [], costoAcceso: 100, condicionesAcceso: null, horarios: [],
        }
      : { items: [], propia: null, cantidad: 0, promedio: null, tamanoPagina: 20 })
    const router = createMemoryRouter(configurado.routes, { initialEntries: [url] })
    render(<AuthContext.Provider value={contexto(null)}><RouterProvider router={router} /></AuthContext.Provider>)
    expect(await screen.findByRole('heading', { name: '[PRUEBA] Cenote Homún' }, { timeout: 4000 })).toBeInTheDocument()
  })

  it('permite recortar /recorridos/551/itinerario a /recorridos/551 sin 404', async () => {
    simularApi(u => u.pathname === '/api/recorridos/551' ? recorrido() : pagina([resumenRecorrido()]))
    const router = createMemoryRouter(configurado.routes, { initialEntries: ['/recorridos/551'] })
    render(<AuthContext.Provider value={contexto()}><RouterProvider router={router} /></AuthContext.Provider>)
    expect(await screen.findByRole('heading', { name: 'Tu itinerario recomendado' }, { timeout: 4000 })).toBeInTheDocument()
  })

  it('resuelve subrutas reales de /admin como /admin/usuarios', async () => {
    const adminAuth = {
      ...contexto(1),
      usuario: { idUsuario: 1, nombre: 'Admin BIIN', correo: 'admin@biin.mx', roles: ['administrador' as const] },
      tieneRol: (rol: string) => rol === 'administrador',
    }
    simularApi(() => pagina([]))
    const router = createMemoryRouter(configurado.routes, { initialEntries: ['/admin/usuarios'] })
    render(<AuthContext.Provider value={adminAuth}><RouterProvider router={router} /></AuthContext.Provider>)
    expect(await screen.findByRole('tab', { name: 'Usuarios y roles', selected: true }, { timeout: 4000 })).toBeInTheDocument()
  })

  it.each([
    '/ruta-que-no-existe',
    '/explorar/hospedaje',
    '/explorar/categoria-inventada',
    '/explorar/categoria-inventada/721',
    '/explorar/lugares/homun/no-es-id',
    '/recorridos/no-es-numero',
    '/admin/pestana-inventada',
  ])('lanza 404 real cuando la ruta %s no es válida', async (url) => {
    const adminAuth = {
      ...contexto(1),
      usuario: { idUsuario: 1, nombre: 'Admin BIIN', correo: 'admin@biin.mx', roles: ['administrador' as const] },
      tieneRol: (rol: string) => rol === 'administrador',
    }
    simularApi(() => pagina([]))
    const router = createMemoryRouter(configurado.routes, { initialEntries: [url] })
    render(<AuthContext.Provider value={adminAuth}><RouterProvider router={router} /></AuthContext.Provider>)
    expect(await screen.findByRole('heading', { name: /Página no encontrada/i }, { timeout: 4000 })).toBeInTheDocument()
  })
})
