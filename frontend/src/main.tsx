import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import './styles/global.css'
import './styles/melanie.css'
import './styles/rutas-melanie.css'
import './styles/auth.css'
import './styles/detalle-homun.css'
import './styles/detalle-izamal.css'
import './styles/detalle-tekit.css'
import './styles/detalle-ticul.css'
import './styles/detalle-valladolid.css'
import './styles/explorar.css'
import './styles/itinerario-homun.css'
import './styles/itinerario-izamal.css'
import './styles/itinerario-tekit.css'
import './styles/itinerario-ticul.css'
import './styles/itinerario-valladolid.css'
import './styles/perfil.css'
import './styles/web.css'
import App from './app/App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
