import multer from "multer";
import { ErrorApi } from "../util/errores.js";

const MAX_MB = 5;

// Mira los primeros bytes: el nombre y el tipo que manda el navegador se pueden falsificar.
function extensionReal(contenido) {
  if (contenido.subarray(0, 3).toString("hex") === "ffd8ff") return "jpg";
  if (contenido.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return "png";
  if (contenido.toString("latin1", 0, 4) === "RIFF" && contenido.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}

// Recibe hasta `maximo` fotos en `campo` y las deja en req.fotos como [{ contenido, extension }].
export function subirFotos(campo, maximo) {
  const recibir = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_MB * 1024 * 1024 },
  }).array(campo, maximo);

  const rechazar = (mensaje) => new ErrorApi(400, mensaje, { campos: { [campo]: mensaje } });

  return (req, res, next) =>
    recibir(req, res, (err) => {
      if (err?.code === "LIMIT_FILE_SIZE") return next(rechazar(`Cada foto puede pesar hasta ${MAX_MB} MB`));
      if (err?.code === "LIMIT_UNEXPECTED_FILE") {
        return next(rechazar(`Puedes enviar hasta ${maximo} foto(s), en el campo "${campo}"`));
      }
      if (err) return next(new ErrorApi(400, "No se pudo leer el formulario"));
      req.fotos = (req.files || []).map((f) => ({ contenido: f.buffer, extension: extensionReal(f.buffer) }));
      if (req.fotos.some((f) => !f.extension)) return next(rechazar("Solo se aceptan imágenes JPG, PNG o WebP"));
      next();
    });
}
