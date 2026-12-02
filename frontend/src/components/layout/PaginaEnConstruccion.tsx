/** Marcador temporal de un módulo que aún no se programa. */
export default function PaginaEnConstruccion({ titulo }: { titulo: string; casos?: string }) {
  return (
    <section className="pagina">
      <h1>{titulo}</h1>
      <p>Este módulo está en desarrollo. Muy pronto estará disponible en BIIN Yucatán.</p>
    </section>
  )
}
