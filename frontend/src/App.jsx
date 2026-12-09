import Instituciones from "./Instituciones.jsx";
import { useEffect, useState } from "react";

// Pantalla inicial: confirma que el frontend se comunica con el backend.
function Inicio() {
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
      <a href="/panel">Abrir panel institucional</a>
    </main>
  );
}

function Panel({ruta}) {
  const [rol, setRol] = useState(() =>
    import.meta.env.DEV ? sessionStorage.getItem("vozrd:rol-prueba") ?? "" : ""
  );

  function cambiarRol(evento) {
    const nuevoRol = evento.target.value;

    if (nuevoRol) {
      sessionStorage.setItem("vozrd:rol-prueba", nuevoRol);
    } else {
      sessionStorage.removeItem("vozrd:rol-prueba");
    }

    setRol(nuevoRol);
  }

  const rolRequerido = {
    "/panel/instituciones": "administrador",
    "/panel/bandeja": "institucion",
  }[ruta];

  const accesoDenegado = Boolean(rol && rolRequerido && rol !== rolRequerido);

  if (ruta !== "/panel" && !rolRequerido) {
    return (
      <main>
        <h1>Página del panel no encontrada</h1>
        <a href="/panel">Volver al panel</a>
      </main>
    );
  }

  return (
    <>
      <header>
        <a href="/">VozRD</a>
        <span> · Panel institucional</span>
      </header>

      {(rol === "administrador" || rol === "institucion") && (
        <nav aria-label="Panel">
          {rol === "administrador" && (
            <a href="/panel/instituciones">Instituciones</a>
          )}
          {rol === "institucion" && (
            <a href="/panel/bandeja">Bandeja de reportes</a>
          )}
        </nav>
      )}

      <main>
        <h1>Panel institucional</h1>
        <p>Selecciona una sesión de prueba para acceder a tu vista.</p>
        {import.meta.env.DEV && (
          <label>
            Rol de prueba
            <select value={rol} onChange={cambiarRol}>
              <option value="">Sin sesión</option>
              <option value="administrador">Administrador</option>
              <option value="institucion">Institución</option>
              <option value="ciudadano">Ciudadano</option>
            </select>
          </label>
        )}
        

        {accesoDenegado && <p>Acceso denegado.</p>}

        {!accesoDenegado && rol === "administrador" && <Instituciones />}
        {!accesoDenegado && rol === "institucion" && <h2>Bandeja de reportes</h2>}

        {rol === "" && <p>Inicia sesión para acceder al panel.</p>}
        
        {rol === "ciudadano" && !accesoDenegado && (
          <p>Tu cuenta no tiene acceso a este panel.</p>
        )}
      </main>
    </>
  );
}


export default function App() {
  const ruta = window.location.pathname;

  if (ruta === "/panel" || ruta.startsWith("/panel/")) {
    return <Panel ruta={ruta} />;
  }

  return <Inicio />;
}
