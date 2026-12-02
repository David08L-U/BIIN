import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '../services/api'

type Estado = { idioma: 'es' | 'en'; cambiar: () => void; cargando: boolean; error: boolean }
const Contexto = createContext<Estado>({ idioma: 'es', cambiar: () => {}, cargando: false, error: false })
export const useIdioma = () => useContext(Contexto)
const cache = new Map<string, string>()
export function IdiomaProvider({ children }: { children: ReactNode }) {
  const [idioma, setIdioma] = useState<'es' | 'en'>('es')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => {
    document.documentElement.lang = idioma
    setError(false)
    if (idioma === 'es') return
    let activo = true
    let ocupado = false
    let pendiente = false
    let timer: ReturnType<typeof setTimeout>
    const originales = new WeakMap<Node, Map<string, { original: string; aplicado: string }>>()
    const restaurar = new Set<() => void>()
    const excluido = (e: Element | null) => !e || !!e.closest('.biin-icon,script,style,code,[translate="no"],[data-idioma-control]')
    async function traducir() {
      if (!activo) return
      if (ocupado) { pendiente = true; return }
      ocupado = true
      const entradas: { nodo: Node; atributo: string; texto: string; poner: (s: string) => void }[] = []
      const registrar = (nodo: Node, atributo: string, actual: string, poner: (s: string) => void) => {
        if (!actual.trim() || actual.length > 2000) return
        const previo = originales.get(nodo)?.get(atributo)
        if (previo?.aplicado === actual) return
        entradas.push({ nodo, atributo, texto: actual, poner })
      }
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const n = walker.currentNode
        if (!excluido(n.parentElement) && !n.parentElement?.closest('input,textarea')) registrar(n, '', n.nodeValue ?? '', s => { n.nodeValue = s })
      }
      document.body.querySelectorAll('*').forEach(e => {
        if (excluido(e)) return
        for (const a of ['placeholder', 'aria-label', 'title', 'alt']) {
          const v = e.getAttribute(a)
          if (v) registrar(e, a, v, s => e.setAttribute(a, s))
        }
      })
      const faltantes = [...new Set(entradas.map(e => e.texto))].filter(t => !cache.has(t))
      try {
        if (faltantes.length) setCargando(true)
        for (let i = 0; i < faltantes.length;) {
          const lote: string[] = []
          let longitud = 0
          while (i < faltantes.length && lote.length < 50 && longitud + faltantes[i].length <= 10000) {
            longitud += faltantes[i].length
            lote.push(faltantes[i++])
          }
          const respuesta = await api.post<{ textos: string[] }>('/traduccion', { textos: lote, idiomaDestino: 'EN-US' })
          if (!activo) return
          if (respuesta.textos.length !== lote.length) throw new Error('Respuesta inválida')
          lote.forEach((t, j) => { cache.set(t, respuesta.textos[j]) })
          while (cache.size > 2000) cache.delete(cache.keys().next().value!)
        }
        if (!activo) return
        setError(false)
        observer.disconnect()
        entradas.forEach(e => {
          const traducido = cache.get(e.texto)
          const actual = e.atributo ? (e.nodo as Element).getAttribute(e.atributo) : e.nodo.nodeValue
          if (!traducido || actual !== e.texto) return
          const mapa = originales.get(e.nodo) ?? new Map()
          mapa.set(e.atributo, { original: e.texto, aplicado: traducido })
          originales.set(e.nodo, mapa)
          e.poner(traducido)
          restaurar.add(() => {
            const valor = e.atributo ? (e.nodo as Element).getAttribute(e.atributo) : e.nodo.nodeValue
            if (valor === traducido) e.poner(e.texto)
          })
        })
      } catch { if (activo) setError(true) }
      finally {
        ocupado = false
        if (activo) {
          setCargando(false)
          if (pendiente) { pendiente = false; timer = setTimeout(() => { void traducir() }, 150) }
          observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'title', 'alt'] })
        }
      }
    }
    const observer = new MutationObserver(records => { if (records.every(r => (r.target instanceof Element ? r.target : r.target.parentElement)?.closest("[data-idioma-control]"))) return; clearTimeout(timer); timer = setTimeout(() => { void traducir() }, 150) })
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'title', 'alt'] })
    void traducir()
    return () => {
      activo = false
      clearTimeout(timer)
      observer.disconnect()
      restaurar.forEach(f => f())
      setCargando(false)
    }
  }, [idioma])
  return <Contexto.Provider value={{ idioma, cambiar: () => setIdioma(v => v === 'es' ? 'en' : 'es'), cargando, error }}>{children}</Contexto.Provider>
}


