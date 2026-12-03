import { useEffect, useState } from 'react'
import { ApiError } from '../../../services/api'
import { colaboradorApi } from '../api'
import type { CategoriaNegocio, LocalidadNegocio, MunicipioNegocio, NegocioColaborador } from '../types'
import EditorNegocioColaborador from './EditorNegocioColaborador'

/** Reutiliza la edición y el horario semanal; los catálogos conservan sus identificadores oficiales. */
export default function FormularioCrearNegocio({ cancelar, alCrear }: { cancelar: () => void; alCrear: (negocio: NegocioColaborador) => void }) {
  const [municipios, setMunicipios] = useState<MunicipioNegocio[]>([])
  const [categorias, setCategorias] = useState<CategoriaNegocio[]>([])
  const [localidades, setLocalidades] = useState<LocalidadNegocio[]>([])
  const [municipio, setMunicipio] = useState('')
  const [localidad, setLocalidad] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [seleccionCategorias, setSeleccionCategorias] = useState<number[]>([])
  const [direccion, setDireccion] = useState('')
  const [latitud, setLatitud] = useState('')
  const [longitud, setLongitud] = useState('')
  const [fotosPendientes, setFotosPendientes] = useState<File[]>([])
  const [guardando, setGuardando] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [cargandoLocalidades, setCargandoLocalidades] = useState(false)
  const [intento, setIntento] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [errorLocalidades, setErrorLocalidades] = useState<string | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    setCargando(true)
    setError(null)
    Promise.all([colaboradorApi.municipios(controller.signal), colaboradorApi.categorias(controller.signal)])
      .then(([m, c]) => { if (!controller.signal.aborted) { setMunicipios(m); setCategorias(c) } })
      .catch(e => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'No se pudieron cargar los catálogos.') })
      .finally(() => { if (!controller.signal.aborted) setCargando(false) })
    return () => controller.abort()
  }, [intento])
  useEffect(() => {
    if (!municipio) return
    const controller = new AbortController()
    setCargandoLocalidades(true)
    setErrorLocalidades(null)
    const temporizador = window.setTimeout(() => {
      colaboradorApi.localidades(Number(municipio), busqueda, controller.signal)
        .then(lista => { if (!controller.signal.aborted) setLocalidades(lista) })
        .catch(e => { if (!controller.signal.aborted) setErrorLocalidades(e instanceof Error ? e.message : 'No se pudieron cargar las localidades.') })
        .finally(() => { if (!controller.signal.aborted) setCargandoLocalidades(false) })
    }, 250)
    return () => { controller.abort(); window.clearTimeout(temporizador) }
  }, [municipio, busqueda, intento])
  const elegida = localidades.find(l => l.idLocalidad === Number(localidad) && l.idMunicipio === Number(municipio))
  const nuevo: NegocioColaborador = {
    idRecurso: 0, titulo: '', descripcion: null, telefono: null, precioMinimoAprox: null, precioMaximoAprox: null,
    estadoPublicacion: 'pendiente', estadoRevision: 'borrador', motivoRechazo: null, abiertoHoy: true, detallesGiro: null,
    ubicacion: { idUbicacion: 0, direccionReferencia: direccion || null, latitud: 0, longitud: 0, localidad: elegida?.nombre ?? 'Selecciona tu localidad', municipio: elegida?.municipio ?? '' },
    categorias: categorias.filter(c => seleccionCategorias.includes(c.idCategoria)), fotografias: [], horarios: [], actualizadoEn: '',
  }
  return <section aria-labelledby="colab-crear-titulo">
    <div className="colab-crear-cabecera"><h2 id="colab-crear-titulo">Crear negocio</h2><button type="button" className="colab-btn-secundario" disabled={guardando} onClick={cancelar}>Cancelar creación</button></div>
    {error && <div className="colab-alerta colab-alerta-error" role="alert">{error}<button type="button" className="colab-btn-secundario" onClick={() => setIntento(i => i + 1)}>Recargar catálogos</button></div>}
    {cargando ? <p role="status">Cargando municipios y categorías…</p> : <EditorNegocioColaborador negocio={nuevo} creando guardando={guardando} onAlternarDia={() => {}}
      fotosPendientes={fotosPendientes}
      onCambiarFotosPendientes={setFotosPendientes}
      camposUbicacion={<fieldset className="colab-fieldset"><legend>Ubicación y giro</legend>
        <div className="colab-cols-2"><label>Municipio<select required value={municipio} onChange={e => { setMunicipio(e.target.value); setLocalidad(''); setLocalidades([]); setBusqueda('') }}><option value="">Selecciona un municipio</option>{municipios.map(m => <option key={m.idMunicipio} value={m.idMunicipio}>{m.nombre}</option>)}</select></label>
        <label>Buscar pueblo / localidad<input type="search" disabled={!municipio} value={busqueda} onChange={e => { setBusqueda(e.target.value); setLocalidad('') }} placeholder="Escribe el nombre del pueblo" /></label></div>
        <label>Pueblo / localidad<select required disabled={!municipio || cargandoLocalidades} value={localidad} onChange={e => setLocalidad(e.target.value)}><option value="">{cargandoLocalidades ? 'Buscando localidades…' : 'Selecciona una localidad'}</option>{localidades.filter(l => l.idMunicipio === Number(municipio)).map(l => <option key={l.idLocalidad} value={l.idLocalidad}>{l.nombre}</option>)}</select></label>
        <p className="colab-meta">Se muestran hasta 50 localidades. Usa la búsqueda para encontrar tu pueblo.</p>
        {errorLocalidades && <p role="alert">{errorLocalidades}</p>}
        <label>Dirección de referencia<input maxLength={250} value={direccion} onChange={e => setDireccion(e.target.value)} placeholder="Calle, número y referencias" /></label>
        <div className="colab-cols-2"><label>Latitud (opcional)<input type="number" step="any" min={19.4} max={21.8} required={Boolean(longitud)} value={latitud} onChange={e => setLatitud(e.target.value)} /></label><label>Longitud (opcional)<input type="number" step="any" min={-90.6} max={-87.3} required={Boolean(latitud)} value={longitud} onChange={e => setLongitud(e.target.value)} /></label></div>
        <p className="colab-meta">Si dejas ambas coordenadas vacías, usaremos una ubicación registrada de la localidad. Captúralas para indicar el punto exacto de tu negocio.</p>
        <fieldset className="colab-categorias"><legend>Categorías / giro (elige al menos una)</legend>{categorias.map(c => <label className="colab-check" key={c.idCategoria}><input type="checkbox" checked={seleccionCategorias.includes(c.idCategoria)} onChange={e => setSeleccionCategorias(prev => e.target.checked ? [...prev, c.idCategoria] : prev.filter(id => id !== c.idCategoria))} />{c.nombre}</label>)}</fieldset>
      </fieldset>}
      onGuardar={async payload => {
        setError(null)
        if (!elegida || !seleccionCategorias.length) { setError('Selecciona una localidad y al menos una categoría.'); return }
        setGuardando(true)
        try {
          let creado = await colaboradorApi.crearNegocio({ ...payload, idLocalidad: elegida.idLocalidad, idCategorias: seleccionCategorias,
            direccionReferencia: direccion.trim() || null, latitud: latitud ? Number(latitud) : null, longitud: longitud ? Number(longitud) : null })
          for (const archivo of fotosPendientes) {
            try {
              creado = await colaboradorApi.subirFoto(creado.idRecurso, archivo, creado.titulo)
            } catch {
              // Si alguna foto falla, el negocio queda creado y el colaborador puede reintentar desde su ficha.
            }
          }
          alCrear(creado)
        } catch (e) { setError(e instanceof ApiError ? e.message : 'No se pudo crear el negocio. Conservamos tus datos para que lo intentes de nuevo.') }
        finally { setGuardando(false) }
      }} />}
  </section>
}
