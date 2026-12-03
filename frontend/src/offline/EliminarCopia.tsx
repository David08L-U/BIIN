import { useRef, useState } from 'react'
import '../styles/offline.css'

export default function EliminarCopia({ eliminar, alEliminar, etiqueta = 'Quitar copia sin conexión' }: { eliminar: () => Promise<void>; alEliminar: () => void; etiqueta?: string }) {
  const bloqueo = useRef(false)
  const [confirmar, setConfirmar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  async function ejecutar() {
    if (bloqueo.current) return
    bloqueo.current = true
    setOcupado(true)
    setError('')
    try {
      await eliminar()
      alEliminar()
    } catch {
      setError('No se pudo eliminar la copia. Puedes reintentar.')
    } finally {
      bloqueo.current = false
      setOcupado(false)
    }
  }
  return <div className="offline-eliminar">
    {!confirmar ? <button className="boton boton--primario" type="button" onClick={() => setConfirmar(true)}>{etiqueta}</button> : <>
      <p>¿Eliminar copia de este dispositivo?</p>
      <div className="offline-eliminar-acciones">
        <button className="boton boton--primario" type="button" disabled={ocupado} onClick={() => void ejecutar()}>{ocupado ? 'Eliminando…' : 'Eliminar copia de este dispositivo'}</button>
        <button className="boton boton--secundario" type="button" disabled={ocupado} onClick={() => { setConfirmar(false); setError('') }}>Cancelar</button>
      </div>
    </>}
    {error && <p role="alert">{error}</p>}
  </div>
}
