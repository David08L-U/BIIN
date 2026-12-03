import { estadoNegocio, useHoraNegocio } from '../../../utils/estadoNegocio'
import Volver from '../../../components/ui/Volver'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import EstadoConsulta from '../../../components/ui/EstadoConsulta'
import NoEncontradoPage from '../../../components/layout/NoEncontradoPage'
import FotografiaPublicada from '../../../components/ui/FotografiaPublicada'
import CreditosFotografia from '../../../components/ui/CreditosFotografia'
import { resumirDescripcionPublicada, separarDescripcionPublicada } from '../../../utils/descripcionPublicada'
import { idPositivo } from '../../../utils/consultaApi'
import { diasSemana, fechaHora, moneda } from '../../../utils/formatoDatos'
import { useIdsFavoritos } from '../../mi-viaje/hooks/useIdsFavoritos'
import BotonFavorito from '../../mi-viaje/components/BotonFavorito'
import { contenidosApi, esTipoContenido, portadaPublicada } from '../api'
import type { TipoContenido } from '../types'
import OpinionesViajeros from '../components/OpinionesViajeros'
import PortadaContenido from '../components/PortadaContenido'
import FotoHistorica from '../components/FotoHistorica'
import { fotografiaHistorica } from '../fotografiaHistorica'
import AgregarContenidoApi from '../components/AgregarContenidoApi'
import '../../../styles/explorar.css'
import '../../../styles/planificador.css'

const CATEGORIAS_EXPLORAR: Record<string, { tipo: TipoContenido; soloHospedaje?: boolean }> = {
  lugar: { tipo: 'lugar' },
  lugares: { tipo: 'lugar' },
  negocio: { tipo: 'negocio' },
  negocios: { tipo: 'negocio' },
  evento: { tipo: 'evento' },
  eventos: { tipo: 'evento' },
  hospedaje: { tipo: 'negocio', soloHospedaje: true },
}

const SLUG_POR_TIPO: Record<TipoContenido, string> = {
  lugar: 'lugares',
  negocio: 'negocios',
  evento: 'eventos',
}

function resolverCategoriaUrl(segmento?: string): { tipo: TipoContenido; soloHospedaje?: boolean } | null {
  if (!segmento) return null
  return CATEGORIAS_EXPLORAR[segmento.toLowerCase()] ?? null
}

function claseEstadoNegocio(etiqueta: string): string {
  if (etiqueta === 'Abierto ahora') return 'explorar-estado explorar-estado--abierto'
  if (etiqueta === 'Horario sin confirmar') return 'explorar-estado explorar-estado--pendiente'
  return 'explorar-cerrado'
}

/**
 * Despacha `/explorar/:categoria/:segmento` de forma jerárquica:
 * - Si `:segmento` es un ID positivo → detalle (`/explorar/lugares/12` o `/explorar/lugar/12`).
 * - Si `:segmento` es un destino válido → catálogo filtrado (`/explorar/lugares/homun`).
 * - Si `:categoria` no existe → 404 real.
 */
export function ExplorarSegmentoPage() {
  const { categoria, segmento } = useParams()
  const info = resolverCategoriaUrl(categoria)
  if (!info || !segmento) return <NoEncontradoPage />
  if (idPositivo(segmento) !== null) {
    return <ExplorarDetallePage tipoForzado={info.tipo} idForzado={segmento} />
  }
  if (!/^[a-z0-9áéíóúñ-]+$/i.test(segmento)) return <NoEncontradoPage />
  return <ExplorarPage />
}

export function ExplorarDetalleJerarquicoPage() {
  const { categoria, destino, id } = useParams()
  const info = resolverCategoriaUrl(categoria)
  if (!info || !destino || !/^[a-z0-9áéíóúñ-]+$/i.test(destino) || idPositivo(id) === null) {
    return <NoEncontradoPage />
  }
  return <ExplorarDetallePage tipoForzado={info.tipo} idForzado={id} />
}

