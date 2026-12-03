import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces'
import type { ItinerarioDetalleDto } from '../api'
import { fechaHora, moneda } from '../../../utils/formatoDatos'
import logoUrl from '../../../assets/biin-logo.png'
import { mapaEstatico } from './mapaEstatico'
import { puntosVisita } from './puntosItinerario'

const cafe = '#352219'
const terracota = '#9a493a'
const gris = '#615750'
const fecha = (valor: string) => new Date(`${valor}T12:00:00Z`).toLocaleDateString('es-MX', { dateStyle: 'long', timeZone: 'UTC' })
const diaYucatan = (valor: string) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'America/Merida' }).format(new Date(valor))
const duracion = (inicio: string | null, fin: string | null) => {
  if (!inicio || !fin) return null
  const minutos = Math.round((Date.parse(fin) - Date.parse(inicio)) / 60000)
  if (!Number.isFinite(minutos) || minutos <= 0) return null
  return `${Math.floor(minutos / 60) ? `${Math.floor(minutos / 60)} h ` : ''}${minutos % 60 ? `${minutos % 60} min` : ''}`.trim()
}
const tipo: Record<string, string> = { ruta: 'Ruta', lugar: 'Lugar', negocio: 'Gastronomía', evento: 'Evento' }

async function imagenLogo(): Promise<string | null> {
  try {
    const respuesta = await fetch(logoUrl)
    if (!respuesta.ok) return null
    const blob = await respuesta.blob()
    return await new Promise((resolve, reject) => {
      const lector = new FileReader()
      lector.onload = () => resolve(String(lector.result))
      lector.onerror = reject
      lector.readAsDataURL(blob)
    })
  } catch { return null }
}

