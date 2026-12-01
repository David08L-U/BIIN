import { useState, type FormEvent } from 'react'
import { useAuth } from '../../auth/useAuth'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import { adminApi } from '../api'

/** Diagnóstico SMTP y prueba de envío de correo para administradores (RF01, RNF08). */
export default function AdminCorreoPanel() {
  const { usuario } = useAuth()
  const consulta = useConsultaApi('admin-correo-estado', signal => adminApi.correo.estado(signal))
  const estado = consulta.datos
  const [correoDestino, setCorreoDestino] = useState(usuario?.correo ?? '')
  const [enviando, setEnviando] = useState(false)
  const [mensajePrueba, setMensajePrueba] = useState<string | null>(null)
  const [errorPrueba, setErrorPrueba] = useState<string | null>(null)

  async function enviarPrueba(e: FormEvent) {
    e.preventDefault()
    if (enviando) return
    const limpio = correoDestino.trim()
    if (!limpio) {
      setErrorPrueba('Escribe un correo de destino para la prueba.')
      return
    }
    setEnviando(true)
    setErrorPrueba(null)
    setMensajePrueba(null)
    try {
      const res = await adminApi.correo.probar(limpio)
      setMensajePrueba(
        `Correo de prueba enviado a ${res.correoDestino} mediante ${res.servidor}:${res.puerto}.`,
      )
    } catch (err) {
      setErrorPrueba(err instanceof Error ? err.message : 'No se pudo enviar el correo de prueba.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="admin-grid">
      <section className="admin-card" aria-labelledby="admin-correo-estado-titulo">
        <div className="admin-item-head">
          <h2 id="admin-correo-estado-titulo">Diagnóstico de correo SMTP</h2>
          <button type="button" className="admin-btn" onClick={consulta.reintentar} disabled={consulta.cargando}>
            {consulta.cargando ? 'Consultando…' : 'Actualizar'}
          </button>
        </div>

        {consulta.error && <p className="admin-error" role="alert">{consulta.error}</p>}
        {consulta.cargando && !estado && <p role="status">Consultando configuración SMTP…</p>}

        {estado && (
          <>
            <div className="admin-kpis">
              <div className="admin-kpi">
                <strong>{estado.configurado ? 'Configurado' : 'Sin configurar'}</strong>
                <span>Estado SMTP</span>
              </div>
              <div className="admin-kpi">
                <strong>{estado.configuracionValida ? 'Válida' : 'Incompleta'}</strong>
                <span>Validación</span>
              </div>
              <div className="admin-kpi">
                <strong>{estado.modo}</strong>
                <span>Modo activo</span>
              </div>
              <div className="admin-kpi">
                <strong>{estado.servidor ? `${estado.servidor}:${estado.puerto}` : '—'}</strong>
                <span>Servidor</span>
              </div>
            </div>

            <p>
              <strong>Remitente:</strong> {estado.remitente ?? 'Sin configurar'} ·{' '}
              <strong>SSL/TLS:</strong> {estado.usarSsl ? 'Activado' : 'Desactivado'} ·{' '}
              <strong>Timeout:</strong> {estado.timeoutSegundos} s
            </p>

            {!estado.configurado && (
              <p className="admin-error" role="status">
                El servicio SMTP aún no está configurado en el servidor. El registro con código al correo y la recuperación de contraseña requieren definir las variables <code>Correo__*</code> en el backend.
              </p>
            )}
          </>
        )}
      </section>

      <section className="admin-card" aria-labelledby="admin-correo-prueba-titulo">
        <h2 id="admin-correo-prueba-titulo">Enviar correo de prueba</h2>
        <p>Verifica la conectividad real del servidor SMTP enviando un mensaje de diagnóstico.</p>
        <form className="admin-form" onSubmit={e => void enviarPrueba(e)} noValidate>
          <label>
            Correo de destino
            <input
              type="email"
              required
              value={correoDestino}
              onChange={e => setCorreoDestino(e.target.value)}
              disabled={enviando || !estado?.configurado}
            />
          </label>
          <div className="admin-actions">
            <button
              type="submit"
              className="admin-btn admin-btn--primario"
              disabled={enviando || !estado?.configurado}
            >
              {enviando ? 'Enviando…' : 'Enviar correo de prueba'}
            </button>
          </div>
          {mensajePrueba && <p role="status">{mensajePrueba}</p>}
          {errorPrueba && <p className="admin-error" role="alert">{errorPrueba}</p>}
        </form>
      </section>
    </div>
  )
}
