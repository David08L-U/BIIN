import { consejosViaje } from '../plan/consejos'

export default function ConsejosBiin({ cenote = false }: { cenote?: boolean }) {
  return <section className="plan-consejos" aria-labelledby="consejos-biin">
    <h2 id="consejos-biin">Consejos de viaje BIIN</h2>
    <div>
      {consejosViaje(cenote).map(consejo => <article className="plan-tarjeta" key={consejo.titulo}>
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={consejo.icono} /></svg>
        <h3>{consejo.titulo}</h3>
        <p>{consejo.texto}</p>
      </article>)}
    </div>
  </section>
}
