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

    // La lista solo muestra información + enlace Inspeccionar (sin botones de roles ni desactivar expuestos)
    expect(screen.queryByRole('button', { name: 'Desactivar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Asignar negocios' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Inspeccionar a Beto Negocio' })).toHaveAttribute('href', '/admin/usuarios/2')

    fireEvent.click(screen.getByRole('tab', { name: 'Operadores (1)' }))
    expect(screen.getByRole('list', { name: 'Lista de Operadores' })).toHaveTextContent('Diego Chofer')
    expect(screen.queryByRole('list', { name: 'Lista de Viajeros' })).not.toBeInTheDocument()
  })

  it('navega a /admin/usuarios/:idUsuario y a /admin/usuarios/:idUsuario/negocios/:idNegocio para inspeccionar y editar a fondo', async () => {
    let estadoNegocio: 'publicado' | 'archivado' = 'publicado'
    let tituloNegocio = 'Cocina Izamal'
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
            { idNegocio: 15, titulo: tituloNegocio, estadoPublicacion: estadoNegocio, estadoRevision: 'aprobado', abiertoHoy: true },
          ],
          rutasOperadas: [
            { idRuta: 7, codigo: 'MER-IZA', titulo: 'Mérida a Izamal', activa: rutaActiva, estadoPublicacion: rutaActiva ? 'publicado' : 'archivado' },
          ],
        }
      }
      if (url.pathname === '/api/admin/contenidos/negocios/15' && (!init.method || init.method === 'GET')) {
        return {
          idRecurso: 15,
          titulo: tituloNegocio,
          descripcion: 'Comida yucateca tradicional',
          telefono: '9991234567',
          precioMinimoAprox: 120,
          precioMaximoAprox: 250,
          estadoPublicacion: estadoNegocio,
          estadoRevision: 'aprobado',
          motivoRechazo: null,
          abiertoHoy: true,
          ubicacion: {
            idUbicacion: 3,
            direccionReferencia: 'Calle 31 #100',
            latitud: 20.933,
            longitud: -89.018,
            idLocalidad: 2,
            localidad: 'Izamal',
            idMunicipio: 2,
            municipio: 'Izamal',
          },
          categorias: [{ idCategoria: 1, nombre: 'Gastronomía' }],
          fotografias: [],
          horarios: [{ diaSemana: 1, horaApertura: '09:00:00', horaCierre: '18:00:00' }],
          actualizadoEn: '2026-11-29T12:00:00Z',
        }
      }
      if (url.pathname === '/api/admin/contenidos/negocios/15' && init.method === 'PUT') {
        const body = JSON.parse(String(init.body))
        tituloNegocio = body.titulo
        return { idRecurso: 15, titulo: tituloNegocio }
      }
      if (url.pathname === '/api/catalogos/categorias') {
        return [{ idCategoria: 1, nombre: 'Gastronomía', totalRecursos: 5 }]
      }
      if (url.pathname === '/api/admin/localidades/2/ubicaciones') {
        return [{ idUbicacion: 3, direccionReferencia: 'Calle 31 #100', latitud: 20.933, longitud: -89.018, idLocalidad: 2, localidad: 'Izamal', idMunicipio: 2, municipio: 'Izamal' }]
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

    const { router } = montar(<AdminPage />, '/admin/:seccion', '/admin/usuarios', contextoAdmin(), [
      { path: '/admin/usuarios/:idUsuario/negocios/:idNegocio', element: <AdminPage /> },
      { path: '/admin/usuarios/:idUsuario', element: <AdminPage /> },
    ])
    const enlacesInspeccionar = await screen.findAllByRole('link', { name: 'Inspeccionar a Andrey Canul' })
    fireEvent.click(enlacesInspeccionar[0])

    expect(router.state.location.pathname).toBe('/admin/usuarios/2')
    expect(await screen.findByRole('heading', { name: 'Andrey Canul' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByText('#15 · Cocina Izamal')).toBeInTheDocument()
    expect(screen.getByText('MER-IZA · Mérida a Izamal')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Desactivar ruta' }))
    expect(await screen.findByText('Ruta MER-IZA desactivada.')).toBeInTheDocument()
    expect(fetch.mock.calls.some(c => c[0] === '/api/admin/rutas/7/archivar' && c[1]?.method === 'POST')).toBe(true)

    fireEvent.click(screen.getByRole('link', { name: 'Inspeccionar y editar negocio' }))
    expect(router.state.location.pathname).toBe('/admin/usuarios/2/negocios/15')
    expect(await screen.findByRole('heading', { name: 'Cocina Izamal' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '← Volver al usuario' })).toHaveAttribute('href', '/admin/usuarios/2')

    fireEvent.change(screen.getByLabelText('Nombre del negocio'), { target: { value: 'Cocina Izamal Renovada' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios del negocio' }))
    expect(await screen.findByText('Ficha del negocio actualizada.')).toBeInTheDocument()
    expect(fetch.mock.calls.some(c => c[0] === '/api/admin/contenidos/negocios/15' && c[1]?.method === 'PUT')).toBe(true)
  })

  it('permite inspeccionar y editar un lugar con vista previa en vivo en /admin/lugares/:idLugar', async () => {
    let tituloLugar = 'Cenote Santa Rosa'
    const fetch = simularApi((url, init) => {
      if (url.pathname === '/api/admin/contenidos/88/detalle') {
        return {
          idRecurso: 88,
          tipo: 'lugar',
          titulo: tituloLugar,
          descripcion: 'Cenote de aguas cristalinas en Homún.',
          estadoPublicacion: 'pendiente',
          creador: 'Admin BIIN',
          revisor: null,
          fechaRevision: null,
          actualizadoEn: '2026-12-01T12:00:00Z',
          ubicacion: {
            idUbicacion: 5,
            direccionReferencia: 'Km 2 carretera a Cuzamá',
            latitud: 20.74,
            longitud: -89.28,
            idLocalidad: 4,
            localidad: 'Homún',
            idMunicipio: 4,
            municipio: 'Homún',
          },
          categorias: [{ idCategoria: 2, nombre: 'Cenote' }],
          fotografias: [],
          horarios: [{ diaSemana: 1, horaApertura: '09:00:00', horaCierre: '17:00:00' }],
          costoAcceso: 100,
          condicionesAcceso: 'Chaleco obligatorio',
          inicioEvento: null,
          finEvento: null,
          costoEntrada: null,
          contactoOrganizador: null,
          estadoEvento: null,
        }
      }
      if (url.pathname === '/api/admin/contenidos/lugares/88' && init.method === 'PUT') {
        const body = JSON.parse(String(init.body))
        tituloLugar = body.titulo
        return { idRecurso: 88, titulo: tituloLugar }
      }
      if (url.pathname === '/api/catalogos/categorias') return [{ idCategoria: 2, nombre: 'Cenote', totalRecursos: 3 }]
      if (url.pathname === '/api/catalogos/localidades') return [{ idLocalidad: 4, idMunicipio: 4, municipio: 'Homún', nombre: 'Homún' }]
      if (url.pathname === '/api/admin/localidades/4/ubicaciones') {
        return [{ idUbicacion: 5, direccionReferencia: 'Km 2 carretera a Cuzamá', latitud: 20.74, longitud: -89.28, idLocalidad: 4, localidad: 'Homún', idMunicipio: 4, municipio: 'Homún' }]
      }
      return pagina([])
    })

    montar(<AdminPage />, '/admin/lugares/:idLugar', '/admin/lugares/88', contextoAdmin())
    expect(await screen.findByRole('heading', { name: 'Cenote Santa Rosa', level: 1 })).toBeInTheDocument()
    const vistaPrevia = screen.getByRole('complementary', { name: 'Vista previa de cómo lo verá el viajero' })
    expect(vistaPrevia).toHaveTextContent('Chaleco obligatorio')
    expect(vistaPrevia).toHaveTextContent('$100 MXN')

    fireEvent.change(screen.getByLabelText('Título visible para viajeros'), { target: { value: 'Cenote Santa Rosa VIP' } })
    expect(vistaPrevia).toHaveTextContent('Cenote Santa Rosa VIP')

    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByText('Ficha del lugar actualizada.')).toBeInTheDocument()
    expect(fetch.mock.calls.some(c => c[0] === '/api/admin/contenidos/lugares/88' && c[1]?.method === 'PUT')).toBe(true)
  })

  it('muestra 404 cuando se entra a una subruta inexistente de /admin', async () => {
    simularApi(() => pagina([]))
    montar(<AdminPage />, '/admin/:seccion', '/admin/no-existe', contextoAdmin())
    expect(await screen.findByRole('heading', { name: /Página no encontrada/i })).toBeInTheDocument()
  })

  it('muestra 404 cuando el id de usuario en /admin/usuarios/:idUsuario no es numérico', async () => {
    simularApi(() => pagina([]))
    montar(<AdminPage />, '/admin/usuarios/:idUsuario', '/admin/usuarios/no-es-id', contextoAdmin())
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

it('integra el panel conservando la navegación principal y accesos de cuenta sin doble cabecera', async () => {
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
  expect(screen.getByRole('navigation', { name: 'Navegación principal' })).toBeInTheDocument()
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
