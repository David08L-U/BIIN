import { IdiomaProvider } from './i18n/IdiomaContext'
import { SelectorIdioma } from './i18n/SelectorIdioma'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import './styles/global.css'
import App from './app/App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <IdiomaProvider><App /><SelectorIdioma /></IdiomaProvider>
  </StrictMode>,
)

