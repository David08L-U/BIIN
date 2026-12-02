import { Link } from 'react-router'

export default function ModosPlan({ recomendado, personalizado, modo, disabled = false }: {
  recomendado: string
  personalizado: string
  modo: string
  disabled?: boolean
}) {
  return <div className="plan-modos" role="group" aria-label="Modo de planificación">
    {disabled ? <>
      <span aria-disabled="true">Recomendado</span>
      <span aria-disabled="true">Personalizado</span>
    </> : <>
      <Link aria-current={modo === 'recomendado' ? 'page' : undefined} to={recomendado}>Recomendado</Link>
      <Link aria-current={modo === 'personalizado' ? 'page' : undefined} to={personalizado}>Personalizado</Link>
    </>}
  </div>
}
