import { Router } from "express";
import { requiereRol } from "../middleware/auth.js";
import { subirFotos } from "../middleware/subirFotos.js";
import { buscarInstitucionPara, buscarZona } from "../servicios/asignacion.js";
import { guardarFoto } from "../servicios/fotos.js";
import { avisarEncargados } from "../servicios/notificaciones.js";
import { buscarPosibleDuplicado, cargarReporte, cerrarAlertasDeReporte, detalleDe, ESTADOS } from "../servicios/reportes.js";
import { asincrono, ErrorApi } from "../util/errores.js";
import { consultar, transaccion } from "../util/bd.js";
import { exigirSinErrores, idDeRuta, texto } from "../util/validar.js";

// Lo que cada ciudadano ve y cambia de sus propios reportes (HU-10).
const router = Router();
router.use(requiereRol("ciudadano"));

const EDITABLES = ["Pendiente", "Sin asignar"];
const numero = (valor) => (typeof valor === "number" ? valor : texto(valor) ? Number(valor) : NaN);

// Carga el reporte y comprueba que sea de quien pregunta. Para el resto es un 404,
// así nadie descubre qué ids existen.
async function reportePropio(id, usuario) {
  const reporte = await cargarReporte(id).catch((err) => {
    throw err.status === 404 ? new ErrorApi(404, "No encontramos ese reporte entre los tuyos") : err;
  });
  if (reporte.usuarioId !== usuario.id) throw new ErrorApi(404, "No encontramos ese reporte entre los tuyos");
  return reporte;
}

router.get("/", asincrono(async (req, res) => {
  const params = [req.usuario.id];
  let filtro = "";
  if (req.query.estado) {
    if (!ESTADOS.includes(req.query.estado)) exigirSinErrores({ estado: "Elige un estado válido" });
    params.push(req.query.estado);
    filtro = "AND r.estado = $2";
  }
  const datos = await consultar(
    `SELECT r.id, r.codigo, r.estado, r.descripcion, r.sector, r.creado_en AS "creadoEn", r.actualizado_en AS "actualizadoEn",
            c.nombre AS categoria, i.nombre AS institucion,
            r.estado IN ('Pendiente', 'Sin asignar') AS editable,
            (SELECT url FROM reporte_fotos f WHERE f.reporte_id = r.id ORDER BY orden, id LIMIT 1) AS foto
     FROM reportes r
     JOIN categorias c ON c.id = r.categoria_id
     LEFT JOIN instituciones i ON i.id = r.institucion_id
     WHERE r.usuario_id = $1 ${filtro}
     ORDER BY r.creado_en DESC, r.id DESC`,
    params
  );
  res.json({ datos, total: datos.length });
}));

router.get("/:id", asincrono(async (req, res) => {
  const id = idDeRuta(req.params.id);
  const propio = await reportePropio(id, req.usuario);
  const detalle = await detalleDe(id);
  detalle.editable = EDITABLES.includes(propio.estado);
  if (propio.duplicadoDe) detalle.unidoA = (await cargarReporte(propio.duplicadoDe)).codigo;
  res.json(detalle);
}));

