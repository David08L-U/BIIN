const CLAVE_TOKEN = 'biin.token'

const mensajesHttp: Record<number, string> = {
  400: 'Revisa los datos enviados e inténtalo de nuevo.',
  401: 'No se pudo autenticar la solicitud. Revisa tus datos o vuelve a iniciar sesión.',
  403: 'Tu cuenta no tiene permiso para realizar esta acción.',
  404: 'No se encontró el recurso solicitado.',
  429: 'Hiciste demasiadas solicitudes. Espera un momento antes de reintentar.',
  502: 'La aplicación no pudo comunicarse con la API. Inténtalo en unos instantes.',
  503: 'El servicio no está disponible en este momento. Inténtalo más tarde.',
}

/** Error de la API con el mensaje de ProblemDetails listo para mostrar. */
export class ApiError extends Error {
  readonly estado: number

  constructor(estado: number, mensaje: string) {
    super(mensaje)
    this.estado = estado
  }
}

export const tokenAlmacenado = {
  leer: (): string | null => {
    try {
      return localStorage.getItem(CLAVE_TOKEN)
    } catch {
      return null
    }
  },
  guardar: (token: string) => {
    try {
      localStorage.setItem(CLAVE_TOKEN, token)
    } catch {
      // Sin almacenamiento disponible: la sesión dura solo esta pestaña
    }
  },
  borrar: () => {
    try {
      localStorage.removeItem(CLAVE_TOKEN)
    } catch {
      // Nada que borrar
    }
  },
}

async function solicitar<T>(metodo: string, ruta: string, cuerpo?: unknown, signal?: AbortSignal): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const token = tokenAlmacenado.leer()
  if (token) headers.Authorization = `Bearer ${token}`
  const esFormData = typeof FormData !== 'undefined' && cuerpo instanceof FormData
  if (cuerpo !== undefined && !esFormData) headers['Content-Type'] = 'application/json'

  let respuesta: Response
  try {
    respuesta = await fetch(`/api${ruta}`, {
      method: metodo,
      headers,
      body: cuerpo === undefined ? undefined : esFormData ? cuerpo : JSON.stringify(cuerpo),
      signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0, 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.')
  }

  if (respuesta.status === 204) {
    // Drena/cierra el stream HTTP/2 para evitar net::ERR_ABORTED al desmontar tras DELETE
    await respuesta.text().catch(() => '')
    return undefined as T
  }

  const datos = await respuesta.json().catch(() => null)
  if (!respuesta.ok) {
    const mensaje =
      datos?.detail ??
      (datos?.errors ? Object.values(datos.errors as Record<string, string[]>).flat().join(' ') : null) ??
      mensajesHttp[respuesta.status] ??
      datos?.title ??
      (respuesta.status >= 500 ? 'El servidor no pudo completar la solicitud. Inténtalo más tarde.' : 'No se pudo completar la solicitud.')
    throw new ApiError(respuesta.status, mensaje)
  }
  if (datos === null) throw new ApiError(502, 'El servidor no devolvió una respuesta válida.')
  return datos as T
}

export const api = {
  get: <T>(ruta: string, signal?: AbortSignal) => solicitar<T>('GET', ruta, undefined, signal),
  post: <T>(ruta: string, cuerpo?: unknown) => solicitar<T>('POST', ruta, cuerpo),
  postForm: <T>(ruta: string, formData: FormData) => solicitar<T>('POST', ruta, formData),
  put: <T>(ruta: string, cuerpo?: unknown) => solicitar<T>('PUT', ruta, cuerpo),
  putForm: <T>(ruta: string, formData: FormData) => solicitar<T>('PUT', ruta, formData),
  patch: <T>(ruta: string, cuerpo?: unknown) => solicitar<T>('PATCH', ruta, cuerpo),
  delete: <T>(ruta: string, cuerpo?: unknown) => solicitar<T>('DELETE', ruta, cuerpo),
}
