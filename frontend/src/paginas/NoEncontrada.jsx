import { Link } from "react-router-dom";
import PantallaEstado from "../componentes/PantallaEstado.jsx";

export default function NoEncontrada() {
  return (
    <div className="pagina pagina-angosta">
      <PantallaEstado
        principal
        titulo="Esta página no existe"
        acciones={
          <>
            <Link className="boton boton-primario" to="/">Ir al inicio</Link>
            <Link className="boton boton-secundario" to="/consultar">Consultar un reporte</Link>
          </>
        }
      >
        <p>Puede que el enlace esté incompleto o que la página se haya movido.</p>
      </PantallaEstado>
    </div>
  );
}
