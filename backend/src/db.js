import pg from "pg";

// El pool se crea solo si hay DATABASE_URL, para poder arrancar sin base de datos.
export const pool = process.env.DATABASE_URL
  ? new pg.Pool({ connectionString: process.env.DATABASE_URL })
  : null;

export async function dbOk() {
  if (!pool) return "sin configurar";
  try {
    await pool.query("SELECT 1");
    return "ok";
  } catch {
    return "error";
  }
}
