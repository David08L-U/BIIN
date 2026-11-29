import { useEffect, useState } from 'react'
import type { SalidaConCupo } from '../types'
import { cupoVigente } from '../datosRuta'
import { fechaHora } from '../../../utils/formatoDatos'

const MAX_TIMEOUT_MS = 2_147_483_647

function siguienteVencimientoMs(salidas: SalidaConCupo[], ahora: number): number | null {
  let minimo: number | null = null
  for (const s of salidas) {
    if (!cupoVigente(s, ahora) || !s.validoHasta) continue
    const vence = Date.parse(s.validoHasta)
    if (Number.isNaN(vence) || vence <= ahora) continue
    if (minimo === null || vence < minimo) minimo = vence
  }
  return minimo
}

/** Programa un único temporizador exacto al próximo vencimiento de cupo (RF04 / RNF07). */
export default function SalidasRuta({ salidas }: { salidas: SalidaConCupo[] }) {
  const [ahora, setAhora] = useState(Date.now)

  useEffect(() => {
    const proximo = siguienteVencimientoMs(salidas, ahora)
    if (proximo === null) return
    const espera = Math.min(Math.max(proximo - ahora, 0), MAX_TIMEOUT_MS)
    const timer = window.setTimeout(() => setAhora(Date.now()), espera)
    return () => window.clearTimeout(timer)
  }, [salidas, ahora])

  return (
    <section className="destino-tarjeta datos-publicados">
      <h2>Próximas salidas</h2>
      {salidas.length ? (
        <ul>
          {salidas.map(s => (
            <li key={s.idSalida}>
              <strong>{fechaHora(s.salidaProgramada)}</strong>
              <span>{s.unidad} · {s.estadoSalida.replaceAll('_', ' ')}</span>
              <span>{cupoVigente(s, ahora) ? `${s.asientosDisponibles} asientos disponibles` : 'Disponibilidad sin confirmar'}</span>
              {s.registradoEn && <small>Reportado: {fechaHora(s.registradoEn)} · vigencia: {fechaHora(s.validoHasta)}</small>}
            </li>
          ))}
        </ul>
      ) : (
        <p>No hay próximas salidas publicadas.</p>
      )}
    </section>
  )
}
