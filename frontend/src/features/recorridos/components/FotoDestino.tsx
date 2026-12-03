import { useState } from 'react'
import plazaGrande from '../../../assets/merida-plaza-grande.jpg'
import { ApiError } from '../../../services/api'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import { contenidosApi, portadaPublicada } from '../../explorar/api'
import CreditosFotografia from '../../../components/ui/CreditosFotografia'
import { separarDescripcionPublicada } from '../../../utils/descripcionPublicada'
import { fotografiaHistorica } from '../../explorar/fotografiaHistorica'

const referenciaMerida = {
  src: plazaGrande,
  alt: 'Plaza Grande en Mérida, Yucatán',
  credito: 'Sharon Hahn Darlin · CC BY 2.0. Licencia: https://creativecommons.org/licenses/by/2.0/. Original: https://commons.wikimedia.org/wiki/File:Plaza_Principal_de_M%C3%A9rida_%22Plaza_Grande%22,_Merida,_Yucatan,_Mexico_-_Marzo_2021.jpg. Versión reducida y recortada en pantalla.',
}

export default function FotoDestino({ idLocalidad, nombre }: { idLocalidad: number; nombre: string }) {
  const [fallidas, setFallidas] = useState<string[]>([])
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
  const fotos = [
    datos && { src: datos.foto.urlArchivo, alt: datos.foto.textoAlternativo || datos.titulo, credito: datos.credito },
    datos?.historica && { ...datos.historica, credito: `${datos.historica.credito}. Original: ${datos.historica.fuente}` },
    idLocalidad === 1 && nombre.normalize('NFC') === 'Mérida' ? referenciaMerida : null,
  ]
  const foto = fotos.find(candidata => candidata?.src && !fallidas.includes(candidata.src))
  const visible = !!foto && urlCargada === foto.src
  return <>
    <div className={`destino-portada-itinerario${visible ? ' con-foto' : ''}`} aria-busy={cargando}>
      {foto && <img key={foto.src} src={foto.src} alt={foto.alt} aria-hidden={!visible} decoding="async"
        className={foto === referenciaMerida ? 'destino-foto-plaza-merida' : undefined}
        onLoad={() => setUrlCargada(foto.src)} onError={() => setFallidas(previas => [...previas, foto.src])} />}
      <p>Descubre {nombre} a tu ritmo</p>
      {!cargando && !foto && <small>{fallidas.length > 0
        ? `No se pudo cargar la fotografía de referencia de ${nombre}.`
        : `No hay una fotografía de referencia verificada para ${nombre}.`}</small>}
    </div>
    {foto && visible && <CreditosFotografia texto={foto.credito} />}
  </>
}
