import { Link, Navigate, useLocation } from "react-router-dom";
import { inicioDelRol, useSesion } from "../sesion.jsx";
import Cargando from "./Cargando.jsx";
import PantallaEstado from "./PantallaEstado.jsx";

export default function RutaProtegida({ roles, children }) {
  const { usuario, rol, verificando } = useSesion();
  const ubicacion = useLocation();

  if (verificando) return <div className="pagina"><Cargando texto="Revisando tu sesión..." /></div>;
  if (!usuario) return <Navigate to="/ingresar" state={{ desde: ubicacion.pathname + ubicacion.search }} replace />;
  if (roles && !roles.includes(rol)) {
    return (
      <div className="pagina pagina-angosta">
        <PantallaEstado
          principal
          titulo="Esta sección no es para tu cuenta"
          acciones={
            <Link className="boton boton-primario" to={inicioDelRol(rol)}>
              Ir a mi página principal
            </Link>
          }
        >
          <p>Entraste como {rol}, y esta pantalla es para otro tipo de cuenta.</p>
        </PantallaEstado>
      </div>
    );
  }
  return children;
}
