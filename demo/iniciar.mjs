// Levanta VozRD completo en un solo comando: PostgreSQL incluido, datos de demostración,
// servidor y aplicación web. No necesita instalar PostgreSQL ni crear ninguna base a mano.
//
//   node demo/iniciar.mjs                 arranca (carga los datos la primera vez)
//   node demo/iniciar.mjs --reiniciar     borra y vuelve a cargar los datos de demostración
//   node demo/iniciar.mjs --reconstruir   fuerza la compilación de la aplicación web
//   node demo/iniciar.mjs --sin-navegador no abre el navegador
//
// Variables opcionales: DEMO_PUERTO (4000), DEMO_PUERTO_BD (54329) y DEMO_DATABASE_URL para usar
// un PostgreSQL que ya tengas en lugar del incluido.

import { exec, spawn } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, "..");
const backend = path.join(raiz, "backend");
const frontend = path.join(raiz, "frontend");
const datosBd = path.join(aqui, ".datos", "postgres");

const args = new Set(process.argv.slice(2));
const PUERTO = Number(process.env.DEMO_PUERTO || 4000);
const PUERTO_BD = Number(process.env.DEMO_PUERTO_BD || 54329);
const CLAVE_BD = "vozrd-demo";
const NOMBRE_BD = "vozrd_demo";
const URL_APP = `http://localhost:${PUERTO}`;

const decir = (texto) => console.log(`\n[VozRD] ${texto}`);

function fallar(mensaje) {
  console.error(`\n[VozRD] No se pudo continuar.\n${mensaje}\n`);
  process.exit(1);
}

const versionNode = Number(process.versions.node.split(".")[0]);
if (versionNode < 20) {
  fallar(`Se necesita Node.js 20 o más nuevo y esta computadora tiene la ${process.versions.node}. Descarga la versión LTS desde https://nodejs.org`);
}

if (versionNode < 22) {
  console.log(`[VozRD] Se probó con Node.js 22 y esta computadora tiene la ${process.versions.node}. Debería funcionar, pero si algo falla, instala la versión LTS más reciente.`);
}

// En Windows, el PostgreSQL incluido falla al crear su base si la ruta tiene tildes o eñes (probado
// con "Tecnológico" en la ruta). Con un PostgreSQL propio (DEMO_DATABASE_URL) la ruta no importa.
const rutaConCaracteresEspeciales = (ruta) => /[^\x20-\x7e]/.test(ruta);
if (process.platform === "win32" && !process.env.DEMO_DATABASE_URL && rutaConCaracteresEspeciales(raiz)) {
  fallar(
    `La ruta de la carpeta tiene tildes o caracteres especiales:\n${raiz}\n` +
      "PostgreSQL no puede crear su base de datos ahí. Copia la carpeta a una ruta sencilla, por ejemplo\n" +
      "C:\\VozRD (sin tildes y fuera de OneDrive), y vuelve a abrir iniciar-demo.bat desde esa copia."
  );
}
if (process.platform === "win32" && /onedrive/i.test(raiz)) {
  console.log("[VozRD] Aviso: la carpeta está dentro de OneDrive, que puede bloquear los archivos de la base de datos. Si algo falla, usa una copia en C:\\VozRD.");
}

// Ejecuta un comando y espera a que termine. En Windows npm es un .cmd, por eso va con shell.
function correr(comando, argumentos, opciones = {}) {
  return new Promise((resolver, rechazar) => {
    const hijo = spawn(comando, argumentos, { stdio: "inherit", shell: comando === "npm", ...opciones });
    hijo.on("error", rechazar);
    hijo.on("exit", (codigo) => (codigo === 0 ? resolver() : rechazar(new Error(`${comando} ${argumentos.join(" ")} terminó con código ${codigo}`))));
  });
}

async function instalarSiFalta(carpeta, nombre) {
  if (existsSync(path.join(carpeta, "node_modules"))) return;
  decir(`Instalando dependencias de ${nombre}. Solo pasa la primera vez y tarda un par de minutos.`);
  await correr("npm", ["install", "--no-audit", "--no-fund"], { cwd: carpeta });
}