export function ExplorarDetallePage({ tipoForzado, idForzado }: { tipoForzado?: TipoContenido; idForzado?: string } = {}) {
  const ahora = useHoraNegocio()
  const paramsRuta = useParams()
  const tipoDesdeCategoria = resolverCategoriaUrl(paramsRuta.categoria ?? paramsRuta.tipo)?.tipo
  const tipo = tipoForzado ?? tipoDesdeCategoria
  const id = idForzado ?? paramsRuta.id
  const { search } = useLocation()
  const numero = idPositivo(id)
  const valido = Boolean(tipo) && numero !== null
  const consulta = useConsultaApi(`contenido:${tipo}:${id}`, signal => {
    if (!tipo || numero === null) throw new Error('El contenido no es válido o el enlace corresponde al prototipo anterior. Busca el contenido publicado en Explorar.')
    return contenidosApi.obtener(tipo, numero, signal)
  })
  const { ids, actualizar, cargando: cargandoFavoritos } = useIdsFavoritos(valido)
  const contenido = consulta.datos
  const foto = contenido && portadaPublicada(contenido.fotografias)
  const historica = contenido && !foto && esTipoContenido(tipo)
    ? fotografiaHistorica(tipo, contenido.titulo, contenido.ubicacion.municipio)
    : undefined
  const descripcion = separarDescripcionPublicada(contenido?.descripcion)
  const destinoVolver = paramsRuta.categoria && paramsRuta.destino
    ? { pathname: `/explorar/${paramsRuta.categoria}/${paramsRuta.destino}`, search }
    : { pathname: '/explorar', search }
  return <section className="explorar plan"><Volver to={destinoVolver} nombre="Volver a Explorar" /><EstadoConsulta consulta={consulta} />{contenido && <article className="plan-tarjeta explorar-detalle">{historica ? <FotoHistorica foto={historica} /> : <><FotografiaPublicada src={foto?.urlArchivo} alt={foto?.textoAlternativo || contenido.titulo} /><CreditosFotografia texto={descripcion.creditos} /></>}<p className="explorar-meta">{contenido.ubicacion.localidad}{contenido.ubicacion.municipio !== contenido.ubicacion.localidad && ` · ${contenido.ubicacion.municipio}`}</p><h1>{contenido.titulo}</h1><p>{descripcion.texto}</p><p>{contenido.ubicacion.direccionReferencia ?? 'Sin dirección de referencia publicada.'}</p><p>{contenido.categorias.map(c => c.nombre).join(' · ')}</p>
    {tipo === 'lugar' && <><p>Costo de acceso: {moneda(contenido.costoAcceso)}</p><p>{contenido.condicionesAcceso ?? 'Condiciones de acceso sin confirmar.'}</p></>}
    {tipo === 'negocio' && (() => {
      const etiqueta = estadoNegocio(contenido, ahora)
      return <>
      <p className={claseEstadoNegocio(etiqueta)} role="status"><strong>{etiqueta}</strong></p>
      <p>
        Precios aproximados:{' '}
        {contenido.precioMinimoAprox === null && contenido.precioMaximoAprox === null
          ? 'Sin confirmar'
          : contenido.precioMinimoAprox !== null && contenido.precioMaximoAprox !== null
            ? `${moneda(contenido.precioMinimoAprox)} a ${moneda(contenido.precioMaximoAprox)}`
            : contenido.precioMinimoAprox !== null
              ? `Desde ${moneda(contenido.precioMinimoAprox)}`
              : `Hasta ${moneda(contenido.precioMaximoAprox)}`}
      </p>
      {contenido.telefono && <p>Teléfono / WhatsApp: {contenido.telefono}</p>}
      {contenido.detallesGiro && (
        <section aria-label="Detalles del negocio">
          {contenido.detallesGiro.rangoPrecio && <p>Rango de precio: {contenido.detallesGiro.rangoPrecio}</p>}
          {contenido.detallesGiro.platillosDestacados && <p>Platillos destacados: {contenido.detallesGiro.platillosDestacados}</p>}
          {contenido.detallesGiro.horarioCocina && <p>Horario de cocina: {contenido.detallesGiro.horarioCocina}</p>}
          {contenido.detallesGiro.aceptaTarjeta !== null && contenido.detallesGiro.aceptaTarjeta !== undefined && (
            <p>{contenido.detallesGiro.aceptaTarjeta ? 'Acepta pago con tarjeta' : 'Solo efectivo'}</p>
          )}
        </section>
      )}
    </>
    })()}
    {tipo === 'evento' && <><p>{fechaHora(contenido.inicio)} → {fechaHora(contenido.fin)}</p><p>Estado: {contenido.estadoEvento?.replaceAll('_', ' ')} · Entrada: {moneda(contenido.costoEntrada)}</p></>}
    {contenido.horarios && <section><h2>Horarios publicados</h2>{contenido.horarios.length ? <ul>{contenido.horarios.map((h, i) => <li key={i}>{diasSemana[h.diaSemana]} · {h.horaApertura.slice(0, 5)} a {h.horaCierre.slice(0, 5)} (Yucatán)</li>)}</ul> : <p>Sin horarios confirmados.</p>}</section>}
    <p className="explorar-nota">Actualizado: {fechaHora(contenido.actualizadoEn)}</p>
    <BotonFavorito idRecurso={contenido.idRecurso} titulo={contenido.titulo} guardado={ids.includes(contenido.idRecurso)} onCambiar={actualizar} cargando={cargandoFavoritos} />
    <Link to={`/recorridos?localidad=${contenido.ubicacion.idLocalidad}`}>Planear visita en {contenido.ubicacion.localidad}</Link><AgregarContenidoApi idRecurso={contenido.idRecurso} />
    <OpinionesViajeros key={contenido.idRecurso} idRecurso={contenido.idRecurso} />
  </article>}</section>
}
export default function ExplorarPage() {
  const ahora = useHoraNegocio()
  const paramsRuta = useParams()
  const navegar = useNavigate()
  const [params, setParams] = useSearchParams()
  const categoriaUrl = paramsRuta.categoria
  const infoCategoria = resolverCategoriaUrl(categoriaUrl)
  const destinoUrl = paramsRuta.segmento ?? paramsRuta.destino ?? ''
  const categoriaInvalida = categoriaUrl !== undefined && infoCategoria === null

  const filtroTipo = infoCategoria?.tipo ?? (params.get('tipo') ?? '')
  const tipo = esTipoContenido(filtroTipo) ? filtroTipo : undefined
  const soloHospedaje = Boolean(infoCategoria?.soloHospedaje)
  const busquedaPueblo = params.get('pueblo') ?? destinoUrl.replaceAll('-', ' ')
  const catalogo = useConsultaApi(`localidades:explorar:${busquedaPueblo}`, signal =>
    categoriaInvalida ? Promise.resolve([]) : contenidosApi.localidades(busquedaPueblo, signal),
  )
  const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
  const termino = normalizar(busquedaPueblo)
  const localidades = (catalogo.datos ?? []).filter(l => normalizar(l.nombre).includes(termino))
  const localidad = idPositivo(params.get('localidad')) ?? undefined
  const coincidencias = termino ? catalogo.datos && localidades.map(l => l.idLocalidad).join(',') : ''
  const consulta = useConsultaApi(`explorar:${termino}:${tipo}:${soloHospedaje}:${localidad}:${coincidencias}`, async signal => {
    if (categoriaInvalida) return []
    const cargar = async () => {
      if (!termino) return contenidosApi.listar({ tipo, idLocalidad: localidad }, signal)
      const ids = localidades.filter(l => !localidad || l.idLocalidad === localidad).map(l => l.idLocalidad)
      const resultados = await Promise.all(ids.map(idLocalidad => contenidosApi.listar({ tipo, idLocalidad }, signal)))
      return resultados.flat()
    }
    const lista = await cargar()
    if (!soloHospedaje) return lista
    return lista.filter(item => item.categorias.some(cat => /hospedaje|hotel|posada|caba/i.test(cat)))
  })
  const resultados = termino && !catalogo.datos ? null : consulta.datos
  const visibles = resultados ?? []
  const { ids, actualizar, cargando: cargandoFavoritos } = useIdsFavoritos(!categoriaInvalida && visibles.length > 0)
  if (categoriaInvalida) return <NoEncontradoPage />

  function cambiar(clave: string, valor: string) {
    const nuevos = new URLSearchParams(params)
    if (valor) nuevos.set(clave, valor)
    else nuevos.delete(clave)
    nuevos.delete('q')
    nuevos.delete('nombrePueblo')
    if (clave === 'pueblo') nuevos.delete('localidad')
    if (clave === 'tipo' && categoriaUrl) {
      nuevos.delete('tipo')
      const base = esTipoContenido(valor) ? `/explorar/${SLUG_POR_TIPO[valor]}` : '/explorar'
      navegar({ pathname: base, search: nuevos.size ? `?${nuevos}` : '' }, { replace: true })
      return
    }
    setParams(nuevos, { replace: true })
  }

  function limpiarFiltros() {
    if (categoriaUrl || destinoUrl) {
      navegar('/explorar', { replace: true })
    } else {
      setParams({}, { replace: true })
    }
  }

  return <section className="explorar plan"><header className="explorar-cabecera"><h1>Explorar lugares</h1><p>Descubre lugares, gastronomía, comercios locales y eventos publicados en BIIN.</p></header>
    <div className="explorar-filtros">
      <label>Buscar pueblo<input type="search" placeholder="Izamal, Homún o Valladolid" value={busquedaPueblo} onChange={e => cambiar('pueblo', e.target.value)} /></label>
      <label>Tipo de contenido<select value={tipo ?? ''} onChange={e => cambiar('tipo', e.target.value)}><option value="">Todos</option><option value="lugar">Lugares</option><option value="negocio">Gastronomía y negocios</option><option value="evento">Eventos</option></select></label>
      <label>Pueblo o localidad<select value={localidad ?? ''} onChange={e => cambiar('localidad', e.target.value)}>
        <option value="">{termino ? 'Todas las coincidencias' : 'Todas las localidades'}</option>
        {localidad && !localidades.some(l => l.idLocalidad === localidad) && <option value={localidad}>{params.get('nombrePueblo') ?? visibles[0]?.localidad ?? 'Localidad seleccionada'}</option>}
        {localidades.map(l => <option key={l.idLocalidad} value={l.idLocalidad}>{l.nombre} · {l.municipio}</option>)}
      </select></label><button type="button" onClick={limpiarFiltros}>Limpiar filtros</button></div>
    <EstadoConsulta consulta={catalogo} />
    {catalogo.datos && localidades.length === 0 && <p role="status">No se encontraron localidades.</p>}
    <EstadoConsulta consulta={consulta} />{resultados && <p role="status">{visibles.length} contenidos encontrados</p>}
    <div className="explorar-grid">{visibles.map(r => {
      const rutaDetalle = categoriaUrl && destinoUrl
        ? `/explorar/${categoriaUrl}/${destinoUrl}/${r.idRecurso}`
        : categoriaUrl
          ? `/explorar/${categoriaUrl}/${r.idRecurso}`
          : `/explorar/${r.tipo}/${r.idRecurso}`
      const etiquetaEstado = r.tipo === 'negocio' ? estadoNegocio(r, ahora) : null
      return <article className="plan-tarjeta explorar-card" key={r.idRecurso}><PortadaContenido recurso={r} /><div className="explorar-card-top"><p className="explorar-meta">{r.localidad} · {r.tipo === 'negocio' ? 'Gastronomía' : r.tipo === 'lugar' ? 'Lugar' : 'Evento'}</p><BotonFavorito compacto idRecurso={r.idRecurso} titulo={r.titulo} guardado={ids.includes(r.idRecurso)} onCambiar={actualizar} cargando={cargandoFavoritos} /></div><h2>{r.titulo}</h2>{etiquetaEstado && <p className={claseEstadoNegocio(etiquetaEstado)}>{etiquetaEstado}</p>}<p className="explorar-resumen">{resumirDescripcionPublicada(r.descripcion)}</p><p>{r.categorias.join(' · ')}</p><p className="explorar-nota">Actualizado: {fechaHora(r.actualizadoEn)}</p><Link to={{ pathname: rutaDetalle, search: params.size ? `?${params}` : '' }} aria-label={`Ver detalle de ${r.titulo}`}>Ver detalle<span aria-hidden="true"> →</span></Link></article>
    })}</div>
    {resultados && visibles.length === 0 && <p role="status">No hay contenidos publicados con esos filtros.</p>}
  </section>
}
