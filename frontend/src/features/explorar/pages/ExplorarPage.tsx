import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import EstadoConsulta from '../../../components/ui/EstadoConsulta'
import FotografiaPublicada from '../../../components/ui/FotografiaPublicada'
import CreditosFotografia from '../../../components/ui/CreditosFotografia'
import { resumirDescripcionPublicada, separarDescripcionPublicada } from '../../../utils/descripcionPublicada'
import { idPositivo } from '../../../utils/consultaApi'
import { diasSemana, fechaHora, moneda } from '../../../utils/formatoDatos'
import { favoritosApi } from '../../mi-viaje/favoritosApi'
import BotonFavorito from '../../mi-viaje/components/BotonFavorito'
import { contenidosApi, esTipoContenido } from '../api'
import AgregarContenidoApi from '../components/AgregarContenidoApi'
import '../../../styles/explorar.css'
import '../../../styles/planificador.css'

function useIdsFavoritos(habilitado = true) {
  const { usuario, tieneRol } = useAuth()
  const puedeGuardar = habilitado && usuario !== null && tieneRol('viajero')
  const [estado, setEstado] = useState<{ idUsuario: number | null; ids: number[] }>({
    idUsuario: usuario?.idUsuario ?? null,
    ids: [],
  })

  useEffect(() => {
    if (!puedeGuardar || !usuario) return
    const controlador = new AbortController()
    let activo = true
    favoritosApi
      .listarIds(controlador.signal)
      .then(ids => {
        if (activo) setEstado({ idUsuario: usuario.idUsuario, ids })
      })
      .catch(() => {
        // Si falla la carga de IDs, el viajero sigue consultando el contenido público sin bloqueo.
      })
    return () => {
      activo = false
      controlador.abort()
    }
  }, [puedeGuardar, usuario])

  const idsActuales = usuario && estado.idUsuario === usuario.idUsuario ? estado.ids : []

  function actualizar(idRecurso: number, guardado: boolean) {
    if (!usuario) return
    setEstado(prev => {
      const base = prev.idUsuario === usuario.idUsuario ? prev.ids : []
      const sin = base.filter(id => id !== idRecurso)
      return { idUsuario: usuario.idUsuario, ids: guardado ? [idRecurso, ...sin] : sin }
    })
  }

  return { ids: idsActuales, actualizar }
}

