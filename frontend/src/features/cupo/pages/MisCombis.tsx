import { useEffect, useState, type FormEvent } from 'react'
import * as api from '../api'
import type { UnidadOperador } from '../types'

export default function MisCombis({ servicios, cerrar }: { servicios: typeof api; cerrar: () => void }) {
  const [unidades, setUnidades] = useState<UnidadOperador[]>([])
  const [cargando, setCargando] = useState(true)
  const [editando, setEditando] = useState<UnidadOperador | null>(null)
  const [formulario, setFormulario] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    servicios.listarUnidadesOperador(controller.signal, true).then(lista => {
      if (!controller.signal.aborted) { setUnidades(lista); setError(null) }
    }).catch(() => { if (!controller.signal.aborted) setError('No se pudieron cargar las combis.') })
      .finally(() => { if (!controller.signal.aborted) setCargando(false) })
    return () => controller.abort()
  }, [servicios, intento])
  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (guardando) return
    const datos = new FormData(evento.currentTarget)
    const payload = { identificador: String(datos.get('identificador')), capacidad: Number(datos.get('capacidad')), activa: datos.get('activa') === 'on' }
    setGuardando(true); setError(null); setAviso(null)
    try {
      const unidad = editando ? await servicios.actualizarCombiOperador(editando.idUnidad, payload) : await servicios.crearCombiOperador(payload)
      setUnidades(prev => editando ? prev.map(u => u.idUnidad === unidad.idUnidad ? unidad : u) : [...prev, unidad])
      setFormulario(false); setEditando(null); setAviso('Combi guardada. Las unidades activas ya están disponibles al asignar una salida.')
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar la combi.') }
    finally { setGuardando(false) }
  }
  return <section className="operador-formulario" aria-labelledby="mis-combis-titulo">
    <div className="cupo-encabezado"><div><h2 id="mis-combis-titulo">Mis combis</h2><p>Registra tus unidades y administra su capacidad y disponibilidad.</p></div>
      <button type="button" className="cupo-btn-estado" disabled={guardando || cargando} onClick={() => { setEditando(null); setFormulario(true); setError(null); setAviso(null) }}>+ Registrar combi</button>
    </div>
    {aviso && <p role="status">{aviso}</p>}
    {error && <p role="alert">{error} {!formulario && <button type="button" onClick={() => { setCargando(true); setIntento(n => n + 1) }}>Reintentar</button>}</p>}
    {formulario ? <form onSubmit={guardar} key={editando?.idUnidad ?? 'nueva'} aria-label={editando ? 'Editar combi' : 'Registrar combi'}>
      <fieldset disabled={guardando}>
        <legend>{editando ? 'Editar mi combi' : 'Nueva combi'}</legend>
        <label>Identificador de la combi<input name="identificador" required minLength={2} maxLength={40} defaultValue={editando?.identificador ?? ''} placeholder="Ej. COMBI-04" /></label>
        <label>Capacidad de asientos<input name="capacidad" type="number" required min={1} max={60} defaultValue={editando?.capacidad ?? 15} /></label>
        <label className="operador-check"><input name="activa" type="checkbox" defaultChecked={editando?.activa !== false} />Disponible para salidas</label>
        <button className="cupo-btn-estado">{guardando ? 'Guardando…' : 'Guardar combi'}</button>
        <button type="button" className="cupo-pill" onClick={() => { setFormulario(false); setError(null) }}>Cancelar edición</button>
      </fieldset>
    </form> : cargando ? <p role="status">Cargando combis…</p> : <>
      {!unidades.length && !error && <p>Aún no hay combis disponibles. Registra tu primera unidad para asignarle una salida.</p>}
      <ul className="operador-combis">{unidades.map(u => <li key={u.idUnidad}>
        <div><strong>{u.identificador}</strong><p>{u.capacidad} asientos · {u.activa === false ? 'Inactiva' : 'Activa'}</p><small>{u.esPropia ? 'Tu combi' : 'Unidad compartida del administrador'}</small></div>
        {u.esPropia && <button type="button" className="cupo-pill" onClick={() => { setEditando(u); setFormulario(true); setError(null); setAviso(null) }} aria-label={'Editar ' + u.identificador}>Editar</button>}
      </li>)}</ul>
    </>}
    <button type="button" className="cupo-pill" disabled={guardando} onClick={cerrar}>Volver a salidas</button>
  </section>
}
