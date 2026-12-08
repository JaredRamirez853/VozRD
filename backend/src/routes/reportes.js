import { Router } from "express";
import { pool } from "../db.js";
import { requiereRol, sesionOpcional } from "../middleware/auth.js";
import { subirFotos } from "../middleware/subirFotos.js";
import { avisarAdministradores, buscarInstitucionPara, buscarZona } from "../servicios/asignacion.js";
import { guardarFoto } from "../servicios/fotos.js";
import { generarCodigo } from "../util/codigo.js";
import { asincrono, ErrorApi } from "../util/errores.js";
import { consultar, transaccion } from "../util/bd.js";
import { esCorreo, esId, exigirSinErrores, idDeRuta, texto } from "../util/validar.js";

const router = Router();

// En multipart todo llega como texto. Un campo vacío no debe convertirse en 0.
const numero = (valor) => (texto(valor) ? Number(valor) : NaN);

async function leerReporte(req) {
  const campos = {};
  const datos = {
    categoriaId: numero(req.body.categoriaId),
    descripcion: texto(req.body.descripcion),
    latitud: numero(req.body.latitud),
    longitud: numero(req.body.longitud),
    correo: texto(req.body.correo).toLowerCase() || null,
    dispositivoId: texto(req.body.dispositivoId).slice(0, 100) || null,
  };
  const existe = esId(datos.categoriaId)
    && (await consultar("SELECT 1 FROM categorias WHERE id = $1 AND activa", [datos.categoriaId])).length;
  if (!existe) campos.categoriaId = "Elige una categoría";
  if (datos.descripcion.length < 10) campos.descripcion = "Escribe al menos 10 caracteres";
  if (datos.descripcion.length > 2000) campos.descripcion = "Escribe como máximo 2000 caracteres";
  if (!(Math.abs(datos.latitud) <= 90 && Math.abs(datos.longitud) <= 180)) {
    campos.ubicacion = "Activa tu ubicación o marca el punto en el mapa";
  }
  if (!req.fotos.length) campos.fotos = "Agrega al menos una foto";
  if (datos.correo && !esCorreo(datos.correo)) campos.correo = "Escribe un correo válido";
  exigirSinErrores(campos);
  return datos;
}

// Inserta el reporte con un código que no exista. Si coincide con otro, prueba uno nuevo.
async function insertarConCodigo(cliente, datos, usuarioId, zonaId, institucion) {
  for (let intento = 0; intento < 5; intento++) {
    const { rows } = await cliente.query(
      `INSERT INTO reportes (codigo, categoria_id, descripcion, latitud, longitud, usuario_id, correo_contacto,
         dispositivo_id, zona_id, institucion_id, estado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (codigo) DO NOTHING
       RETURNING id, codigo, estado, creado_en AS "creadoEn"`,
      [generarCodigo(), datos.categoriaId, datos.descripcion, datos.latitud, datos.longitud,
        usuarioId, datos.correo, datos.dispositivoId, zonaId, institucion?.id ?? null,
        institucion ? "Pendiente" : "Sin asignar"]
    );
    if (rows.length) return rows[0];
  }
  throw new Error("No se pudo generar un código único");
}

