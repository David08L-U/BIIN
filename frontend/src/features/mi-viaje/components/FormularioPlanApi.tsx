import { useEffect, useState, type ReactNode } from 'react'
import { hoyYucatan } from '../../../utils/formatoDatos'
import type { ConfiguracionPlanApi } from '../plan/planApi'

export default function FormularioPlanApi({ config, cambiar, personalizado = false, disabled = false, fechaInicialGuardada, fechaFinalFija = false, leyenda = 'Configura tu visita', children }: {
  config: ConfiguracionPlanApi; cambiar: (config: ConfiguracionPlanApi) => void; personalizado?: boolean; disabled?: boolean; fechaInicialGuardada?: string; fechaFinalFija?: boolean; leyenda?: string; children?: ReactNode
}) {
  const [hoy, setHoy] = useState(hoyYucatan)
  useEffect(() => {
    function actualizar() { setHoy(hoyYucatan()) }
    const intervalo = window.setInterval(actualizar, 1000)
    window.addEventListener('focus', actualizar)
    return () => { window.clearInterval(intervalo); window.removeEventListener('focus', actualizar) }
  }, [])
  const minimo = fechaInicialGuardada === config.inicio ? fechaInicialGuardada : hoy
  const campo = (nombre: keyof ConfiguracionPlanApi, valor: string) => {
    if (nombre === 'inicio' && valor && valor < hoyYucatan()) return
    cambiar({ ...config, [nombre]: valor, ...(nombre === 'inicio' && config.fin === config.inicio ? { fin: valor } : {}) })
  }
  return <fieldset className="plan-tarjeta formulario-api" disabled={disabled}><legend>{leyenda}</legend>
    {children}
    <label>Nombre del itinerario<input required minLength={2} maxLength={120} value={config.nombre} onChange={e => campo('nombre', e.target.value)} /></label>
    <div className="formulario-api-fila"><label>Fecha de inicio<input type="date" required min={minimo} value={config.inicio} onChange={e => campo('inicio', e.target.value)} /></label>{(!fechaFinalFija || config.fin !== config.inicio) && <label>{fechaFinalFija ? 'Segunda jornada' : 'Fecha final'}<input type="date" required readOnly={fechaFinalFija} min={config.inicio > minimo ? config.inicio : minimo} value={config.fin} onChange={e => campo('fin', e.target.value)} /></label>}</div>
    {!personalizado && <label>Hora de inicio en Yucatán<input type="time" required value={config.horaInicio} onChange={e => campo('horaInicio', e.target.value)} /></label>}
    {!fechaInicialGuardada && config.inicio && config.inicio < hoy && <p role="status">La fecha del borrador ya pasó en Yucatán. Elige una fecha de visita vigente.</p>}
  </fieldset>
}
