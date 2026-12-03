let cierreVoluntario = false

/** Indica que la sesión se cerró manualmente para no arrastrar la ruta anterior al siguiente inicio de sesión. */
export function marcarCierreSesion() {
  cierreVoluntario = true
}

export function limpiarCierreSesion() {
  cierreVoluntario = false
}

export function hayCierreSesionReciente(): boolean {
  return cierreVoluntario
}
