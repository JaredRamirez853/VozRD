import express from "express";
import cors from "cors";
import health from "./routes/health.js";

const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173" }));
app.use(express.json());

app.use("/api/health", health);

// Cada integrante agrega sus rutas aquí, una línea por módulo. Ejemplo:
// import auth from "./routes/auth.js";
// app.use("/api/auth", auth);

app.use((_req, res) => res.status(404).json({ error: "Ruta no encontrada" }));

export default app;
