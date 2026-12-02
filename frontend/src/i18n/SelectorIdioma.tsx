import { useIdioma } from './IdiomaContext'
import './selector-idioma.css'

export function SelectorIdioma() {
  const { idioma, cambiar, cargando, error } = useIdioma()
  return <aside className="selector-idioma" data-idioma-control="" translate="no">
    <button
      className="selector-idioma__boton"
      type="button"
      onClick={cambiar}
      aria-label={idioma === 'es' ? 'Cambiar a inglés' : 'Switch to Spanish'}
      aria-pressed={idioma === 'en'}
      aria-busy={cargando}
      data-idioma={idioma}
    >{idioma.toUpperCase()}</button>
    {error && <span className="selector-idioma__aviso" role="status">
      {idioma === 'es' ? 'Traducción no disponible temporalmente' : 'Translation temporarily unavailable'}
    </span>}
  </aside>
}
