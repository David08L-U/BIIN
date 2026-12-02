import { useIdioma } from './IdiomaContext'
export function SelectorIdioma() {
  const { idioma, cambiar, cargando, error } = useIdioma()
  return <aside data-idioma-control="" translate="no" style={{ position: 'fixed', right: 16, bottom: 88, zIndex: 10000, background: 'white', color: '#163b35', borderRadius: 16, padding: 8, boxShadow: '0 2px 12px #0003' }}>
    <button type="button" onClick={cambiar} aria-label={idioma === 'es' ? 'Cambiar a inglés' : 'Switch to Spanish'} aria-pressed={idioma === 'en'}>ES / EN · {idioma.toUpperCase()}</button>
    <span role="status">{cargando ? ' Traduciendo…' : error ? ' Traducción no disponible temporalmente' : ''}</span>
  </aside>
}
