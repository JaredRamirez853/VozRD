import { pool } from "../db.js";
import { enviarCorreo } from "./correo.js";

export const urlFrontend = () => process.env.FRONTEND_URL || "http://localhost:5173";

const FIRMA = "\nVozRD, reportes ciudadanos de República Dominicana";

// Correo al que se avisa de un reporte: el de la cuenta si tiene avisos activos, o el que dejó
// quien reportó sin cuenta. Devuelve null si nadie quiere recibir avisos.
async function destinatario(reporteId) {
  const { rows } = await pool.query(
    `SELECT r.codigo, r.correo_contacto, u.correo AS correo_cuenta, u.recibir_avisos
     FROM reportes r LEFT JOIN usuarios u ON u.id = r.usuario_id WHERE r.id = $1`,
    [reporteId]
  );
  const fila = rows[0];
  if (!fila) return null;
  const correo = fila.correo_cuenta ? (fila.recibir_avisos ? fila.correo_cuenta : null) : fila.correo_contacto;
  return correo ? { correo, codigo: fila.codigo } : null;
}

export async function avisarCambioDeEstado(reporteId, { estado, comentario }) {
  const destino = await destinatario(reporteId);
  if (!destino) return;
  const lineas = [`El estado de tu reporte ${destino.codigo} cambió a ${estado}.`];
  if (comentario) lineas.push(`Comentario de la institución: ${comentario}`);
  lineas.push(`Mira el historial completo aquí:\n${urlFrontend()}/consultar/${destino.codigo}`);
  await enviarCorreo({
    para: destino.correo,
    asunto: `Tu reporte ${destino.codigo} ahora está ${estado}`,
    cuerpo: `Hola,\n\n${lineas.join("\n\n")}\n${FIRMA}`,
    reporteId,
  });
}

export async function avisarDuplicado(reporteId, codigoOriginal) {
  const destino = await destinatario(reporteId);
  if (!destino) return;
  await enviarCorreo({
    para: destino.correo,
    asunto: `Tu reporte ${destino.codigo} se unió a otro igual`,
    cuerpo:
      `Hola,\n\nOtra persona ya había reportado el mismo problema (${codigoOriginal}), así que la institución unió ambos casos. ` +
      `Seguirás viendo el avance en tu código:\n${urlFrontend()}/consultar/${destino.codigo}\n${FIRMA}`,
    reporteId,
  });
}

export async function enviarCodigo(reporteId, correo, codigo) {
  await enviarCorreo({
    para: correo,
    asunto: `Tu código de seguimiento ${codigo}`,
    cuerpo:
      `Hola,\n\nGuarda este código para ver el avance de tu reporte: ${codigo}\n\n` +
      `Puedes consultarlo en cualquier momento aquí:\n${urlFrontend()}/consultar/${codigo}\n${FIRMA}`,
    reporteId,
  });
}

// Alerta interna: un correo para cada administrador activo.
export async function avisarAdministradores(reporteId, asunto, cuerpo) {
  const { rows } = await pool.query(
    `SELECT u.correo FROM usuarios u JOIN roles r ON r.id = u.rol_id WHERE r.nombre = 'administrador' AND u.activo`
  );
  for (const { correo } of rows) {
    await enviarCorreo({ para: correo, asunto, cuerpo: `${cuerpo}\n\n${urlFrontend()}/panel/alertas\n${FIRMA}`, reporteId });
  }
}

export async function avisarEncargados(institucionId, reporteId, asunto, cuerpo) {
  const { rows } = await pool.query("SELECT correo FROM usuarios WHERE institucion_id = $1 AND activo", [institucionId]);
  for (const { correo } of rows) {
    await enviarCorreo({ para: correo, asunto, cuerpo: `${cuerpo}\n\n${urlFrontend()}/panel/bandeja\n${FIRMA}`, reporteId });
  }
}
