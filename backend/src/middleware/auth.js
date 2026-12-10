import jwt from "jsonwebtoken";
import { asincrono, ErrorApi } from "../util/errores.js";
import { consultar } from "../util/bd.js";

const ROLES = ["ciudadano", "institucion", "administrador"];
const DURACION_SESION = "8h";

function secreto() {
  if (!process.env.JWT_SECRET) throw new ErrorApi(503, "Falta configurar JWT_SECRET");
  return process.env.JWT_SECRET;
}

// El token lleva { id, rol, institucionId } y se firma con JWT_SECRET.
export function firmarSesion({ id, rol, institucionId = null }) {
  return jwt.sign({ id, rol, institucionId }, secreto(), { expiresIn: DURACION_SESION });
}

// Devuelve la sesión leyendo el rol desde la base, así una cuenta desactivada pierde el acceso
// aunque su token no haya vencido.
async function leerSesion(req) {
  const [tipo, token] = (req.headers.authorization || "").split(" ");
  if (tipo !== "Bearer" || !token) return null;
  let datos;
  try {
    datos = jwt.verify(token, secreto(), { algorithms: ["HS256"] });
  } catch (err) {
    if (err instanceof ErrorApi) throw err;
    throw new ErrorApi(401, "La sesión no es válida o venció");
  }
  if (!ROLES.includes(datos.rol) || !Number.isInteger(datos.id)) {
    throw new ErrorApi(401, "La sesión no es válida o venció");
  }
  const [usuario] = await consultar(
    `SELECT u.id, u.activo, r.nombre AS rol, u.institucion_id AS "institucionId", i.activa AS "institucionActiva"
     FROM usuarios u JOIN roles r ON r.id = u.rol_id
     LEFT JOIN instituciones i ON i.id = u.institucion_id
     WHERE u.id = $1`,
    [datos.id]
  );
  if (!usuario) throw new ErrorApi(401, "La sesión no es válida o venció");
  if (!usuario.activo || (usuario.institucionId && !usuario.institucionActiva)) {
    throw new ErrorApi(401, "Tu cuenta está desactivada");
  }
  return { id: usuario.id, rol: usuario.rol, institucionId: usuario.institucionId };
}

// Para rutas públicas que también aceptan usuarios con sesión: req.usuario puede ser null.
export const sesionOpcional = asincrono(async (req, _res, next) => {
  req.usuario = await leerSesion(req);
  next();
});

export const requiereSesion = asincrono(async (req, _res, next) => {
  req.usuario = await leerSesion(req);
  if (!req.usuario) throw new ErrorApi(401, "Debes iniciar sesión");
  next();
});

// Uso: router.get("/", requiereRol("administrador"), ...)
export const requiereRol = (...roles) => [
  requiereSesion,
  (req, _res, next) => {
    if (!roles.includes(req.usuario.rol)) throw new ErrorApi(403, "No tienes permiso para esta acción");
    next();
  },
];
