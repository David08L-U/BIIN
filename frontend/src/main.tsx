import { IdiomaProvider } from './i18n/IdiomaContext'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import './styles/global.css'
import App from './app/App'
import { registrarServiceWorker } from './offline'

registrarServiceWorker()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <IdiomaProvider><App /></IdiomaProvider>
  </StrictMode>,
)
