import { createHash, randomBytes } from "node:crypto";
import { Router } from "express";
import bcrypt from "bcryptjs";
import { firmarSesion, requiereSesion } from "../middleware/auth.js";
import { enviarCorreo } from "../servicios/correo.js";
import { urlFrontend } from "../servicios/notificaciones.js";
import { asincrono, ErrorApi } from "../util/errores.js";
import { consultar } from "../util/bd.js";
import { esCorreo, exigirSinErrores, texto } from "../util/validar.js";

// Registro, inicio de sesión y recuperación de contraseña (HU-01, HU-02).
const router = Router();

const MAX_INTENTOS = 5;
const BLOQUEO_MINUTOS = 15;
const RECUPERACION_MINUTOS = 30;
const MENSAJE_GENERICO = "Si el correo está registrado, te enviamos un enlace que dura 30 minutos.";

const hashDe = (token) => createHash("sha256").update(token).digest("hex");

// bcrypt solo lee los primeros 72 bytes, por eso se limita el largo.
function revisarContrasena(valor, campos) {
  if (typeof valor !== "string" || valor.length < 8) campos.contrasena = "Debe tener al menos 8 caracteres";
  else if (Buffer.byteLength(valor) > 72) campos.contrasena = "Debe tener como máximo 72 caracteres";
}

const SQL_PERFIL = `
  SELECT u.id, u.nombre, u.correo, r.nombre AS rol, u.institucion_id AS "institucionId",
         i.nombre AS institucion, u.recibir_avisos AS "recibirAvisos"
  FROM usuarios u JOIN roles r ON r.id = u.rol_id LEFT JOIN instituciones i ON i.id = u.institucion_id`;

router.post("/register", asincrono(async (req, res) => {
  const nombre = texto(req.body.nombre);
  const correo = texto(req.body.correo).toLowerCase();
  const campos = {};
  if (nombre.length < 2 || nombre.length > 100) campos.nombre = "Escribe tu nombre (entre 2 y 100 caracteres)";
  if (!esCorreo(correo)) campos.correo = "Escribe un correo válido";
  revisarContrasena(req.body.contrasena, campos);
  exigirSinErrores(campos);

  let usuario;
  try {
    const filas = await consultar(
      `INSERT INTO usuarios (nombre, correo, contrasena_hash, rol_id, ultimo_acceso)
       SELECT $1, $2, $3, id, now() FROM roles WHERE nombre = 'ciudadano' RETURNING id`,
      [nombre, correo, await bcrypt.hash(req.body.contrasena, 10)]
    );
    usuario = filas[0];
  } catch (err) {
    if (err.constraint === "usuarios_correo_uk") {
      throw new ErrorApi(409, "Ese correo ya está en uso", { campos: { correo: "Ese correo ya está en uso. Inicia sesión o usa otro." } });
    }
    throw err;
  }

  await enviarCorreo({
    para: correo,
    asunto: "Tu cuenta de VozRD está lista",
    cuerpo: `Hola ${nombre},\n\nTu cuenta se creó con este correo. Desde ahora tus reportes quedan guardados en un solo lugar.\n\nEntra aquí: ${urlFrontend()}/mis-reportes\n\nVozRD, reportes ciudadanos de República Dominicana`,
  });
  res.status(201).json({ id: usuario.id, nombre, rol: "ciudadano", token: firmarSesion({ id: usuario.id, rol: "ciudadano" }) });
}));

router.post("/login", asincrono(async (req, res) => {
  const correo = texto(req.body.correo).toLowerCase();
  const contrasena = typeof req.body.contrasena === "string" ? req.body.contrasena : "";
  const incorrecto = new ErrorApi(401, "Correo o contraseña incorrectos");

  const [usuario] = await consultar(
    `SELECT u.id, u.contrasena_hash, u.activo, u.intentos_fallidos, u.bloqueado_hasta,
            r.nombre AS rol, u.institucion_id AS "institucionId", i.activa AS "institucionActiva"
     FROM usuarios u JOIN roles r ON r.id = u.rol_id LEFT JOIN instituciones i ON i.id = u.institucion_id
     WHERE lower(u.correo) = $1`,
    [correo]
  );
  if (!usuario) throw incorrecto;

  if (usuario.bloqueado_hasta && new Date(usuario.bloqueado_hasta) > new Date()) {
    const minutos = Math.ceil((new Date(usuario.bloqueado_hasta) - new Date()) / 60000);
    throw new ErrorApi(429, `Demasiados intentos fallidos. Vuelve a intentarlo en ${minutos} minuto${minutos === 1 ? "" : "s"}.`, { minutos });
  }

  if (!(await bcrypt.compare(contrasena, usuario.contrasena_hash))) {
    const intentos = usuario.intentos_fallidos + 1;
    if (intentos >= MAX_INTENTOS) {
      await consultar(
        "UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = now() + make_interval(mins => $2) WHERE id = $1",
        [usuario.id, BLOQUEO_MINUTOS]
      );
    } else {
      await consultar("UPDATE usuarios SET intentos_fallidos = $2 WHERE id = $1", [usuario.id, intentos]);
    }
    throw incorrecto;
  }

  if (!usuario.activo || (usuario.institucionId && !usuario.institucionActiva)) {
    throw new ErrorApi(403, "Tu cuenta está desactivada. Comunícate con el administrador de VozRD.");
  }

  await consultar("UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL, ultimo_acceso = now() WHERE id = $1", [usuario.id]);
  if (usuario.institucionId) {
    await consultar("UPDATE alertas SET abierta = FALSE, cerrada_en = now() WHERE abierta AND tipo = 'institucion_inactiva' AND institucion_id = $1", [usuario.institucionId]);
  }
  const [perfil] = await consultar(`${SQL_PERFIL} WHERE u.id = $1`, [usuario.id]);
  res.json({ token: firmarSesion(perfil), rol: perfil.rol, usuario: perfil });
}));

