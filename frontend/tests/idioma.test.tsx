import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { IdiomaProvider } from '../src/i18n/IdiomaContext'
import { SelectorIdioma } from '../src/i18n/SelectorIdioma'
afterEach(() => { cleanup(); vi.unstubAllGlobals() })
it('inicia en español, traduce y restaura sin alterar iconos ni valores', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ textos: ['Hello'] }) })
  vi.stubGlobal('fetch', fetchMock)
  render(<IdiomaProvider><p>Hola</p><span className="biin-icon">home</span><input defaultValue="Usuario" /><SelectorIdioma /></IdiomaProvider>)
  expect(document.documentElement.lang).toBe('es')
  expect(fetchMock).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button'))
  await waitFor(() => expect(screen.getByText('Hello')).toBeTruthy())
  expect(fetchMock.mock.calls[0][0]).toBe('/api/traduccion')
  expect(screen.getByText('home').textContent).toBe('home')
  expect((screen.getByDisplayValue('Usuario') as HTMLInputElement).value).toBe('Usuario')
  fireEvent.click(screen.getByRole('button'))
  expect(screen.getByText('Hola')).toBeTruthy()
  expect(document.documentElement.lang).toBe('es')
})
it('muestra el idioma activo sin mensaje visible de carga', async () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
  render(<IdiomaProvider><p>Pendiente</p><SelectorIdioma /></IdiomaProvider>)
  const boton = screen.getByRole('button')
  expect(boton.textContent).toBe('ES')
  fireEvent.click(boton)
  expect(boton.textContent).toBe('EN')
  await waitFor(() => expect(boton.getAttribute('aria-busy')).toBe('true'))
  expect(screen.queryByText(/Traduciendo/)).toBeNull()
  fireEvent.click(boton)
  expect(boton.textContent).toBe('ES')
  expect(screen.getByText('Pendiente')).toBeTruthy()
})

it('renderiza la variante de configuración Idioma preferido para Perfil y menú', () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
  render(<IdiomaProvider><SelectorIdioma variante="configuracion" /></IdiomaProvider>)
  const boton = screen.getByRole('button', { name: 'Cambiar a inglés' })
  expect(boton).toHaveTextContent('Idioma preferido')
  expect(boton).toHaveTextContent('Español (ES)')
  fireEvent.click(boton)
  expect(boton).toHaveTextContent('English (EN)')
})
