import { useEffect } from 'react'

export interface FotoVisor {
  src: string
  alt: string
}

interface Props {
  fotos: FotoVisor[]
  indice: number
  onCambiarIndice: (nuevo: number) => void
  onCerrar: () => void
}

/** Visor flotante (lightbox) para abrir fotografías en grande sin salir de la pantalla actual. */
export default function VisorFotoFlotante({ fotos, indice, onCambiarIndice, onCerrar }: Props) {
  const actual = fotos[indice]
  const total = fotos.length

  useEffect(() => {
    const alTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar()
      else if (e.key === 'ArrowRight' && total > 1) onCambiarIndice((indice + 1) % total)
      else if (e.key === 'ArrowLeft' && total > 1) onCambiarIndice((indice - 1 + total) % total)
    }
    window.addEventListener('keydown', alTecla)
    return () => window.removeEventListener('keydown', alTecla)
  }, [indice, total, onCambiarIndice, onCerrar])

  if (!actual) return null

  return (
    <div
      className="visor-foto-fondo"
      role="dialog"
      aria-modal="true"
      aria-label={actual.alt || 'Vista ampliada de fotografía'}
      onClick={e => { if (e.target === e.currentTarget) onCerrar() }}
    >
      <div className="visor-foto-marco">
        <div className="visor-foto-barra">
          <span className="visor-foto-contador">
            {total > 1 ? `${indice + 1} / ${total}` : actual.alt}
          </span>
          <button type="button" className="visor-foto-cerrar" onClick={onCerrar} aria-label="Cerrar imagen">
            × Cerrar
          </button>
        </div>
        <div className="visor-foto-escenario">
          {total > 1 && (
            <button
              type="button"
              className="visor-foto-nav visor-foto-nav--prev"
              aria-label="Foto anterior"
              onClick={() => onCambiarIndice((indice - 1 + total) % total)}
            >
              ‹
            </button>
          )}
          <img className="visor-foto-img" src={actual.src} alt={actual.alt} />
          {total > 1 && (
            <button
              type="button"
              className="visor-foto-nav visor-foto-nav--next"
              aria-label="Foto siguiente"
              onClick={() => onCambiarIndice((indice + 1) % total)}
            >
              ›
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
