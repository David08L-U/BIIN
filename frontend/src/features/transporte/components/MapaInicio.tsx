import { useCallback, useEffect, useRef, useState } from 'react'
import { DomEvent, icon } from 'leaflet'
import { Circle, Marker, Tooltip, useMap } from 'react-leaflet'
import MapaBase from '../../../maps/MapaBase'
import { encuadrarUbicacion } from '../../../maps/encuadreUbicacion'
import { useUbicacionInicio, type Ubicacion } from '../hooks/useUbicacionInicio'

const marcadorUbicacion = icon({
  iconUrl: `${import.meta.env.BASE_URL}assets/marcador-ubicacion.jpg`,
  className: 'inicio-ubicacion-marcador',
  iconSize: [48, 48],
  iconAnchor: [24, 24],
  tooltipAnchor: [0, -30],
})

function ContenidoMapa({ fallo }: { fallo: boolean }) {
  const mapa = useMap()
  const centrar = useCallback(({ punto }: Ubicacion) => encuadrarUbicacion(mapa, punto), [mapa])
  const { posicion, estado, consultando, usarUbicacion } = useUbicacionInicio(centrar)
  const esperando = !posicion && (consultando || estado.tipo === 'solicitando')
  const desactualizada = posicion !== null && estado.tipo !== 'vigente'
  const color = desactualizada ? '#625954' : '#1769aa'
  const controles = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const elemento = controles.current!
    DomEvent.disableClickPropagation(elemento)
    DomEvent.disableScrollPropagation(elemento)
    return () => { DomEvent.off(elemento) }
  }, [])
  return <>
    {posicion && <>
      <Circle center={posicion.punto} radius={posicion.precision} pathOptions={{ color, fillOpacity: 0.15, weight: 2, interactive: false }} />
      <Marker position={posicion.punto} icon={marcadorUbicacion} alt="" keyboard={false} interactive={false} opacity={desactualizada ? 0.65 : 1}>
        <Tooltip permanent direction="top" className="inicio-ubicacion-etiqueta">
          {desactualizada ? 'Última ubicación' : 'Tu ubicación'}
        </Tooltip>
      </Marker>
    </>}
    <div ref={controles} className="inicio-controles">
      <button type="button" className="biin-icon-button" aria-label={estado.tipo === 'vigente' ? 'Centrar en mi ubicación' : 'Usar mi ubicación'} onClick={usarUbicacion}>
        <span aria-hidden="true" className="biin-icon notranslate" translate="no">my_location</span>
      </button>
      <div className="inicio-zoom">
        <button type="button" aria-label="Acercar mapa" onClick={() => mapa.zoomIn(1, { animate: false })}>
          <span aria-hidden="true" className="biin-icon notranslate" translate="no">add</span>
        </button>
        <button type="button" aria-label="Alejar mapa" onClick={() => mapa.zoomOut(1, { animate: false })}>
          <span aria-hidden="true" className="biin-icon notranslate" translate="no">remove</span>
        </button>
      </div>
    </div>
    <div className="inicio-mapa-nota">
      {!posicion && !esperando && <div>Vista general de Mérida · Referencia</div>}
      {!esperando && (estado.tipo === 'inicial' || estado.tipo === 'error') && <button className="inicio-compartir-ubicacion" type="button" onClick={usarUbicacion}>Compartir mi ubicación</button>}
      <div aria-live="polite" aria-atomic="true">
        {posicion && <div>
          {desactualizada ? 'Última ubicación desactualizada' : 'Tu ubicación aproximada'} · Precisión estimada de {Math.ceil(posicion.precision)} m
        </div>}
        {estado.tipo === 'solicitando' && <div>Solicitando ubicación… Confirma el permiso si el navegador te lo pide.</div>}
        {consultando && estado.tipo === 'inicial' && <div>Obteniendo tu ubicación…</div>}
        {estado.tipo === 'error' && <div>{estado.mensaje}</div>}
      </div>
      {fallo && <div role="status">No se pudo cargar parte del mapa.</div>}
    </div>
  </>
}

export default function MapaInicio() {
  const [fallo, setFallo] = useState(false)
  const falloEnCarga = useRef(false)
  return <MapaBase alto="100%" zoom={13} saltoZoom={0.1} controlZoom={false} eventosTeselas={{
    loading: () => { falloEnCarga.current = false },
    tileerror: () => { falloEnCarga.current = true; setFallo(true) },
    load: () => setFallo(falloEnCarga.current),
  }}>
    <ContenidoMapa fallo={fallo} />
  </MapaBase>
}
