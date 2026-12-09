// Guarda y lee la sesión (token y rol) en el navegador.
const CLAVE = "vozrd_sesion";

export function guardarSesion({ token, rol }) {
  try { localStorage.setItem(CLAVE, JSON.stringify({ token, rol })); } catch { /* sin almacenamiento */ }
}

export function leerSesion() {
  try { return JSON.parse(localStorage.getItem(CLAVE)); } catch { return null; }
}

export function cerrarSesion() {
  try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
}
