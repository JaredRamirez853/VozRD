import jwt from "jsonwebtoken";
import { ErrorApi } from "../util/errores.js";

const ROLES = ["ciudadano", "institucion", "administrador"];

// El token de sesión lleva { id, rol, institucionId } y se firma con JWT_SECRET.
function leerSesion(req) {
  const [tipo, token] = (req.headers.authorization || "").split(" ");
  if (tipo !== "Bearer" || !token) return null;
  if (!process.env.JWT_SECRET) throw new ErrorApi(503, "Falta configurar JWT_SECRET");
  let datos;
  try {
    datos = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    throw new ErrorApi(401, "La sesión no es válida o venció");
  }
  if (!ROLES.includes(datos.rol)) throw new ErrorApi(401, "La sesión no es válida o venció");
  return { id: datos.id, rol: datos.rol, institucionId: datos.institucionId ?? null };
}

// Para rutas públicas que también aceptan usuarios con sesión: req.usuario puede ser null.
export function sesionOpcional(req, _res, next) {
  req.usuario = leerSesion(req);
  next();
}

export function requiereSesion(req, _res, next) {
  req.usuario = leerSesion(req);
  if (!req.usuario) throw new ErrorApi(401, "Debes iniciar sesión");
  next();
}

// Uso: router.get("/", requiereRol("administrador"), ...)
export const requiereRol = (...roles) => [
  requiereSesion,
  (req, _res, next) => {
    if (!roles.includes(req.usuario.rol)) throw new ErrorApi(403, "No tienes permiso para esta acción");
    next();
  },
];
