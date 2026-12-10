import { useMemo, useState } from "react";
import { api, consulta } from "../api.js";
import Campo from "../componentes/Campo.jsx";
import { ErrorDeCarga } from "../componentes/PantallaEstado.jsx";
import { useCatalogos } from "../hooks/catalogos.js";
import { useCargar } from "../hooks/cargar.js";
import MapaReportes from "../mapa/MapaReportes.jsx";
import { plural } from "../util/formato.js";

const VACIOS = { categoriaId: "", estado: "", desde: "", hasta: "" };
const ESTADOS_DEL_MAPA = ["Pendiente", "En proceso", "Resuelto", "Sin asignar"];

export default function Mapa() {
  const { categorias, zonas } = useCatalogos();
  const [filtros, setFiltros] = useState(VACIOS);
  const { datos, cargando, error, recargar } = useCargar(() => api.get(`/mapa${consulta(filtros)}`), [JSON.stringify(filtros)]);
  const puntos = useMemo(() => (datos?.datos ?? []).map((p) => ({ ...p, foto: p.foto ?? null })), [datos]);

  const cambiar = (campo) => (e) => setFiltros((f) => ({ ...f, [campo]: e.target.value }));
  const hayFiltros = Object.values(filtros).some(Boolean);
  const rangoMalo = filtros.desde && filtros.hasta && filtros.desde > filtros.hasta;

  return (
    <div className="pagina">
      <div className="cabecera-pagina">
        <div>
          <h1>Mapa de reportes</h1>
          <p>Los problemas que la comunidad ha reportado y cómo van.</p>
        </div>
      </div>

      <form className="filtros" onSubmit={(e) => e.preventDefault()} aria-label="Filtros del mapa">
        <Campo id="mapa-categoria" como="select" etiqueta="Categoría" value={filtros.categoriaId} onChange={cambiar("categoriaId")}>
          <option value="">Todas</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </Campo>
        <Campo id="mapa-estado" como="select" etiqueta="Estado" value={filtros.estado} onChange={cambiar("estado")}>
          <option value="">Todos</option>
          {ESTADOS_DEL_MAPA.map((e) => <option key={e} value={e}>{e}</option>)}
        </Campo>
        <Campo id="mapa-desde" type="date" etiqueta="Desde" value={filtros.desde} onChange={cambiar("desde")} />
        <Campo id="mapa-hasta" type="date" etiqueta="Hasta" value={filtros.hasta} onChange={cambiar("hasta")} error={rangoMalo ? "La fecha final no puede ser anterior a la inicial" : undefined} />
        {hayFiltros && (
          <button type="button" className="boton boton-secundario" onClick={() => setFiltros(VACIOS)}>Quitar filtros</button>
        )}
      </form>

      {error ? (
        <ErrorDeCarga error={error} alReintentar={recargar} que="el mapa" />
      ) : (
        <>
          <p role="status" className="suave">
            {cargando
              ? "Cargando reportes..."
              : puntos.length
                ? `${plural(datos.total, "reporte", "reportes")} en el mapa${datos.total >= datos.limite ? `. Se muestran los ${datos.limite.toLocaleString("es-DO")} más recientes` : ""}.`
                : hayFiltros
                  ? "Ningún reporte coincide con estos filtros. Prueba con otro rango de fechas o quita los filtros."
                  : "Todavía no hay reportes en el mapa."}
          </p>
          <MapaReportes puntos={puntos} zonas={zonas} />
          <ul className="leyenda" aria-label="Qué significa cada marcador">
            {ESTADOS_DEL_MAPA.map((estado) => (
              <li key={estado}>
                <span className={`marcador marcador-${estado.toLowerCase().replace(" ", "-")}`} aria-hidden="true" />
                {estado}
              </li>
            ))}
          </ul>
          <p className="ayuda separado">El mapa no muestra los reportes cancelados, falsos ni duplicados.</p>
        </>
      )}
    </div>
  );
}
