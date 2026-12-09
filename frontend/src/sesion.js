// Guarda y lee la sesión (token y rol) en el navegador.
// Con "Recordarme" va a localStorage (persiste); sin él, a sessionStorage (hasta cerrar la pestaña).
const CLAVE = "vozrd_sesion";

export function guardarSesion({ token, rol }, recordar = true) {
  try {
    cerrarSesion();
    (recordar ? localStorage : sessionStorage).setItem(CLAVE, JSON.stringify({ token, rol }));
  } catch { /* sin almacenamiento */ }
}

export function leerSesion() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) ?? sessionStorage.getItem(CLAVE));
  } catch { return null; }
}

export function cerrarSesion() {
  try { localStorage.removeItem(CLAVE); sessionStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
}
