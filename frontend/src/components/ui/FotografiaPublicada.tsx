import { useState } from 'react'

export default function FotografiaPublicada({ src, alt, compacta = false, alFallar }: { src: string | null | undefined; alt: string; compacta?: boolean; alFallar?: () => void }) {
  const url = src?.trim() || ''
  return <Imagen key={url} src={url} alt={alt} compacta={compacta} alFallar={alFallar} />
}
function Imagen({ src, alt, compacta = false, alFallar }: { src: string; alt: string; compacta?: boolean; alFallar?: () => void }) {
  const [fallo, setFallo] = useState(false)
  return src && !fallo ? <figure className="foto-publicada-marco"><img className="foto-publicada" src={src} alt={alt} loading="lazy" decoding="async" onError={() => { setFallo(true); alFallar?.() }} />{!compacta && <figcaption><a className="foto-publicada-ampliar" href={src} target="_blank" rel="noopener noreferrer" aria-label={`Ver foto completa: ${alt} (abre en otra pestaña)`}>Ver foto completa ↗</a></figcaption>}</figure> :
    <div className="foto-publicada foto-publicada-vacia" role="img" aria-label={alt}>Fotografía no disponible</div>
}