// Editar descripción, categoría, ubicación o fotos mientras nadie lo atiende.
router.patch("/:id", subirFotos("fotos", 3), asincrono(async (req, res) => {
  const id = idDeRuta(req.params.id);
  const propio = await reportePropio(id, req.usuario);
  const b = req.body;
  const campos = {};

  const nuevo = {
    categoriaId: b.categoriaId === undefined ? propio.categoriaId : numero(b.categoriaId),
    descripcion: b.descripcion === undefined ? propio.descripcion : texto(b.descripcion),
    latitud: b.latitud === undefined ? propio.latitud : numero(b.latitud),
    longitud: b.longitud === undefined ? propio.longitud : numero(b.longitud),
    sector: b.sector === undefined ? propio.sector : texto(b.sector).slice(0, 120) || null,
  };
  const quitar = [].concat(b.quitarFotos ?? []).map(Number);

  if (nuevo.categoriaId !== propio.categoriaId) {
    const [categoria] = await consultar("SELECT 1 FROM categorias WHERE id = $1 AND activa", [nuevo.categoriaId]).catch(() => []);
    if (!categoria) campos.categoriaId = "Elige una categoría";
  }
  if (nuevo.descripcion.length < 10) campos.descripcion = "Escribe al menos 10 caracteres";
  if (nuevo.descripcion.length > 2000) campos.descripcion = "Escribe como máximo 2000 caracteres";
  if (!(Math.abs(nuevo.latitud) <= 90 && Math.abs(nuevo.longitud) <= 180)) campos.ubicacion = "Marca el punto en el mapa";
  if (quitar.some((n) => !Number.isInteger(n))) campos.quitarFotos = "Las fotos a quitar no son válidas";
  exigirSinErrores(campos);

  const resultado = await transaccion(async (cliente) => {
    const { rows: [actual] } = await cliente.query("SELECT * FROM reportes WHERE id = $1 FOR UPDATE", [id]);
    if (!EDITABLES.includes(actual.estado)) {
      throw new ErrorApi(409, `Tu reporte ya está ${actual.estado.toLowerCase()} y no se puede editar. Si algo cambió, avisa en un reporte nuevo.`);
    }

    const { rows: fotos } = await cliente.query("SELECT id, url FROM reporte_fotos WHERE reporte_id = $1 ORDER BY orden, id", [id]);
    const quedan = fotos.filter((f) => !quitar.includes(f.id));
    if (quedan.length + req.fotos.length < 1 || quedan.length + req.fotos.length > 3) {
      exigirSinErrores({ fotos: "El reporte debe tener entre 1 y 3 fotos" });
    }

    // Si cambió el lugar o la categoría, la institución encargada se vuelve a calcular.
    const cambioLugar = nuevo.latitud !== propio.latitud || nuevo.longitud !== propio.longitud;
    const cambioAsignacion = cambioLugar || nuevo.categoriaId !== propio.categoriaId;
    let zonaId = actual.zona_id;
    let institucionId = actual.institucion_id;
    let estado = actual.estado;
    if (cambioAsignacion) {
      zonaId = await buscarZona(cliente, nuevo.latitud, nuevo.longitud);
      if (!zonaId) {
        const mensaje = "Esa zona todavía no está cubierta por VozRD";
        throw new ErrorApi(422, mensaje, { campos: { ubicacion: mensaje } });
      }
      const institucion = await buscarInstitucionPara(cliente, nuevo.categoriaId, zonaId);
      institucionId = institucion?.id ?? null;
      estado = institucion ? "Pendiente" : "Sin asignar";
    }
    const duplicado = cambioAsignacion ? await buscarPosibleDuplicado(cliente, nuevo, id) : actual.posible_duplicado_de;

    await cliente.query(
      `UPDATE reportes SET categoria_id = $1, descripcion = $2, latitud = $3, longitud = $4, sector = $5,
         zona_id = $6, institucion_id = $7, estado = $8, posible_duplicado_de = $9, actualizado_en = now()
       WHERE id = $10`,
      [nuevo.categoriaId, nuevo.descripcion, nuevo.latitud, nuevo.longitud, nuevo.sector,
        zonaId, institucionId, estado, duplicado, id]
    );

    if (quitar.length) await cliente.query("DELETE FROM reporte_fotos WHERE reporte_id = $1 AND id = ANY($2::int[])", [id, quitar]);
    const urls = await Promise.all(req.fotos.map((f) => guardarFoto(f.contenido, f.extension)));
    let orden = quedan.length;
    for (const url of urls) {
      await cliente.query("INSERT INTO reporte_fotos (reporte_id, url, orden) VALUES ($1, $2, $3)", [id, url, ++orden]);
    }

    await cliente.query(
      `INSERT INTO historial_estados (reporte_id, estado_anterior, estado_nuevo, comentario, usuario_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, actual.estado, estado, "La persona que reportó actualizó los datos del reporte", req.usuario.id]
    );
    await cerrarAlertasDeReporte(cliente, id);
    return { institucionAnterior: actual.institucion_id, institucionNueva: institucionId, estado };
  });

  if (resultado.institucionNueva && resultado.institucionNueva !== resultado.institucionAnterior) {
    await avisarEncargados(resultado.institucionNueva, id, `Reporte ${propio.codigo} llegó a tu bandeja`, `El reporte ${propio.codigo} fue actualizado y ahora le corresponde a tu institución.`);
  }
  res.json(await detalleDe(id));
}));

// Cancelar un reporte que todavía no atiende nadie. Queda en el historial, no se borra.
router.post("/:id/cancelar", asincrono(async (req, res) => {
  const id = idDeRuta(req.params.id);
  const motivo = texto(req.body.motivo).slice(0, 300);
  const propio = await reportePropio(id, req.usuario);

  await transaccion(async (cliente) => {
    const { rows: [actual] } = await cliente.query("SELECT estado FROM reportes WHERE id = $1 FOR UPDATE", [id]);
    if (!EDITABLES.includes(actual.estado)) {
      throw new ErrorApi(409, `Tu reporte ya está ${actual.estado.toLowerCase()} y no se puede cancelar.`);
    }
    await cliente.query("UPDATE reportes SET estado = 'Cancelado', actualizado_en = now() WHERE id = $1", [id]);
    await cliente.query(
      `INSERT INTO historial_estados (reporte_id, estado_anterior, estado_nuevo, comentario, usuario_id)
       VALUES ($1, $2, 'Cancelado', $3, $4)`,
      [id, actual.estado, motivo || "Cancelado por la persona que lo reportó", req.usuario.id]
    );
    await cerrarAlertasDeReporte(cliente, id);
  });

  if (propio.institucionId) {
    await avisarEncargados(propio.institucionId, id, `Reporte ${propio.codigo} cancelado`, `Quien reportó canceló ${propio.codigo}. Ya no necesita atención.`);
  }
  res.json({ id, estado: "Cancelado" });
}));

export default router;
