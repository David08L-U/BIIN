import * as cupoApi from '../src/features/cupo/api'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import PerfilVista from '../src/features/perfil/components/PerfilVista'

const datos = {
  nombre: 'Ana López',
  correo: 'ana@ejemplo.com',
  periodo: 'noviembre 2026',
  movilidad: [null, null, null] as [null, null, null],
  itinerarios: [],
}

function renderPerfil(entradas: string[]) {
  const router = createMemoryRouter([
    { path: '/rutas', element: <h1>Catálogo de rutas</h1> },
    { path: '/', element: <h1>Inicio de BIIN</h1> },
    { path: '/perfil', element: <PerfilVista datos={datos} /> },
  ], { initialEntries: entradas })
  render(<RouterProvider router={router} />)
  return router
}

describe('regreso desde Perfil', () => {
  it('vuelve a la pantalla anterior de BIIN si existe historial', async () => {
    window.history.replaceState({ idx: 1 }, '', '/')
    renderPerfil(['/rutas', '/perfil'])
    await userEvent.click(screen.getByRole('button', { name: 'Volver a la pantalla anterior' }))
    expect(await screen.findByRole('heading', { name: 'Catálogo de rutas' })).toBeInTheDocument()
  })

  it('usa Inicio como respaldo para un enlace directo', async () => {
    window.history.replaceState({ idx: 0 }, '', '/')
    renderPerfil(['/perfil'])
    await userEvent.click(screen.getByRole('button', { name: 'Volver a la pantalla anterior' }))
    expect(await screen.findByRole('heading', { name: 'Inicio de BIIN' })).toBeInTheDocument()
  })
})

 it('muestra las rutas y el acceso de gestión en el perfil del operador', async () => {
    const listar = vi.spyOn(cupoApi, 'listarRutasOperador').mockResolvedValue([{ idRuta: 1, codigo: 'MER-HOM', nombre: 'Mérida → Homún', activa: true }])
    const router = createMemoryRouter([{ path: '/perfil', element: <PerfilVista datos={{ ...datos, esOperador: true }} /> }], { initialEntries: ['/perfil'] })
    render(<RouterProvider router={router} />)
    expect(await screen.findByText('Mérida → Homún')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Gestionar mi operación' })).toHaveAttribute('href', '/cupo')
    expect(screen.queryByText(/Movilidad del mes/)).not.toBeInTheDocument()
    listar.mockRestore()
 })
