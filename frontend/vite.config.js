import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// En desarrollo y en la vista previa, /api se reenvía al backend para evitar problemas de CORS.
const proxy = { "/api": "http://localhost:4000" };

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },
  preview: { port: 4173, proxy },
});