// Crear reporte, con o sin cuenta (HU-04 y HU-05, VOZ-28).
router.post("/", sesionOpcional, subirFotos("fotos", 3), asincrono(async (req, res) => {
  const datos = await leerReporte(req);
  // Se revisa antes de guardar las fotos: fuera del municipio no se crea nada (HU-06, VOZ-40).
  const zonaId = await buscarZona(pool, datos.latitud, datos.longitud);
  if (!zonaId) {
    const mensaje = "Esa zona todavía no está cubierta por VozRD";
    throw new ErrorApi(422, mensaje, { campos: { ubicacion: mensaje } });
  }
  const urls = await Promise.all(req.fotos.map((f) => guardarFoto(f.contenido, f.extension)));

  const reporte = await transaccion(async (cliente) => {
    const institucion = await buscarInstitucionPara(cliente, datos.categoriaId, zonaId);
    const creado = await insertarConCodigo(cliente, datos, req.usuario?.id ?? null, zonaId, institucion);
    for (const [i, url] of urls.entries()) {
      await cliente.query("INSERT INTO reporte_fotos (reporte_id, url, orden) VALUES ($1, $2, $3)", [creado.id, url, i + 1]);
    }
    await cliente.query(
      "INSERT INTO historial_estados (reporte_id, estado_nuevo, usuario_id) VALUES ($1, $2, $3)",
      [creado.id, creado.estado, req.usuario?.id ?? null]
    );
    if (!institucion) await avisarAdministradores(cliente, creado.id, `Reporte ${creado.codigo} sin asignar`);
    return { ...creado, institucion: institucion?.nombre ?? null };
  });
  res.status(201).json(reporte);
}));

// Consulta pública por código (HU-05, VOZ-33). No devuelve descripción, ubicación, nombres
// ni correos, porque cualquiera que tenga el código puede verla.
router.get("/codigo/:codigo", asincrono(async (req, res) => {
  const codigo = req.params.codigo.trim().toUpperCase();
  const [reporte] = await consultar(
    `SELECT r.id, r.codigo, r.estado, c.nombre AS categoria, i.nombre AS institucion, r.creado_en AS "creadoEn"
     FROM reportes r
     JOIN categorias c ON c.id = r.categoria_id
     LEFT JOIN instituciones i ON i.id = r.institucion_id
     WHERE r.codigo = $1`,
    [codigo]
  );
  if (!reporte) throw new ErrorApi(404, "No se encontró ningún reporte con ese código");
  const { id, ...publico } = reporte;
  const historial = await consultar(
    `SELECT estado_nuevo AS estado, comentario, evidencia_url AS "evidenciaUrl", creado_en AS fecha
     FROM historial_estados WHERE reporte_id = $1 ORDER BY id`,
    [id]
  );
  res.json({ ...publico, historial });
}));

// Reasignación manual del administrador (HU-06, escenario 4).
router.patch("/:id/asignacion", requiereRol("administrador"), asincrono(async (req, res) => {
  const id = idDeRuta(req.params.id);
  const { institucionId } = req.body;
  if (!esId(institucionId)) exigirSinErrores({ institucionId: "Elige una institución" });

  const reporte = await transaccion(async (cliente) => {
    const { rows: [actual] } = await cliente.query("SELECT * FROM reportes WHERE id = $1 FOR UPDATE", [id]);
    if (!actual) throw new ErrorApi(404, "No existe ese reporte");
    if (actual.estado === "Resuelto") throw new ErrorApi(409, "Un reporte resuelto no se puede reasignar");
    if (actual.institucion_id === institucionId) throw new ErrorApi(409, "El reporte ya está asignado a esa institución");
    const { rows: [institucion] } = await cliente.query(
      "SELECT id, nombre FROM instituciones WHERE id = $1 AND activa", [institucionId]
    );
    if (!institucion) throw new ErrorApi(400, "Esa institución no existe o está inactiva");

    // Para la institución nueva el caso empieza de cero, aunque la anterior lo tuviera En proceso.
    await cliente.query(
      "UPDATE reportes SET institucion_id = $1, estado = 'Pendiente', actualizado_en = now() WHERE id = $2",
      [institucion.id, id]
    );
    await cliente.query(
      `INSERT INTO historial_estados (reporte_id, estado_anterior, estado_nuevo, comentario, usuario_id)
       VALUES ($1, $2, 'Pendiente', $3, $4)`,
      [id, actual.estado, `Asignado a ${institucion.nombre}`, req.usuario.id]
    );
    return { id, estado: "Pendiente", institucion: institucion.nombre };
  });
  res.json(reporte);
}));

export default router;
