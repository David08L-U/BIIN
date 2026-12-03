import type { fotografiaHistorica } from '../fotografiaHistorica'

export default function FotoHistorica({ foto }: { foto: NonNullable<ReturnType<typeof fotografiaHistorica>> }) {
  return <figure className="explorar-figura">
    <img className="explorar-foto" src={foto.src} alt={foto.alt} loading="lazy" decoding="async" />
    <figcaption><a href={foto.fuente}>{foto.credito} · Wikimedia Commons</a></figcaption>
  </figure>
}
