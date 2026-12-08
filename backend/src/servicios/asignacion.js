import { dentroDePoligono } from "../util/geo.js";

// Zona en la que cae el punto, o null si está fuera de todas.
export async function buscarZona(cliente, latitud, longitud) {
  const { rows } = await cliente.query("SELECT id, poligono FROM zonas ORDER BY id");
  return rows.find((z) => dentroDePoligono(longitud, latitud, z.poligono))?.id ?? null;
}

// Institución activa que atiende esa categoría en esa zona (HU-06), o null si no hay.
export async function buscarInstitucionPara(cliente, categoriaId, zonaId) {
  const { rows } = await cliente.query(
    `SELECT i.id, i.nombre FROM cobertura co JOIN instituciones i ON i.id = co.institucion_id
     WHERE co.categoria_id = $1 AND co.zona_id = $2 AND i.activa`,
    [categoriaId, zonaId]
  );
  return rows[0] ?? null;
}

// Deja un aviso pendiente en `notificaciones` para cada administrador. Lo envía VOZ-57.
export async function avisarAdministradores(cliente, reporteId, asunto) {
  await cliente.query(
    `INSERT INTO notificaciones (reporte_id, correo, asunto)
     SELECT $1, u.correo, $2 FROM usuarios u JOIN roles r ON r.id = u.rol_id
     WHERE r.nombre = 'administrador' AND u.activo`,
    [reporteId, asunto]
  );
}
