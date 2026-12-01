import '../../styles/creditos-fotografia.css'

export default function CreditosFotografia({ texto }: { texto: string | null }) {
  if (!texto) return null
  const autorYLicencia = texto.split(/\.\s+(?:Licencia|Original):/iu)[0]
  const resumen = autorYLicencia.length <= 120 ? autorYLicencia : 'Fotografía'
  return <details className="creditos-fotografia">
    <summary>{resumen}<span> · Ver créditos</span></summary>
    <p>{texto.split(/(https?:\/\/[^\s]+)/giu).map((parte, indice) => {
      if (!/^https?:\/\//iu.test(parte)) return parte
      const url = parte.replace(/[.,;]+$/u, '')
      try {
        const { hostname } = new URL(url)
        const etiqueta = hostname === 'creativecommons.org' || hostname.endsWith('.creativecommons.org')
          ? 'Ver licencia' : hostname === 'commons.wikimedia.org' ? 'Ver fotografía original' : 'Ver fuente'
        return <span key={indice}><a href={url} target="_blank" rel="noopener noreferrer">{etiqueta}</a>{parte.slice(url.length)}</span>
      } catch {
        return parte
      }
    })}</p>
  </details>
}
