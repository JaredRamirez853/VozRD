import { consultar } from "../util/bd.js";
import { avisarAdministradores, avisarEncargados } from "./notificaciones.js";

export const DIAS_REPORTE_ESTANCADO = 7;
export const DIAS_INSTITUCION_INACTIVA = 15;

const DIAS = (columna) => `floor(extract(epoch FROM (now() - ${columna})) / 86400)::int`;

// Revisión diaria (HU-15). Abre alertas para reportes Pendientes de más de 7 días e instituciones
// que no inician sesión hace 15, y cierra las que ya no aplican. Una alerta abierta por motivo y objeto.
export async function revisarAlertas() {
  const estancados = await consultar(
    `INSERT INTO alertas (tipo, reporte_id, institucion_id, mensaje)
     SELECT 'reporte_estancado', r.id, r.institucion_id,
            'El reporte ' || r.codigo || ' lleva ' || ${DIAS("r.actualizado_en")} || ' días sin atención'
     FROM reportes r
     WHERE r.estado = 'Pendiente' AND r.actualizado_en < now() - make_interval(days => $1)
     ON CONFLICT DO NOTHING
     RETURNING reporte_id, institucion_id, mensaje`,
    [DIAS_REPORTE_ESTANCADO]
  );

  const inactivas = await consultar(
    `INSERT INTO alertas (tipo, institucion_id, mensaje)
     SELECT 'institucion_inactiva', i.id, i.nombre || ' no inicia sesión desde hace ' || ${DIAS("i.ultimo")} || ' días'
     FROM (SELECT i.id, i.nombre, COALESCE(max(u.ultimo_acceso), i.creado_en) AS ultimo
           FROM instituciones i LEFT JOIN usuarios u ON u.institucion_id = i.id
           WHERE i.activa GROUP BY i.id) i
     WHERE i.ultimo < now() - make_interval(days => $1)
     ON CONFLICT DO NOTHING
     RETURNING mensaje`,
    [DIAS_INSTITUCION_INACTIVA]
  );

  // Un reporte que cambió de estado o de institución, o una institución que volvió a entrar, ya no necesita la alerta.
  const cerradas = await consultar(
    `UPDATE alertas a SET abierta = FALSE, cerrada_en = now()
     WHERE a.abierta AND (
       (a.tipo = 'reporte_estancado' AND NOT EXISTS (
          SELECT 1 FROM reportes r WHERE r.id = a.reporte_id AND r.estado = 'Pendiente'
            AND r.actualizado_en < now() - make_interval(days => $1)))
       OR (a.tipo = 'institucion_inactiva' AND NOT EXISTS (
          SELECT 1 FROM instituciones i LEFT JOIN usuarios u ON u.institucion_id = i.id
          WHERE i.id = a.institucion_id AND i.activa
          GROUP BY i.id HAVING COALESCE(max(u.ultimo_acceso), i.creado_en) < now() - make_interval(days => $2))))
     RETURNING a.id`,
    [DIAS_REPORTE_ESTANCADO, DIAS_INSTITUCION_INACTIVA]
  );

  // Cada institución recibe un solo recordatorio con todos sus reportes estancados (HU-15, escenario 1).
  const porInstitucion = new Map();
  for (const a of estancados) {
    if (!a.institucion_id) continue;
    porInstitucion.set(a.institucion_id, [...(porInstitucion.get(a.institucion_id) || []), a]);
  }
  for (const [institucionId, lista] of porInstitucion) {
    await avisarEncargados(
      institucionId,
      lista.length === 1 ? lista[0].reporte_id : null,
      `Tienes ${lista.length} reporte${lista.length === 1 ? "" : "s"} sin atender hace más de ${DIAS_REPORTE_ESTANCADO} días`,
      lista.map((a) => `- ${a.mensaje}`).join("\n")
    );
  }

  const nuevas = [...estancados, ...inactivas];
  if (nuevas.length) {
    await avisarAdministradores(
      null,
      `VozRD tiene ${nuevas.length} alerta${nuevas.length === 1 ? " nueva" : "s nuevas"}`,
      nuevas.map((a) => `- ${a.mensaje}`).join("\n")
    );
  }
  return { nuevas: nuevas.length, cerradas: cerradas.length };
}
