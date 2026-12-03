import { useIdioma } from './useIdioma'
import './selector-idioma.css'

export function SelectorIdioma({ variante = 'compacto' }: { variante?: 'compacto' | 'configuracion' }) {
  const { idioma, cambiar, cargando, error } = useIdioma()

  if (variante === 'configuracion') {
    return (
      <div className="selector-idioma-config" data-idioma-control="" translate="no">
        <button
          type="button"
          className="selector-idioma-config__fila"
          onClick={cambiar}
          aria-label={idioma === 'es' ? 'Cambiar a inglés' : 'Switch to Spanish'}
          aria-pressed={idioma === 'en'}
          aria-busy={cargando}
          data-idioma={idioma}
        >
          <span className="biin-icon notranslate" aria-hidden="true" translate="no">translate</span>
          <span className="selector-idioma-config__texto">
            <strong>Idioma preferido</strong>
            <small>{idioma === 'es' ? 'Español (ES)' : 'English (EN)'}</small>
          </span>
          <span className="selector-idioma-config__pill" aria-hidden="true">
            {idioma === 'es' ? 'ES → EN' : 'EN → ES'}
          </span>
        </button>
        {error && (
          <p className="selector-idioma-config__aviso" role="status">
            {idioma === 'es' ? 'Traducción no disponible temporalmente' : 'Translation temporarily unavailable'}
          </p>
        )}
      </div>
    )
  }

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
