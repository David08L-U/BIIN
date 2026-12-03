import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import OpinionesViajeros from '../../src/features/explorar/components/OpinionesViajeros'
import { contexto, montar, simularApi } from './fixtures'

const vacia = { items: [], propia: null, cantidad: 0, promedio: null, tamanoPagina: 20 }

afterEach(() => vi.unstubAllGlobals())

describe('opiniones del recurso publicado', () => {
  it('explica la dependencia ante una API sin el endpoint', async () => {
    simularApi(() => new Response(null, { status: 404 }))
    montar(<OpinionesViajeros idRecurso={721} />, '/explorar/lugar/721', '/explorar/lugar/721')
    expect(await screen.findByRole('alert')).toHaveTextContent('todavía no están disponibles')
    expect(screen.queryByRole('button', { name: 'Escribir una opinión' })).not.toBeInTheDocument()
  })

  it('identifica el sitio y ofrece iniciar sesión a visitantes', async () => {
    const fetch = simularApi(() => ({ ...vacia, cantidad: 1, promedio: 4, items: [{
      idOpinion: 11, autor: 'Autora pública', fecha: '2026-11-29T16:30:00Z', comentario: 'Una visita agradable.',
      estrellas: 4, propia: false, fotos: [12],
    }] }))
    montar(<OpinionesViajeros idRecurso={723} />, '/explorar/lugar/723', '/explorar/lugar/723?pueblo=Izamal', contexto(null))
    expect(await screen.findByText('Autora pública')).toBeInTheDocument()
    expect(screen.getByText('4 de 5 · 1 opinión')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /foto 1 de la opinión/i })).toHaveAttribute('src', '/api/explorar/723/opiniones/fotos/12')
    fireEvent.click(screen.getByRole('button', { name: /Ampliar foto 1/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar imagen' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Inicia sesión para opinar' })).toHaveAttribute('href', '/login')
    expect(fetch.mock.calls[0][0]).toBe('/api/explorar/723/opiniones?pagina=1')
  })

  it('requiere estrellas, evita dobles envíos y conserva el borrador ante un error', async () => {
    let responder!: (respuesta: Response) => void
    const fetch = simularApi((_url, init) => init.method === 'POST' ? new Promise(resolve => { responder = resolve }) : vacia)
    montar(<OpinionesViajeros idRecurso={721} />, '/explorar/lugar/721', '/explorar/lugar/721')
    fireEvent.click(await screen.findByRole('button', { name: 'Escribir una opinión' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Comentario' }), { target: { value: 'Mi borrador' } })
    const publicar = screen.getByRole('button', { name: 'Publicar opinión' })
    const form = publicar.closest('form')!
    fireEvent.submit(form)
    expect(screen.getByRole('alert')).toHaveTextContent('selecciona de 1 a 5 estrellas')
    fireEvent.click(screen.getByRole('radio', { name: '5 estrellas' }))
    fireEvent.submit(form)
    fireEvent.submit(form)
    const solicitudes = fetch.mock.calls.filter(([, init]) => init?.method === 'POST')
    expect(solicitudes).toHaveLength(1)
    expect((solicitudes[0][1]!.body as FormData).get('estrellas')).toBe('5')
    responder(new Response(null, { status: 503 }))
    expect(await screen.findByRole('alert')).toHaveTextContent('servicio no está disponible')
    expect(screen.getByRole('textbox', { name: 'Comentario' })).toHaveValue('Mi borrador')
  })

  it('solo ofrece el formulario a viajeros y confirma antes de borrar la opinión propia', async () => {
    const propia = { idOpinion: 11, autor: 'Autora pública', fecha: '2026-11-29T16:30:00Z', comentario: 'Mi visita', estrellas: 4, propia: true, fotos: [] }
    const conOpinion = { ...vacia, propia, items: [propia], cantidad: 1, promedio: 4 }
    let datos: typeof vacia | typeof conOpinion = conOpinion
    const fetch = simularApi((_url, init) => {
      if (init.method === 'DELETE') { datos = vacia; return new Response(null, { status: 204 }) }
      return datos
    })
    const sinRol = { ...contexto(), tieneRol: () => false }
    const visita = montar(<OpinionesViajeros idRecurso={721} />, '/explorar/lugar/721', '/explorar/lugar/721', sinRol)
    expect(await screen.findByText('Mi visita')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar o eliminar mi opinión' })).not.toBeInTheDocument()
    visita.unmount()
    montar(<OpinionesViajeros idRecurso={721} />, '/explorar/lugar/721', '/explorar/lugar/721')
    fireEvent.click(await screen.findByRole('button', { name: 'Editar o eliminar mi opinión' }))
    expect(screen.getByRole('radio', { name: '4 estrellas' })).toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar mi opinión' }))
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar eliminación' }))
    expect(await screen.findByText('Este sitio todavía no tiene opiniones.')).toBeInTheDocument()
    expect(fetch.mock.calls.filter(([, init]) => init?.method === 'DELETE').map(([url]) => url)).toEqual(['/api/explorar/721/opiniones/11'])
  })
})

it('quita todas las fotos existentes del payload al guardar', async () => {
  const propia = { idOpinion: 11, autor: 'Viajero', fecha: '2026-11-29T16:30:00Z', comentario: 'Mi visita', estrellas: 4, propia: true, fotos: [12, 13] }
  const fetch = simularApi((_url, init) => init.method === 'PUT' ? new Response(null, { status: 204 }) : { ...vacia, propia })
  montar(<OpinionesViajeros idRecurso={721} />, '/explorar/lugar/721', '/explorar/lugar/721')
  fireEvent.click(await screen.findByRole('button', { name: 'Editar o eliminar mi opinión' }))
  fireEvent.click(screen.getByRole('button', { name: 'Quitar todo' }))
  expect(screen.queryByRole('button', { name: 'Quitar foto' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  expect(await screen.findByText('Opinión guardada.')).toBeInTheDocument()
  const envio = fetch.mock.calls.find(([, init]) => init?.method === 'PUT')!
  expect((envio[1]!.body as FormData).getAll('conservarFotos')).toEqual([])
})
