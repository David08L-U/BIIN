import { useEffect, useRef, useState } from 'react'
import FotografiaPublicada from '../../../components/ui/FotografiaPublicada'
import { contenidosApi, portadaPublicada } from '../api'
import type { RecursoPublicado } from '../types'
import type { Fotografia } from '../../transporte/types'
import { fotografiaHistorica } from '../fotografiaHistorica'
import FotoHistorica from './FotoHistorica'

const portadas = new Map<string, { foto: Fotografia | undefined; vence: number }>()

export default function PortadaContenido({ recurso }: { recurso: RecursoPublicado }) {
  const clave = `${recurso.tipo}:${recurso.idRecurso}:${recurso.actualizadoEn}`
  return <Portada key={clave} recurso={recurso} clave={clave} />
}

function Portada({ recurso, clave }: { recurso: RecursoPublicado; clave: string }) {
  const marco = useRef<HTMLDivElement>(null)
  const [foto, setFoto] = useState<Fotografia | null>()
  const [fallo, setFallo] = useState(false)
  const { tipo, idRecurso, fotoPrincipal } = recurso

  useEffect(() => {
    if (fotoPrincipal !== undefined || !marco.current || typeof IntersectionObserver === 'undefined') return
    const controlador = new AbortController()
    const observador = new IntersectionObserver(([entrada]) => {
      if (!entrada?.isIntersecting || controlador.signal.aborted) return
      observador.disconnect()
      const guardada = portadas.get(clave)
      if (guardada && guardada.vence > Date.now()) {
        setFoto(guardada.foto ?? null)
        return
      }
      void contenidosApi.obtener(tipo, idRecurso, controlador.signal).then(detalle => {
        if (controlador.signal.aborted) return
        if (detalle.idRecurso !== idRecurso) {
          setFallo(true)
          return
        }
        const portada = portadaPublicada(detalle.fotografias)
        portadas.delete(clave)
        if (portadas.size >= 200) portadas.delete(portadas.keys().next().value!)
        portadas.set(clave, { foto: portada, vence: Date.now() + 5 * 60_000 })
        setFoto(portada ?? null)
      }).catch(() => { if (!controlador.signal.aborted) setFallo(true) })
    }, { rootMargin: '120px 0px' })
    observador.observe(marco.current)
    return () => {
      observador.disconnect()
      controlador.abort()
    }
  }, [clave, tipo, idRecurso, fotoPrincipal])

  const pendiente = fotoPrincipal === undefined && foto === undefined && !fallo && typeof IntersectionObserver !== 'undefined'
  const historica = (fotoPrincipal === null || foto === null)
    ? fotografiaHistorica(tipo, recurso.titulo, recurso.municipio)
    : undefined
  if (historica) return <FotoHistorica foto={historica} />
  return <div ref={marco} className="explorar-portada">
    {pendiente ? <div className="foto-publicada foto-publicada-vacia" aria-hidden="true" /> : <FotografiaPublicada src={fotoPrincipal ?? foto?.urlArchivo} alt={foto?.textoAlternativo || recurso.titulo} compacta />}
  </div>
}
