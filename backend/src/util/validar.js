import { ErrorApi } from "./errores.js";

const MAX_ID = 2147483647; // máximo de una columna INT en PostgreSQL

export const esId = (valor) => Number.isInteger(valor) && valor > 0 && valor <= MAX_ID;

export const esCorreo = (valor) =>
  typeof valor === "string" && valor.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);

export const texto = (valor) => (typeof valor === "string" ? valor.trim() : "");

export function idDeRuta(valor) {
  const id = Number(valor);
  if (!esId(id)) throw new ErrorApi(400, "El identificador no es válido");
  return id;
}

// `campos` es { nombreDelCampo: "qué corregir" }, para que el frontend marque cada uno.
export function exigirSinErrores(campos) {
  if (Object.keys(campos).length) throw new ErrorApi(400, "Hay campos por corregir", { campos });
}
