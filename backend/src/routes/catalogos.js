import { Router } from "express";
import { asincrono } from "../util/errores.js";
import { consultar } from "../util/bd.js";

// Listas públicas que usan los formularios y los mapas (VOZ-23).
const router = Router();

router.get("/categorias", asincrono(async (_req, res) => {
  res.json(await consultar("SELECT id, nombre FROM categorias WHERE activa ORDER BY id"));
}));

router.get("/zonas", asincrono(async (_req, res) => {
  res.json(await consultar("SELECT id, nombre, municipio, poligono FROM zonas ORDER BY id"));
}));

export default router;
