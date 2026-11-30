interface GoogleTokenResponse {
  access_token?: string
  error?: string
  error_description?: string
}

interface GoogleErrorResponse {
  type?: string
  message?: string
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string
    scope: string
    callback: (response: GoogleTokenResponse) => void
    error_callback?: (error: GoogleErrorResponse) => void
  }) => GoogleTokenClient
}

interface WindowConGoogle extends Window {
  google?: {
    accounts?: {
      oauth2?: GoogleAccountsOAuth2
    }
  }
}

const SCRIPT_GOOGLE_GSI = 'https://accounts.google.com/gsi/client'

let promesaScript: Promise<void> | null = null

function obtenerOAuth2(): GoogleAccountsOAuth2 | undefined {
  return (window as WindowConGoogle).google?.accounts?.oauth2
}

function cargarScriptGoogle(): Promise<void> {
  if (obtenerOAuth2()) return Promise.resolve()
  if (promesaScript) return promesaScript

  promesaScript = new Promise<void>((resolve, reject) => {
    const existente = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_GOOGLE_GSI}"]`)
    if (existente) {
      existente.addEventListener('load', () => resolve(), { once: true })
      existente.addEventListener('error', () => {
        promesaScript = null
        reject(new Error('No se pudo cargar el servicio de Google. Revisa tu conexión.'))
      }, { once: true })
      return
    }

    const script = document.createElement('script')
    script.src = SCRIPT_GOOGLE_GSI
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      promesaScript = null
      reject(new Error('No se pudo cargar el servicio de Google. Revisa tu conexión.'))
    }
    document.head.appendChild(script)
  })

  return promesaScript
}

/**
 * Abre el selector oficial de cuentas de Google (Google Identity Services OAuth2)
 * y devuelve el access token para validarlo en el backend de BIIN.
 */
export async function solicitarTokenGoogle(clientId: string): Promise<string> {
  await cargarScriptGoogle()

  const oauth2 = obtenerOAuth2()
  if (!oauth2) {
    throw new Error('Google no estuvo disponible en el navegador. Inténtalo de nuevo.')
  }

  return new Promise<string>((resolve, reject) => {
    const cliente = oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: (respuesta) => {
        if (respuesta.error || !respuesta.access_token) {
          reject(new Error('No se completó el acceso con Google.'))
          return
        }
        resolve(respuesta.access_token)
      },
      error_callback: (err) => {
        if (err.type === 'popup_closed') {
          reject(new Error('Cerraste la ventana de Google antes de completar el acceso.'))
          return
        }
        if (err.type === 'popup_failed_to_open') {
          reject(new Error('El navegador bloqueó la ventana de Google. Permite las ventanas emergentes e intenta de nuevo.'))
          return
        }
        reject(new Error('No se pudo iniciar sesión con Google.'))
      },
    })

    cliente.requestAccessToken({ prompt: 'select_account' })
  })
}
