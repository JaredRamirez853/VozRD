import "dotenv/config";
import { readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import bcrypt from "bcryptjs";
import pg from "pg";
import { pool } from "../src/db.js";
import { fijarEnvio } from "../src/servicios/correo.js";
import { CARPETA_FOTOS } from "../src/servicios/fotos.js";
import { revisarAlertas } from "../src/servicios/revision.js";
import { generarCodigo } from "../src/util/codigo.js";
import { dentroDePoligono } from "../src/util/geo.js";

// Prepara la base para trabajar o para la demostración.
//   node db/seed.js esquema   crea las tablas (borra todo lo anterior)
//   node db/seed.js datos     vacía las tablas y carga los datos de demostración
//   node db/seed.js todo      las dos cosas, en ese orden
//   node db/seed.js piloto    crea las tablas y carga solo categorías, zona y la cuenta de administración
//                             (ADMIN_CORREO y ADMIN_CONTRASENA). Sin reportes ni instituciones de ejemplo.
// Los datos salen de docs/datos-prueba/datos-prueba.json y de unos 36 reportes generados con
// fechas relativas a hoy, para que la bandeja, el mapa, las estadísticas y las alertas tengan qué mostrar.

const modo = process.argv[2];
if (!["esquema", "datos", "todo", "piloto"].includes(modo)) {
  console.error("Uso: node db/seed.js esquema | datos | todo | piloto");
  process.exit(1);
}
if (process.env.NODE_ENV === "production" && !process.argv.includes("--forzar")) {
  console.error("Esto borra datos y NODE_ENV es production. Agrega --forzar si de verdad quieres seguirlo.");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("Falta DATABASE_URL en backend/.env");
  process.exit(1);
}

const DIA = 86_400_000;
const ARCHIVOS_SQL = ["schema.sql", "ajustes-reportes.sql", "ajustes-completo.sql"];

const cliente = new pg.Client({ connectionString: process.env.DATABASE_URL });
await cliente.connect();

async function crearEsquema() {
  // schema.sql solo conoce sus propias tablas: las que agregaron los ajustes se borran aquí primero.
  await cliente.query("DROP TABLE IF EXISTS alertas, restablecimientos, reporte_fotos CASCADE");
  for (const archivo of ARCHIVOS_SQL) {
    await cliente.query(readFileSync(new URL(archivo, import.meta.url), "utf8"));
  }
  console.log("Esquema creado.");
}

// Generador pseudoaleatorio con semilla: la demostración sale igual cada vez.
function crearAzar(semilla) {
  let a = semilla;
  const siguiente = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    siguiente,
    entre: (min, max) => min + siguiente() * (max - min),
    de: (lista) => lista[Math.floor(siguiente() * lista.length)],
  };
}

