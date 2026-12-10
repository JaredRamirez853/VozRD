import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { requiereRol } from "../middleware/auth.js";
import { enviarCorreo } from "../servicios/correo.js";
import { asincrono, ErrorApi } from "../util/errores.js";
import { consultar, transaccion } from "../util/bd.js";
import { esCorreo, esId, exigirSinErrores, idDeRuta, texto } from "../util/validar.js";

// Instituciones, su cobertura y la cuenta del encargado (HU-03, VOZ-23).
const router = Router();
const soloAdmin = requiereRol("administrador");

// No es un hash de bcrypt, así que ninguna contraseña coincide hasta aceptar la invitación.
const SIN_CONTRASENA = "!";

const SQL_INSTITUCIONES = `
  SELECT i.id, i.nombre, i.correo, i.telefono, i.activa,
    EXISTS (SELECT 1 FROM alertas a WHERE a.abierta AND a.tipo = 'institucion_inactiva' AND a.institucion_id = i.id) AS "sinActividad",
    COALESCE((SELECT json_agg(json_build_object(
        'categoriaId', c.id, 'categoria', c.nombre, 'zonaId', z.id, 'zona', z.nombre) ORDER BY z.id, c.id)
      FROM cobertura co
      JOIN categorias c ON c.id = co.categoria_id
      JOIN zonas z ON z.id = co.zona_id
      WHERE co.institucion_id = i.id), '[]') AS cobertura
  FROM instituciones i`;

async function buscarInstitucion(cliente, id) {
  const { rows } = await cliente.query(`${SQL_INSTITUCIONES} WHERE i.id = $1`, [id]);
  return rows[0];
}

// Revisa el cuerpo. Al editar (parcial) solo se validan los campos que llegaron.
function leerDatos(cuerpo, { parcial }) {
  const campos = {};
  const datos = {};
  const llega = (campo) => !parcial || cuerpo[campo] !== undefined;

  if (llega("nombre")) {
    datos.nombre = texto(cuerpo.nombre);
    if (!datos.nombre) campos.nombre = "Escribe el nombre de la institución";
  }
  if (llega("correo")) {
    datos.correo = texto(cuerpo.correo).toLowerCase();
    if (!esCorreo(datos.correo)) campos.correo = "Escribe un correo válido";
  }
  if (cuerpo.telefono !== undefined) datos.telefono = texto(cuerpo.telefono) || null;
  for (const lista of ["categorias", "zonas"]) {
    if (!llega(lista)) continue;
    const ids = cuerpo[lista];
    if (Array.isArray(ids) && ids.length && ids.every(esId)) datos[lista] = [...new Set(ids)];
    else campos[lista] = `Elige al menos una de las ${lista === "zonas" ? "zonas" : "categorías"}`;
  }
  if (parcial && cuerpo.activa !== undefined) {
    if (typeof cuerpo.activa === "boolean") datos.activa = cuerpo.activa;
    else campos.activa = "Debe ser verdadero o falso";
  }
  if (cuerpo.principal !== undefined) {
    if (["nueva", "actual"].includes(cuerpo.principal)) datos.principal = cuerpo.principal;
    else campos.principal = 'Debe ser "nueva" o "actual"';
  }
  exigirSinErrores(campos);
  return datos;
}

// Guarda qué categorías atiende la institución en qué zonas. La base solo permite una
// institución por categoría y zona, así que si otra activa ya la cubre hay que elegir:
//   sin `principal`: se avisa del conflicto y no se guarda nada
//   "nueva":  esta institución reemplaza a la que estaba
//   "actual": se respeta la que estaba y esta se queda con el resto
async function guardarCobertura(cliente, institucionId, categorias, zonas, principal) {
  const { rows: ocupadas } = await cliente.query(
    `SELECT co.categoria_id AS "categoriaId", c.nombre AS categoria, co.zona_id AS "zonaId",
            z.nombre AS zona, i.id AS "institucionId", i.nombre AS institucion
     FROM cobertura co
     JOIN instituciones i ON i.id = co.institucion_id
     JOIN categorias c ON c.id = co.categoria_id
     JOIN zonas z ON z.id = co.zona_id
     WHERE co.categoria_id = ANY($1::int[]) AND co.zona_id = ANY($2::int[]) AND i.activa AND i.id <> $3`,
    [categorias, zonas, institucionId]
  );
  if (ocupadas.length && !principal) {
    throw new ErrorApi(409, "Ya hay una institución activa para esa categoría y zona. Confirma cuál será la principal.", {
      conflictos: ocupadas,
    });
  }

  const respetadas = principal === "actual" ? ocupadas : [];
  await cliente.query("DELETE FROM cobertura WHERE institucion_id = $1", [institucionId]);
  for (const categoriaId of categorias) {
    for (const zonaId of zonas) {
      if (respetadas.some((r) => r.categoriaId === categoriaId && r.zonaId === zonaId)) continue;
      await cliente.query(
        `INSERT INTO cobertura (institucion_id, categoria_id, zona_id) VALUES ($1, $2, $3)
         ON CONFLICT (categoria_id, zona_id) DO UPDATE SET institucion_id = EXCLUDED.institucion_id`,
        [institucionId, categoriaId, zonaId]
      );
    }
  }
}