function modificadoMasReciente(carpeta) {
  let mayor = 0;
  for (const entrada of readdirSync(carpeta, { withFileTypes: true })) {
    const ruta = path.join(carpeta, entrada.name);
    mayor = Math.max(mayor, entrada.isDirectory() ? modificadoMasReciente(ruta) : statSync(ruta).mtimeMs);
  }
  return mayor;
}

// La aplicación web se compila una vez y la sirve el propio servidor. Si el código cambió
// (por ejemplo después de un git pull), se vuelve a compilar.
async function compilarSiHaceFalta() {
  const indice = path.join(frontend, "dist", "index.html");
  const desactualizada = existsSync(indice) && modificadoMasReciente(path.join(frontend, "src")) > statSync(indice).mtimeMs;
  if (existsSync(indice) && !desactualizada && !args.has("--reconstruir")) return;
  decir("Compilando la aplicación web.");
  await correr("npm", ["run", "build"], { cwd: frontend });
}

function puertoLibre(puerto) {
  return new Promise((resolver) => {
    const probe = net.createServer();
    probe.once("error", () => resolver(false));
    probe.once("listening", () => probe.close(() => resolver(true)));
    probe.listen(puerto, "127.0.0.1");
  });
}

const abrirNavegador = (url) => {
  const orden = process.platform === "win32" ? `start "" "${url}"` : process.platform === "darwin" ? `open "${url}"` : `xdg-open "${url}"`;
  exec(orden, () => {});
};

async function esperarServidor() {
  for (let intento = 0; intento < 60; intento++) {
    try {
      const respuesta = await fetch(`${URL_APP}/api/health`);
      if (respuesta.ok) return;
    } catch {
      // El servidor todavía está arrancando.
    }
    await new Promise((listo) => setTimeout(listo, 500));
  }
  throw new Error("El servidor no respondió en 30 segundos");
}

const paraDetener = [];
let deteniendo = false;
async function detener(codigo = 0) {
  if (deteniendo) return;
  deteniendo = true;
  console.log("\n[VozRD] Deteniendo la demostración.");
  for (const cierre of paraDetener.reverse()) {
    try {
      await cierre();
    } catch (error) {
      console.error(`[VozRD] ${error.message}`);
    }
  }
  process.exit(codigo);
}
process.on("SIGINT", () => detener());
process.on("SIGTERM", () => detener());

