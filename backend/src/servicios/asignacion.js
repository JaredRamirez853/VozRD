import { dentroDePoligono } from "../util/geo.js";
import { avisarAdministradores as avisarAdmins } from "./notificaciones.js";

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

// Avisa a cada administrador activo por correo y deja el registro en `notificaciones`.
export async function avisarAdministradores(_cliente, reporteId, asunto) {
  await avisarAdmins(reporteId, asunto, `${asunto}. Entra al panel para asignarlo a una institución.`);
}
