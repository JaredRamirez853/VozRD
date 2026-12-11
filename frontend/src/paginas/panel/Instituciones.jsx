import { Link } from "react-router-dom";
import { api } from "../../api.js";
import Cargando from "../../componentes/Cargando.jsx";
import PantallaEstado, { ErrorDeCarga } from "../../componentes/PantallaEstado.jsx";
import { useCargar } from "../../hooks/cargar.js";

// Resume la cobertura como "Baches, Basura en Distrito Nacional". La cobertura viene como pares categoría y zona.
export function resumirCobertura(cobertura) {
  if (!cobertura.length) return "Sin cobertura";
  const porZona = new Map();
  for (const { zona, categoria } of cobertura) {
    if (!porZona.has(zona)) porZona.set(zona, new Set());
    porZona.get(zona).add(categoria);
  }
  return [...porZona].map(([zona, categorias]) => `${[...categorias].join(", ")} en ${zona}`).join(". ");
}

export default function Instituciones() {
  const { datos, cargando, error, recargar } = useCargar(() => api.get("/instituciones"), []);

  return (
    <div className="pagina">
      <div className="cabecera-pagina">
        <div>
          <h1>Instituciones</h1>
          <p>Quién atiende qué categoría en qué zona. Cada reporte llega a la institución que lo cubre.</p>
        </div>
        <Link className="boton boton-primario" to="/panel/instituciones/nueva">Registrar una institución</Link>
      </div>

      {cargando && <Cargando texto="Cargando instituciones..." />}
      {error && <ErrorDeCarga error={error} alReintentar={recargar} que="las instituciones" />}
      {datos?.length === 0 && (
        <PantallaEstado titulo="Todavía no hay instituciones" acciones={<Link className="boton boton-primario" to="/panel/instituciones/nueva">Registrar una institución</Link>}>
          <p>Sin instituciones, los reportes quedan sin asignar y llegan a la administración.</p>
        </PantallaEstado>
      )}
      {datos?.length > 0 && (
        <div className="tabla-contenedor">
          <table className="tabla tabla-responsiva">
            <thead>
              <tr>
                <th scope="col">Institución</th>
                <th scope="col">Contacto</th>
                <th scope="col">Cobertura</th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {datos.map((i) => (
                <tr key={i.id}>
                  <td data-etiqueta="Institución" className="sin-etiqueta"><Link className="fila-enlace" to={`/panel/instituciones/${i.id}`}>{i.nombre}</Link></td>
                  <td data-etiqueta="Contacto">{i.correo}{i.telefono && <><br />{i.telefono}</>}</td>
                  <td data-etiqueta="Cobertura">{resumirCobertura(i.cobertura)}</td>
                  <td data-etiqueta="Estado">
                    {i.activa && !i.sinActividad ? "Activa" : "Inactiva"}
                    {i.activa && i.sinActividad && <span className="marca-duplicado">Sin ingresar en 15 días</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
