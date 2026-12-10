import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import health from "./routes/health.js";
import catalogos from "./routes/catalogos.js";
import instituciones from "./routes/instituciones.js";
import reportes from "./routes/reportes.js";
import auth from "./routes/auth.js";
import misReportes from "./routes/misReportes.js";
import mapa from "./routes/mapa.js";
import estadisticas from "./routes/estadisticas.js";
import alertas from "./routes/alertas.js";
import { CARPETA_FOTOS } from "./servicios/fotos.js";
import { manejarErrores } from "./util/errores.js";

// Con el frontend compilado en esta ruta, un solo proceso sirve la API y la aplicación.
const DIST = process.env.FRONTEND_DIST || fileURLToPath(new URL("../../frontend/dist", import.meta.url));

const app = express();
// Detrás de un proxy inverso, la IP real llega en X-Forwarded-For. El valor es cuántos proxies hay delante.
if (process.env.TRUST_PROXY) app.set("trust proxy", Number(process.env.TRUST_PROXY));
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173" }));
app.use(express.json());

app.use("/api/health", health);
app.use("/api", catalogos);
app.use("/api/instituciones", instituciones);
app.use("/api/auth", auth);
app.use("/api/reportes", reportes);
app.use("/api/mis-reportes", misReportes);
app.use("/api/mapa", mapa);
app.use("/api/estadisticas", estadisticas);
app.use("/api/alertas", alertas);
app.use("/api/uploads", express.static(CARPETA_FOTOS)); // provisional, hasta VOZ-29

app.use("/api", (_req, res) => res.status(404).json({ error: "Ruta no encontrada" }));

if (existsSync(path.join(DIST, "index.html"))) {
  // Los archivos de /assets llevan el hash en el nombre, así que pueden quedarse en caché un año.
  app.use("/assets", express.static(path.join(DIST, "assets"), { immutable: true, maxAge: "1y" }));
  app.use("/assets", (_req, res) => res.sendStatus(404));
  app.use(express.static(DIST, { index: false }));
  // Las rutas de la aplicación (/mapa, /panel/bandeja) las resuelve el router del navegador.
  app.get("*", (_req, res) => res.sendFile(path.join(DIST, "index.html")));
}

app.use((_req, res) => res.status(404).json({ error: "Ruta no encontrada" }));
app.use(manejarErrores);

export default app;
