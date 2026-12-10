import { Link } from "react-router-dom";
import { useCatalogos } from "../hooks/catalogos.js";

export default function Pie() {
  const { zonas } = useCatalogos();
  const municipios = [...new Set(zonas.map((z) => z.municipio))];
  return (
    <footer className="pie">
      <div className="pie-interior">
        <p>
          VozRD, proyecto de Ingeniería de Software del ITLA.
          {municipios.length > 0 && ` Cobertura actual: ${municipios.join(", ")}.`}
        </p>
        <nav aria-label="Información">
          <Link to="/privacidad">Privacidad y condiciones</Link>
          <Link to="/consultar">Consultar un código</Link>
        </nav>
      </div>
    </footer>
  );
}
