import { existsSync, readFileSync } from "node:fs";
import jwt from "jsonwebtoken";
import pg from "pg";

// Prepara una base limpia para las pruebas. Cada archivo usa su propio esquema temporal
// dentro de TEST_DATABASE_URL, que se borra al final: nunca toca las tablas reales.
const carpetaDb = new URL("../../db/", import.meta.url);
const url = process.env.TEST_DATABASE_URL;

export const omitir =
  (!url && "falta TEST_DATABASE_URL") ||
  (!existsSync(new URL("schema.sql", carpetaDb)) && "falta db/schema.sql (VOZ-20)");

export async function iniciar() {
  const esquema = `prueba_${process.pid}_${Date.now()}`;
  const admin = new pg.Client({ connectionString: url });
  await admin.connect();
  await admin.query(`CREATE SCHEMA ${esquema}`);
  await admin.query(`SET search_path TO ${esquema}`);
  for (const archivo of ["schema.sql", "ajustes-reportes.sql"]) {
    const ruta = new URL(archivo, carpetaDb);
    if (existsSync(ruta)) await admin.query(readFileSync(ruta, "utf8"));
  }
  await admin.query(`
    INSERT INTO categorias (nombre) VALUES ('Baches'), ('Basura'), ('Apagones');
    INSERT INTO zonas (nombre, municipio, poligono) VALUES ('Centro', 'Prueba',
      '{"type":"Polygon","coordinates":[[[-70,18],[-69,18],[-69,19],[-70,19],[-70,18]]]}');
    INSERT INTO instituciones (nombre, correo) VALUES ('Ayuntamiento', 'a@vozrd.test'), ('Edesur', 'b@vozrd.test');
    INSERT INTO cobertura (institucion_id, categoria_id, zona_id) VALUES (1, 1, 1), (2, 3, 1);
    INSERT INTO usuarios (nombre, correo, contrasena_hash, rol_id, institucion_id)
      SELECT d.nombre, d.correo, 'x', r.id, d.institucion
      FROM (VALUES (1, 'Admin', 'admin@vozrd.test', 'administrador', NULL::int),
                   (2, 'Encargado A', 'a@vozrd.test', 'institucion', 1),
                   (3, 'Encargado B', 'b@vozrd.test', 'institucion', 2),
                   (4, 'Ana', 'ana@vozrd.test', 'ciudadano', NULL)) AS d(orden, nombre, correo, rol, institucion)
      JOIN roles r ON r.nombre = d.rol ORDER BY d.orden;`);

  const conexion = new URL(url);
  conexion.searchParams.set("options", `-c search_path=${esquema}`);
  process.env.DATABASE_URL = conexion.href;
  process.env.JWT_SECRET = "secreto-de-pruebas";
  const { default: app } = await import("../app.js");
  const { pool } = await import("../db.js");
  const servidor = app.listen(0);
  const base = `http://localhost:${servidor.address().port}/api`;

  const token = (datos) => jwt.sign(datos, process.env.JWT_SECRET, { expiresIn: "1h" });
  return {
    sql: async (texto, valores) => (await admin.query(texto, valores)).rows,
    tokens: {
      admin: token({ id: 1, rol: "administrador" }),
      institucionA: token({ id: 2, rol: "institucion", institucionId: 1 }),
      institucionB: token({ id: 3, rol: "institucion", institucionId: 2 }),
      ciudadana: token({ id: 4, rol: "ciudadano" }),
    },
    // cuerpo: un objeto se envía como JSON y un FormData como multipart.
    async pedir(metodo, ruta, { token, cuerpo } = {}) {
      const esFormulario = cuerpo instanceof FormData;
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      if (cuerpo && !esFormulario) headers["Content-Type"] = "application/json";
      const res = await fetch(base + ruta, {
        method: metodo,
        headers,
        body: esFormulario || !cuerpo ? cuerpo : JSON.stringify(cuerpo),
      });
      return { status: res.status, datos: await res.json() };
    },
    async cerrar() {
      await new Promise((listo) => servidor.close(listo));
      await pool.end();
      await admin.query(`DROP SCHEMA ${esquema} CASCADE`);
      await admin.end();
    },
  };
}
