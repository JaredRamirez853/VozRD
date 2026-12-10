import { Router } from "express";
import { asincrono } from "../util/errores.js";
import { consultar } from "../util/bd.js";
import { esId, exigirSinErrores } from "../util/validar.js";
import { ESTADOS_VALIDOS } from "../servicios/reportes.js";

// Mapa público de reportes (HU-11). Cualquiera lo ve, así que solo sale lo que no identifica
// a nadie: categoría, estado, fecha, una foto y el punto. Sin código, descripción ni autor.
const router = Router();

const MAX_PUNTOS = 2000;
const esFecha = (valor) => typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor);

router.get("/", asincrono(async (req, res) => {
  const { categoriaId, estado, desde, hasta } = req.query;
  const params = [ESTADOS_VALIDOS];
  const donde = ["r.estado = ANY($1::text[])"];
  const par = (valor) => { params.push(valor); return `$${params.length}`; };

  if (categoriaId !== undefined) {
    if (!esId(Number(categoriaId))) exigirSinErrores({ categoriaId: "Elige una categoría válida" });
    donde.push(`r.categoria_id = ${par(Number(categoriaId))}`);
  }
  if (estado !== undefined) {
    if (!ESTADOS_VALIDOS.includes(estado)) exigirSinErrores({ estado: "Elige un estado válido" });
    donde.push(`r.estado = ${par(estado)}`);
  }
  if (desde !== undefined) {
    if (!esFecha(desde)) exigirSinErrores({ desde: "Usa el formato AAAA-MM-DD" });
    donde.push(`(r.creado_en AT TIME ZONE 'America/Santo_Domingo')::date >= ${par(desde)}::date`);
  }
  if (hasta !== undefined) {
    if (!esFecha(hasta)) exigirSinErrores({ hasta: "Usa el formato AAAA-MM-DD" });
    donde.push(`(r.creado_en AT TIME ZONE 'America/Santo_Domingo')::date <= ${par(hasta)}::date`);
  }

  const puntos = await consultar(
    `SELECT r.id, r.estado, c.id AS "categoriaId", c.nombre AS categoria, r.creado_en AS fecha,
            r.latitud::float8 AS latitud, r.longitud::float8 AS longitud,
            (SELECT url FROM reporte_fotos f WHERE f.reporte_id = r.id ORDER BY orden, id LIMIT 1) AS foto
     FROM reportes r JOIN categorias c ON c.id = r.categoria_id
     WHERE ${donde.join(" AND ")}
     ORDER BY r.creado_en DESC LIMIT ${MAX_PUNTOS}`,
    params
  );
  res.json({ datos: puntos, total: puntos.length, limite: MAX_PUNTOS });
}));

export default router;
