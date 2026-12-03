import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import EstadoConsulta from '../../../components/ui/EstadoConsulta'
import VisorFotoFlotante, { type FotoVisor } from '../../../components/ui/VisorFotoFlotante'
import { ApiError, api } from '../../../services/api'
import { fechaHora } from '../../../utils/formatoDatos'

type Opinion = { idOpinion: number; autor: string; fecha: string; comentario: string; estrellas: number; propia: boolean; fotos: number[] }
type Pagina = { items: Opinion[]; propia: Opinion | null; cantidad: number; promedio: number | null; tamanoPagina: number }
const niveles = [1, 2, 3, 4, 5]

async function validarFotos(archivos: File[]) {
  for (const archivo of archivos) {
    if (archivo.size === 0 || archivo.size > 2 * 1024 * 1024) throw new Error('Cada foto debe pesar hasta 2 MB.')
    const bytes = new Uint8Array(await archivo.slice(0, 8).arrayBuffer())
    const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
    const png = [137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => b === bytes[i])
    if (!jpeg && !png) throw new Error('Selecciona fotografías JPEG o PNG.')
    const imagen = await createImageBitmap(archivo).catch(() => { throw new Error('No se pudo leer una de las fotos.') })
    const pixeles = imagen.width * imagen.height
    imagen.close()
    if (pixeles > 12_000_000) throw new Error('Cada foto admite hasta 12 megapíxeles.')
  }
}

function Previsualizacion({ archivo }: { archivo: File }) {
  const imagen = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(archivo)
    if (imagen.current) imagen.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [archivo])
  return <img ref={imagen} alt={archivo.name} />
}