// Devuelve la DATABASE_URL de una base lista para usar: la que se indicó, una incluida que ya
// estaba corriendo, o una nueva que se crea y arranca aquí.
async function prepararBaseDeDatos(pg) {
  if (process.env.DEMO_DATABASE_URL) {
    decir("Usando el PostgreSQL indicado en DEMO_DATABASE_URL.");
    return process.env.DEMO_DATABASE_URL;
  }

  const url = `postgresql://postgres:${CLAVE_BD}@localhost:${PUERTO_BD}/${NOMBRE_BD}`;
  const intentarConexion = async (base) => {
    const cliente = new pg.Client({ connectionString: url.replace(`/${NOMBRE_BD}`, `/${base}`), connectionTimeoutMillis: 1500 });
    try {
      await cliente.connect();
      return true;
    } catch {
      return false;
    } finally {
      await cliente.end().catch(() => {});
    }
  };

  // Una ejecución anterior pudo cerrarse a la fuerza y dejar PostgreSQL encendido.
  if (await intentarConexion("postgres")) {
    decir("PostgreSQL de la demostración ya estaba encendido. Se reutiliza.");
  } else {
    if (!(await puertoLibre(PUERTO_BD))) {
      fallar(`El puerto ${PUERTO_BD} lo usa otro programa. Cierra ese programa o usa otro puerto con DEMO_PUERTO_BD.`);
    }
    let EmbeddedPostgres;
    try {
      ({ default: EmbeddedPostgres } = await import("embedded-postgres"));
    } catch {
      fallar("Falta instalar las dependencias de la demostración. Ejecuta `npm install` dentro de la carpeta demo.");
    }
    const servidor = new EmbeddedPostgres({
      databaseDir: datosBd,
      user: "postgres",
      password: CLAVE_BD,
      port: PUERTO_BD,
      persistent: true,
      initdbFlags: ["--encoding=UTF8", "--locale=C", "--locale-provider=builtin", "--builtin-locale=C.UTF-8"],
      onLog: () => {},
      onError: () => {},
    });
    if (!existsSync(path.join(datosBd, "PG_VERSION"))) {
      decir("Creando la base de datos de la demostración.");
      await servidor.initialise();
    }
    decir("Encendiendo PostgreSQL.");
    await servidor.start();
    paraDetener.push(() => servidor.stop());
  }

  if (!(await intentarConexion(NOMBRE_BD))) {
    const admin = new pg.Client({ connectionString: url.replace(`/${NOMBRE_BD}`, "/postgres") });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${NOMBRE_BD}`);
    await admin.end();
  }
  return url;
}

async function hayDatos(pg, urlBd) {
  const cliente = new pg.Client({ connectionString: urlBd });
  await cliente.connect();
  try {
    const { rows } = await cliente.query("SELECT to_regclass('public.reportes') IS NOT NULL AS existe");
    if (!rows[0].existe) return false;
    const { rows: [{ total }] } = await cliente.query("SELECT count(*)::int AS total FROM reportes");
    return total > 0;
  } finally {
    await cliente.end();
  }
}

async function principal() {
  console.log("VozRD, demostración local");

  await instalarSiFalta(backend, "el servidor");
  await instalarSiFalta(frontend, "la aplicación web");
  await compilarSiHaceFalta();

  if (!(await puertoLibre(PUERTO))) {
    fallar(`El puerto ${PUERTO} ya está en uso, quizá por otra copia de la demostración. Ciérrala o usa otro puerto con DEMO_PUERTO.`);
  }

  const pg = createRequire(path.join(backend, "package.json"))("pg");
  const urlBd = await prepararBaseDeDatos(pg);

  const entorno = {
    ...process.env,
    NODE_ENV: "development",
    DATABASE_URL: urlBd,
    JWT_SECRET: "demostracion-local-de-vozrd",
    PORT: String(PUERTO),
    FRONTEND_URL: URL_APP,
    // Sin SMTP configurado, los correos se muestran en esta consola en lugar de enviarse.
    SMTP_HOST: "",
  };

  if (args.has("--reiniciar") || !(await hayDatos(pg, urlBd))) {
    decir("Cargando los datos de demostración.");
    await correr(process.execPath, ["db/seed.js", "todo"], { cwd: backend, env: entorno });
  }

  decir("Encendiendo el servidor.");
  const servidor = spawn(process.execPath, ["src/index.js"], { cwd: backend, env: entorno, stdio: "inherit" });
  paraDetener.push(() => servidor.kill());
  servidor.on("exit", (codigo) => {
    if (!deteniendo) {
      console.error(`\n[VozRD] El servidor se detuvo solo (código ${codigo}). Revisa los mensajes de arriba.`);
      detener(1);
    }
  });

  await esperarServidor();

  console.log(`
[VozRD] Todo listo en ${URL_APP}

Cuentas de la demostración, todas con la contraseña Demo1234!
  Administrador   admin@vozrd.test
  Institución     encargado.ayuntamiento@vozrd.test
  Institución     encargado.edesur@vozrd.test
  Institución     encargado.policia@vozrd.test
  Ciudadano       ana.perez@vozrd.test

Para detener la demostración presiona Ctrl+C en esta ventana.
`);
  if (!args.has("--sin-navegador")) abrirNavegador(URL_APP);
}

principal().catch((error) => {
  console.error(`\n[VozRD] ${error.message}`);
  detener(1);
});
