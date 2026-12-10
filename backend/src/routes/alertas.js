import { Router } from "express";
import { requiereRol } from "../middleware/auth.js";
import { revisarAlertas } from "../servicios/revision.js";
import { asincrono, ErrorApi } from "../util/errores.js";
import { consultar } from "../util/bd.js";
import { exigirSinErrores, idDeRuta } from "../util/validar.js";

// Alertas internas para el administrador (HU-15).
const router = Router();
router.use(requiereRol("administrador"));

router.get("/", asincrono(async (req, res) => {
  const estado = req.query.estado ?? "abiertas";
  if (!["abiertas", "cerradas", "todas"].includes(estado)) exigirSinErrores({ estado: "Usa abiertas, cerradas o todas" });
  const filtro = { abiertas: "WHERE a.abierta", cerradas: "WHERE NOT a.abierta", todas: "" }[estado];
  const datos = await consultar(
    `SELECT a.id, a.tipo, a.mensaje, a.abierta, a.creada_en AS "creadaEn", a.cerrada_en AS "cerradaEn",
            r.id AS "reporteId", r.codigo AS "reporteCodigo", i.id AS "institucionId", i.nombre AS institucion,
            u.id AS "usuarioId", u.nombre AS usuario, u.correo AS "usuarioCorreo"
     FROM alertas a
     LEFT JOIN reportes r ON r.id = a.reporte_id
     LEFT JOIN instituciones i ON i.id = a.institucion_id
     LEFT JOIN usuarios u ON u.id = a.usuario_id
     ${filtro}
     ORDER BY a.abierta DESC, a.creada_en DESC, a.id DESC`
  );
  res.json({ datos, total: datos.length });
}));

// El administrador da por revisada una alerta aunque la causa siga ahí.
router.patch("/:id/cerrar", asincrono(async (req, res) => {
  const id = idDeRuta(req.params.id);
  const cerradas = await consultar(
    "UPDATE alertas SET abierta = FALSE, cerrada_en = now() WHERE id = $1 AND abierta RETURNING id",
    [id]
  );
  if (!cerradas.length) {
    const [existe] = await consultar("SELECT 1 FROM alertas WHERE id = $1", [id]);
    throw existe ? new ErrorApi(409, "Esa alerta ya estaba cerrada") : new ErrorApi(404, "No existe esa alerta");
  }
  res.json({ id, abierta: false });
}));

// Corre la revisión ahora, sin esperar a la de cada día.
router.post("/revisar", asincrono(async (_req, res) => {
  res.json(await revisarAlertas());
}));

export default router;
