import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import Layout from '../../src/components/layout/Layout'
import { AuthContext } from '../../src/features/auth/authContextValor'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AdminPage from '../../src/features/admin/pages/AdminPage'
import { contexto, montar, pagina, simularApi } from '../api/fixtures'

afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

function contextoAdmin() {
  const base = contexto(1)
  return {
    ...base,
    usuario: { idUsuario: 1, nombre: 'Admin BIIN', correo: 'admin@biin.mx', roles: ['administrador' as const] },
    tieneRol: (rol: string) => rol === 'administrador',
  }
}

describe('panel de administración (/admin, RF12 / CU-12)', () => {
  it('muestra conteos reales en el resumen y navega entre pestañas', async () => {
    simularApi(url => {
      if (url.pathname === '/api/admin/rutas') return { items: [], total: 4, pagina: 1, tamano: 1 }
      if (url.pathname === '/api/admin/unidades') return [{ idUnidad: 1, identificador: 'COMBI-01', capacidad: 15, activa: true }]
      if (url.pathname === '/api/admin/contenidos') return { items: [], total: 12, pagina: 1, tamano: 1 }
      if (url.pathname === '/api/admin/recorridos') return { items: [], total: 5, pagina: 1, tamano: 1 }
      if (url.pathname === '/api/admin/usuarios') return { items: [], total: 8, pagina: 1, tamano: 1 }
      if (url.pathname === '/api/admin/bitacora') {
        return pagina([{
          idBitacora: 1, idUsuario: 1, usuario: 'Admin BIIN', accion: 'publicar',
          tabla: 'rutas', idRegistro: '10', detalle: '{"codigo":"MER-HOM"}', fecha: '2026-11-29T12:00:00Z',
        }])
      }
      return pagina([])
    })

    const { router } = montar(<AdminPage />, '/admin', '/admin', contextoAdmin(), [
      { path: '/admin/:seccion', element: <AdminPage /> },
    ])
    expect(await screen.findByRole('heading', { name: 'Panel de administración' })).toBeInTheDocument()
    expect(await screen.findByText('12')).toBeInTheDocument()
    expect(screen.getByText('Rutas registradas')).toBeInTheDocument()

    expect(screen.queryByRole('tab', { name: 'Bitácora' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Correo SMTP' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Sistema' }))
    expect(router.state.location.pathname).toBe('/admin/sistema')
    expect(screen.getByRole('tab', { name: 'Bitácora', selected: true })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Correo SMTP', selected: false })).toBeInTheDocument()
    expect(await screen.findByText('rutas #10')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ir al formulario' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Bitácora' }))
    expect(router.state.location.pathname).toBe('/admin/bitacora')
  })

  it('permite crear una ruta y publicar desde la pestaña Rutas y tarifas', async () => {
    const rutas: Array<Record<string, unknown>> = []
    const fetch = simularApi((url, init) => {
      if (url.pathname === '/api/admin/rutas' && init.method === 'POST') {
        const body = JSON.parse(String(init.body))
        const creada = {
          idRuta: 77, codigo: body.codigo.toUpperCase(), titulo: body.titulo, descripcion: body.descripcion,
          estadoPublicacion: 'pendiente', activa: true, actualizadoEn: '2026-11-29T12:00:00Z',
          totalParadas: 0, totalPuntos: 0, totalHorarios: 0, paradas: [], puntos: [], horarios: [],
        }
        rutas.push(creada)
        return creada
      }
      if (url.pathname === '/api/admin/rutas/77') return rutas[0]
      if (url.pathname === '/api/admin/rutas/77/tarifas') return []
      if (url.pathname === '/api/admin/rutas') return pagina(rutas)
      if (url.pathname === '/api/admin/unidades') return []
      return pagina([])
    })

    const { router } = montar(<AdminPage />, '/admin', '/admin', contextoAdmin(), [
      { path: '/admin/:seccion', element: <AdminPage /> },
    ])
    fireEvent.click(screen.getByRole('tab', { name: 'Rutas y tarifas' }))
    expect(router.state.location.pathname).toBe('/admin/rutas')

    fireEvent.change(await screen.findByLabelText('Código único'), { target: { value: 'MER-IZA' } })
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Mérida a Izamal' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear ruta' }))

    expect(await screen.findByText(/Ruta MER-IZA creada en estado pendiente/)).toBeInTheDocument()
    expect(fetch.mock.calls.some(c => c[0] === '/api/admin/rutas' && c[1]?.method === 'POST')).toBe(true)
  })

  it('permite registrar unidades y generar salidas desde horarios en Unidades y salidas', async () => {
    const unidades = [{ idUnidad: 1, identificador: 'COMBI-01', capacidad: 15, activa: true }]
    const fetch = simularApi((url, init) => {
      if (url.pathname === '/api/admin/unidades' && init.method === 'POST') {
        const nueva = { idUnidad: 2, identificador: 'COMBI-09', capacidad: 14, activa: true }
        unidades.push(nueva)
        return nueva
      }
      if (url.pathname === '/api/admin/unidades') return unidades
      if (url.pathname === '/api/admin/rutas') {
        return pagina([{ idRuta: 1, codigo: 'MER-HOM', titulo: 'Mérida a Homún', descripcion: null, estadoPublicacion: 'publicado', activa: true, totalParadas: 2, totalPuntos: 0, totalHorarios: 2, actualizadoEn: '2026-11-29T12:00:00Z' }])
      }
      if (url.pathname === '/api/admin/rutas/1/salidas/generar' && init.method === 'POST') {
        return { idRuta: 1, salidasCreadas: 6, salidasOmitidasPorDuplicado: 0, salidas: [] }
      }
      return pagina([])
    })

    const { router } = montar(<AdminPage />, '/admin', '/admin', contextoAdmin(), [
      { path: '/admin/:seccion', element: <AdminPage /> },
    ])
    fireEvent.click(screen.getByRole('tab', { name: 'Unidades y salidas' }))
    expect(router.state.location.pathname).toBe('/admin/operacion')

    fireEvent.change(await screen.findByLabelText('Identificador de unidad'), { target: { value: 'COMBI-09' } })
    fireEvent.change(screen.getByLabelText('Capacidad (asientos)'), { target: { value: '14' } })
    fireEvent.click(screen.getByRole('button', { name: 'Registrar unidad' }))
    expect(await screen.findByText(/Unidad COMBI-09 registrada/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Generar salidas desde horarios' }))
    expect(await screen.findByText(/Se generaron 6 salidas/)).toBeInTheDocument()
    expect(fetch.mock.calls.some(c => c[0] === '/api/admin/rutas/1/salidas/generar')).toBe(true)
  })

  it('muestra el diagnóstico SMTP en la pestaña Correo SMTP', async () => {
    simularApi(url => {
      if (url.pathname === '/api/admin/correo/estado') {
        return {
          configurado: false,
          modo: 'sin_configurar',
          servidor: null,
          puerto: 587,
          usarSsl: true,
          remitente: null,
          timeoutSegundos: 15,
          configuracionValida: false,
        }
      }
      if (url.pathname === '/api/admin/unidades') return []
      return pagina([])
    })

    const { router } = montar(<AdminPage />, '/admin', '/admin', contextoAdmin(), [
      { path: '/admin/:seccion', element: <AdminPage /> },
    ])
    fireEvent.click(screen.getByRole('tab', { name: 'Sistema' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Correo SMTP' }))
    expect(router.state.location.pathname).toBe('/admin/correo')
    expect(screen.getByRole('tab', { name: 'Sistema', selected: true })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Correo SMTP', selected: true })).toBeInTheDocument()

    expect(await screen.findByRole('heading', { name: 'Diagnóstico de correo SMTP' })).toBeInTheDocument()
    expect(await screen.findByText('Sin configurar')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar correo de prueba' })).toBeDisabled()
  })

  it('agrupa usuarios por rol (viajeros, colaboradores, administradores y operadores) y permite filtrar', async () => {
    simularApi(url => {
      if (url.pathname === '/api/admin/usuarios') {
        return pagina([
          { idUsuario: 1, nombre: 'Ana Viajera', correo: 'ana@biin.mx', activo: true, fechaRegistro: '2026-11-29T12:00:00Z', roles: ['viajero'], totalRutasOperadas: 0 },
          { idUsuario: 2, nombre: 'Beto Negocio', correo: 'beto@biin.mx', activo: true, fechaRegistro: '2026-11-29T12:00:00Z', roles: ['colaborador'], totalRutasOperadas: 0, totalNegociosColaborados: 1 },
          { idUsuario: 3, nombre: 'Carla Admin', correo: 'carla@biin.mx', activo: true, fechaRegistro: '2026-11-29T12:00:00Z', roles: ['administrador'], totalRutasOperadas: 0 },
          { idUsuario: 4, nombre: 'Diego Chofer', correo: 'diego@biin.mx', activo: true, fechaRegistro: '2026-11-29T12:00:00Z', roles: ['operador'], totalRutasOperadas: 2 },
        ])
      }
      if (url.pathname === '/api/admin/roles') {
        return [
          { idRol: 1, nombre: 'viajero' },
          { idRol: 2, nombre: 'colaborador' },
          { idRol: 3, nombre: 'administrador' },
          { idRol: 4, nombre: 'operador' },
        ]
      }
      if (url.pathname === '/api/admin/unidades') return []
      return pagina([])
    })

    montar(<AdminPage />, '/admin/:seccion', '/admin/usuarios', contextoAdmin())

    const listaViajeros = await screen.findByRole('list', { name: 'Lista de Viajeros' })
    const listaColaboradores = screen.getByRole('list', { name: 'Lista de Colaboradores' })
    const listaAdministradores = screen.getByRole('list', { name: 'Lista de Administradores' })
    const listaOperadores = screen.getByRole('list', { name: 'Lista de Operadores' })

    expect(listaViajeros).toHaveTextContent('Ana Viajera')
    expect(listaColaboradores).toHaveTextContent('Beto Negocio')
    expect(listaAdministradores).toHaveTextContent('Carla Admin')
    expect(listaOperadores).toHaveTextContent('Diego Chofer')

    // La lista solo muestra información + botón Inspeccionar (sin botones de roles ni desactivar expuestos)
    expect(screen.queryByRole('button', { name: 'Desactivar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Asignar negocios' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Inspeccionar a Beto Negocio' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Operadores (1)' }))
    expect(screen.getByRole('list', { name: 'Lista de Operadores' })).toHaveTextContent('Diego Chofer')
    expect(screen.queryByRole('list', { name: 'Lista de Viajeros' })).not.toBeInTheDocument()
  })

  it('abre el modal de inspección para ver roles, negocios y rutas y desactivar pertenencias', async () => {
    let estadoNegocio: 'publicado' | 'archivado' = 'publicado'
    let rutaActiva = true
    const fetch = simularApi((url, init) => {
      if (url.pathname === '/api/admin/usuarios') {
        return pagina([
          { idUsuario: 2, nombre: 'Andrey Canul', correo: 'jand150017@gmail.com', activo: true, fechaRegistro: '2026-11-29T12:00:00Z', roles: ['colaborador', 'operador', 'viajero'], totalRutasOperadas: 1, totalNegociosColaborados: 1 },
        ])
      }
      if (url.pathname === '/api/admin/roles') {
        return [
          { idRol: 1, nombre: 'administrador' },
          { idRol: 2, nombre: 'colaborador' },
          { idRol: 3, nombre: 'operador' },
          { idRol: 4, nombre: 'viajero' },
        ]
      }
      if (url.pathname === '/api/admin/usuarios/2') {
        return {
          idUsuario: 2,
          nombre: 'Andrey Canul',
          correo: 'jand150017@gmail.com',
          activo: true,
          fechaRegistro: '2026-11-29T12:00:00Z',
          roles: ['colaborador', 'operador', 'viajero'],
          negociosColaborados: [
            { idNegocio: 15, titulo: 'Cocina Izamal', estadoPublicacion: estadoNegocio, estadoRevision: 'aprobado', abiertoHoy: true },
          ],
          rutasOperadas: [
            { idRuta: 7, codigo: 'MER-IZA', titulo: 'Mérida a Izamal', activa: rutaActiva, estadoPublicacion: rutaActiva ? 'publicado' : 'archivado' },
          ],
        }
      }
      if (url.pathname === '/api/admin/contenidos/15/archivar' && init.method === 'POST') {
        estadoNegocio = 'archivado'
        return { idRecurso: 15, estadoPublicacion: 'archivado' }
      }
      if (url.pathname === '/api/admin/rutas/7/archivar' && init.method === 'POST') {
        rutaActiva = false
        return { idRuta: 7, activa: false, estadoPublicacion: 'archivado' }
      }
      if (url.pathname === '/api/admin/unidades') return []
      return pagina([])
    })

    montar(<AdminPage />, '/admin/:seccion', '/admin/usuarios', contextoAdmin())
    const botonesInspeccionar = await screen.findAllByRole('button', { name: 'Inspeccionar a Andrey Canul' })
    fireEvent.click(botonesInspeccionar[0])

    expect(await screen.findByRole('dialog', { name: 'Andrey Canul' })).toBeInTheDocument()
    expect(await screen.findByText('#15 · Cocina Izamal')).toBeInTheDocument()
    expect(screen.getByText('MER-IZA · Mérida a Izamal')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Desactivar negocio' }))
    expect(await screen.findByText('Negocio "Cocina Izamal" desactivado.')).toBeInTheDocument()
    expect(fetch.mock.calls.some(c => c[0] === '/api/admin/contenidos/15/archivar' && c[1]?.method === 'POST')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Desactivar ruta' }))
    expect(await screen.findByText('Ruta MER-IZA desactivada.')).toBeInTheDocument()
    expect(fetch.mock.calls.some(c => c[0] === '/api/admin/rutas/7/archivar' && c[1]?.method === 'POST')).toBe(true)
  })

  it('muestra 404 cuando se entra a una subruta inexistente de /admin', async () => {
    simularApi(() => pagina([]))
    montar(<AdminPage />, '/admin/:seccion', '/admin/no-existe', contextoAdmin())
    expect(await screen.findByRole('heading', { name: /Página no encontrada/i })).toBeInTheDocument()
  })
})

it('abre una solicitud reciente en la cola real de aprobación', async () => {
  simularApi(url => {
    if (url.pathname === '/api/admin/contenidos/negocios/pendientes') return [{ idRecurso: 42, titulo: 'Cocina del pueblo', localidad: 'Izamal', categorias: ['Comida regional'], abiertoHoy: true, estadoRevision: 'pendiente', totalFotografias: 2, horarios: [] }]
    if (url.pathname === '/api/admin/unidades') return []
    return pagina([])
  })
  montar(<AdminPage />, '/admin', '/admin', contextoAdmin(), [
    { path: '/admin/:seccion', element: <AdminPage /> },
  ])
  fireEvent.click(await screen.findByRole('button', { name: 'Revisar solicitud de Cocina del pueblo' }))
  expect(await screen.findByText('#42 · Cocina del pueblo')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Aprobar y publicar' })).toBeInTheDocument()
})

it('integra el panel con una sola cabecera y conserva los accesos de cuenta', async () => {
  simularApi(url => {
    if (url.pathname === '/api/admin/unidades' || url.pathname.endsWith('/pendientes')) return []
    return pagina([])
  })
  const auth = contextoAdmin()
  const router = createMemoryRouter([
    { path: '/login', element: <h1>Acceso</h1> },
    { element: <Layout />, children: [{ path: '/admin', element: <AdminPage /> }] },
  ], { initialEntries: ['/admin'] })
  render(<AuthContext.Provider value={auth}><RouterProvider router={router} /></AuthContext.Provider>)
  expect(await screen.findByRole('heading', { name: 'Panel de administración' })).toBeInTheDocument()
  expect(screen.getAllByRole('link', { name: /^BIIN$/ })).toHaveLength(1)
  expect(screen.getByRole('img', { name: 'BIIN' })).toHaveAttribute('src', expect.stringContaining('biin-logo.png'))
  expect(screen.queryByRole('navigation', { name: 'Navegación principal' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Abrir menú' })).not.toBeInTheDocument()
  expect(screen.getAllByRole('main')).toHaveLength(1)
  expect(screen.queryByRole('link', { name: /Ver sitio público/i })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Ver mi perfil' })).toHaveAttribute('href', '/perfil')
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
  expect(auth.cerrarSesion).toHaveBeenCalledTimes(1)
  expect(await screen.findByRole('heading', { name: 'Acceso' })).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/login')
  expect(router.state.location.state).toBeNull()
})

it.each(['/', '/rutas', '/mi-viaje'])('mantiene el logo oficial en la cabecera pública de %s', ruta => {
  const auth = contextoAdmin()
  const router = createMemoryRouter([{ element: <Layout />, children: [{ path: ruta, element: <h1>Contenido público</h1> }] }], { initialEntries: [ruta] })
  render(<AuthContext.Provider value={auth}><RouterProvider router={router} /></AuthContext.Provider>)
  expect(screen.getByRole('banner')).toContainElement(screen.getByRole('img', { name: 'BIIN' }))
  expect(screen.getByRole('link', { name: /^BIIN$/ })).toHaveAttribute('href', '/')
  expect(screen.getByRole('navigation', { name: 'Navegación principal' })).toBeInTheDocument()
})
