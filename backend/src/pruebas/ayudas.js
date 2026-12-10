import assert from "node:assert/strict";

export const JPG = Buffer.from("ffd8ffe000104a464946", "hex");

// Cada reporte de prueba cae en un punto distinto (a más de 1 km del anterior), dentro de la zona
// de prueba, para que no se confundan entre sí como posibles duplicados.
let contador = 0;
const siguientePunto = () => {
  contador += 1;
  return { latitud: 18.2 + contador * 0.01, longitud: -69.8 + contador * 0.005 };
};

export function formulario({ fotos = [JPG], ...cambios } = {}) {
  const datos = { categoriaId: 1, descripcion: "Bache grande en la calle", ...siguientePunto(), ...cambios };
  const f = new FormData();
  for (const [campo, valor] of Object.entries(datos)) if (valor !== undefined) f.append(campo, String(valor));
  for (const foto of fotos) f.append("fotos", new Blob([foto], { type: "image/jpeg" }), "foto.jpg");
  return f;
}

// Crea un reporte por la API y devuelve su respuesta. Sin token, es un reporte anónimo.
export async function crearReporte(api, cambios = {}, token) {
  const r = await api.pedir("POST", "/reportes", { token, cuerpo: formulario(cambios) });
  assert.ok([200, 201].includes(r.status), `No se creó el reporte: ${JSON.stringify(r.datos)}`);
  return r.datos;
}

export async function registrar(api, { nombre = "Luisa Gómez", correo, contrasena = "Clave1234!" }) {
  const r = await api.pedir("POST", "/auth/register", { cuerpo: { nombre, correo, contrasena } });
  assert.equal(r.status, 201, JSON.stringify(r.datos));
  return r.datos;
}

export async function iniciarSesion(api, correo, contrasena) {
  return api.pedir("POST", "/auth/login", { cuerpo: { correo, contrasena } });
}

// Cambia el estado como encargado y comprueba que se haya podido.
export async function cambiarEstado(api, id, cuerpo, token = api.tokens.institucionA) {
  const r = await api.pedir("PATCH", `/reportes/${id}/estado`, { token, cuerpo });
  assert.equal(r.status, 200, JSON.stringify(r.datos));
  return r.datos;
}
