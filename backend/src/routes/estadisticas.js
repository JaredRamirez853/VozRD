import { Router } from "express";
import { requiereRol } from "../middleware/auth.js";
import { ESTADOS_VALIDOS } from "../servicios/reportes.js";
import { asincrono, ErrorApi } from "../util/errores.js";
import { consultar } from "../util/bd.js";
import { esId, exigirSinErrores } from "../util/validar.js";

// Estadísticas y exportación para encargados y administradores (HU-13).
const router = Router();
router.use(requiereRol("institucion", "administrador"));

const MAX_PUNTOS_CALOR = 5000;
const DESCARTADOS = ["Cancelado", "Falso", "Duplicado"];
const esFecha = (valor) => typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor);
const redondear = (valor) => (valor === null ? null : Math.round(Number(valor) * 10) / 10);

// Arma el WHERE según el rol y los filtros. Una institución solo se mide a sí misma.
function filtrar(req) {
  const { desde, hasta, categoriaId, institucionId } = req.query;
  const campos = {};
  const params = [];
  const donde = [];
  const par = (valor) => { params.push(valor); return `$${params.length}`; };

  if (req.usuario.rol === "administrador") {
    if (institucionId !== undefined) {
      if (!esId(Number(institucionId))) campos.institucionId = "Elige una institución válida";
      else donde.push(`r.institucion_id = ${par(Number(institucionId))}`);
    }
  } else {
    donde.push(`r.institucion_id = ${par(req.usuario.institucionId)}`);
  }
  if (categoriaId !== undefined) {
    if (!esId(Number(categoriaId))) campos.categoriaId = "Elige una categoría válida";
    else donde.push(`r.categoria_id = ${par(Number(categoriaId))}`);
  }
  if (desde !== undefined) {
    if (!esFecha(desde)) campos.desde = "Usa el formato AAAA-MM-DD";
    else donde.push(`(r.creado_en AT TIME ZONE 'America/Santo_Domingo')::date >= ${par(desde)}::date`);
  }
  if (hasta !== undefined) {
    if (!esFecha(hasta)) campos.hasta = "Usa el formato AAAA-MM-DD";
    else donde.push(`(r.creado_en AT TIME ZONE 'America/Santo_Domingo')::date <= ${par(hasta)}::date`);
  }
  if (esFecha(desde) && esFecha(hasta) && desde > hasta) campos.desde = "La fecha inicial no puede ser posterior a la final";
  exigirSinErrores(campos);
  return { donde, params, rango: { desde: desde ?? null, hasta: hasta ?? null } };
}

router.get("/", asincrono(async (req, res) => {
  const { donde, params, rango } = filtrar(req);
  const base = donde.length ? `${donde.join(" AND ")} AND` : "";
  const validos = `r.estado = ANY($${params.length + 1}::text[])`;
  const conValidos = [...params, ESTADOS_VALIDOS];

  const [porEstado, descartados, tiempos, porCategoria, porZona, calor] = await Promise.all([
    consultar(`SELECT r.estado, count(*)::int AS total FROM reportes r WHERE ${base} ${validos} GROUP BY r.estado`, conValidos),
    consultar(`SELECT count(*)::int AS total FROM reportes r WHERE ${base} r.estado = ANY($${params.length + 1}::text[])`, [...params, DESCARTADOS]),
    // Respuesta: de la creación al primer paso a En proceso. Resolución: de la creación a la última vez que se resolvió.
    consultar(
      `SELECT
         avg(extract(epoch FROM (resp.creado_en - r.creado_en)) / 3600) AS respuesta,
         avg(extract(epoch FROM (res.creado_en - r.creado_en)) / 3600) FILTER (WHERE r.estado = 'Resuelto') AS resolucion
       FROM reportes r
       LEFT JOIN LATERAL (SELECT min(creado_en) AS creado_en FROM historial_estados WHERE reporte_id = r.id AND estado_nuevo = 'En proceso') resp ON TRUE
       LEFT JOIN LATERAL (SELECT max(creado_en) AS creado_en FROM historial_estados WHERE reporte_id = r.id AND estado_nuevo = 'Resuelto') res ON TRUE
       WHERE ${base} ${validos}`,
      conValidos
    ),
    consultar(
      `SELECT c.id AS "categoriaId", c.nombre AS categoria, count(*)::int AS total,
              count(*) FILTER (WHERE r.estado = 'Resuelto')::int AS resueltos
       FROM reportes r JOIN categorias c ON c.id = r.categoria_id
       WHERE ${base} ${validos} GROUP BY c.id, c.nombre ORDER BY total DESC, c.nombre`,
      conValidos
    ),
    consultar(
      `SELECT z.id AS "zonaId", z.nombre AS zona, count(*)::int AS total,
              count(*) FILTER (WHERE r.estado = 'Resuelto')::int AS resueltos
       FROM reportes r JOIN zonas z ON z.id = r.zona_id
       WHERE ${base} ${validos} GROUP BY z.id, z.nombre ORDER BY total DESC, z.nombre`,
      conValidos
    ),
    consultar(
      `SELECT r.latitud::float8 AS latitud, r.longitud::float8 AS longitud FROM reportes r
       WHERE ${base} ${validos} ORDER BY r.creado_en DESC LIMIT ${MAX_PUNTOS_CALOR}`,
      conValidos
    ),
  ]);

  const estados = Object.fromEntries(ESTADOS_VALIDOS.map((e) => [e, 0]));
  for (const fila of porEstado) estados[fila.estado] = fila.total;
  const total = Object.values(estados).reduce((a, b) => a + b, 0);

  res.json({
    rango,
    total,
    sinDatos: total === 0,
    estados,
    descartados: descartados[0].total,
    horasPromedioRespuesta: redondear(tiempos[0].respuesta),
    horasPromedioResolucion: redondear(tiempos[0].resolucion),
    porCategoria,
    porZona,
    puntosCalor: calor,
  });
}));

// Una celda que empieza con = + - @ se abriría como fórmula en Excel, así que se le antepone un apóstrofo.
function celda(valor) {
  if (valor === null || valor === undefined) return "";
  let t = valor instanceof Date ? valor.toISOString() : String(valor);
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[",\n\r]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
}

router.get("/exportar", asincrono(async (req, res) => {
  const { donde, params } = filtrar(req);
  const filas = await consultar(
    `SELECT r.codigo, c.nombre AS categoria, r.estado, i.nombre AS institucion, z.nombre AS zona, r.sector,
            r.descripcion, r.latitud::float8 AS latitud, r.longitud::float8 AS longitud,
            r.creado_en AS creado, r.actualizado_en AS actualizado
     FROM reportes r
     JOIN categorias c ON c.id = r.categoria_id
     LEFT JOIN instituciones i ON i.id = r.institucion_id
     LEFT JOIN zonas z ON z.id = r.zona_id
     ${donde.length ? `WHERE ${donde.join(" AND ")}` : ""}
     ORDER BY r.creado_en DESC, r.id DESC`,
    params
  );
  if (!filas.length) throw new ErrorApi(404, "No hay reportes en ese rango para exportar");

  const columnas = ["codigo", "categoria", "estado", "institucion", "zona", "sector", "descripcion", "latitud", "longitud", "creado", "actualizado"];
  const csv = [columnas.join(","), ...filas.map((f) => columnas.map((c) => celda(f[c])).join(","))].join("\r\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="reportes-vozrd.csv"');
  res.send(`﻿${csv}\r\n`);
}));

export default router;
