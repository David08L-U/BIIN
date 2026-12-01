/** Compatibilidad con créditos que llegaron incluidos en la descripción de la API. */
export function separarDescripcionPublicada(descripcion: string | null | undefined) {
  const texto = descripcion?.trim() ?? ''
  const inicio = texto.search(/\bFotograf[íi]a:\s*/iu)
  if (inicio < 0 || !/\b(?:Licencia|Original):|\bCC(?:0|\s+BY)/iu.test(texto.slice(inicio))) {
    return { texto, creditos: null }
  }
  return { texto: texto.slice(0, inicio).trimEnd(), creditos: texto.slice(inicio) }
}

/** Resumen de lectura para tarjetas; el detalle conserva el texto íntegro. */
export function resumirDescripcionPublicada(descripcion: string | null | undefined) {
  const texto = separarDescripcionPublicada(descripcion).texto.replace(/\s+/gu, ' ')
  const limite = 150
  const finOracion = texto.search(/[.!?](?=\s|$)/u)
  if (finOracion >= 0 && finOracion < limite) return texto.slice(0, finOracion + 1)
  if (texto.length <= limite) return texto
  const corte = texto.slice(0, limite - 1)
  const espacio = corte.lastIndexOf(' ')
  return `${(espacio > 0 ? corte.slice(0, espacio) : corte).trimEnd()}…`
}
