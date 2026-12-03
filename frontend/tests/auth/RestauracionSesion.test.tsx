import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../../src/features/auth/AuthContext'
import { limpiarCierreSesion } from '../../src/features/auth/cierreSesionEstado'
import RutaProtegida from '../../src/features/auth/RutaProtegida'
import { expiracionJwtEnMs } from '../../src/features/auth/expiracionJwt'
import { useAuth } from '../../src/features/auth/useAuth'

const destino = '/perfil?tab=cuenta#datos'
const expiracionFutura = Math.floor(Date.now() / 1000) + 2 * 60 * 60
const tokenValido = `e30.${btoa(JSON.stringify({ exp: expiracionFutura })).replace(/=/g, '')}.firma`

function Protegido() {
  const { usuario, cerrarSesion } = useAuth()
  return (
    <section>
      <h1>Perfil de {usuario?.nombre}</h1>
      <button onClick={cerrarSesion}>Cerrar sesión</button>
    </section>
  )
}

function renderizar(destinoInicial = destino) {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <h1>Acceso</h1> },
      { element: <RutaProtegida />, children: [{ path: '/perfil', element: <Protegido /> }] },
    ],
    { initialEntries: [destinoInicial] },
  )
  render(<AuthProvider><RouterProvider router={router} /></AuthProvider>)
  return router
}

function respuestaUsuario(status = 200) {
  return new Response(JSON.stringify({
    idUsuario: 42,
    nombre: 'Melanie Baas Aguilar',
    correo: 'melanie@example.test',
    roles: ['viajero'],
  }), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('restauración de sesión', () => {
  beforeEach(() => {
    localStorage.clear()
    limpiarCierreSesion()
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    localStorage.clear()
    limpiarCierreSesion()
    vi.unstubAllGlobals()
  })

  it('valida el token guardado con el backend y restaura identidad tras recargar', async () => {
    localStorage.setItem('biin.token', tokenValido)
    vi.mocked(fetch).mockResolvedValue(respuestaUsuario())

    renderizar()

    expect(await screen.findByRole('heading', { name: 'Perfil de Melanie Baas Aguilar' })).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith('/api/auth/yo', expect.objectContaining({
      headers: expect.objectContaining({ Authorization: `Bearer ${tokenValido}` }),
    }))
    expect(localStorage.getItem('biin.token')).toBe(tokenValido)
  })

  it('conserva el token ante un fallo temporal y permite reintentar', async () => {
    localStorage.setItem('biin.token', tokenValido)
    vi.mocked(fetch)
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(respuestaUsuario())

    renderizar()

    expect(await screen.findByRole('heading', { name: 'Tu sesión no está disponible' })).toBeInTheDocument()
    expect(localStorage.getItem('biin.token')).toBe(tokenValido)
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('heading', { name: 'Perfil de Melanie Baas Aguilar' })).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('elimina solo el token rechazado y vuelve a login con la ruta completa', async () => {
    localStorage.setItem('biin.token', tokenValido)
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 401 }))
    const router = renderizar()

    expect(await screen.findByRole('heading', { name: 'Acceso' })).toBeInTheDocument()
    expect(localStorage.getItem('biin.token')).toBeNull()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.state).toEqual({ desde: destino })
  })

  it('bloquea el contenido protegido y revoca el JWT en backend después de cerrar sesión', async () => {
    localStorage.setItem('biin.token', tokenValido)
    vi.mocked(fetch).mockImplementation(async (url) => {
      if (url === '/api/auth/logout') return new Response(null, { status: 204 })
      return respuestaUsuario()
    })
    const router = renderizar()

    await screen.findByRole('heading', { name: 'Perfil de Melanie Baas Aguilar' })
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))

    expect(await screen.findByRole('heading', { name: 'Acceso' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Perfil de Melanie Baas Aguilar' })).not.toBeInTheDocument()
    expect(localStorage.getItem('biin.token')).toBeNull()
    expect(localStorage.getItem('biin.usuario')).toBeNull()
    expect(fetch).toHaveBeenCalledWith('/api/auth/logout', expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: `Bearer ${tokenValido}` }),
    }))
    // Al cerrar sesión manualmente no arrastra la ruta anterior para la siguiente cuenta.
    expect(router.state.location.state).toBeNull()
  })

  it('restaura la identidad cacheada del token vigente al abrir sin conexión y revalida al reconectar', async () => {
    localStorage.setItem('biin.token', tokenValido)
    vi.mocked(fetch).mockResolvedValueOnce(respuestaUsuario())

    const primera = render(
      <AuthProvider>
        <RouterProvider
          router={createMemoryRouter(
            [
              { path: '/login', element: <h1>Acceso</h1> },
              { element: <RutaProtegida />, children: [{ path: '/mi-viaje', element: <Protegido /> }] },
            ],
            { initialEntries: ['/mi-viaje'] },
          )}
        />
      </AuthProvider>,
    )
    expect(await screen.findByRole('heading', { name: 'Perfil de Melanie Baas Aguilar' })).toBeInTheDocument()
    expect(localStorage.getItem('biin.usuario')).not.toBeNull()
    primera.unmount()

    // Recarga completa sin internet: no debe bloquear con "Tu sesión no está disponible"
    vi.mocked(fetch)
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(respuestaUsuario())

    render(
      <AuthProvider>
        <RouterProvider
          router={createMemoryRouter(
            [
              { path: '/login', element: <h1>Acceso</h1> },
              { element: <RutaProtegida />, children: [{ path: '/mi-viaje', element: <Protegido /> }] },
            ],
            { initialEntries: ['/mi-viaje'] },
          )}
        />
      </AuthProvider>,
    )

    expect(await screen.findByRole('heading', { name: 'Perfil de Melanie Baas Aguilar' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Tu sesión no está disponible' })).not.toBeInTheDocument()

    window.dispatchEvent(new Event('online'))
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(3))
  })

  it('lee expiración solo de tokens JWT válidos', () => {
    expect(expiracionJwtEnMs(tokenValido)).toBe(expiracionFutura * 1000)
    expect(expiracionJwtEnMs('token-invalido')).toBeNull()
    expect(expiracionJwtEnMs('e30.e30.firma')).toBeNull()
  })
})
