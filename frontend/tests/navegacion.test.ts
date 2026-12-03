import { describe, expect, it, vi } from 'vitest'
import { destinoInicialPorRol, destinoInterno, destinoTrasAcceso, puedeAccederADestino, regresarEnBIIN } from '../src/utils/navegacion'

describe('regreso dentro de BIIN', () => {
  it('vuelve al elemento anterior de la app si existe historial interno', () => {
    const navegar = vi.fn()
    regresarEnBIIN(navegar, '/explorar?q=cenote&destino=homun', '/explorar', 2)
    expect(navegar).toHaveBeenCalledWith(-1)
  })

  it('usa el contexto y filtros como respaldo en una entrada directa', () => {
    const navegar = vi.fn()
    regresarEnBIIN(navegar, '/explorar?q=cenote&destino=homun', '/explorar', 0)
    expect(navegar).toHaveBeenCalledWith('/explorar?q=cenote&destino=homun', { replace: true })
  })

  it('rechaza destinos externos y conserva un respaldo local', () => {
    expect(destinoInterno('https://example.org', '/rutas')).toBe('/rutas')
    expect(destinoInterno('//example.org', '/explorar')).toBe('/explorar')
  })

  it('evita regresar a Login o Registro después de autenticar', () => {
    expect(destinoTrasAcceso('/login?desde=/mi-viaje', '/')).toBe('/')
    expect(destinoTrasAcceso('/registro', '/rutas')).toBe('/rutas')
    expect(destinoTrasAcceso('/mi-viaje?fecha=hoy#guardados')).toBe('/mi-viaje?fecha=hoy#guardados')
  })

  it('dirige cada rol a su pantalla principal cuando entra sin ruta pendiente', () => {
    expect(destinoInicialPorRol(['viajero'])).toBe('/')
    expect(destinoInicialPorRol(['administrador'])).toBe('/admin')
    expect(destinoInicialPorRol(['colaborador'])).toBe('/mi-negocio')
    expect(destinoInicialPorRol(['operador'])).toBe('/cupo')
  })

  it('conserva la ruta pendiente solo si la cuenta tiene permiso para abrirla', () => {
    expect(puedeAccederADestino(['viajero'], '/explorar/lugares/izamal/1')).toBe(true)
    expect(puedeAccederADestino(['viajero'], '/admin/usuarios')).toBe(false)
    expect(puedeAccederADestino(['colaborador'], '/admin')).toBe(false)
    expect(puedeAccederADestino(['operador'], '/mi-negocio')).toBe(false)

    // Visitante intentando guardar favorito / opinar: vuelve exactamente a donde estaba
    expect(destinoInicialPorRol(['viajero'], '/explorar/lugares/izamal/1')).toBe('/explorar/lugares/izamal/1')
    // Cuenta sin permiso de admin nunca hereda /admin: va a la pantalla de su rol
    expect(destinoInicialPorRol(['viajero'], '/admin')).toBe('/')
    expect(destinoInicialPorRol(['colaborador'], '/admin/rutas')).toBe('/mi-negocio')
    expect(destinoInicialPorRol(['operador'], '/admin')).toBe('/cupo')
    // Administrador con destino /admin/usuarios sí entra directo ahí
    expect(destinoInicialPorRol(['administrador'], '/admin/usuarios')).toBe('/admin/usuarios')
  })
})
