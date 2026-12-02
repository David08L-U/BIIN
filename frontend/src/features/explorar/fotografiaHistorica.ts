import izamalMercado from '../../assets/explorar/izamal-mercado.jpg'
import izamalKinich from '../../assets/explorar/izamal-kinich.jpg'
import izamalConvento from '../../assets/explorar/izamal-convento.jpg'
import izamalPiramide from '../../assets/explorar/izamal-piramide.jpg'
import valladolidZaci from '../../assets/explorar/valladolid-zaci.jpg'
import valladolidMercado from '../../assets/explorar/valladolid-mercado-donato.jpg'
import valladolidCalzada from '../../assets/explorar/valladolid-calzada-frailes.jpg'
import valladolidConvento from '../../assets/explorar/valladolid-san-bernardino.jpg'
import ticulIglesia from '../../assets/explorar/ticul-iglesia-san-antonio.jpg'
import type { TipoContenido } from './types'

// Recursos visuales aprobados, asociados al título y municipio devueltos por la API.
const fotografias = [
  { tipo: 'lugar', municipio: 'izamal', titulos: ['Mercado Municipal de Izamal'],
    src: izamalMercado, alt: 'Interior del Mercado Municipal de Izamal', credito: 'Codas · CC BY-SA 4.0',
    fuente: 'https://commons.wikimedia.org/wiki/File:Mercado_Municipal_De_Izamal_02.jpg' },
  { tipo: 'negocio', municipio: 'izamal', titulos: ['Restaurante Kinich'],
    src: izamalKinich, alt: 'Fachada del restaurante Kinich en Izamal', credito: 'Sharon Hahn Darlin · CC BY 2.0',
    fuente: 'https://commons.wikimedia.org/wiki/File:Restaurante_Kinich,_Izamal,_Yucatan,_Mexico_-_Abril_2021.jpg' },
  { tipo: 'lugar', municipio: 'izamal', titulos: ['Convento San Antonio de Padua', 'Convento de San Antonio de Padua'],
    src: izamalConvento, alt: 'Arcadas del convento de San Antonio de Padua en Izamal', credito: 'Lorena Allende · CC BY-SA 4.0',
    fuente: 'https://commons.wikimedia.org/wiki/File:Corredores_del_Convento_de_San_Antonio_de_Padua_en_Izamal.jpg' },
  { tipo: 'lugar', municipio: 'izamal', titulos: ['Pirámide Kinich Kakmó'],
    src: izamalPiramide, alt: 'Pirámide Kinich Kakmó en Izamal', credito: 'Patrickrichaud · CC BY-SA 4.0',
    fuente: 'https://commons.wikimedia.org/wiki/File:Piramide_Kinich_Izamal.jpg' },
  { tipo: 'lugar', municipio: 'valladolid', titulos: ['Cenote Zací y Parque Principal', 'Cenote Zací'],
    src: valladolidZaci, alt: 'Cenote Zací en Valladolid', credito: 'Haakon S. Krohn · CC BY 4.0',
    fuente: 'https://commons.wikimedia.org/wiki/File:Cenote_Zac%C3%AD_01.jpg' },
  { tipo: 'lugar', municipio: 'valladolid', titulos: ['Mercado Municipal Donato Bates'],
    src: valladolidMercado, alt: 'Mercado Municipal General Donato Bates de Valladolid', credito: 'Jars.b · CC BY-SA 4.0',
    fuente: 'https://commons.wikimedia.org/wiki/File:Mercado_Municipal_de_Valladolid,_Yucat%C3%A1n.jpg' },
  { tipo: 'lugar', municipio: 'valladolid', titulos: ['Calzada de los Frailes y Boutiques', 'Calzada de los Frailes'],
    src: valladolidCalzada, alt: 'Calzada de los Frailes en Valladolid', credito: 'Alcocermr · Dominio público',
    fuente: 'https://commons.wikimedia.org/wiki/File:Calzada_frailes.jpg' },
  { tipo: 'lugar', municipio: 'valladolid', titulos: ['Ex Convento de San Bernardino de Siena', 'Convento de San Bernardino de Siena'],
    src: valladolidConvento, alt: 'Convento de San Bernardino de Siena en Valladolid', credito: 'Haakon S. Krohn · CC BY 4.0',
    fuente: 'https://commons.wikimedia.org/wiki/File:Convento_de_San_Bernardino_de_Siena.jpg' },
  { tipo: 'lugar', municipio: 'ticul', titulos: ['Ex Convento e Iglesia de San Antonio de Padua'],
    src: ticulIglesia, alt: 'Parroquia de San Antonio de Padua en Ticul', credito: 'Joanygg90 · CC BY-SA 4.0',
    fuente: 'https://commons.wikimedia.org/wiki/File:Parroquia_San_Antonio_de_Padua_-_Ticul,_Yucat%C3%A1n_M%C3%A9xico.jpg' },
]

function normalizar(valor: string) {
  return valor.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

export function fotografiaHistorica(tipo: TipoContenido, titulo: string, municipio: string | null) {
  if (!municipio) return undefined
  const lugar = normalizar(municipio)
  const nombreCompleto = normalizar(titulo)
  const sufijo = ` — ${lugar}`
  const nombre = nombreCompleto.endsWith(sufijo) ? nombreCompleto.slice(0, -sufijo.length) : nombreCompleto
  return fotografias.find(foto =>
    foto.tipo === tipo &&
    foto.municipio === lugar &&
    foto.titulos.some(t => normalizar(t) === nombre),
  )
}
