import Volver from '../ui/Volver'
import { Link } from 'react-router'
import LogoBiin from '../ui/LogoBiin'

export default function NoEncontradoPage() {
  return (
    <section className="pagina pagina--angosta" aria-labelledby="no-encontrado-titulo">
      <div className="plan-tarjeta" style={{ textAlign: 'center', display: 'grid', gap: '12px', padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <LogoBiin tamaño="compacto" />
        </div>
        <p style={{ margin: 0, fontWeight: 700, color: 'var(--color-secundario-texto)', fontSize: '0.9rem' }}>
          Error 404
        </p>
        <h1 id="no-encontrado-titulo" style={{ margin: 0 }}>Página no encontrada</h1>
        <p style={{ margin: 0, color: 'var(--color-texto-suave)' }}>
          El enlace que abriste no existe o cambió de dirección en BIIN Yucatán.
        </p>
        <nav
          aria-label="Opciones para continuar"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center', marginTop: '8px' }}
        >
          <Volver to="/" nombre="Volver al inicio" />
          <Link className="boton boton--secundario" to="/rutas" style={{ textDecoration: 'none' }}>
            Ver rutas
          </Link>
          <Link className="boton boton--secundario" to="/explorar" style={{ textDecoration: 'none' }}>
            Explorar Yucatán
          </Link>
        </nav>
      </div>
    </section>
  )
}
