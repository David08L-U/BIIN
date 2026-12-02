import { Link, type To } from 'react-router'
import '../../styles/volver.css'

type Props = { nombre: string } & ({ to: To } | { onClick: () => void; disabled?: boolean })

export default function Volver({ nombre, ...accion }: Props) {
  const flecha = <svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5m7-7-7 7 7 7" /></svg>
  return 'to' in accion
    ? <Link className="biin-volver" to={accion.to} aria-label={nombre}>{flecha}</Link>
    : <button type="button" className="biin-volver" aria-label={nombre} {...accion}>{flecha}</button>
}
