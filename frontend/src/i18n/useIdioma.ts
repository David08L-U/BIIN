import { createContext, useContext } from 'react'

type Estado = { idioma: 'es' | 'en'; cambiar: () => void; cargando: boolean; error: boolean }
export const ContextoIdioma = createContext<Estado>({ idioma: 'es', cambiar: () => {}, cargando: false, error: false })
export const useIdioma = () => useContext(ContextoIdioma)