// Responde siempre lo mismo para no revelar qué correos están registrados.
router.post("/forgot-password", asincrono(async (req, res) => {
  const correo = texto(req.body.correo).toLowerCase();
  if (!esCorreo(correo)) exigirSinErrores({ correo: "Escribe un correo válido" });

  const [usuario] = await consultar("SELECT id, nombre FROM usuarios WHERE lower(correo) = $1 AND activo", [correo]);
  if (usuario) {
    const token = randomBytes(32).toString("hex");
    await consultar("UPDATE restablecimientos SET usado_en = now() WHERE usuario_id = $1 AND usado_en IS NULL", [usuario.id]);
    await consultar(
      "INSERT INTO restablecimientos (usuario_id, token_hash, expira_en) VALUES ($1, $2, now() + make_interval(mins => $3))",
      [usuario.id, hashDe(token), RECUPERACION_MINUTOS]
    );
    void enviarCorreo({
      para: correo,
      asunto: "Crea una contraseña nueva en VozRD",
      cuerpo:
        `Hola ${usuario.nombre},\n\nPediste recuperar tu contraseña. Este enlace dura ${RECUPERACION_MINUTOS} minutos:\n` +
        `${urlFrontend()}/restablecer?token=${token}\n\nSi no fuiste tú, ignora este mensaje y tu contraseña seguirá igual.\n\nVozRD, reportes ciudadanos de República Dominicana`,
    });
  }
  res.json({ mensaje: MENSAJE_GENERICO });
}));

router.post("/reset-password", asincrono(async (req, res) => {
  const campos = {};
  revisarContrasena(req.body.contrasena, campos);
  exigirSinErrores(campos);

  const token = typeof req.body.token === "string" ? req.body.token : "";
  const [fila] = await consultar(
    "SELECT id, usuario_id FROM restablecimientos WHERE token_hash = $1 AND usado_en IS NULL AND expira_en > now()",
    [hashDe(token)]
  );
  if (!fila) throw new ErrorApi(400, "El enlace no es válido o ya venció. Pide uno nuevo.");

  await consultar(
    "UPDATE usuarios SET contrasena_hash = $2, intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = $1",
    [fila.usuario_id, await bcrypt.hash(req.body.contrasena, 10)]
  );
  await consultar("UPDATE restablecimientos SET usado_en = now() WHERE usuario_id = $1 AND usado_en IS NULL", [fila.usuario_id]);
  res.json({ mensaje: "Tu contraseña se cambió. Ya puedes iniciar sesión." });
}));

router.get("/me", requiereSesion, asincrono(async (req, res) => {
  const [perfil] = await consultar(`${SQL_PERFIL} WHERE u.id = $1`, [req.usuario.id]);
  res.json(perfil);
}));

// El ciudadano cambia su nombre o activa y desactiva los avisos por correo (HU-09).
router.patch("/me", requiereSesion, asincrono(async (req, res) => {
  const campos = {};
  const cambios = {};
  if (req.body.nombre !== undefined) {
    const nombre = texto(req.body.nombre);
    if (nombre.length < 2 || nombre.length > 100) campos.nombre = "Escribe tu nombre (entre 2 y 100 caracteres)";
    else cambios.nombre = nombre;
  }
  if (req.body.recibirAvisos !== undefined) {
    if (typeof req.body.recibirAvisos === "boolean") cambios.recibir_avisos = req.body.recibirAvisos;
    else campos.recibirAvisos = "Debe ser verdadero o falso";
  }
  exigirSinErrores(campos);
  if (Object.keys(cambios).length) {
    await consultar(
      "UPDATE usuarios SET nombre = COALESCE($2, nombre), recibir_avisos = COALESCE($3, recibir_avisos) WHERE id = $1",
      [req.usuario.id, cambios.nombre ?? null, cambios.recibir_avisos ?? null]
    );
  }
  const [perfil] = await consultar(`${SQL_PERFIL} WHERE u.id = $1`, [req.usuario.id]);
  res.json(perfil);
}));

export default router;
