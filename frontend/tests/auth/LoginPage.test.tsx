import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../../src/features/auth/AuthContext'
import LoginPage from '../../src/features/auth/pages/LoginPage'

function renderizarLogin() {
  const router = createMemoryRouter([
    {
      path: '/',
      element: <LoginPage />,
    },
  ])

  render(
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>,
  )
}

function respuestaNoAutorizada() {
  return new Response(
    JSON.stringify({
      title: 'No autenticado',
      detail: 'Correo o contraseña incorrectos.',
    }),
    {
      status: 401,
      headers: {
        'Content-Type': 'application/json',
      },
    },
  )
}

describe('LoginPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('muestra campos con etiqueta para correo y contraseña', () => {
    renderizarLogin()

    expect(screen.getByRole('img', { name: 'BIIN' })).toBeInTheDocument()
    expect(screen.getByLabelText('Correo electrónico')).toBeInTheDocument()
    expect(screen.getByLabelText('Contraseña')).toBeInTheDocument()
  })

  it('muestra el título BIIN y permite mostrar/ocultar la contraseña', async () => {
    renderizarLogin()
    expect(screen.getByRole('heading', { name: 'Ingresa a tu cuenta' })).toBeInTheDocument()
    const usuario = userEvent.setup()
    const entrada = screen.getByLabelText('Contraseña')
    expect(entrada).toHaveAttribute('type', 'password')
    await usuario.click(screen.getByRole('button', { name: 'Mostrar contraseña' }))
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'text')
    await usuario.click(screen.getByRole('button', { name: 'Ocultar contraseña' }))
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'password')
  })

  it('muestra aviso cuando Google no está configurado y abre el flujo real de recuperación de contraseña', async () => {
    const solicitar = vi.fn().mockImplementation(async (url: string) => {
      if (url === '/api/auth/google/config') {
        return new Response(JSON.stringify({ habilitado: false, clientId: null }), {
          status: 200, headers: { 'Content-Type': 'application/json' },
        })
      }
      if (url === '/api/auth/recuperar-contrasena') {
        return new Response(JSON.stringify({ correo: 'ana@ejemplo.com', mensaje: 'Te enviamos un código de 6 dígitos.' }), {
          status: 202, headers: { 'Content-Type': 'application/json' },
        })
      }
      if (url === '/api/auth/recuperar-contrasena/verificar-codigo') {
        return new Response(null, { status: 204 })
      }
      if (url === '/api/auth/recuperar-contrasena/confirmar') {
        return new Response(null, { status: 204 })
      }
      return respuestaNoAutorizada()
    })
    vi.stubGlobal('fetch', solicitar)
    renderizarLogin()
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: /Google/ }))
    expect(await screen.findByRole('status')).toHaveTextContent('no está configurado')
    expect(screen.queryByRole('button', { name: /Apple/ })).not.toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: /Olvidaste tu contraseña/ }))
    expect(screen.getByRole('heading', { name: 'Recuperar contraseña' })).toBeInTheDocument()

    await usuario.type(screen.getByLabelText('Correo de tu cuenta'), 'ana@ejemplo.com')
    await usuario.click(screen.getByRole('button', { name: 'Enviar código de recuperación' }))
    expect(await screen.findByRole('status')).toHaveTextContent('enviamos un código')

    // Paso 2: primero valida el código antes de mostrar los campos de contraseña
    expect(screen.queryByLabelText('Nueva contraseña')).not.toBeInTheDocument()
    await usuario.type(screen.getByLabelText('Código de 6 dígitos'), '123456')
    await usuario.click(screen.getByRole('button', { name: 'Verificar código' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Código verificado')

    // Paso 3: doble cuadro de contraseña con validación de coincidencia
    await usuario.type(screen.getByLabelText('Nueva contraseña'), 'NuevaClave123')
    await usuario.type(screen.getByLabelText('Confirmar nueva contraseña'), 'OtraClave999')
    await usuario.click(screen.getByRole('button', { name: 'Guardar nueva contraseña' }))
    expect(screen.getByRole('alert')).toHaveTextContent('no coinciden')

    await usuario.clear(screen.getByLabelText('Confirmar nueva contraseña'))
    await usuario.type(screen.getByLabelText('Confirmar nueva contraseña'), 'NuevaClave123')
    await usuario.click(screen.getByRole('button', { name: 'Guardar nueva contraseña' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Tu contraseña se actualizó correctamente')
    expect(solicitar).toHaveBeenCalledWith('/api/auth/recuperar-contrasena', expect.objectContaining({ method: 'POST' }))
    expect(solicitar).toHaveBeenCalledWith('/api/auth/recuperar-contrasena/verificar-codigo', expect.objectContaining({ method: 'POST' }))
    expect(solicitar).toHaveBeenCalledWith('/api/auth/recuperar-contrasena/confirmar', expect.objectContaining({ method: 'POST' }))
  })

  it('inicia sesión con Google cuando está habilitado y redirige al destino', async () => {
    const solicitar = vi.fn().mockImplementation(async (url: string) => {
      if (url === '/api/auth/google/config') {
        return new Response(JSON.stringify({ habilitado: true, clientId: 'test-client.apps.googleusercontent.com' }), {
          status: 200, headers: { 'Content-Type': 'application/json' },
        })
      }
      if (url === '/api/auth/google') {
        return new Response(JSON.stringify({
          token: 'jwt-google',
          expiraEn: '2026-12-31T23:59:59Z',
          usuario: { idUsuario: 12, nombre: 'Carlos Google', correo: 'carlos@gmail.com', roles: ['viajero'] },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      return respuestaNoAutorizada()
    })
    vi.stubGlobal('fetch', solicitar)
    vi.stubGlobal('google', {
      accounts: {
        oauth2: {
          initTokenClient: ({ callback }: { callback: (r: { access_token: string }) => void }) => ({
            requestAccessToken: () => callback({ access_token: 'google-access-token-123' }),
          }),
        },
      },
    })

    const router = createMemoryRouter([
      { path: '/login', element: <LoginPage /> },
      { path: '/', element: <h1>Inicio Viajero</h1> },
    ], { initialEntries: ['/login'] })

    render(<AuthProvider><RouterProvider router={router} /></AuthProvider>)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: /Google/ }))

    expect(await screen.findByRole('heading', { name: 'Inicio Viajero' })).toBeInTheDocument()
    expect(solicitar).toHaveBeenCalledWith('/api/auth/google', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ token: 'google-access-token-123' }),
    }))
  })

  it('pide el correo y evita enviar el formulario vacío', async () => {
    const solicitar = vi.fn()
    vi.stubGlobal('fetch', solicitar)

    const usuario = userEvent.setup()
    renderizarLogin()

    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Escribe tu correo electrónico.',
    )
    expect(screen.getByLabelText('Correo electrónico')).toHaveFocus()
    expect(screen.getByLabelText('Correo electrónico')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(solicitar).not.toHaveBeenCalled()
  })

  it('rechaza un correo inválido antes de contactar al servidor', async () => {
    const solicitar = vi.fn()
    vi.stubGlobal('fetch', solicitar)

    const usuario = userEvent.setup()
    renderizarLogin()

    await usuario.type(
      screen.getByLabelText('Correo electrónico'),
      'correo-invalido',
    )
    await usuario.type(
      screen.getByLabelText('Contraseña'),
      'claveDePrueba',
    )
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Escribe un correo electrónico válido.',
    )
    expect(screen.getByLabelText('Correo electrónico')).toHaveFocus()
    expect(solicitar).not.toHaveBeenCalled()
  })

  it('pide la contraseña sin enviar una petición', async () => {
    const solicitar = vi.fn()
    vi.stubGlobal('fetch', solicitar)

    const usuario = userEvent.setup()
    renderizarLogin()

    await usuario.type(
      screen.getByLabelText('Correo electrónico'),
      'ana@ejemplo.com',
    )
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Escribe tu contraseña.',
    )
    expect(screen.getByLabelText('Contraseña')).toHaveFocus()
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(solicitar).not.toHaveBeenCalled()
  })

  it('muestra el mensaje cuando las credenciales son incorrectas', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(respuestaNoAutorizada()),
    )

    const usuario = userEvent.setup()
    renderizarLogin()

    await usuario.type(
      screen.getByLabelText('Correo electrónico'),
      'ana@ejemplo.com',
    )
    await usuario.type(
      screen.getByLabelText('Contraseña'),
      'incorrecta',
    )
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Correo o contraseña incorrectos.',
    )
  })

  it('envía el correo limpio y conserva los espacios de la contraseña', async () => {
    const solicitar = vi.fn().mockResolvedValue(
      respuestaNoAutorizada(),
    )
    vi.stubGlobal('fetch', solicitar)

    const usuario = userEvent.setup()
    renderizarLogin()

    await usuario.type(
      screen.getByLabelText('Correo electrónico'),
      '  ana@ejemplo.com  ',
    )
    await usuario.type(
      screen.getByLabelText('Contraseña'),
      ' clave de prueba ',
    )
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    await screen.findByRole('alert')

    expect(solicitar).toHaveBeenCalledTimes(1)
    expect(solicitar).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          correo: 'ana@ejemplo.com',
          contrasena: ' clave de prueba ',
        }),
      }),
    )
  })

  it.each([
    [['administrador'], '/admin', 'Panel Admin'],
    [['operador'], '/cupo', 'Panel Cupo'],
    [['viajero'], '/', 'Inicio Viajero'],
  ] as const)('redirige según rol %j hacia %s cuando no hay ruta previa', async (roles, destino, textoEsperado) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      token: 'jwt-prueba',
      expiraEn: '2026-12-31T23:59:59Z',
      usuario: { idUsuario: 7, nombre: 'Usuario Rol', correo: 'rol@biin.mx', roles },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))

    const router = createMemoryRouter([
      { path: '/login', element: <LoginPage /> },
      { path: '/admin', element: <h1>Panel Admin</h1> },
      { path: '/cupo', element: <h1>Panel Cupo</h1> },
      { path: '/', element: <h1>Inicio Viajero</h1> },
    ], { initialEntries: ['/login'] })

    render(<AuthProvider><RouterProvider router={router} /></AuthProvider>)
    const usuario = userEvent.setup()
    await usuario.type(screen.getByLabelText('Correo electrónico'), 'rol@biin.mx')
    await usuario.type(screen.getByLabelText('Contraseña'), 'ClaveSegura1')
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { name: textoEsperado })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(destino)
  })
})
