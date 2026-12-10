import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, consulta } from "../../api.js";
import Campo from "../../componentes/Campo.jsx";
import Cargando from "../../componentes/Cargando.jsx";
import EstadoChip from "../../componentes/EstadoChip.jsx";
import Paginacion from "../../componentes/Paginacion.jsx";
import PantallaEstado, { ErrorDeCarga } from "../../componentes/PantallaEstado.jsx";
import { useCargar } from "../../hooks/cargar.js";
import { useCatalogos } from "../../hooks/catalogos.js";
import MapaReportes from "../../mapa/MapaReportes.jsx";
import { useSesion } from "../../sesion.jsx";
import { ESTADOS, fecha } from "../../util/formato.js";

const FILTROS = ["estado", "categoriaId", "desde", "hasta", "sector", "q", "institucionId"];
const recortar = (texto, largo = 90) => (texto.length > largo ? `${texto.slice(0, largo).trimEnd()}...` : texto);

export default function Bandeja() {
  const { usuario, rol } = useSesion();
  const esAdmin = rol === "administrador";
  const { categorias, zonas } = useCatalogos();
  const [params, setParams] = useSearchParams();
  const vista = params.get("vista") === "mapa" ? "mapa" : "lista";
  const pagina = Math.max(1, Number(params.get("pagina")) || 1);
  const filtros = useMemo(() => Object.fromEntries(FILTROS.map((f) => [f, params.get(f) ?? ""])), [params]);
  const [borrador, setBorrador] = useState(filtros);
  const [instituciones, setInstituciones] = useState([]);

  useEffect(() => setBorrador(filtros), [filtros]);
  useEffect(() => {
    if (esAdmin) api.get("/instituciones").then(setInstituciones).catch(() => {});
  }, [esAdmin]);

  const { datos, cargando, error, recargar } = useCargar(
    () => api.get(`/reportes${consulta({ ...filtros, pagina, limite: vista === "mapa" ? 100 : 20 })}`),
    [params.toString()]
  );

  function aplicar(evento) {
    evento.preventDefault();
    const siguiente = new URLSearchParams();
    for (const [clave, valor] of Object.entries(borrador)) if (valor.trim()) siguiente.set(clave, valor.trim());
    if (vista === "mapa") siguiente.set("vista", "mapa");
    setParams(siguiente);
  }

  function ir(cambios) {
    const siguiente = new URLSearchParams(params);
    for (const [clave, valor] of Object.entries(cambios)) {
      if (valor) siguiente.set(clave, valor);
      else siguiente.delete(clave);
    }
    setParams(siguiente);
  }

  const cambiar = (campo) => (e) => setBorrador((b) => ({ ...b, [campo]: e.target.value }));
  const hayFiltros = FILTROS.some((f) => filtros[f]);
  const puntos = useMemo(
    () => (datos?.datos ?? []).map((r) => ({ id: r.id, estado: r.estado, categoria: r.categoria, fecha: r.creadoEn, latitud: r.latitud, longitud: r.longitud, foto: r.foto, enlace: `/panel/reportes/${r.id}`, textoEnlace: "Abrir en la bandeja" })),
    [datos]
  );

  return (
    <div className="pagina">
      <div className="cabecera-pagina">
        <div>
          <h1>{esAdmin ? "Bandeja de reportes" : `Bandeja de ${usuario.institucion}`}</h1>
          <p>{esAdmin ? "Todos los reportes del sistema." : "Los reportes de las categorías y zonas que atiende tu institución."}</p>
        </div>
        <div className="acciones" role="group" aria-label="Forma de ver los reportes">
          <button type="button" className={`boton ${vista === "lista" ? "boton-primario" : "boton-secundario"}`} aria-pressed={vista === "lista"} onClick={() => ir({ vista: "", pagina: "" })}>Lista</button>
          <button type="button" className={`boton ${vista === "mapa" ? "boton-primario" : "boton-secundario"}`} aria-pressed={vista === "mapa"} onClick={() => ir({ vista: "mapa", pagina: "" })}>Mapa</button>
        </div>
      </div>

      <form className="filtros" onSubmit={aplicar} aria-label="Filtros de la bandeja">
        <Campo id="f-q" type="search" etiqueta="Código o palabra" value={borrador.q} onChange={cambiar("q")} placeholder="VRD-XXXXXX" />
        <Campo id="f-estado" como="select" etiqueta="Estado" value={borrador.estado} onChange={cambiar("estado")}>
          <option value="">Todos</option>
          {ESTADOS.filter((e) => esAdmin || e !== "Cancelado").map((e) => <option key={e} value={e}>{e}</option>)}
        </Campo>
        <Campo id="f-categoria" como="select" etiqueta="Categoría" value={borrador.categoriaId} onChange={cambiar("categoriaId")}>
          <option value="">Todas</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </Campo>
        {esAdmin && (
          <Campo id="f-institucion" como="select" etiqueta="Institución" value={borrador.institucionId} onChange={cambiar("institucionId")}>
            <option value="">Todas</option>
            <option value="ninguna">Sin institución asignada</option>
            {instituciones.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
          </Campo>
        )}
        <Campo id="f-sector" etiqueta="Sector" value={borrador.sector} onChange={cambiar("sector")} />
        <Campo id="f-desde" type="date" etiqueta="Desde" value={borrador.desde} onChange={cambiar("desde")} />
        <Campo id="f-hasta" type="date" etiqueta="Hasta" value={borrador.hasta} onChange={cambiar("hasta")} />
        <div className="acciones">
          <button type="submit" className="boton boton-primario">Aplicar filtros</button>
          {hayFiltros && (
            <button type="button" className="boton boton-secundario" onClick={() => setParams(vista === "mapa" ? { vista: "mapa" } : {})}>Quitar filtros</button>
          )}
        </div>
      </form>

      {cargando && !datos && <Cargando texto="Cargando reportes..." />}
      {error && <ErrorDeCarga error={error} alReintentar={recargar} que="la bandeja" />}

      {datos && datos.total === 0 && (
        <PantallaEstado titulo={hayFiltros ? "Ningún reporte coincide con estos filtros" : "Todavía no hay reportes aquí"}>
          <p>{hayFiltros ? "Prueba con otro rango de fechas o quita algún filtro." : esAdmin ? "Cuando alguien envíe un reporte, aparecerá en esta bandeja." : "Cuando llegue un reporte de tu cobertura, aparecerá en esta bandeja y recibirás un correo."}</p>
        </PantallaEstado>
      )}

      {datos && datos.total > 0 && vista === "lista" && (
        <>
          <div className="tabla-contenedor">
            <table className="tabla tabla-responsiva">
              <thead>
                <tr>
                  <th scope="col">Código</th>
                  <th scope="col">Categoría y descripción</th>
                  <th scope="col">Sector</th>
                  <th scope="col">Estado</th>
                  {esAdmin && <th scope="col">Institución</th>}
                  <th scope="col">Enviado</th>
                </tr>
              </thead>
              <tbody>
                {datos.datos.map((r) => (
                  <tr key={r.id}>
                    <td data-etiqueta="Código" className="sin-etiqueta"><Link className="fila-enlace codigo" to={`/panel/reportes/${r.id}`}>{r.codigo}</Link></td>
                    <td data-etiqueta="Categoría"><strong>{r.categoria}</strong><br />{recortar(r.descripcion)}</td>
                    <td data-etiqueta="Sector">{r.sector ?? "Sin sector"}</td>
                    <td data-etiqueta="Estado">
                      <EstadoChip estado={r.estado} />
                      {r.posibleDuplicado && <span className="marca-duplicado">Posible duplicado</span>}
                    </td>
                    {esAdmin && <td data-etiqueta="Institución">{r.institucion ?? "Sin asignar"}</td>}
                    <td data-etiqueta="Enviado">{fecha(r.creadoEn)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Paginacion pagina={datos.pagina} paginas={datos.paginas} total={datos.total} alCambiar={(n) => ir({ pagina: n > 1 ? String(n) : "" })} />
        </>
      )}

      {datos && datos.total > 0 && vista === "mapa" && (
        <>
          <p className="suave" role="status">
            {datos.total > puntos.length ? `Se muestran los ${puntos.length} más recientes de ${datos.total.toLocaleString("es-DO")}. Aplica filtros para ver los demás.` : `${datos.total.toLocaleString("es-DO")} reportes en el mapa.`}
          </p>
          <MapaReportes puntos={puntos} zonas={zonas} etiqueta="Mapa de la bandeja" />
        </>
      )}
    </div>
  );
}
