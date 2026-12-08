import { pool } from "../db.js";
import { ErrorApi } from "./errores.js";

function obtenerPool() {
  if (!pool) throw new ErrorApi(503, "La base de datos no está configurada");
  return pool;
}

export async function consultar(sql, parametros) {
  return (await obtenerPool().query(sql, parametros)).rows;
}

// Ejecuta fn dentro de una transacción: si algo falla, no se guarda nada.
export async function transaccion(fn) {
  const cliente = await obtenerPool().connect();
  try {
    await cliente.query("BEGIN");
    const resultado = await fn(cliente);
    await cliente.query("COMMIT");
    return resultado;
  } catch (err) {
    await cliente.query("ROLLBACK");
    throw err;
  } finally {
    cliente.release();
  }
}
