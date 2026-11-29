import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Layout from '../../src/components/layout/Layout'
import PerfilPage from '../../src/features/perfil/pages/PerfilPage'
import { contexto, montar, simularApi } from './fixtures'

afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

describe('gestión de cuenta en perfil y navegación por rol (RF01 / CU-01)', () => {
  it('permite editar nombre y correo desde Perfil contra PUT /api/usuarios/perfil', async () => {
    const actualizarUsuario = vi.fn()
    const auth = { ...contexto(1), actualizarUsuario }
    const fetch = simularApi((url, init) => {
      if (url.pathname === '/api/usuarios/perfil' && init.method === 'PUT') {
        const body = JSON.parse(String(init.body))
        return {
          idUsuario: 1, nombre: body.nombre, correo: body.correo, activo: true,
          fechaRegistro: '2026-11-01T12:00:00Z', roles: ['viajero'], rutasOperadas: [],
        }
      }
      return []
    })

    montar(<PerfilPage />, '/perfil', '/perfil', auth)
    fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'David Actualizado' } })
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'david.nuevo@biin.mx' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByText('Perfil actualizado correctamente.')).toBeInTheDocument()
    expect(actualizarUsuario).toHaveBeenCalledWith(expect.objectContaining({
      nombre: 'David Actualizado',
      correo: 'david.nuevo@biin.mx',
    }))
    expect(fetch.mock.calls.some(c => c[0] === '/api/usuarios/perfil' && c[1]?.method === 'PUT')).toBe(true)
  })

  it('permite desactivar la cuenta propia confirmando la contraseña contra DELETE /api/usuarios/perfil', async () => {
    const auth = contexto(1)
    const fetch = simularApi((url, init) => {
      if (url.pathname === '/api/usuarios/perfil' && init.method === 'DELETE') {
        return new Response(null, { status: 204 })
      }
      return []
    })

    const { router } = montar(<PerfilPage />, '/perfil', '/perfil', auth, [{ path: '/login', element: <h1>Acceso</h1> }])
    fireEvent.click(await screen.findByRole('button', { name: /Desactivar mi cuenta/ }))
    fireEvent.change(screen.getByLabelText('Contraseña actual para confirmar'), { target: { value: 'ClaveActual1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar desactivación' }))

    expect(await screen.findByRole('heading', { name: 'Acceso' })).toBeInTheDocument()
    expect(auth.cerrarSesion).toHaveBeenCalledTimes(1)
    expect(router.state.location.pathname).toBe('/login')
    expect(fetch.mock.calls.some(c => c[0] === '/api/usuarios/perfil' && c[1]?.method === 'DELETE')).toBe(true)
  })

  it('muestra acceso directo a Admin u Operador en la barra principal y oculta ambos al visitante sin sesión', () => {
    const adminAuth = {
      ...contexto(1),
      usuario: { idUsuario: 1, nombre: 'Admin', correo: 'admin@biin.mx', roles: ['administrador' as const] },
      tieneRol: (rol: string) => rol === 'administrador',
    }
    const { unmount } = montar(<Layout />, '/', '/', adminAuth)
    expect(screen.getByRole('navigation', { name: 'Navegación principal' })).toHaveTextContent('Admin')
    expect(screen.getByRole('navigation', { name: 'Navegación principal' })).not.toHaveTextContent('Cupo')
    unmount()

    const operadorAuth = {
      ...contexto(2),
      usuario: { idUsuario: 2, nombre: 'Operador', correo: 'op@biin.mx', roles: ['operador' as const] },
      tieneRol: (rol: string) => rol === 'operador',
    }
    const vistaOp = montar(<Layout />, '/', '/', operadorAuth)
    expect(screen.getByRole('navigation', { name: 'Navegación principal' })).toHaveTextContent('Cupo')
    expect(screen.getByRole('navigation', { name: 'Navegación principal' })).not.toHaveTextContent('Admin')
    vistaOp.unmount()

    montar(<Layout />, '/', '/', contexto(null))
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' })
    expect(nav).toHaveTextContent('Inicio')
    expect(nav).toHaveTextContent('Rutas')
    expect(nav).toHaveTextContent('Explorar')
    expect(nav).not.toHaveTextContent('Admin')
    expect(nav).not.toHaveTextContent('Cupo')
  })
})
