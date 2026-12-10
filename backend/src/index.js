import "dotenv/config";
import app from "./app.js";
import { revisarAlertas } from "./servicios/revision.js";

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`VozRD backend escuchando en el puerto ${port}`));

// Revisión de alertas al arrancar y después una vez al día.
if (process.env.DATABASE_URL) {
  const revisar = () => revisarAlertas().catch((err) => console.error("Falló la revisión de alertas:", err.message));
  revisar();
  setInterval(revisar, 24 * 60 * 60 * 1000).unref();
}
