import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export const CARPETA_FOTOS = fileURLToPath(new URL("../../uploads/", import.meta.url));

// Guarda una foto y devuelve su URL.
// Provisional: usa el disco, que en el servidor publicado se borra al reiniciar. En VOZ-29 se
// cambia el contenido de esta función por el almacenamiento externo y la compresión; mientras
// siga recibiendo (contenido, extension) y devolviendo la URL, las rutas no cambian.
export async function guardarFoto(contenido, extension) {
  const nombre = `${randomUUID()}.${extension}`;
  await mkdir(CARPETA_FOTOS, { recursive: true });
  await writeFile(CARPETA_FOTOS + nombre, contenido);
  return `/api/uploads/${nombre}`;
}
