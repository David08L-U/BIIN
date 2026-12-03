import { useEffect, useState } from 'react'
import { ApiError, api } from '../../../services/api'
import { estadoNegocio, useHoraNegocio } from '../../../utils/estadoNegocio'
import { fechaHora } from '../../../utils/formatoDatos'
import type { NegocioColaborador } from '../types'

type Opiniones = { cantidad: number; promedio: number | null; items: { idOpinion: number; autor: string; comentario: string; estrellas: number; fecha: string }[] }

export default function ResumenNegocio({ negocio }: { negocio: NegocioColaborador }) {
  const ahora = useHoraNegocio()
  const [opiniones, setOpiniones] = useState<Opiniones | null>(null)
  const [estado, setEstado] = useState(negocio.estadoPublicacion === 'publicado' ? 'Cargando opiniones…' : 'Las opiniones estarán disponibles cuando tu ficha esté publicada.')
  const [intento, setIntento] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    if (negocio.estadoPublicacion !== 'publicado') {
      return () => controller.abort()
    }
    api.get<Opiniones>(`/explorar/${negocio.idRecurso}/opiniones?pagina=1`, controller.signal)
      .then(datos => {
        if (!Array.isArray(datos.items) || !Number.isInteger(datos.cantidad)) throw new Error('Respuesta inválida')
        if (!controller.signal.aborted) { setOpiniones(datos); setEstado('') }
      })
      .catch(error => {
        if (!controller.signal.aborted) setEstado(error instanceof ApiError && [404, 405, 501].includes(error.estado)
          ? 'Las opiniones todavía no están disponibles en la API publicada.'
          : 'No se pudieron consultar las opiniones.')
      })
    return () => controller.abort()
  }, [negocio.idRecurso, negocio.estadoPublicacion, intento])

  const comprobaciones = [
    { lista: Boolean(negocio.descripcion?.trim()), texto: 'Describe lo que hace especial a tu negocio' },
    { lista: negocio.fotografias.length > 0, texto: 'Agrega fotografías de tu negocio' },
    { lista: negocio.horarios.length > 0, texto: 'Registra tus horarios de atención' },
    { lista: Boolean(negocio.telefono?.trim()), texto: 'Incluye un teléfono de contacto' },
    { lista: negocio.precioMinimoAprox != null || negocio.precioMaximoAprox != null, texto: 'Indica tus precios aproximados' },
  ]
  const completas = comprobaciones.filter(c => c.lista).length
  const porcentaje = Math.round(completas / comprobaciones.length * 100)
  const foto = [...negocio.fotografias].sort((a, b) => a.orden - b.orden)[0]
  return <>
    <article className="colab-portada" aria-label="Resumen de mi negocio">
      <div className="colab-portada-imagen">{foto ? <img src={foto.urlArchivo} alt="" /> : <span className="biin-icon" aria-hidden="true">storefront</span>}</div>
      <div className="colab-portada-contenido">
        <p className="colab-eyebrow">Tu espacio en BIIN</p>
        <h2>{negocio.titulo}</h2>
        <p>{negocio.categorias.map(c => c.nombre).join(' · ') || 'Sin categoría'} · {negocio.ubicacion.localidad}</p>
        <div className="colab-badges">
          <span className={`colab-badge ${negocio.estadoPublicacion === 'publicado' ? 'colab-badge-aprobado' : 'colab-badge-pendiente'}`}>{negocio.estadoPublicacion === 'publicado' ? 'Ficha publicada' : negocio.estadoPublicacion === 'archivado' ? 'Ficha archivada' : 'Publicación pendiente'}</span>
          <span className="colab-badge colab-badge-giro">{estadoNegocio(negocio, ahora)}</span>
        </div>
        <p className="colab-meta">Última actualización: {fechaHora(negocio.actualizadoEn)}</p>
      </div>
      <a className="colab-btn-primario" href="#colab-edicion">Editar mi ficha ↓</a>
    </article>
    <dl className="colab-indicadores" aria-label="Indicadores del negocio">
      <div><dt>Ficha completa</dt><dd>{porcentaje}%</dd></div>
      <div><dt>Fotografías</dt><dd>{negocio.fotografias.length}</dd></div>
      <div><dt>Días con horario</dt><dd>{new Set(negocio.horarios.map(h => h.diaSemana)).size} / 7</dd></div>
      <div><dt>Calificación de viajeros</dt><dd>{opiniones?.promedio != null ? `${opiniones.promedio.toLocaleString('es-MX', { maximumFractionDigits: 1 })} / 5` : '—'}</dd><small>{opiniones ? `${opiniones.cantidad} opiniones` : 'Sin información disponible'}</small></div>
    </dl>
    <div className="colab-resumen-grid">
      <section className="colab-tarjeta" aria-labelledby="colab-opiniones">
        <p className="colab-eyebrow">La voz de tus visitantes</p><h2 id="colab-opiniones">Opiniones recientes</h2>
        {estado && <p role="status">{estado}</p>}
        {estado === 'No se pudieron consultar las opiniones.' && <button className="colab-btn-secundario" onClick={() => { setEstado('Cargando opiniones…'); setIntento(i => i + 1) }}>Reintentar opiniones</button>}
        {opiniones && (opiniones.cantidad === 0 ? <p>Aún no hay opiniones sobre tu negocio.</p> : opiniones.items.map(o => <article key={o.idOpinion} className="colab-opinion"><h3>{o.autor}</h3><p aria-label={`${o.estrellas} de 5 estrellas`}>{'★'.repeat(o.estrellas)}</p><p>{o.comentario}</p><time dateTime={o.fecha}>{fechaHora(o.fecha)}</time></article>))}
        <p className="colab-meta">Las visitas y las estadísticas de alcance aún no están disponibles.</p>
      </section>
      <section className="colab-tarjeta colab-recomendaciones" aria-labelledby="colab-completar">
        <p className="colab-eyebrow">Un negocio que se deja conocer</p><h2 id="colab-completar">Completa tu negocio</h2>
        <label htmlFor="colab-progreso">{completas} de {comprobaciones.length} datos básicos completos</label><progress id="colab-progreso" value={completas} max={comprobaciones.length} />
        <ul>{comprobaciones.map(c => <li key={c.texto}><span aria-label={c.lista ? 'Completo' : 'Pendiente'}>{c.lista ? '✓' : '○'}</span> {c.texto}</li>)}</ul>
        <a className="colab-btn-secundario" href="#colab-edicion">Completar información ↓</a>
      </section>
    </div>
  </>
}
