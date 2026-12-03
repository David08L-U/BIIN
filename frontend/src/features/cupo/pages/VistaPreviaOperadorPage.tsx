import { useState } from 'react'
import CupoPage from './CupoPage'
import type { RutaOperador, SalidaOperador } from '../types'
import * as api from '../api'

function crearServicios(): typeof api {
  const rutas: RutaOperador[] = [
    { idRuta: 1, codigo: 'MER-HOM', nombre: 'Mérida → Homún', activa: true },
    { idRuta: 2, codigo: 'HOM-MER', nombre: 'Homún → Mérida', activa: true },
  ]
  let salidas: SalidaOperador[] = [
    { idSalida: 1, idRuta: 1, codigoRuta: 'MER-HOM', nombreRuta: 'Mérida → Homún', unidad: 'COMBI-01', estado: 'programada' },
    { idSalida: 2, idRuta: 2, codigoRuta: 'HOM-MER', nombreRuta: 'Homún → Mérida', unidad: 'COMBI-02', estado: 'en_curso' },
    { idSalida: 3, idRuta: 1, codigoRuta: 'MER-HOM', nombreRuta: 'Mérida → Homún', unidad: 'COMBI-03', estado: 'finalizada' },
  ].map((s, i) => ({ ...s, estado: s.estado as SalidaOperador['estado'], idUnidad: i + 1,
    salidaProgramada: new Date(Date.now() + (i - 1) * 1800000).toISOString(), capacidadHabilitada: 15,
    estadoCupo: 'no_confirmado', asientosDisponibles: null, reporteRegistradoEn: null, reporteValidoHasta: null }))
  return {
    listarUnidadesOperador: async () => [1, 2, 3].map(id => ({ idUnidad: id, identificador: 'COMBI-0' + id, capacidad: 15 })),
    crearSalidaOperador: async payload => {
      const ruta = rutas.find(r => r.idRuta === payload.idRuta)!
      const salida: SalidaOperador = { ...salidas[0], ...payload, idSalida: Math.max(...salidas.map(s => s.idSalida)) + 1,
        codigoRuta: ruta.codigo, nombreRuta: ruta.nombre, unidad: 'COMBI-0' + payload.idUnidad, estado: 'programada',
        asientosDisponibles: null, estadoCupo: 'no_confirmado', reporteRegistradoEn: null, reporteValidoHasta: null }
      salidas = [...salidas, salida]; return salida
    },
    listarRutasOperador: async () => rutas,
    listarSalidasOperador: async (filtros) => salidas.filter(s => !filtros?.idRuta || s.idRuta === filtros.idRuta),
    actualizarEstadoSalidaOperador: async (id, estado) => {
      const salida = { ...salidas.find(s => s.idSalida === id)!, estado }
      salidas = salidas.map(s => s.idSalida === id ? salida : s)
      return salida
    },
    registrarReporteCupo: async (id, payload) => {
      const registradoEn = new Date().toISOString()
      const validoHasta = new Date(Date.now() + (payload.vigenciaMinutos ?? 30) * 60000).toISOString()
      salidas = salidas.map(s => s.idSalida === id ? { ...s, estadoCupo: 'confirmado', asientosDisponibles: payload.asientosDisponibles, reporteRegistradoEn: registradoEn, reporteValidoHasta: validoHasta } : s)
      return { idReporte: Date.now(), idSalida: id, idAutor: 0, asientosDisponibles: payload.asientosDisponibles,
        capacidadHabilitada: 15, registradoEn, validoHasta, estadoCupo: 'confirmado' }
    },
  }
}

export default function VistaPreviaOperadorPage() {
  const [servicios] = useState(crearServicios)
  return <><p className="operador-demo" role="status">Vista previa · Datos de ejemplo. Los cambios se reinician al recargar.</p><CupoPage servicios={servicios} /></>
}