// Las fotos de demostración son imágenes con una etiqueta que lo dice. No hay fotos reales de baches.
async function fotoDemo(clave, titulo, detalle) {
  const nombre = `demo-${clave}.svg`;
  const escapar = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" role="img" aria-label="${escapar(titulo)}: ${escapar(detalle)}">
  <rect width="800" height="600" fill="#E2E8F0"/>
  <rect x="24" y="24" width="752" height="552" fill="none" stroke="#94A3B8" stroke-width="2" stroke-dasharray="10 8"/>
  <text x="400" y="290" text-anchor="middle" font-family="system-ui, sans-serif" font-size="34" font-weight="600" fill="#334155">${escapar(titulo)}</text>
  <text x="400" y="340" text-anchor="middle" font-family="system-ui, sans-serif" font-size="24" fill="#64748B">${escapar(detalle)}</text>
</svg>
`;
  await mkdir(CARPETA_FOTOS, { recursive: true });
  await writeFile(CARPETA_FOTOS + nombre, svg);
  return `/api/uploads/${nombre}`;
}

const SECTORES = [
  ["Gazcue", 18.466, -69.905], ["Zona Colonial", 18.4726, -69.8838], ["Ciudad Nueva", 18.4693, -69.889],
  ["Naco", 18.485, -69.928], ["Piantini", 18.471, -69.94], ["Bella Vista", 18.458, -69.938],
  ["Evaristo Morales", 18.479, -69.935], ["Los Prados", 18.488, -69.943], ["Mirador Sur", 18.454, -69.942],
  ["Villa Juana", 18.493, -69.906], ["Villa Francisca", 18.485, -69.897], ["Ensanche Quisqueya", 18.469, -69.917],
  ["La Esperilla", 18.473, -69.915], ["Miraflores", 18.489, -69.925], ["Los Cacicazgos", 18.465, -69.947],
];

const DESCRIPCIONES = {
  1: [
    "Bache profundo en medio de la calle, los carros se desvían para evitarlo.",
    "Hueco grande junto a la acera que se llena de agua cuando llueve.",
    "Varios huecos seguidos en la avenida, una motocicleta cayó ayer.",
    "El asfalto se hundió frente a la farmacia y ya parece un cráter.",
    "Bache sin señalizar en la curva, es peligroso de noche.",
  ],
  2: [
    "Montón de basura acumulado en la esquina desde hace una semana.",
    "El contenedor está desbordado y los desechos llegan hasta la calle.",
    "El camión no pasa desde hace días y la basura se está regando.",
    "Escombros abandonados frente al colegio bloquean parte de la acera.",
    "Vertedero improvisado en el solar vacío, con mal olor y mosquitos.",
  ],
  3: [
    "Tres postes seguidos sin luz, la calle queda completamente oscura.",
    "La lámpara del parque parpadea y se apaga cada noche.",
    "Poste de luz inclinado con los cables a poca altura.",
    "Calle sin alumbrado desde hace dos semanas, ya hubo robos.",
    "Luminarias del puente peatonal apagadas.",
  ],
  4: [
    "Sin energía desde la madrugada en toda la cuadra.",
    "Los apagones se repiten cada tarde y se dañan los equipos.",
    "Transformador haciendo ruido fuerte y echando chispas.",
    "Bajón de voltaje constante, las neveras no arrancan.",
    "Cable caído sobre la acera después de la lluvia.",
  ],
  5: [
    "Asaltos frecuentes en la parada de guaguas por las noches.",
    "Jóvenes vendiendo drogas en la esquina del parque a cualquier hora.",
    "Robaron dos motores esta semana en la misma calle.",
    "Un solar abandonado sirve de refugio para delincuentes.",
    "Falta patrullaje en la zona y los comercios cierran temprano.",
  ],
};
const EN_PROCESO = [
  "Cuadrilla programada para esta semana.", "Equipo en el lugar evaluando el daño.",
  "Se asignó personal y se espera el material.", "Visita técnica realizada, se coordina la reparación.",
];
const RESUELTO = {
  1: "Bache rellenado y asfaltado.", 2: "Se recogió la basura y se limpió el punto.",
  3: "Luminarias reemplazadas.", 4: "Servicio restablecido tras cambiar el transformador.",
  5: "Patrullaje reforzado en la zona.",
};

// Cada fila es una situación que la demostración quiere poder mostrar.
// [categoría, estado, días atrás, quién reporta]
const PLAN = [
  ...[[1, 55], [1, 48], [2, 44], [2, 41], [2, 36], [3, 33], [3, 29], [1, 25], [4, 21], [4, 17], [2, 12]].map(([c, d]) => [c, "Resuelto", d]),
  ...[[1, 14], [1, 10], [2, 9], [3, 7], [4, 6], [1, 5], [2, 4], [3, 3]].map(([c, d]) => [c, "En proceso", d]),
  // Pendientes de más de 7 días: abren alertas de reporte estancado.
  [1, "Pendiente", 11], [2, "Pendiente", 9], [5, "Pendiente", 12], [5, "Pendiente", 9],
  [4, "Pendiente", 2], [1, "Pendiente", 1.5], [2, "Pendiente", 1], [1, "Pendiente", 0.4], [3, "Pendiente", 0.2], [5, "Pendiente", 0.1],
  [2, "Sin asignar", 6], [1, "Sin asignar", 3],
  [1, "Falso", 20, "carlos"], [2, "Falso", 18, "carlos"], [3, "Falso", 15, "carlos"],
  [1, "Duplicado", 10.5], [3, "Cancelado", 8],
];

// Para el piloto la cuenta de administración se pide antes de tocar nada, porque crear el esquema borra las tablas.
async function cargarPiloto() {
  const correo = (process.env.ADMIN_CORREO ?? "").trim().toLowerCase();
  const contrasena = process.env.ADMIN_CONTRASENA ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) || contrasena.length < 8) {
    console.error("Define ADMIN_CORREO y ADMIN_CONTRASENA (mínimo 8 caracteres) para crear la cuenta de administración.");
    process.exit(1);
  }
  await crearEsquema();
  const datos = JSON.parse(readFileSync(new URL("../../docs/datos-prueba/datos-prueba.json", import.meta.url), "utf8"));
  for (const c of datos.categorias) await cliente.query("INSERT INTO categorias (id, nombre) VALUES ($1, $2)", [c.id, c.nombre]);
  for (const z of datos.zonas) {
    await cliente.query("INSERT INTO zonas (id, nombre, municipio, poligono) VALUES ($1, $2, $3, $4)", [z.id, z.nombre, z.municipio, z.poligono]);
  }
  await cliente.query(
    "INSERT INTO usuarios (nombre, correo, contrasena_hash, rol_id) VALUES ('Administración VozRD', $1, $2, (SELECT id FROM roles WHERE nombre = 'administrador'))",
    [correo, await bcrypt.hash(contrasena, 10)]
  );
  for (const tabla of ["categorias", "zonas"]) {
    await cliente.query(`SELECT setval(pg_get_serial_sequence('${tabla}', 'id'), (SELECT max(id) FROM ${tabla}))`);
  }
  console.log(`Piloto listo: ${datos.categorias.length} categorías, 1 zona y la cuenta ${correo}. Las instituciones se registran desde el panel.`);
}

try {
  if (modo === "piloto") {
    await cargarPiloto();
    await cliente.end();
    await pool?.end();
    process.exit(0);
  }
  if (modo !== "datos") await crearEsquema();
  if (modo === "esquema") process.exit(0);

  const datos = JSON.parse(readFileSync(new URL("../../docs/datos-prueba/datos-prueba.json", import.meta.url), "utf8"));
  const zona = datos.zonas[0];
  const azar = crearAzar(2026);
  const ahora = Date.now();
  const hora = (ms) => new Date(ms);

  await cliente.query(`TRUNCATE alertas, restablecimientos, notificaciones, reporte_fotos, historial_estados,
    reportes, cobertura, usuarios, zonas, categorias, instituciones RESTART IDENTITY CASCADE`);

  for (const c of datos.categorias) await cliente.query("INSERT INTO categorias (id, nombre) VALUES ($1, $2)", [c.id, c.nombre]);
  for (const z of datos.zonas) {
    await cliente.query("INSERT INTO zonas (id, nombre, municipio, poligono) VALUES ($1, $2, $3, $4)", [z.id, z.nombre, z.municipio, z.poligono]);
  }
  for (const i of datos.instituciones) {
    await cliente.query("INSERT INTO instituciones (id, nombre, correo, activa) VALUES ($1, $2, $3, $4)", [i.id, i.nombre, i.correoEncargado, i.activa]);
    for (const categoriaId of i.categorias) {
      await cliente.query("INSERT INTO cobertura (institucion_id, categoria_id, zona_id) VALUES ($1, $2, $3)", [i.id, categoriaId, i.zonaId]);
    }
  }

  const clave = await bcrypt.hash(datos.contrasenaDemo, 10);
  const usuarios = [...datos.usuarios, { id: 6, nombre: "Carlos Mejía", correo: "carlos.mejia@vozrd.test", rol: "ciudadano" }];
  // La Policía entró por última vez hace 20 días, para que la alerta de institución sin actividad se vea.
  const ultimoAcceso = { 1: 0, 2: 1, 3: 1, 4: 20, 5: 2, 6: 5 };
  for (const u of usuarios) {
    await cliente.query(
      `INSERT INTO usuarios (id, nombre, correo, contrasena_hash, rol_id, institucion_id, ultimo_acceso)
       VALUES ($1, $2, $3, $4, (SELECT id FROM roles WHERE nombre = $5), $6, $7)`,
      [u.id, u.nombre, u.correo, clave, u.rol, u.institucionId ?? null, hora(ahora - ultimoAcceso[u.id] * DIA)]
    );
  }
  const encargadoDe = { 1: 2, 2: 3, 3: 4 };
  const institucionDe = { 1: 1, 2: 1, 3: 1, 4: 2, 5: 3 };
  const categoria = (id) => datos.categorias.find((c) => c.id === id).nombre;

  async function insertar(r) {
    const { rows: [{ id }] } = await cliente.query(
      `INSERT INTO reportes (codigo, categoria_id, descripcion, sector, latitud, longitud, zona_id, institucion_id, usuario_id,
         dispositivo_id, correo_contacto, estado, creado_en, actualizado_en, posible_duplicado_de, duplicado_de)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) RETURNING id`,
      [r.codigo ?? generarCodigo(), r.categoriaId, r.descripcion, r.sector, r.latitud, r.longitud, zona.id, r.institucionId ?? null,
        r.usuarioId ?? null, r.usuarioId ? null : (r.dispositivoId ?? "demo-dispositivo"), r.correoContacto ?? null, r.estado,
        r.historial[0].creado, r.historial.at(-1).creado, r.posibleDuplicadoDe ?? null, r.duplicadoDe ?? null]
    );
    for (const [i, url] of r.fotos.entries()) {
      await cliente.query("INSERT INTO reporte_fotos (reporte_id, url, orden) VALUES ($1, $2, $3)", [id, url, i + 1]);
    }
    for (const h of r.historial) {
      await cliente.query(
        `INSERT INTO historial_estados (reporte_id, estado_anterior, estado_nuevo, comentario, evidencia_url, usuario_id, creado_en)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [id, h.estadoAnterior ?? null, h.estadoNuevo, h.comentario ?? null, h.evidencia ?? null, h.usuarioId ?? null, h.creado]
      );
    }
    return id;
  }

  // Los cinco reportes del archivo de datos de prueba, con sus códigos.
  for (const r of datos.reportes) {
    const fotos = await Promise.all(r.fotos.map((f) => fotoDemo(f.replace(/\.\w+$/, ""), "Foto de demostración", `${categoria(r.categoriaId)} en ${r.sector}`)));
    const historial = [];
    for (const h of r.historial) {
      historial.push({
        ...h,
        creado: new Date(h.creado),
        evidencia: h.evidencia ? await fotoDemo(h.evidencia.replace(/\.\w+$/, ""), "Evidencia de demostración", `${categoria(r.categoriaId)} en ${r.sector}`) : null,
      });
    }
    await insertar({ ...r, fotos, historial });
  }

  // Un punto del sector, dentro del polígono de la zona.
  const sectoresDentro = SECTORES.filter(([, lat, lng]) => dentroDePoligono(lng, lat, zona.poligono));
  if (sectoresDentro.length < SECTORES.length) console.warn(`${SECTORES.length - sectoresDentro.length} sectores caen fuera del polígono y no se usan.`);
  function lugar(sector) {
    const [nombre, lat, lng] = sector;
    for (;;) {
      const punto = [lat + azar.entre(-0.0015, 0.0015), lng + azar.entre(-0.0015, 0.0015)];
      if (dentroDePoligono(punto[1], punto[0], zona.poligono)) return { sector: nombre, latitud: +punto[0].toFixed(6), longitud: +punto[1].toFixed(6) };
    }
  }

  const autores = ["ana", "anonimo", "correo", "ana", "anonimo", "carlos-no"];
  const generados = {};
  for (const [n, [categoriaId, estado, dias, quien]] of PLAN.entries()) {
    const creado = ahora - dias * DIA;
    const sitio = lugar(azar.de(sectoresDentro));
    const autor = quien ?? autores[n % autores.length];
    const usuarioId = autor === "ana" ? 5 : autor === "carlos" ? 6 : null;
    const institucionId = estado === "Sin asignar" ? null : institucionDe[categoriaId];
    const encargado = encargadoDe[institucionDe[categoriaId]];
    const descripcion = DESCRIPCIONES[categoriaId][n % DESCRIPCIONES[categoriaId].length];
    const foto = await fotoDemo(`g${n + 1}`, "Foto de demostración", `${categoria(categoriaId)} en ${sitio.sector}`);

    const historial = [{ estadoNuevo: "Pendiente", usuarioId, creado: hora(creado) }];
    const paso = (estadoAnterior, estadoNuevo, ms, extra = {}) => historial.push({ estadoAnterior, estadoNuevo, usuarioId: encargado, creado: hora(ms), ...extra });
    if (estado === "En proceso" || estado === "Resuelto") {
      const respuesta = creado + azar.entre(2, Math.min(36, dias * 24 * 0.5)) * 3_600_000;
      paso("Pendiente", "En proceso", respuesta, { comentario: azar.de(EN_PROCESO) });
      if (estado === "Resuelto") {
        const fin = Math.min(ahora - 3_600_000, creado + azar.entre(1, 6) * DIA);
        paso("En proceso", "Resuelto", Math.max(fin, respuesta + 3_600_000), {
          comentario: RESUELTO[categoriaId],
          evidencia: await fotoDemo(`g${n + 1}-resuelto`, "Evidencia de demostración", `${categoria(categoriaId)} en ${sitio.sector}`),
        });
      }
    }
    if (estado === "Sin asignar") {
      paso("Pendiente", "Sin asignar", creado + 3 * 3_600_000, {
        comentario: categoriaId === 2 ? "No corresponde: el solar es privado y le toca a su propietario." : "No corresponde: la calle está a cargo de Obras Públicas.",
      });
    }
    if (estado === "Falso") {
      paso("Pendiente", "Falso", creado + 5 * 3_600_000, { comentario: "La foto no corresponde al lugar indicado." });
    }
    if (estado === "Cancelado") {
      historial.push({ estadoAnterior: "Pendiente", estadoNuevo: "Cancelado", usuarioId, creado: hora(creado + 2 * 3_600_000), comentario: "Ya lo arreglaron los vecinos" });
    }

    generados[n] = await insertar({
      categoriaId, estado, descripcion, ...sitio, usuarioId, institucionId, fotos: [foto], historial,
      dispositivoId: `demo-dispositivo-${n + 1}`, correoContacto: autor === "correo" ? `vecino${n + 1}@vozrd.test` : null,
    });
  }

  // Un duplicado confirmado y un posible duplicado, con los reportes cercanos que cada uno necesita.
  const indice = (categoriaId, estado, dias) => PLAN.findIndex((p) => p[0] === categoriaId && p[1] === estado && p[2] === dias);
  const estancado = generados[indice(1, "Pendiente", 11)];
  const duplicado = generados[indice(1, "Duplicado", 10.5)];
  const { rows: [origen] } = await cliente.query("SELECT latitud, longitud FROM reportes WHERE id = $1", [estancado]);
  await cliente.query(
    `UPDATE reportes SET latitud = $2::numeric + 0.0001, longitud = $3, duplicado_de = $4 WHERE id = $1`,
    [duplicado, origen.latitud, origen.longitud, estancado]
  );
  await cliente.query(
    `INSERT INTO historial_estados (reporte_id, estado_anterior, estado_nuevo, comentario, usuario_id, creado_en)
     SELECT $1, 'Pendiente', 'Duplicado', 'Duplicado del reporte ' || o.codigo, 2, d.creado_en + interval '4 hours'
     FROM reportes d, reportes o WHERE d.id = $1 AND o.id = $2`,
    [duplicado, estancado]
  );
  const reciente = generados[indice(1, "Pendiente", 0.4)];
  const previo = generados[indice(1, "Pendiente", 1.5)];
  const { rows: [cerca] } = await cliente.query("SELECT latitud, longitud FROM reportes WHERE id = $1", [previo]);
  await cliente.query(
    "UPDATE reportes SET latitud = $2::numeric + 0.0002, longitud = $3, sector = (SELECT sector FROM reportes WHERE id = $4), posible_duplicado_de = $4 WHERE id = $1",
    [reciente, cerca.latitud, cerca.longitud, previo]
  );

  // Carlos acumula tres reportes falsos: es la alerta de reincidencia.
  await cliente.query(
    "INSERT INTO alertas (tipo, usuario_id, mensaje) VALUES ('reincidencia', 6, 'Una cuenta acumula 3 reportes marcados como falsos. Conviene revisarla.')"
  );

  for (const tabla of ["categorias", "zonas", "instituciones", "usuarios", "reportes"]) {
    await cliente.query(`SELECT setval(pg_get_serial_sequence('${tabla}', 'id'), (SELECT max(id) FROM ${tabla}))`);
  }

  // Las alertas de reportes estancados e instituciones sin actividad las abre la revisión real.
  fijarEnvio(async () => {});
  const revision = await revisarAlertas();

  const [{ total }] = (await cliente.query("SELECT count(*)::int AS total FROM reportes")).rows;
  console.log(`Datos cargados: ${total} reportes, ${usuarios.length} usuarios, ${revision.nuevas + 1} alertas abiertas.`);
  console.log(`Todas las cuentas usan la contraseña ${datos.contrasenaDemo}. Administrador: admin@vozrd.test`);
} finally {
  await cliente.end();
  await pool?.end();
}