export default function OpinionesViajeros({ idRecurso }: { idRecurso: number }) {
  const { usuario, tieneRol, cargando } = useAuth()
  const ubicacion = useLocation()
  const [pagina, setPagina] = useState(1)
  const [formulario, setFormulario] = useState<'crear' | 'editar' | null>(null)
  const [aviso, setAviso] = useState('')
  const [visor, setVisor] = useState<{ fotos: FotoVisor[]; indice: number } | null>(null)
  const ruta = `/explorar/${idRecurso}/opiniones`
  const consulta = useConsultaApi(`opiniones:${idRecurso}:${usuario?.idUsuario}:${pagina}`, async signal => {
    try {
      const respuesta = await api.get<Pagina>(`${ruta}?pagina=${pagina}`, signal)
      if (!Array.isArray(respuesta?.items) || !Number.isInteger(respuesta.cantidad)) throw new Error('La API de opiniones devolvió una respuesta inválida.')
      return respuesta
    } catch (e) {
      if (e instanceof ApiError && [404, 405, 501].includes(e.estado)) {
        throw new Error('Las opiniones todavía no están disponibles en la API publicada.')
      }
      throw e
    }
  })
  const datos = consulta.datos
  const propia = datos?.propia
  const viajar = usuario && tieneRol('viajero')
  const foto = (id: number) => `/api${ruta}/fotos/${id}`
  return <section className="explorar-opiniones" aria-labelledby="opiniones-titulo">
    <h2 id="opiniones-titulo">Opiniones de viajeros</h2>
    <EstadoConsulta consulta={consulta} />
    {aviso && <p role="status">{aviso}</p>}
    {datos && <>
      <p>{datos.cantidad ? `${datos.promedio?.toLocaleString('es-MX', { maximumFractionDigits: 1 })} de 5 · ${datos.cantidad} ${datos.cantidad === 1 ? 'opinión' : 'opiniones'}` : 'Este sitio todavía no tiene opiniones.'}</p>
      {datos.items.map(item => <article key={item.idOpinion} className="plan-tarjeta opinion-viajero">
        <h3>{item.autor}</h3>
        <p><time dateTime={item.fecha}>{fechaHora(item.fecha)}</time> · <span aria-label={`${item.estrellas} de 5 estrellas`}>{'★'.repeat(item.estrellas)}</span></p>
        <p>{item.comentario}</p>
        <div className="opinion-fotos">{item.fotos.map((id, indice) => {
          const fotosItem: FotoVisor[] = item.fotos.map((fotoId, i) => ({
            src: foto(fotoId),
            alt: `Foto ${i + 1} de la opinión de ${item.autor}`,
          }))
          return (
            <button
              key={id}
              type="button"
              className="opinion-foto-btn"
              onClick={() => setVisor({ fotos: fotosItem, indice })}
              aria-label={`Ampliar foto ${indice + 1} de la opinión de ${item.autor}`}
            >
              <img src={foto(id)} alt={`Foto ${indice + 1} de la opinión de ${item.autor}`} loading="lazy" />
            </button>
          )
        })}</div>
      </article>)}
      {visor && (
        <VisorFotoFlotante
          fotos={visor.fotos}
          indice={visor.indice}
          onCambiarIndice={nuevo => setVisor(actual => (actual ? { ...actual, indice: nuevo } : null))}
          onCerrar={() => setVisor(null)}
        />
      )}
      {!formulario && (pagina > 1 || pagina * datos.tamanoPagina < datos.cantidad) && (
        <div className="opinion-paginacion">
          {pagina > 1 && <button type="button" className="opinion-secundario" onClick={() => setPagina(pagina - 1)}>Opiniones anteriores</button>}
          {pagina * datos.tamanoPagina < datos.cantidad && <button type="button" className="opinion-secundario" onClick={() => setPagina(pagina + 1)}>Más opiniones</button>}
        </div>
      )}
      {!cargando && !usuario && (
        <div className="opinion-barra-cta">
          <Link className="opinion-cta opinion-cta--secundario" to="/login" state={{ desde: ubicacion.pathname + ubicacion.search }}>
            <span className="biin-icon notranslate" translate="no" aria-hidden="true">rate_review</span>
            Inicia sesión para opinar
          </Link>
        </div>
      )}
      {viajar && (formulario
        ? <FormularioOpinion key={propia?.idOpinion ?? 'nueva'} inicial={formulario === 'editar' ? propia ?? undefined : undefined} ruta={ruta} foto={foto}
          cancelar={() => setFormulario(null)} alTerminar={mensaje => { setFormulario(null); setAviso(mensaje); setPagina(1); consulta.reintentar() }} />
        : <div className="opinion-barra-cta">
            <button
              type="button"
              className={propia ? 'opinion-cta opinion-cta--editar' : 'opinion-cta'}
              onClick={() => { setAviso(''); setFormulario(propia ? 'editar' : 'crear') }}
            >
              <span className="biin-icon notranslate" translate="no" aria-hidden="true">{propia ? 'edit' : 'rate_review'}</span>
              {propia ? 'Editar o eliminar mi opinión' : 'Escribir una opinión'}
            </button>
          </div>)}
    </>}
  </section>
}

