import { useEffect, useState } from "react";

// Pantalla inicial: confirma que el frontend se comunica con el backend.
export default function App() {
  const [estado, setEstado] = useState("Comprobando el servidor...");

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setEstado(`El servidor responde (${d.estado}). Base de datos: ${d.baseDeDatos}`))
      .catch(() => setEstado("No se pudo conectar con el servidor. Revisa que el backend esté corriendo."));
  }, []);

  return (
    <main style={{ fontFamily: "sans-serif", maxWidth: 640, margin: "3rem auto", padding: "0 1rem" }}>
      <h1>VozRD</h1>
      <p>Reporta los problemas de tu comunidad.</p>
      <p>{estado}</p>
    </main>
  );
}
