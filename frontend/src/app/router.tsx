import { Suspense, type ReactNode } from 'react'
import { createBrowserRouter } from 'react-router'

import EntradaApp from '../components/layout/EntradaApp'
import NoEncontradoPage from '../components/layout/NoEncontradoPage'
import RutaProtegida from '../features/auth/RutaProtegida'
import InicioPage from '../features/transporte/pages/InicioPage'
import RutasPage from '../features/transporte/pages/RutasPage'
import {
  AdminPage,
  CupoPage,
  DetalleRutaPage,
  ExplorarDetalleJerarquicoPage,
  ExplorarPage,
  ExplorarSegmentoPage,
  ItinerarioGuardadoPage,
  LoginPage,
  MiNegocioPage,
  MiViajePage,
  PaginaEnConstruccion,
  PerfilPage,
  PlanificadorPage,
  PrivacidadPage,
  RegistroPage,
  VistaPreviaPerfilPage,
  VistaPreviaOperadorPage,
} from './paginasDiferidas'

function conSuspenso(nodo: ReactNode) {
  return (
    <Suspense fallback={<p className="biin-cargando-vista" role="status">Cargando vista…</p>}>
      {nodo}
    </Suspense>
  )
}

export const router = createBrowserRouter([
  {
    element: <EntradaApp />,
    children: [
      ...(import.meta.env.DEV ? [{
        path: 'vista-previa/operador',
        element: conSuspenso(<VistaPreviaOperadorPage />),
      }, {
        path: 'vista-previa/perfil',
        element: conSuspenso(<VistaPreviaPerfilPage />),
      }] : []),
      {
        index: true,
        element: <InicioPage />,
      },
      {
        path: 'rutas',
        element: <RutasPage />,
      },
      {
        path: 'rutas/:id',
        element: conSuspenso(<DetalleRutaPage />),
      },
      { path: 'rutas/:id/itinerario', element: conSuspenso(<PlanificadorPage modo="recomendado" />) },
      { path: 'rutas/:id/personalizar', element: conSuspenso(<PlanificadorPage modo="personalizado" />) },
      { path: 'recorridos/:idRecorrido/itinerario', element: conSuspenso(<PlanificadorPage modo="recomendado" />) },
      { path: 'recorridos/:idRecorrido/personalizar', element: conSuspenso(<PlanificadorPage modo="personalizado" />) },
      { path: 'recorridos/personalizar', element: conSuspenso(<PlanificadorPage modo="personalizado" />) },
      { path: 'recorridos/:idRecorrido', element: conSuspenso(<PlanificadorPage modo="recomendado" />) },
      {
        path: 'recorridos',
        element: conSuspenso(<PlanificadorPage modo="recomendado" />),
      },
      {
        path: 'login',
        element: conSuspenso(<LoginPage />),
      },
      {
        path: 'registro',
        element: conSuspenso(<RegistroPage />),
      },
      {
        path: 'privacidad',
        element: conSuspenso(<PrivacidadPage />),
      },
      { path: 'explorar/:categoria/:destino/:id', element: conSuspenso(<ExplorarDetalleJerarquicoPage />) },
      { path: 'explorar/:categoria/:segmento', element: conSuspenso(<ExplorarSegmentoPage />) },
      { path: 'explorar/:categoria', element: conSuspenso(<ExplorarPage />) },
      { path: 'explorar', element: conSuspenso(<ExplorarPage />) },
      {
        path: 'asistente',
        element: conSuspenso(
          <PaginaEnConstruccion
            titulo="Asistente BIIN"
            casos="CU-08"
          />,
        ),
      },
      {
        element: <RutaProtegida />,
        children: [
          {
            path: 'perfil',
            element: conSuspenso(<PerfilPage />),
          },
          { path: 'mi-viaje/:idItinerario', element: conSuspenso(<ItinerarioGuardadoPage />) },
          {
            path: 'mi-viaje',
            element: conSuspenso(<MiViajePage />),
          },
        ],
      },
      {
        element: <RutaProtegida roles={['operador']} />,
        children: [
          {
            path: 'cupo',
            element: conSuspenso(<CupoPage />),
          },
        ],
      },
      {
        element: <RutaProtegida roles={['colaborador', 'administrador']} />,
        children: [
          {
            path: 'mi-negocio',
            element: conSuspenso(<MiNegocioPage />),
          },
        ],
      },
      {
        element: (
          <RutaProtegida roles={['administrador']} />
        ),
        children: [
          {
            path: 'admin',
            element: conSuspenso(<AdminPage />),
          },
          {
            path: 'admin/usuarios/:idUsuario/negocios/:idNegocio',
            element: conSuspenso(<AdminPage />),
          },
          {
            path: 'admin/usuarios/:idUsuario',
            element: conSuspenso(<AdminPage />),
          },
          {
            path: 'admin/negocios/:idNegocio',
            element: conSuspenso(<AdminPage />),
          },
          {
            path: 'admin/lugares/:idLugar',
            element: conSuspenso(<AdminPage />),
          },
          {
            path: 'admin/eventos/:idEvento',
            element: conSuspenso(<AdminPage />),
          },
          {
            path: 'admin/:seccion',
            element: conSuspenso(<AdminPage />),
          },
        ],
      },
      {
        path: '*',
        element: <NoEncontradoPage />,
      },
    ],
  },
])