// Convierte los errores de PostgreSQL en mensajes que entienda el administrador.
function traducirError(err) {
  if (err.constraint === "instituciones_nombre_uk") return new ErrorApi(409, "Ya existe una institución con ese nombre");
  if (err.constraint === "usuarios_correo_uk") return new ErrorApi(409, "Ese correo ya está en uso por otra cuenta");
  if (err.code === "23503") return new ErrorApi(400, "Alguna de las categorías o zonas no existe");
  return err;
}

function crearInvitacion(usuarioId) {
  if (!process.env.JWT_SECRET) throw new ErrorApi(503, "Falta configurar JWT_SECRET");
  const token = jwt.sign({ invitacionDe: usuarioId }, process.env.JWT_SECRET, { expiresIn: "7d" });
  const frontend = process.env.FRONTEND_URL || "http://localhost:5173";
  return `${frontend}/crear-contrasena?token=${token}`;
}

router.get("/", soloAdmin, asincrono(async (_req, res) => {
  res.json(await consultar(`${SQL_INSTITUCIONES} ORDER BY i.nombre`));
}));

router.post("/", soloAdmin, asincrono(async (req, res) => {
  const datos = leerDatos(req.body, { parcial: false });
  const creada = await transaccion(async (cliente) => {
    const { rows: [{ id }] } = await cliente.query(
      "INSERT INTO instituciones (nombre, correo, telefono) VALUES ($1, $2, $3) RETURNING id",
      [datos.nombre, datos.correo, datos.telefono ?? null]
    );
    await guardarCobertura(cliente, id, datos.categorias, datos.zonas, datos.principal);
    const { rows: [encargado] } = await cliente.query(
      `INSERT INTO usuarios (nombre, correo, contrasena_hash, rol_id, institucion_id)
       VALUES ($1, $2, $3, (SELECT id FROM roles WHERE nombre = 'institucion'), $4) RETURNING id`,
      [`Encargado de ${datos.nombre}`, datos.correo, SIN_CONTRASENA, id]
    );
    const enlaceInvitacion = crearInvitacion(encargado.id);
    return { ...(await buscarInstitucion(cliente, id)), enlaceInvitacion };
  }).catch((err) => { throw traducirError(err); });

  // El correo sale después de guardar: si falla, la institución ya existe y el enlace sigue en la respuesta.
  await enviarCorreo({
    para: creada.correo,
    asunto: "Te invitamos a atender reportes en VozRD",
    cuerpo:
      `Hola,\n\n${creada.nombre} ya está registrada en VozRD. Crea tu contraseña con este enlace, que dura 7 días y sirve una sola vez:\n` +
      `${creada.enlaceInvitacion}\n\nVozRD, reportes ciudadanos de República Dominicana`,
  });
  res.status(201).json(creada);
}));

// El encargado abre el enlace de la invitación y crea su contraseña. Solo sirve una vez.
router.post("/invitacion", asincrono(async (req, res) => {
  const contrasena = req.body.contrasena;
  if (typeof contrasena !== "string" || contrasena.length < 8) {
    exigirSinErrores({ contrasena: "Debe tener al menos 8 caracteres" });
  }
  let usuarioId;
  try {
    usuarioId = jwt.verify(req.body.token, process.env.JWT_SECRET, { algorithms: ["HS256"] }).invitacionDe;
  } catch {
    usuarioId = null;
  }
  if (!usuarioId) throw new ErrorApi(400, "La invitación no es válida o venció");
  const actualizados = await consultar(
    "UPDATE usuarios SET contrasena_hash = $1 WHERE id = $2 AND contrasena_hash = $3 RETURNING correo",
    [await bcrypt.hash(contrasena, 10), usuarioId, SIN_CONTRASENA]
  );
  if (!actualizados.length) throw new ErrorApi(409, "Esta invitación ya se usó");
  res.json({ correo: actualizados[0].correo });
}));

router.patch("/:id", soloAdmin, asincrono(async (req, res) => {
  const id = idDeRuta(req.params.id);
  const datos = leerDatos(req.body, { parcial: true });
  const editada = await transaccion(async (cliente) => {
    const { rows: [actual] } = await cliente.query("SELECT * FROM instituciones WHERE id = $1 FOR UPDATE", [id]);
    if (!actual) throw new ErrorApi(404, "No existe esa institución");
    const nueva = { ...actual, ...datos };
    await cliente.query(
      "UPDATE instituciones SET nombre = $1, correo = $2, telefono = $3, activa = $4 WHERE id = $5",
      [nueva.nombre, nueva.correo, nueva.telefono, nueva.activa, id]
    );
    // Al desactivarla sus usuarios tampoco pueden entrar; los reportes y el historial se conservan.
    if (datos.activa !== undefined) {
      await cliente.query("UPDATE usuarios SET activo = $1 WHERE institucion_id = $2", [datos.activa, id]);
    }
    if (datos.categorias || datos.zonas) {
      const { cobertura } = await buscarInstitucion(cliente, id);
      const categorias = datos.categorias ?? [...new Set(cobertura.map((c) => c.categoriaId))];
      const zonas = datos.zonas ?? [...new Set(cobertura.map((c) => c.zonaId))];
      if (!categorias.length || !zonas.length) {
        throw new ErrorApi(400, "Esta institución no tiene cobertura: envía categorías y zonas juntas");
      }
      await guardarCobertura(cliente, id, categorias, zonas, datos.principal);
    }
    return buscarInstitucion(cliente, id);
  }).catch((err) => { throw traducirError(err); });
  res.json(editada);
}));

export default router;