export function ExplorarDetallePage() {
  const { tipo, id } = useParams()
  const numero = idPositivo(id)
  const valido = esTipoContenido(tipo) && numero !== null
  const consulta = useConsultaApi(`contenido:${tipo}:${id}`, signal => {
    if (!esTipoContenido(tipo) || numero === null) throw new Error('El contenido no es válido o el enlace corresponde al prototipo anterior. Busca el contenido publicado en Explorar.')
    return contenidosApi.obtener(tipo, numero, signal)
  })
  const { ids, actualizar } = useIdsFavoritos(valido)
  const contenido = consulta.datos
  const foto = contenido?.fotografias.slice().sort((a, b) => a.orden - b.orden)[0]
  const descripcion = separarDescripcionPublicada(contenido?.descripcion)
  return <section className="explorar plan"><Link to="/explorar">← Volver a Explorar</Link><EstadoConsulta consulta={consulta} />{contenido && <article className="plan-tarjeta explorar-detalle"><FotografiaPublicada src={foto?.urlArchivo} alt={foto?.textoAlternativo || contenido.titulo} /><CreditosFotografia texto={descripcion.creditos} /><p className="explorar-meta">{contenido.ubicacion.localidad}{contenido.ubicacion.municipio !== contenido.ubicacion.localidad && ` · ${contenido.ubicacion.municipio}`}</p><h1>{contenido.titulo}</h1><p>{descripcion.texto}</p><p>{contenido.ubicacion.direccionReferencia ?? 'Sin dirección de referencia publicada.'}</p><p>{contenido.categorias.map(c => c.nombre).join(' · ')}</p>
    {tipo === 'lugar' && <><p>Costo de acceso: {moneda(contenido.costoAcceso)}</p><p>{contenido.condicionesAcceso ?? 'Condiciones de acceso sin confirmar.'}</p></>}
    {tipo === 'negocio' && <>
      {contenido.abiertoHoy === false && <p className="explorar-cerrado" role="status"><strong>Cerrado temporalmente hoy</strong></p>}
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
          {(contenido.detallesGiro.tarifaNocheDesde != null || contenido.detallesGiro.tarifaNocheHasta != null) && (
            <p>Tarifa por noche: {moneda(contenido.detallesGiro.tarifaNocheDesde ?? null)} a {moneda(contenido.detallesGiro.tarifaNocheHasta ?? null)}</p>
          )}
          {(contenido.detallesGiro.checkIn || contenido.detallesGiro.checkOut) && (
            <p>Check-in: {contenido.detallesGiro.checkIn ?? '—'} · Check-out: {contenido.detallesGiro.checkOut ?? '—'}</p>
          )}
          {contenido.detallesGiro.servicios && contenido.detallesGiro.servicios.length > 0 && (
            <p>Servicios: {contenido.detallesGiro.servicios.join(' · ')}</p>
          )}
          {contenido.detallesGiro.contactoReserva && <p>Reservas: {contenido.detallesGiro.contactoReserva}</p>}
        </section>
      )}
    </>}
    {tipo === 'evento' && <><p>{fechaHora(contenido.inicio)} → {fechaHora(contenido.fin)}</p><p>Estado: {contenido.estadoEvento?.replaceAll('_', ' ')} · Entrada: {moneda(contenido.costoEntrada)}</p></>}
    {contenido.horarios && <section><h2>Horarios publicados</h2>{contenido.horarios.length ? <ul>{contenido.horarios.map((h, i) => <li key={i}>{diasSemana[h.diaSemana]} · {h.horaApertura.slice(0, 5)} a {h.horaCierre.slice(0, 5)} (Yucatán)</li>)}</ul> : <p>Sin horarios confirmados.</p>}</section>}
    <p className="explorar-nota">Actualizado: {fechaHora(contenido.actualizadoEn)}</p>
    <BotonFavorito idRecurso={contenido.idRecurso} titulo={contenido.titulo} guardado={ids.includes(contenido.idRecurso)} onCambiar={actualizar} />
    <Link to={`/recorridos?localidad=${contenido.ubicacion.idLocalidad}`}>Planear visita en {contenido.ubicacion.localidad}</Link><AgregarContenidoApi idRecurso={contenido.idRecurso} />
  </article>}</section>
}
export default function ExplorarPage() {
  const [params, setParams] = useSearchParams()
  const busqueda = params.get('q') ?? ''
  const filtroTipoRaw = params.get('tipo') ?? ''
  const esFiltroHospedaje = filtroTipoRaw === 'hospedaje'
  const tipo = esFiltroHospedaje
    ? 'negocio'
    : esTipoContenido(filtroTipoRaw || undefined)
      ? (filtroTipoRaw as 'lugar' | 'negocio' | 'evento')
      : undefined
  const localidad = idPositivo(params.get('localidad')) ?? undefined
  const consulta = useConsultaApi(`explorar:${busqueda}:${tipo}:${localidad}`, signal => contenidosApi.listar({ busqueda, tipo, idLocalidad: localidad }, signal))
  const visibles = esFiltroHospedaje
    ? (consulta.datos ?? []).filter(r => r.categorias.some(c => /hotel|hospedaje|posada|cabañ|alojamiento/i.test(c)))
    : (consulta.datos ?? [])
  const { ids, actualizar } = useIdsFavoritos(visibles.length > 0)
  function cambiar(clave: string, valor: string) { const nuevos = new URLSearchParams(params); if (valor) nuevos.set(clave, valor); else nuevos.delete(clave); setParams(nuevos, { replace: true }) }
  return <section className="explorar plan"><header className="explorar-cabecera"><h1>Explorar lugares</h1><p>Descubre lugares, gastronomía, hospedaje y eventos publicados en BIIN.</p></header>
    <div className="explorar-filtros"><label>Buscar contenido<input type="search" value={busqueda} onChange={e => cambiar('q', e.target.value)} /></label><label>Tipo de contenido<select value={filtroTipoRaw} onChange={e => cambiar('tipo', e.target.value)}><option value="">Todos</option><option value="lugar">Lugares</option><option value="negocio">Gastronomía y negocios</option><option value="hospedaje">Hospedaje / Hoteles</option><option value="evento">Eventos</option></select></label><button type="button" onClick={() => setParams({}, { replace: true })}>Limpiar filtros</button></div>
    <EstadoConsulta consulta={consulta} />{consulta.datos && <p role="status">{visibles.length} contenidos encontrados</p>}
    <div className="explorar-grid">{visibles.map(r => <article className="plan-tarjeta explorar-card" key={r.idRecurso}><div className="explorar-card-top"><p className="explorar-meta">{r.localidad} · {r.tipo === 'negocio' ? 'Gastronomía' : r.tipo === 'lugar' ? 'Lugar' : r.tipo === 'evento' ? 'Evento' : r.tipo}</p><BotonFavorito compacto idRecurso={r.idRecurso} titulo={r.titulo} guardado={ids.includes(r.idRecurso)} onCambiar={actualizar} /></div><h2>{r.titulo}</h2>{r.abiertoHoy === false && <p className="explorar-cerrado">Cerrado temporalmente hoy</p>}<p className="explorar-resumen">{resumirDescripcionPublicada(r.descripcion)}</p><p>{r.categorias.join(' · ')}</p><p className="explorar-nota">Actualizado: {fechaHora(r.actualizadoEn)}</p><Link to={`/explorar/${r.tipo}/${r.idRecurso}`} aria-label={`Ver detalle de ${r.titulo}`}>Ver detalle<span aria-hidden="true"> →</span></Link></article>)}</div>
    {consulta.datos && visibles.length === 0 && <p role="status">No hay contenidos publicados con esos filtros.</p>}
  </section>
}
