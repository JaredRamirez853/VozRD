const CLAVE_SESION = "vozrd:sesion";
const CLAVE_DISPOSITIVO = "vozrd:dispositivo";

export function leerSesion() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_SESION)) ?? null;
  } catch {
    return null;
  }
}

export function guardarSesion(sesion) {
  try {
    localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
  } catch {
    // Sin almacenamiento disponible la sesión dura solo mientras la pestaña siga abierta.
  }
}

export function borrarSesion() {
  try {
    localStorage.removeItem(CLAVE_SESION);
  } catch {
    // Nada que borrar si el almacenamiento no está disponible.
  }
}

// El límite de reportes sin cuenta se cuenta por dispositivo, así que el identificador persiste.
export function idDispositivo() {
  try {
    let id = localStorage.getItem(CLAVE_DISPOSITIVO);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(CLAVE_DISPOSITIVO, id);
    }
    return id;
  } catch {
    return `temporal-${Math.random().toString(36).slice(2)}`;
  }
}

export class ErrorDeApi extends Error {
  constructor(status, cuerpo) {
    super(cuerpo?.error ?? "No pudimos completar la acción. Inténtalo de nuevo.");
    this.status = status;
    this.cuerpo = cuerpo ?? {};
    this.campos = cuerpo?.campos ?? {};
    this.sinConexion = status === 0;
  }
}

let alVencer = () => {};
export const alVencerSesion = (fn) => {
  alVencer = fn;
};

async function pedir(ruta, { metodo = "GET", cuerpo, formulario, sinSesion = false } = {}) {
  const sesion = sinSesion ? null : leerSesion();
  const cabeceras = {};
  if (sesion?.token) cabeceras.Authorization = `Bearer ${sesion.token}`;
  const init = { method: metodo, headers: cabeceras };
  if (formulario) {
    init.body = formulario;
  } else if (cuerpo !== undefined) {
    cabeceras["Content-Type"] = "application/json";
    init.body = JSON.stringify(cuerpo);
  }

  let respuesta;
  try {
    respuesta = await fetch(`/api${ruta}`, init);
  } catch {
    throw new ErrorDeApi(0, { error: "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo." });
  }

  if (respuesta.ok) return respuesta;

  const datos = await respuesta.json().catch(() => null);
  // Un 401 con sesión guardada significa que venció o la cuenta se desactivó.
  if (respuesta.status === 401 && sesion?.token) {
    borrarSesion();
    alVencer();
  }
  throw new ErrorDeApi(respuesta.status, datos);
}

async function json(ruta, opciones) {
  const respuesta = await pedir(ruta, opciones);
  return respuesta.status === 204 ? null : respuesta.json();
}

export const api = {
  get: (ruta, opciones) => json(ruta, opciones),
  post: (ruta, cuerpo, opciones) => json(ruta, { ...opciones, metodo: "POST", cuerpo: cuerpo ?? {} }),
  patch: (ruta, cuerpo, opciones) => json(ruta, { ...opciones, metodo: "PATCH", cuerpo: cuerpo ?? {} }),
  enviar: (ruta, metodo, formulario) => json(ruta, { metodo, formulario }),
  async descargar(ruta) {
    const respuesta = await pedir(ruta);
    const disposicion = respuesta.headers.get("Content-Disposition") ?? "";
    const nombre = /filename="([^"]+)"/.exec(disposicion)?.[1] ?? "descarga.csv";
    return { blob: await respuesta.blob(), nombre };
  },
};

// Arma la cadena de consulta sin los filtros vacíos.
export function consulta(filtros) {
  const params = new URLSearchParams();
  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor !== undefined && valor !== null && valor !== "") params.set(clave, valor);
  }
  const texto = params.toString();
  return texto ? `?${texto}` : "";
}

export function armarFormularioReporte(reporte) {
  const formulario = new FormData();
  for (const campo of ["categoriaId", "descripcion", "latitud", "longitud", "sector", "correo", "clienteId"]) {
    const valor = reporte[campo];
    if (valor !== undefined && valor !== null && valor !== "") formulario.append(campo, String(valor));
  }
  formulario.append("dispositivoId", idDispositivo());
  for (const foto of reporte.fotos) formulario.append("fotos", foto, foto.name);
  return formulario;
}

// Si la sesión guardada venció, el reporte se envía como anónimo en vez de perderse.
export async function enviarReporte(reporte) {
  try {
    return await api.enviar("/reportes", "POST", armarFormularioReporte(reporte));
  } catch (error) {
    if (error.status !== 401) throw error;
    return api.enviar("/reportes", "POST", armarFormularioReporte(reporte));
  }
}
