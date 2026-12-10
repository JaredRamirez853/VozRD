import { consultar } from "../util/bd.js";
import { ErrorApi } from "../util/errores.js";

export const ESTADOS = ["Pendiente", "En proceso", "Resuelto", "Sin asignar", "Cancelado", "Falso", "Duplicado"];

// Estados que cuentan como un problema real y abierto en el mapa y en las estadísticas.
export const ESTADOS_VALIDOS = ["Pendiente", "En proceso", "Resuelto", "Sin asignar"];

export const SQL_AUTOR = `
  CASE WHEN h.usuario_id IS NULL THEN 'Sistema'
       WHEN ro.nombre = 'institucion' THEN COALESCE(i.nombre, 'Institución')
       WHEN ro.nombre = 'administrador' THEN 'Administración de VozRD'
       ELSE 'Ciudadano' END`;

export async function fotosDe(reporteId) {
  return consultar("SELECT id, url FROM reporte_fotos WHERE reporte_id = $1 ORDER BY orden, id", [reporteId]);
}

// El historial no incluye nombres de personas: solo la institución o el rol de quien actuó.
export async function historialDe(reporteId) {
  return consultar(
    `SELECT h.estado_anterior AS "estadoAnterior", h.estado_nuevo AS estado, h.comentario,
            h.evidencia_url AS "evidenciaUrl", h.creado_en AS fecha, ${SQL_AUTOR} AS autor, COALESCE(ro.nombre, 'sistema') AS "autorRol"
     FROM historial_estados h
     LEFT JOIN usuarios u ON u.id = h.usuario_id
     LEFT JOIN roles ro ON ro.id = u.rol_id
     LEFT JOIN instituciones i ON i.id = u.institucion_id
     WHERE h.reporte_id = $1 ORDER BY h.id`,
    [reporteId]
  );
}

export async function cargarReporte(id) {
  const [reporte] = await consultar(
    `SELECT r.id, r.codigo, r.estado, r.descripcion, r.sector, r.latitud::float8 AS latitud, r.longitud::float8 AS longitud,
            r.creado_en AS "creadoEn", r.actualizado_en AS "actualizadoEn", r.categoria_id AS "categoriaId", c.nombre AS categoria,
            r.institucion_id AS "institucionId", i.nombre AS institucion, z.nombre AS zona,
            r.usuario_id AS "usuarioId", (r.usuario_id IS NULL) AS anonimo,
            r.posible_duplicado_de AS "posibleDuplicadoDe", r.duplicado_de AS "duplicadoDe"
     FROM reportes r
     JOIN categorias c ON c.id = r.categoria_id
     LEFT JOIN instituciones i ON i.id = r.institucion_id
     LEFT JOIN zonas z ON z.id = r.zona_id
     WHERE r.id = $1`,
    [id]
  );
  if (!reporte) throw new ErrorApi(404, "No existe ese reporte");
  return reporte;
}

// Abre el reporte completo con fotos e historial. `vistaInstitucion` agrega el posible duplicado.
export async function detalleDe(id, { vistaInstitucion = false } = {}) {
  const reporte = await cargarReporte(id);
  const [fotos, historial] = await Promise.all([fotosDe(id), historialDe(id)]);
  const detalle = { ...reporte, fotos, historial };
  if (vistaInstitucion) {
    if (reporte.posibleDuplicadoDe && !reporte.duplicadoDe) {
      const [original] = await consultar(
        `SELECT r.id, r.codigo, r.estado, r.sector, r.creado_en AS "creadoEn" FROM reportes r WHERE r.id = $1`,
        [reporte.posibleDuplicadoDe]
      );
      detalle.posibleDuplicado = original ?? null;
    }
    detalle.vinculados = await consultar(
      `SELECT id, codigo, creado_en AS "creadoEn" FROM reportes WHERE duplicado_de = $1 ORDER BY creado_en`,
      [id]
    );
    if (reporte.duplicadoDe) {
      detalle.original = (await consultar("SELECT id, codigo, estado FROM reportes WHERE id = $1", [reporte.duplicadoDe]))[0] ?? null;
    }
  }
  delete detalle.usuarioId;
  delete detalle.posibleDuplicadoDe;
  return detalle;
}

// Cuando cambia el estado, las alertas de reporte estancado ya no aplican (HU-15, escenario 3).
export async function cerrarAlertasDeReporte(cliente, reporteId) {
  await cliente.query(
    "UPDATE alertas SET abierta = FALSE, cerrada_en = now() WHERE abierta AND tipo = 'reporte_estancado' AND reporte_id = $1",
    [reporteId]
  );
}

// Primer reporte de la misma categoría a 50 metros o menos y de las últimas 48 horas (HU-14).
export async function buscarPosibleDuplicado(cliente, { categoriaId, latitud, longitud }, excluirId = 0) {
  const { rows } = await cliente.query(
    `SELECT id FROM reportes
     WHERE categoria_id = $1 AND creado_en > now() - interval '48 hours' AND id <> $4
       AND estado NOT IN ('Cancelado', 'Falso', 'Duplicado') AND duplicado_de IS NULL
       AND 6371000 * acos(LEAST(1, GREATEST(-1,
             cos(radians($2::float8)) * cos(radians(latitud::float8)) * cos(radians(longitud::float8) - radians($3::float8))
             + sin(radians($2::float8)) * sin(radians(latitud::float8))))) <= 50
     ORDER BY creado_en LIMIT 1`,
    [categoriaId, latitud, longitud, excluirId]
  );
  return rows[0]?.id ?? null;
}

// La institución solo toca sus reportes; el administrador toca cualquiera.
export function exigirAcceso(usuario, reporte) {
  if (usuario.rol === "administrador") return;
  const propietaria = reporte.institucionId ?? reporte.institucion_id;
  if (!usuario.institucionId || propietaria !== usuario.institucionId) {
    throw new ErrorApi(403, "Este reporte no está asignado a tu institución");
  }
}
