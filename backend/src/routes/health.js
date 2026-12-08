import { Router } from "express";
import { dbOk } from "../db.js";

const router = Router();

router.get("/", async (_req, res) => {
  res.json({ estado: "ok", servicio: "vozrd-backend", baseDeDatos: await dbOk() });
});

export default router;
