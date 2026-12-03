import { lazy } from 'react'

export const PaginaEnConstruccion = lazy(() => import('../components/layout/PaginaEnConstruccion'))
export const PrivacidadPage = lazy(() => import('../components/layout/PrivacidadPage'))
export const LoginPage = lazy(() => import('../features/auth/pages/LoginPage'))
export const RegistroPage = lazy(() => import('../features/auth/pages/RegistroPage'))
export const DetalleRutaPage = lazy(() => import('../features/transporte/pages/DetalleRutaPage'))
export const PlanificadorPage = lazy(() => import('../features/mi-viaje/pages/PlanificadorPage'))
export const ItinerarioGuardadoPage = lazy(() => import('../features/mi-viaje/pages/ItinerarioGuardadoPage'))
export const MiViajePage = lazy(() => import('../features/mi-viaje/pages/MiViajePage'))
export const PerfilPage = lazy(() => import('../features/perfil/pages/PerfilPage'))
export const VistaPreviaPerfilPage = lazy(() => import('../features/perfil/pages/VistaPreviaPerfilPage'))
export const ExplorarPage = lazy(() => import('../features/explorar/pages/ExplorarPage'))
export const ExplorarSegmentoPage = lazy(() =>
  import('../features/explorar/pages/ExplorarPage').then(m => ({ default: m.ExplorarSegmentoPage })),
)
export const ExplorarDetalleJerarquicoPage = lazy(() =>
  import('../features/explorar/pages/ExplorarPage').then(m => ({ default: m.ExplorarDetalleJerarquicoPage })),
)
export const ExplorarDetallePage = lazy(() =>
  import('../features/explorar/pages/ExplorarPage').then(m => ({ default: m.ExplorarDetallePage })),
)
export const AdminPage = lazy(() => import('../features/admin/pages/AdminPage'))
export const CupoPage = lazy(() => import('../features/cupo/pages/CupoPage'))
export const MiNegocioPage = lazy(() => import('../features/colaborador/pages/MiNegocioPage'))

export const VistaPreviaOperadorPage = lazy(() => import('../features/cupo/pages/VistaPreviaOperadorPage'))
