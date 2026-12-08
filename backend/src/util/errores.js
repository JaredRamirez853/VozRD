// Error con código HTTP. `extra` se agrega al JSON de la respuesta.
export class ErrorApi extends Error {
  constructor(status, mensaje, extra = {}) {
    super(mensaje);
    this.status = status;
    this.extra = extra;
  }
}

// Express 4 no captura los errores de funciones async: esto se los pasa al manejador.
export const asincrono = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Va al final de app.js, después de todas las rutas.
export function manejarErrores(err, _req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof ErrorApi) {
    return res.status(err.status).json({ error: err.message, ...err.extra });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "El cuerpo de la petición no es un JSON válido" });
  }
  console.error(err);
  res.status(500).json({ error: "Error interno del servidor" });
}
