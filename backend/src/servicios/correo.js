import nodemailer from "nodemailer";
import { pool } from "../db.js";

const INTENTOS = 3;
let transporte;
let envioDePrueba = null;

// Las pruebas sustituyen el envío real para simular éxitos y fallos.
export function fijarEnvio(funcion) {
  envioDePrueba = funcion;
}

function crearTransporte() {
  if (!process.env.SMTP_HOST) return null;
  const puerto = Number(process.env.SMTP_PORT || 587);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: puerto,
    secure: puerto === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
}

async function enviar({ para, asunto, cuerpo }) {
  if (envioDePrueba) return envioDePrueba({ para, asunto, cuerpo });
  if (transporte === undefined) transporte = crearTransporte();
  if (!transporte) {
    // Sin SMTP configurado el correo se imprime, para poder probar el flujo en una computadora.
    console.log(`[correo] Para: ${para}\n[correo] Asunto: ${asunto}\n${cuerpo}\n`);
    return;
  }
  await transporte.sendMail({
    from: process.env.CORREO_REMITENTE || "VozRD <no-responder@vozrd.local>",
    to: para,
    subject: asunto,
    text: cuerpo,
  });
}

const esperar = (ms) => new Promise((listo) => setTimeout(listo, ms));

// Guarda el correo, lo intenta hasta 3 veces y deja el resultado en `notificaciones`.
// Nunca lanza un error: un fallo de envío no debe frenar la acción que lo pidió.
export async function enviarCorreo({ para, asunto, cuerpo, reporteId = null }) {
  if (!pool || !para) return null;
  let id;
  try {
    const { rows } = await pool.query(
      "INSERT INTO notificaciones (reporte_id, correo, asunto, cuerpo) VALUES ($1, $2, $3, $4) RETURNING id",
      [reporteId, para, asunto, cuerpo]
    );
    id = rows[0].id;
  } catch (err) {
    console.error("No se pudo registrar el correo", err.message);
    return null;
  }

  const espera = Number(process.env.CORREO_ESPERA_MS ?? 500);
  let ultimoError = null;
  for (let intento = 1; intento <= INTENTOS; intento++) {
    try {
      await enviar({ para, asunto, cuerpo });
      await pool.query(
        "UPDATE notificaciones SET estado = 'enviado', intentos = $2, enviado_en = now(), ultimo_error = NULL WHERE id = $1",
        [id, intento]
      );
      return id;
    } catch (err) {
      ultimoError = err.message;
      await pool.query("UPDATE notificaciones SET intentos = $2, ultimo_error = $3 WHERE id = $1", [id, intento, ultimoError]).catch(() => {});
      if (intento < INTENTOS) await esperar(espera * intento);
    }
  }
  await pool.query("UPDATE notificaciones SET estado = 'fallido' WHERE id = $1", [id]).catch(() => {});
  console.error(`No se pudo enviar el correo ${id} tras ${INTENTOS} intentos: ${ultimoError}`);
  return id;
}
