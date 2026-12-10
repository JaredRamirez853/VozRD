const PREFIJO = "vozrd:cache:";
const PREFIJO_USUARIO = `${PREFIJO}usuario:`;

export function guardarCache(clave, datos) {
  try {
    localStorage.setItem(PREFIJO + clave, JSON.stringify({ datos, guardadoEn: new Date().toISOString() }));
  } catch {
    // Si el almacenamiento está lleno, la app sigue funcionando con conexión.
  }
}

export function leerCache(clave) {
  try {
    return JSON.parse(localStorage.getItem(PREFIJO + clave)) ?? null;
  } catch {
    return null;
  }
}

// Al cerrar sesión se borra lo que era de la cuenta, porque el teléfono puede ser compartido.
export function limpiarCacheDeUsuario() {
  try {
    for (const clave of Object.keys(localStorage)) {
      if (clave.startsWith(PREFIJO_USUARIO)) localStorage.removeItem(clave);
    }
  } catch {
    // Sin almacenamiento no queda nada que limpiar.
  }
}
