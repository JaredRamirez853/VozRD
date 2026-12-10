import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { useConexion } from "../hooks/conexion.js";
import { useCola } from "../hooks/cola.js";
import { useSesion } from "../sesion.jsx";

function enlacesDe(rol) {
  if (rol === "ciudadano") {
    return [
      { a: "/reportar", texto: "Reportar", destacado: true },
      { a: "/mis-reportes", texto: "Mis reportes" },
      { a: "/mapa", texto: "Mapa" },
      { a: "/consultar", texto: "Consultar un código" },
    ];
  }
  if (rol === "institucion") {
    return [
      { a: "/panel/bandeja", texto: "Bandeja" },
      { a: "/panel/estadisticas", texto: "Estadísticas" },
    ];
  }
  if (rol === "administrador") {
    return [
      { a: "/panel/bandeja", texto: "Bandeja" },
      { a: "/panel/instituciones", texto: "Instituciones" },
      { a: "/panel/estadisticas", texto: "Estadísticas" },
      { a: "/panel/alertas", texto: "Alertas", contador: true },
    ];
  }
  return [
    { a: "/reportar", texto: "Reportar", destacado: true },
    { a: "/consultar", texto: "Consultar un código" },
    { a: "/mapa", texto: "Mapa" },
  ];
}

export default function Encabezado() {
  const { usuario, rol, cerrarSesion } = useSesion();
  const enLinea = useConexion();
  const cola = useCola();
  const ubicacion = useLocation();
  const navegar = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const [alertasAbiertas, setAlertasAbiertas] = useState(0);

  useEffect(() => setAbierto(false), [ubicacion.pathname]);

  useEffect(() => {
    if (!abierto) return undefined;
    const alTeclear = (evento) => evento.key === "Escape" && setAbierto(false);
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [abierto]);

  // El administrador ve cuántas alertas esperan revisión; se actualiza al cambiar de pantalla.
  useEffect(() => {
    if (rol !== "administrador") return;
    api.get("/alertas?estado=abiertas").then((r) => setAlertasAbiertas(r.total)).catch(() => {});
  }, [rol, ubicacion.pathname]);

  function salir() {
    cerrarSesion();
    navegar("/");
  }

  return (
    <header className="encabezado">
      <div className="encabezado-interior">
        <Link to="/" className="marca" aria-label="VozRD, ir al inicio">
          Voz<span>RD</span>
        </Link>
        {!enLinea && <span className="conexion">Sin conexión</span>}
        <button
          type="button"
          className="boton boton-secundario boton-menu"
          aria-expanded={abierto}
          aria-controls="navegacion"
          onClick={() => setAbierto((v) => !v)}
        >
          {abierto ? "Cerrar menú" : "Menú"}
        </button>
        <nav id="navegacion" className={`nav${abierto ? " abierto" : ""}`} aria-label="Principal">
          {cola.length > 0 && (
            <NavLink to="/en-espera">
              En espera <span className="contador">{cola.length}</span>
            </NavLink>
          )}
          {enlacesDe(rol).map((enlace) => (
            <NavLink key={enlace.a} to={enlace.a} className={enlace.destacado ? "nav-destacado" : undefined}>
              {enlace.texto}
              {enlace.contador && alertasAbiertas > 0 && <span className="contador">{alertasAbiertas}</span>}
            </NavLink>
          ))}
          {usuario ? (
            <>
              <NavLink to="/perfil">Mi cuenta</NavLink>
              <button type="button" onClick={salir}>
                Salir
              </button>
            </>
          ) : (
            <NavLink to="/ingresar">Ingresar</NavLink>
          )}
        </nav>
      </div>
    </header>
  );
}