function FormularioOpinion({ inicial, ruta, foto, cancelar, alTerminar }: {
  inicial?: Opinion; ruta: string; foto: (id: number) => string; cancelar: () => void; alTerminar: (mensaje: string) => void
}) {
  const bloqueo = useRef(false)
  const [ocupado, setOcupado] = useState(false)
  const [comentario, setComentario] = useState(inicial?.comentario ?? '')
  const [estrellas, setEstrellas] = useState(inicial?.estrellas ?? 0)
  const [conservar, setConservar] = useState(inicial?.fotos ?? [])
  const [archivos, setArchivos] = useState<File[]>([])
  const [confirmar, setConfirmar] = useState(false)
  const [error, setError] = useState('')
  async function operar(accion: () => Promise<void>, mensaje?: string) {
    if (bloqueo.current) return
    bloqueo.current = true
    setOcupado(true)
    setError('')
    try {
      await accion()
      if (mensaje) alTerminar(mensaje)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo completar la operación.')
    } finally {
      bloqueo.current = false
      setOcupado(false)
    }
  }
  function enviar(e: FormEvent) {
    e.preventDefault()
    if (confirmar || bloqueo.current) return
    if (!comentario.trim() || comentario.trim().length > 1000 || !niveles.includes(estrellas)) {
      setError('Escribe un comentario de hasta 1000 caracteres y selecciona de 1 a 5 estrellas.')
      return
    }
    const form = new FormData()
    form.set('comentario', comentario.trim())
    form.set('estrellas', String(estrellas))
    conservar.forEach(id => form.append('conservarFotos', String(id)))
    archivos.forEach(archivo => form.append('fotos', archivo))
    void operar(() => inicial ? api.putForm(`${ruta}/${inicial.idOpinion}`, form) : api.postForm(ruta, form), 'Opinión guardada.')
  }
  return <form className="plan-tarjeta opinion-formulario" onSubmit={enviar}>
    <fieldset disabled={ocupado}>
      <legend>Tu calificación</legend>
      <div className="opinion-estrellas">{niveles.map(n => <label key={n}>
        <input type="radio" name="opinion-estrellas" value={n} checked={estrellas === n} required
          aria-label={n === 1 ? '1 estrella' : `${n} estrellas`} onChange={() => setEstrellas(n)} />
        <span aria-hidden="true">{estrellas >= n ? '★' : '☆'}</span>
      </label>)}</div>
    </fieldset>
    <label className="opinion-comentario">Comentario<textarea rows={6} placeholder="Comparte cómo fue tu visita y qué recomendarías…" value={comentario} onChange={e => setComentario(e.target.value)} required maxLength={1000} disabled={ocupado} /></label>
    <div className="opinion-adjuntos"><p id="opinion-fotos-ayuda">Fotografías opcionales (hasta 3 JPEG o PNG de 2 MB)</p><label className="opinion-elegir"><span>Elegir archivos</span><span className="opinion-ayuda">Selecciona fotografías de tu visita</span><input aria-describedby="opinion-fotos-ayuda" aria-label="Elegir archivos" type="file" accept="image/jpeg,image/png" multiple disabled={ocupado} onChange={e => {
      const nuevas = Array.from(e.target.files ?? [])
      e.target.value = ''
      void operar(async () => {
        if (conservar.length + archivos.length + nuevas.length > 3) throw new Error('Puedes adjuntar hasta 3 fotografías.')
        await validarFotos(nuevas)
        setArchivos([...archivos, ...nuevas])
      })
    }} /></label></div>
    {(conservar.length > 0 || archivos.length > 0) && <button className="opinion-secundario opinion-quitar-todo" type="button" disabled={ocupado} onClick={() => { setConservar([]); setArchivos([]) }}>Quitar todo</button>}
    <div className="opinion-fotos opinion-fotos-editor">
      {conservar.map(id => <div key={id}><img src={foto(id)} alt="Fotografía publicada" /><button className="opinion-secundario" type="button" disabled={ocupado} onClick={() => setConservar(conservar.filter(f => f !== id))}>Quitar foto</button></div>)}
      {archivos.map((archivo, i) => <div key={`${archivo.name}:${i}`}><Previsualizacion archivo={archivo} /><button className="opinion-secundario" type="button" disabled={ocupado} onClick={() => setArchivos(archivos.filter((_, indice) => indice !== i))}>Quitar foto</button></div>)}
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="opinion-acciones"><button type="submit" className="plan-primario" disabled={ocupado || confirmar}>{ocupado ? 'Procesando…' : inicial ? 'Guardar cambios' : 'Publicar opinión'}</button>
    <button className="opinion-secundario" type="button" onClick={cancelar} disabled={ocupado}>Cancelar edición</button>
    {inicial && !confirmar && <button className="opinion-peligro" type="button" onClick={() => setConfirmar(true)} disabled={ocupado}>Eliminar mi opinión</button>}
    {inicial && confirmar && <div className="opinion-confirmacion">
      <p>¿Eliminar tu opinión y sus fotos?</p>
      <div className="opinion-confirmacion-acciones">
        <button className="opinion-peligro opinion-peligro--fuerte" type="button" disabled={ocupado} onClick={() => void operar(() => api.delete(`${ruta}/${inicial.idOpinion}`), 'Opinión eliminada.')}>Confirmar eliminación</button>
        <button className="opinion-secundario" type="button" disabled={ocupado} onClick={() => setConfirmar(false)}>Conservar opinión</button>
      </div>
    </div>}</div>
  </form>
}
