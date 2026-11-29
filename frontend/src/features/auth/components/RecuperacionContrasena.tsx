import { useState, type FormEvent } from 'react'
import Boton from '../../../components/ui/Boton'
import Campo from '../../../components/ui/Campo'
import { authApi } from '../api'

interface Props {
  correoInicial?: string
  onVolver: (mensajeExito?: string) => void
}

/**
 * Flujo real en 2 pasos de recuperación de contraseña (RF01 / CU-01):
 * 1) POST /api/auth/recuperar-contrasena
 * 2) POST /api/auth/recuperar-contrasena/confirmar
 */
export default function RecuperacionContrasena({ correoInicial = '', onVolver }: Props) {
  const [paso, setPaso] = useState<'solicitar' | 'confirmar'>('solicitar')
  const [correo, setCorreo] = useState(correoInicial)
  const [codigo, setCodigo] = useState('')
  const [contrasenaNueva, setContrasenaNueva] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  async function solicitarCodigo(e: FormEvent) {
    e.preventDefault()
    if (ocupado) return
    const correoLimpio = correo.trim()
    setError(null)
    setAviso(null)
    if (!correoLimpio || !correoLimpio.includes('@')) {
      setError('Escribe un correo electrónico válido.')
      return
    }
    setOcupado(true)
    try {
      const res = await authApi.solicitarRecuperacion({ correo: correoLimpio })
      setCorreo(correoLimpio)
      setAviso(res.mensaje)
      setPaso('confirmar')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo solicitar el código de recuperación.')
    } finally {
      setOcupado(false)
    }
  }

  async function confirmar(e: FormEvent) {
    e.preventDefault()
    if (ocupado) return
    setError(null)
    if (!/^\d{6}$/.test(codigo.trim())) {
      setError('Escribe el código de 6 dígitos que recibiste en tu correo.')
      return
    }
    if (contrasenaNueva.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.')
      return
    }
    setOcupado(true)
    try {
      await authApi.confirmarRecuperacion({
        correo: correo.trim(),
        codigo: codigo.trim(),
        contrasenaNueva,
      })
      onVolver('Tu contraseña se actualizó correctamente. Inicia sesión con tu nueva clave.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo restablecer la contraseña.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <section aria-labelledby="recuperar-titulo">
      <h2 id="recuperar-titulo">Recuperar contraseña</h2>
      {aviso && <p className="auth-aviso" role="status">{aviso}</p>}

      {paso === 'solicitar' ? (
        <form onSubmit={solicitarCodigo} noValidate aria-busy={ocupado}>
          <Campo
            etiqueta="Correo de tu cuenta"
            icono="mail"
            name="correoRecuperacion"
            type="email"
            autoComplete="email"
            required
            disabled={ocupado}
            value={correo}
            onChange={e => setCorreo(e.target.value)}
          />
          {error && <p className="mensaje-error" role="alert">{error}</p>}
          <Boton type="submit" disabled={ocupado}>
            {ocupado ? 'Enviando código…' : 'Enviar código de recuperación'}
          </Boton>
        </form>
      ) : (
        <form onSubmit={confirmar} noValidate aria-busy={ocupado}>
          <Campo
            etiqueta="Código de 6 dígitos"
            icono="pin"
            name="codigoRecuperacion"
            inputMode="numeric"
            maxLength={6}
            required
            disabled={ocupado}
            value={codigo}
            onChange={e => setCodigo(e.target.value)}
          />
          <Campo
            etiqueta="Nueva contraseña"
            icono="lock"
            name="contrasenaNueva"
            type="password"
            autoComplete="new-password"
            required
            disabled={ocupado}
            value={contrasenaNueva}
            onChange={e => setContrasenaNueva(e.target.value)}
          />
          {error && <p className="mensaje-error" role="alert">{error}</p>}
          <Boton type="submit" disabled={ocupado}>
            {ocupado ? 'Actualizando…' : 'Guardar nueva contraseña'}
          </Boton>
        </form>
      )}

      <p className="auth-cambiar">
        <button type="button" className="auth-enlace" onClick={() => onVolver()}>
          Volver a iniciar sesión
        </button>
      </p>
    </section>
  )
}
