import Layout from "../components/Layout.jsx";
import { leerSesion, cerrarSesion } from "../sesion.js";

// Pantalla provisional tras iniciar sesión, hasta que existan las demás.
export default function Inicio() {
  const sesion = leerSesion();

  function salir() {
    cerrarSesion();
    window.location.hash = "#/acceso";
  }

  return (
    <Layout>
      <div className="tarjeta">
        <h2>Sesión iniciada</h2>
        <p>Tu rol es: <strong>{sesion?.rol ?? "desconocido"}</strong></p>
        <button className="boton" onClick={salir}>Cerrar sesión</button>
      </div>
    </Layout>
  );
}
