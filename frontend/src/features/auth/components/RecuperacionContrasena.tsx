import { useState, type FormEvent } from 'react'
import Boton from '../../../components/ui/Boton'
import Campo from '../../../components/ui/Campo'
import { authApi } from '../api'

interface Props {
  correoInicial?: string
  onVolver: (mensajeExito?: string) => void
}

/**
 * Flujo real en 3 pasos de recuperación de contraseña (RF01 / CU-01):
 * 1) POST /api/auth/recuperar-contrasena (solicita código)
 * 2) POST /api/auth/recuperar-contrasena/verificar-codigo (valida código de 6 dígitos)
 * 3) POST /api/auth/recuperar-contrasena/confirmar (doble campo de nueva contraseña)
 */
export default function RecuperacionContrasena({ correoInicial = '', onVolver }: Props) {
  const [paso, setPaso] = useState<'solicitar' | 'verificar' | 'contrasena'>('solicitar')
  const [correo, setCorreo] = useState(correoInicial)
  const [codigo, setCodigo] = useState('')
  const [contrasenaNueva, setContrasenaNueva] = useState('')
  const [confirmarContrasena, setConfirmarContrasena] = useState('')
  const [mostrarNueva, setMostrarNueva] = useState(false)
  const [mostrarConfirmar, setMostrarConfirmar] = useState(false)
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
      setCodigo('')
      setAviso(res.mensaje)
      setPaso('verificar')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo solicitar el código de recuperación.')
    } finally {
      setOcupado(false)
    }
  }

  async function verificarCodigo(e: FormEvent) {
    e.preventDefault()
    if (ocupado) return
    setError(null)
    const codigoLimpio = codigo.trim()
    if (!/^\d{6}$/.test(codigoLimpio)) {
      setError('Escribe el código de 6 dígitos que recibiste en tu correo.')
      return
    }
    setOcupado(true)
    try {
      await authApi.verificarCodigoRecuperacion({
        correo: correo.trim(),
        codigo: codigoLimpio,
      })
      setCodigo(codigoLimpio)
      setAviso('Código verificado. Ahora escribe y confirma tu nueva contraseña.')
      setPaso('contrasena')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'El código no es válido o venció.')
    } finally {
      setOcupado(false)
    }
  }

  async function confirmar(e: FormEvent) {
    e.preventDefault()
    if (ocupado) return
    setError(null)
    if (contrasenaNueva.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (contrasenaNueva !== confirmarContrasena) {
      setError('Las contraseñas no coinciden. Verifica que ambas sean iguales.')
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

      {paso === 'solicitar' && (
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
      )}

      {paso === 'verificar' && (
        <form onSubmit={verificarCodigo} noValidate aria-busy={ocupado}>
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
          {error && <p className="mensaje-error" role="alert">{error}</p>}
          <Boton type="submit" disabled={ocupado}>
            {ocupado ? 'Verificando código…' : 'Verificar código'}
          </Boton>
          <p className="auth-cambiar">
            <button
              type="button"
              className="auth-enlace"
              disabled={ocupado}
              onClick={() => {
                setError(null)
                setAviso(null)
                setPaso('solicitar')
              }}
            >
              Cambiar correo o pedir otro código
            </button>
          </p>
        </form>
      )}

      {paso === 'contrasena' && (
        <form onSubmit={confirmar} noValidate aria-busy={ocupado}>
          <Campo
            etiqueta="Nueva contraseña"
            icono="lock"
            name="contrasenaNueva"
            type={mostrarNueva ? 'text' : 'password'}
            autoComplete="new-password"
            required
            minLength={8}
            ayuda="Mínimo 8 caracteres."
            disabled={ocupado}
            value={contrasenaNueva}
            onChange={e => setContrasenaNueva(e.target.value)}
            accion={{
              etiqueta: mostrarNueva ? 'Ocultar nueva contraseña' : 'Mostrar nueva contraseña',
              activa: mostrarNueva,
              alActivar: () => setMostrarNueva(actual => !actual),
              icono: mostrarNueva ? 'visibility_off' : 'visibility',
            }}
          />
          <Campo
            etiqueta="Confirmar nueva contraseña"
            icono="lock"
            name="confirmarContrasenaNueva"
            type={mostrarConfirmar ? 'text' : 'password'}
            autoComplete="new-password"
            required
            minLength={8}
            disabled={ocupado}
            value={confirmarContrasena}
            onChange={e => setConfirmarContrasena(e.target.value)}
            accion={{
              etiqueta: mostrarConfirmar ? 'Ocultar confirmación de contraseña' : 'Mostrar confirmación de contraseña',
              activa: mostrarConfirmar,
              alActivar: () => setMostrarConfirmar(actual => !actual),
              icono: mostrarConfirmar ? 'visibility_off' : 'visibility',
            }}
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
