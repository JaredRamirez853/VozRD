import express from "express";
import cors from "cors";
import health from "./routes/health.js";
import catalogos from "./routes/catalogos.js";
import instituciones from "./routes/instituciones.js";
import reportes from "./routes/reportes.js";
import { CARPETA_FOTOS } from "./servicios/fotos.js";
import { manejarErrores } from "./util/errores.js";

const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173" }));
app.use(express.json());

app.use("/api/health", health);
app.use("/api", catalogos);
app.use("/api/instituciones", instituciones);
app.use("/api/reportes", reportes);
app.use("/api/uploads", express.static(CARPETA_FOTOS)); // provisional, hasta VOZ-29

// Cada integrante agrega sus rutas aquí, una línea por módulo. Ejemplo:
// import auth from "./routes/auth.js";
// app.use("/api/auth", auth);

app.use((_req, res) => res.status(404).json({ error: "Ruta no encontrada" }));
app.use(manejarErrores);

export default app;
