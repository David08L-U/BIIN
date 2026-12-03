import { useEffect, useState, type FormEvent } from 'react'
import type { RutaOperador, SalidaOperador, UnidadOperador } from '../types'
import * as api from '../api'

export default function FormularioSalida({ rutas, servicios, cancelar, alCrear, inicial }: {
  inicial?: { idRuta: number; horario: string };
  rutas: RutaOperador[]; servicios: typeof api; cancelar: () => void; alCrear: (salida: SalidaOperador) => void
}) {
  const [unidades, setUnidades] = useState<UnidadOperador[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    servicios.listarUnidadesOperador(controller.signal).then(lista => {
      if (!controller.signal.aborted) setUnidades(lista)
    }).catch(() => { if (!controller.signal.aborted) setError('No se pudieron cargar las combis. Cierra el formulario e inténtalo de nuevo.') })
      .finally(() => { if (!controller.signal.aborted) setCargando(false) })
    return () => controller.abort()
  }, [servicios])
  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (guardando) return
    const datos = new FormData(evento.currentTarget)
    setGuardando(true); setError(null)
    try {
      // datetime-local represents terminal time in Yucatán, independent of the device timezone.
      const salidaProgramada = new Date(String(datos.get('horario')) + ':00-06:00').toISOString()
      const salida = await servicios.crearSalidaOperador({ idRuta: Number(datos.get('ruta')), idUnidad: Number(datos.get('unidad')), salidaProgramada })
      alCrear(salida)
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo programar la salida.') }
    finally { setGuardando(false) }
  }
  return <form className="operador-formulario" onSubmit={guardar} aria-labelledby="crear-salida-titulo">
    <h2 id="crear-salida-titulo">Asignar una salida</h2>
    <p>Elige el sentido del recorrido y asigna una combi. Horario de Yucatán.</p>
    {error && <p role="alert">{error}</p>}
    <fieldset disabled={guardando || cargando}>
      <label>Ruta y sentido<select name="ruta" required defaultValue={inicial?.idRuta ?? rutas[0]?.idRuta ?? ''}>{rutas.map(r => <option key={r.idRuta} value={r.idRuta}>{r.nombre}</option>)}</select></label>
      <label>Combi<select name="unidad" required defaultValue=""><option value="" disabled>Selecciona una combi</option>{unidades.map(u => <option key={u.idUnidad} value={u.idUnidad}>{u.identificador} · {u.capacidad} asientos</option>)}</select></label>
      <label>Fecha y hora de salida<input name="horario" type="datetime-local" required defaultValue={inicial?.horario} /></label>
      <p>{cargando ? 'Cargando combis…' : unidades.length === 0 ? 'No hay combis activas. Abre Mis combis para registrar o activar una unidad.' : 'La salida usará la capacidad de la combi seleccionada.'}</p>
      <button className="cupo-btn-estado" disabled={!unidades.length}>{guardando ? 'Guardando…' : 'Guardar salida'}</button>
    </fieldset>
    <button type="button" className="cupo-pill" onClick={cancelar} disabled={guardando}>Cancelar</button>
  </form>
}
