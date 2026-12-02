import { useState } from 'react'
import { ApiError } from '../../../services/api'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import { contenidosApi, portadaPublicada } from '../../explorar/api'
import CreditosFotografia from '../../../components/ui/CreditosFotografia'
import { separarDescripcionPublicada } from '../../../utils/descripcionPublicada'
import { fotografiaHistorica } from '../../explorar/fotografiaHistorica'

export default function FotoDestino({ idLocalidad, nombre }: { idLocalidad: number; nombre: string }) {
  const [urlFallida, setUrlFallida] = useState<string>()
  const [urlCargada, setUrlCargada] = useState<string>()
  const { datos, cargando } = useConsultaApi(`foto-destino:${idLocalidad}`, async signal => {
    const lugares = await contenidosApi.listar({ tipo: 'lugar', idLocalidad }, signal)
    for (const lugar of lugares) {
      if (lugar.fotoPrincipal === null || lugar.tipo !== 'lugar') continue
      const detalle = await contenidosApi.obtener('lugar', lugar.idRecurso, signal).catch(error => {
        if (error instanceof ApiError && error.estado === 404) return null
        throw error
      })
      if (!detalle || detalle.idRecurso !== lugar.idRecurso || detalle.ubicacion.idLocalidad !== idLocalidad) continue
      const foto = portadaPublicada(detalle.fotografias)
      if (foto) return {
        foto, titulo: detalle.titulo, credito: separarDescripcionPublicada(detalle.descripcion).creditos,
        historica: fotografiaHistorica('lugar', detalle.titulo, detalle.ubicacion.municipio),
      }
    }
    return null
  })
  const respaldo = datos && urlFallida === datos.foto.urlArchivo ? datos.historica : undefined
  const url = respaldo?.src ?? datos?.foto.urlArchivo
  const visible = !!url && urlCargada === url
  return <>
    <div className={`destino-portada-itinerario${visible ? ' con-foto' : ''}`} aria-busy={cargando}>
      {datos && url && <img key={url} src={url} alt={respaldo?.alt ?? (datos.foto.textoAlternativo || datos.titulo)}
        aria-hidden={!visible} decoding="async" onLoad={() => setUrlCargada(url)} onError={() => {
          if (url === datos.foto.urlArchivo) setUrlFallida(url)
          setUrlCargada(undefined)
        }} />}
      <p>Descubre {nombre} a tu ritmo</p>
    </div>
    {datos && visible && <CreditosFotografia texto={respaldo ? `${respaldo.credito}. Original: ${respaldo.fuente}` : datos.credito} />}
  </>
}