export async function crearDefinicionPdf(itinerario: ItinerarioDetalleDto): Promise<TDocumentDefinitions> {
  const puntos = puntosVisita(itinerario.actividades)
  const [mapa, logo] = await Promise.all([mapaEstatico(itinerario.actividades), imagenLogo()])
  const contenido: Content[] = []
  if (logo) contenido.push({ image: logo, fit: [112, 56], margin: [0, 0, 0, 12] })
  else contenido.push({ text: 'BIIN', style: 'marca' })
  contenido.push({ text: itinerario.nombre, style: 'titulo' })
  contenido.push({ text: `${fecha(itinerario.inicio)} — ${fecha(itinerario.fin)}`, style: 'subtitulo' })
  contenido.push({ text: `Generado: ${fechaHora(new Date().toISOString())} (America/Merida)`, style: 'meta' })
  if (itinerario.presupuestoEstimado !== null) contenido.push({ text: `Presupuesto estimado registrado: ${moneda(itinerario.presupuestoEstimado)}`, style: 'meta' })
  contenido.push({ text: 'Recorrido de visitas', style: 'seccion' })
  if (mapa) {
    contenido.push({ image: mapa, fit: [495, 217], margin: [0, 0, 0, 4] })
    contenido.push({ text: 'Mapa: © OpenStreetMap contributors · openstreetmap.org/copyright. Los puntos indican el orden de visitas; no representan trayectos por calles.', style: 'pieMapa' })
  } else {
    contenido.push({ text: puntos.some(p => p.valida) ? 'El mapa no pudo cargarse. Se conservan los puntos identificados debajo.' : 'No hay coordenadas válidas para mostrar un mapa.', style: 'aviso' })
  }
  if (puntos.length) {
    puntos.forEach(p => contenido.push({ text: `${p.etiqueta} · ${p.actividad.titulo} · ${p.actividad.localidad || 'Localidad no disponible'}${p.valida ? '' : ' · Ubicación no disponible'}`, style: 'punto' }))
  } else contenido.push({ text: 'Este itinerario aún no tiene actividades.', style: 'meta' })
  if (itinerario.advertencias.length) {
    contenido.push({ text: 'Advertencias del itinerario', style: 'seccion' })
    itinerario.advertencias.forEach(a => contenido.push({ text: `• ${a.mensaje}`, style: 'aviso' }))
  }
  contenido.push({ text: 'Actividades', style: 'seccion' })
  let ultimoDia = ''
  puntos.forEach(({ actividad: a, etiqueta }, indice) => {
    const dia = a.inicioPrevisto ? diaYucatan(a.inicioPrevisto) : ''
    if (dia && dia !== ultimoDia) contenido.push({ text: fecha(dia), style: 'dia' })
    if (!dia && ultimoDia !== 'sin-horario') contenido.push({ text: 'Sin horario confirmado', style: 'dia' })
    ultimoDia = dia || 'sin-horario'
    const lineas = [
      `${tipo[a.tipo] ?? a.tipo} · ${a.localidad || 'Localidad no disponible'}`,
      `Inicio: ${a.inicioPrevisto ? fechaHora(a.inicioPrevisto) : 'Sin horario confirmado'} · Fin: ${a.finPrevisto ? fechaHora(a.finPrevisto) : 'Sin horario confirmado'}`,
    ]
    const tiempo = duracion(a.inicioPrevisto, a.finPrevisto)
    if (tiempo) lineas.push(`Duración: ${tiempo}`)
    if (a.trasladoDesdeAnterior && indice > 0) lineas.push(`Traslado estimado desde la visita anterior: ${a.trasladoDesdeAnterior.minutosEstimados < 1 ? 'menos de 1 min' : `${a.trasladoDesdeAnterior.minutosEstimados} min`} · ${a.trasladoDesdeAnterior.distanciaKm.toFixed(1)} km. Confirma el transporte.`)
    if (a.notas) lineas.push(`Notas: ${a.notas}`)
    if (!a.disponible) lineas.push('Este contenido ya no está disponible.')
    if (!puntos[indice].valida) lineas.push('Ubicación no disponible.')
    contenido.push({ unbreakable: true, margin: [0, 5, 0, 7], table: { widths: ['*'], body: [[{ stack: [
      { text: `${etiqueta} · ${indice + 1}. ${a.titulo}`, style: 'tarjetaTitulo' },
      ...lineas.map(texto => ({ text: texto, style: 'tarjetaTexto' } as Content)),
    ], margin: [11, 9, 11, 9] }]] }, layout: { hLineColor: () => '#e7d9d0', vLineColor: () => '#e7d9d0' } })
  })
  return {
    pageSize: 'A4', pageMargins: [48, 48, 48, 54], content: contenido,
    defaultStyle: { font: 'Roboto', fontSize: 10, color: cafe, lineHeight: 1.25 },
    styles: {
      marca: { fontSize: 22, bold: true, color: cafe }, titulo: { fontSize: 20, bold: true, color: cafe, margin: [0, 0, 0, 5] },
      subtitulo: { fontSize: 11, color: gris, margin: [0, 0, 0, 6] }, meta: { fontSize: 9, color: gris, margin: [0, 0, 0, 5] },
      seccion: { fontSize: 14, bold: true, color: cafe, margin: [0, 16, 0, 8] }, dia: { fontSize: 11, bold: true, color: terracota, margin: [0, 10, 0, 4] },
      punto: { fontSize: 9, margin: [0, 1, 0, 1] }, pieMapa: { fontSize: 7, color: gris }, aviso: { fontSize: 9, color: terracota, margin: [0, 2, 0, 2] },
      tarjetaTitulo: { fontSize: 11, bold: true, color: cafe, margin: [0, 0, 0, 5] }, tarjetaTexto: { fontSize: 9, color: gris, margin: [0, 1, 0, 1] },
    },
    footer: (pagina, total) => ({ text: `BIIN · ${pagina} / ${total}`, alignment: 'right', margin: [48, 0, 48, 0], fontSize: 8, color: gris }),
  }
}

export async function generarPdfItinerario(itinerario: ItinerarioDetalleDto): Promise<Blob> {
  const [{ default: pdfMake }, { default: fuentes }] = await Promise.all([
    import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts'),
  ])
  pdfMake.addVirtualFileSystem(fuentes)
  const documento = pdfMake.createPdf(await crearDefinicionPdf(itinerario))
  const blob = await documento.getBlob()
  if (blob.type !== 'application/pdf') throw new Error('El archivo generado no es PDF.')
  return blob
}
