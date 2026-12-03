import { lazy, Suspense, useEffect, useState } from 'react'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import { diasSemana } from '../../../utils/formatoDatos'
import type { RutaOperador } from '../types'
import * as api from '../api'

const MapaRecorrido = lazy(() => import('../../../maps/MapaRecorrido'))

export default function RutaOperacion({ idRuta, rutas, fecha, servicios, cambiarFecha, cambiarRuta, programar }: {
  idRuta: number; rutas: RutaOperador[]; fecha: string; servicios: typeof api;
  cambiarFecha: (fecha: string) => void; cambiarRuta: (id: number) => void;
  programar: (id: number, horario: string) => void;
}) {
  const [ahora, setAhora] = useState(Date.now)
  useEffect(() => { const timer = window.setInterval(() => setAhora(Date.now()), 30000); return () => window.clearInterval(timer) }, [])
  const consulta = useConsultaApi('operacion-ruta:' + idRuta, signal => servicios.obtenerRutaOperador(idRuta, signal))
  const ruta = consulta.datos
  if (consulta.cargando) return <section className="operacion-panel" role="status">Cargando recorrido y horarios…</section>
  if (consulta.error || !ruta) return <section className="operacion-panel"><p role="alert">No se pudo consultar el recorrido de esta ruta.</p><button type="button" className="cupo-pill" onClick={consulta.reintentar}>Reintentar recorrido</button></section>
  const paradas = [...ruta.paradas].sort((a, b) => a.orden - b.orden)
  const origen = paradas.find(p => p.permiteAbordar)
  const dia = new Date(fecha + 'T12:00:00Z').getUTCDay()
  const horarios = ruta.horarios.filter(h => h.diaSemana === dia && h.vigenteDesde <= fecha && (!h.vigenteHasta || h.vigenteHasta >= fecha))
    .sort((a, b) => a.horaSalida.localeCompare(b.horaSalida))
  return <section className="operacion-ruta" aria-labelledby="operacion-ruta-titulo">
    <header className="operacion-terminal operacion-panel">
      <span className="biin-icon notranslate" translate="no" aria-hidden="true">directions_bus</span>
      <div><p className="cupo-eyebrow">Punto de salida · {ruta.codigo}</p><h2 id="operacion-ruta-titulo">{ruta.titulo}</h2><p>{origen?.localidad ?? 'Origen sin confirmar'} · {origen?.direccionReferencia ?? 'Sin referencia publicada'}</p></div>
    </header>
    <div className="operacion-distribucion">
      <section className="operacion-panel operacion-recorrido" aria-labelledby="operacion-mapa-titulo">
        <header><p className="cupo-eyebrow">01 · Recorrido</p><h3 id="operacion-mapa-titulo">Mapeo de ruta y paradas</h3></header>
        <Suspense fallback={<p role="status">Cargando mapa…</p>}><MapaRecorrido paradas={paradas.map(p => ({ ...p, nombre: p.localidad }))} trazo={[...ruta.puntosRecorrido].sort((a, b) => a.orden - b.orden)} /></Suspense>
        {ruta.puntosRecorrido.length < 2 && <p className="operacion-nota">Sin trazo por carretera publicado. Se muestran las paradas registradas.</p>}
        <ol className="operacion-paradas">{paradas.map((p, i) => <li key={p.orden}><span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span><div><strong>{p.localidad}</strong><p>{p.direccionReferencia ?? 'Sin referencia publicada'}</p><small>{[p.permiteAbordar && 'Permite abordar', p.permiteDescender && 'Permite descender'].filter(Boolean).join(' · ') || 'Parada de referencia'}</small></div></li>)}</ol>
        {!paradas.length && <p>Esta ruta no tiene paradas publicadas.</p>}
      </section>
      <div className="operacion-lateral">
        <section className="operacion-panel" aria-labelledby="operacion-horarios-titulo"><p className="cupo-eyebrow">02 · Programación</p><h3 id="operacion-horarios-titulo">Horarios de salida</h3><p className="operacion-nota">Hora de Yucatán · {diasSemana[dia]}</p>
          <label className="operacion-fecha">Día de operación<input type="date" value={fecha} required onChange={e => { if (e.target.value) cambiarFecha(e.target.value) }} /></label>
          <p className="operacion-nota">Selecciona un horario para asignar una combi.</p>
          {horarios.length ? <ul className="operacion-horarios">{horarios.map(h => {
            const horario = fecha + 'T' + h.horaSalida.slice(0, 5)
            const pasado = Date.parse(horario + ':00-06:00') < ahora
            return <li key={h.idHorario}><time>{h.horaSalida.slice(0, 5)}</time><button type="button" className="cupo-pill" disabled={pasado} onClick={() => programar(idRuta, horario)} aria-label={'Asignar combi a las ' + h.horaSalida.slice(0, 5)}>{pasado ? 'Horario pasado' : 'Asignar combi'}</button></li>
          })}</ul> : <p>No hay horarios vigentes para este día. Puedes asignar una salida con horario manual.</p>}
        </section>
        <section className="operacion-panel"><p className="cupo-eyebrow">03 · Sentido contrario</p><h3>Opciones de regreso</h3>
          {ruta.rutasRegreso.length ? <ul className="operacion-regresos">{ruta.rutasRegreso.map(r => <li key={r.idRuta}><strong>{r.origen} → {r.destino}</strong>{rutas.some(asignada => asignada.idRuta === r.idRuta) ? <button type="button" className="cupo-pill" onClick={() => cambiarRuta(r.idRuta)}>Operar regreso</button> : <p className="operacion-nota">Solicita al administrador la asignación de este sentido.</p>}</li>)}</ul> : <p>No hay rutas de regreso vinculadas.</p>}
        </section>
      </div>
    </div>
  </section>
}
