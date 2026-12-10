const LIMITE_SIN_REDUCIR = 1.5 * 1024 * 1024;

// Las fotos de teléfono pesan varios megas y el servidor acepta hasta 5. Se reducen antes de subirlas.
// Si el navegador no puede, se manda la original y el servidor dirá si es demasiado grande.
export async function reducirFoto(archivo, { lado = 1600, calidad = 0.82 } = {}) {
  if (archivo.size <= LIMITE_SIN_REDUCIR) return archivo;
  try {
    const imagen = await createImageBitmap(archivo, { imageOrientation: "from-image" });
    const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(imagen.width * escala);
    lienzo.height = Math.round(imagen.height * escala);
    lienzo.getContext("2d").drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    imagen.close?.();
    const blob = await new Promise((ok) => lienzo.toBlob(ok, "image/jpeg", calidad));
    if (!blob || blob.size >= archivo.size) return archivo;
    return new File([blob], archivo.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return archivo;
  }
}
