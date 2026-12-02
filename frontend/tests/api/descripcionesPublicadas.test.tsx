import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CreditosFotografia from '../../src/components/ui/CreditosFotografia'
import RutasPage from '../../src/features/transporte/pages/RutasPage'
import DetalleRutaPage from '../../src/features/transporte/pages/DetalleRutaPage'
import ExplorarPage, { ExplorarDetallePage } from '../../src/features/explorar/pages/ExplorarPage'
import { resumirDescripcionPublicada, separarDescripcionPublicada } from '../../src/utils/descripcionPublicada'
import { contexto, montar, pagina, resumenRuta, ruta, simularApi } from './fixtures'

const texto = 'Servicio ficticio para pruebas. Confirma las condiciones antes de viajar.'
const creditos = 'Fotografía: Autora de prueba — CC BY 2.0. Licencia: https://creativecommons.org/licenses/by/2.0/. Original: https://commons.wikimedia.org/wiki/File:Ejemplo_(03).JPG. Sin modificaciones.'
const descripcion = `${texto} ${creditos}`
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

describe('descripciones y créditos publicados', () => {
  it('separa los créditos conservando todo el texto y los avisos del detalle', () => {
    expect(separarDescripcionPublicada(descripcion)).toEqual({ texto, creditos })
    expect(resumirDescripcionPublicada(descripcion)).toBe('Servicio ficticio para pruebas.')
  })

  it('conserva descripciones sin metadatos y admite descripciones vacías', () => {
    const normal = 'Fotografía: taller para visitantes.'
    expect(separarDescripcionPublicada(normal)).toEqual({ texto: normal, creditos: null })
    expect(separarDescripcionPublicada(null)).toEqual({ texto: '', creditos: null })
    expect(resumirDescripcionPublicada(undefined)).toBe('')
  })

  it('acorta una descripción larga en un límite de palabra sin modificar el original', () => {
    const largo = 'Descripción ficticia sin puntos para comprobar el resumen '.repeat(8)
    const resumen = resumirDescripcionPublicada(largo)
    expect(resumen.length).toBeLessThanOrEqual(150)
    expect(resumen).toMatch(/…$/u)
    expect(largo.startsWith(resumen.slice(0, -1))).toBe(true)
    expect(separarDescripcionPublicada(largo).texto).toBe(largo.trim())
  })

  it('mantiene autor y licencia visibles y ofrece enlaces completos en el desplegable', async () => {
    const user = userEvent.setup()
    render(<CreditosFotografia texto={creditos} />)
    const resumen = screen.getByText('Fotografía: Autora de prueba — CC BY 2.0')
    const desplegable = resumen.closest('details')!
    expect(desplegable).not.toHaveAttribute('open')
    await user.tab()
    expect(resumen).toHaveFocus()
    await user.click(resumen)
    expect(desplegable).toHaveAttribute('open')
    expect(screen.getByRole('link', { name: 'Ver licencia' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/2.0/')
    expect(screen.getByRole('link', { name: 'Ver fotografía original' })).toHaveAttribute('href', 'https://commons.wikimedia.org/wiki/File:Ejemplo_(03).JPG')
    expect(desplegable).toHaveTextContent('Sin modificaciones.')
  })

  it('no convierte esquemas ajenos a HTTP en enlaces', () => {
    render(<CreditosFotografia texto="Fotografía: Prueba. Original: javascript:alert(1)" />)
    expect(screen.queryByRole('link', { hidden: true })).not.toBeInTheDocument()
  })

  it('muestra un resumen sin licencias ni enlaces en la tarjeta de rutas', async () => {
    simularApi(() => pagina([{ ...resumenRuta(), descripcion }]))
    montar(<RutasPage />, '/rutas', '/rutas', contexto(null))
    expect(await screen.findByText('Servicio ficticio para pruebas.')).toBeInTheDocument()
    expect(screen.queryByText(/CC BY 2.0/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver ruta a Destino de prueba' })).toHaveAttribute('href', '/rutas/901')
  })

  it('conserva los avisos y omite la fotografía y sus créditos en el detalle de ruta', async () => {
    const fotografias = [{ idFotografia: 1, urlArchivo: '/foto-ruta.jpg', textoAlternativo: 'Foto de la ruta', orden: 1 }]
    simularApi(url => url.pathname === '/api/rutas/901' ? { ...ruta(), descripcion, fotografias } : pagina([]))
    montar(<DetalleRutaPage />, '/rutas/:id', '/rutas/901', contexto(null))
    expect(await screen.findByText(texto)).toBeInTheDocument()
    expect(screen.queryByText(/CC BY 2.0/)).not.toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Foto de la ruta' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Ver foto completa/ })).not.toBeInTheDocument()
  })

  it('muestra el mismo resumen compacto en Explorar y conserva el nombre accesible del enlace', async () => {
    simularApi(url => url.pathname === '/api/catalogos/localidades' ? [] : pagina([{ idRecurso: 721, tipo: 'lugar', titulo: '[PRUEBA] Sitio', descripcion, localidad: 'Destino de prueba', categorias: ['Cultura'], actualizadoEn: '2026-11-27T18:00:00Z' }]))
    montar(<ExplorarPage />, '/explorar', '/explorar', contexto(null))
    expect(await screen.findByText('Servicio ficticio para pruebas.')).toBeInTheDocument()
    expect(screen.queryByText(/CC BY 2.0/)).not.toBeInTheDocument()
    const enlace = screen.getByRole('link', { name: 'Ver detalle de [PRUEBA] Sitio' })
    expect(enlace).toHaveTextContent('Ver detalle')
    expect(enlace).toHaveAttribute('href', '/explorar/lugar/721')
  })

  it('mantiene el texto completo y los créditos junto a la fotografía de un lugar', async () => {
    simularApi(() => ({ idRecurso: 721, titulo: '[PRUEBA] Sitio', descripcion, actualizadoEn: '2026-11-27T18:00:00Z', ubicacion: { idLocalidad: 802, localidad: 'Destino', municipio: 'Destino', direccionReferencia: null, latitud: 20.9, longitud: -89.6 }, categorias: [], fotografias: [], horarios: [], costoAcceso: null, condicionesAcceso: null }))
    montar(<ExplorarDetallePage />, '/explorar/:tipo/:id', '/explorar/lugar/721', contexto(null))
    expect(await screen.findByText(texto)).toBeInTheDocument()
    expect(screen.getByText('Fotografía: Autora de prueba — CC BY 2.0')).toBeInTheDocument()
    expect(screen.queryByText('Destino · Destino')).not.toBeInTheDocument()
  })
})
