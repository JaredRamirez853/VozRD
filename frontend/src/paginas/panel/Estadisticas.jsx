import { useEffect, useMemo, useState } from "react";
import { api, consulta } from "../../api.js";
import Campo from "../../componentes/Campo.jsx";
import Cargando from "../../componentes/Cargando.jsx";
import Aviso from "../../componentes/Aviso.jsx";
import PantallaEstado, { ErrorDeCarga } from "../../componentes/PantallaEstado.jsx";
import { useCargar } from "../../hooks/cargar.js";
import { useCatalogos } from "../../hooks/catalogos.js";
import MapaCalor from "../../mapa/MapaCalor.jsx";
import { useSesion } from "../../sesion.jsx";
import { claseEstado, duracion, plural } from "../../util/formato.js";

const ESTADOS_DEL_CONTEO = ["Pendiente", "En proceso", "Resuelto", "Sin asignar"];
const VACIOS = { desde: "", hasta: "", categoriaId: "", institucionId: "" };
const porcentaje = (parte, total) => (total ? Math.round((parte / total) * 100) : 0);

export default function Estadisticas() {
  const { rol, usuario } = useSesion();
  const esAdmin = rol === "administrador";
  const { categorias, zonas } = useCatalogos();
  const [filtros, setFiltros] = useState(VACIOS);
  const [instituciones, setInstituciones] = useState([]);
  const [exportando, setExportando] = useState(false);
  const [falloExportar, setFalloExportar] = useState("");

  useEffect(() => {
    if (esAdmin) api.get("/instituciones").then(setInstituciones).catch(() => {});
  }, [esAdmin]);

  const rangoMalo = Boolean(filtros.desde && filtros.hasta && filtros.desde > filtros.hasta);
  const { datos, cargando, error, recargar } = useCargar(
    () => (rangoMalo ? Promise.resolve(null) : api.get(`/estadisticas${consulta(filtros)}`)),
    [JSON.stringify(filtros)]
  );
  const cambiar = (campo) => (e) => setFiltros((f) => ({ ...f, [campo]: e.target.value }));
  const hayFiltros = Object.values(filtros).some(Boolean);

  async function exportar() {
    setExportando(true);
    setFalloExportar("");
    try {
      const { blob, nombre } = await api.descargar(`/estadisticas/exportar${consulta(filtros)}`);
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = nombre;
      enlace.click();
      URL.revokeObjectURL(url);
    } catch (fallo) {
      setFalloExportar(fallo.message);
    } finally {
      setExportando(false);
    }
  }

  return (
    <div className="pagina">
      <div className="cabecera-pagina">
        <div>
          <h1>Estadísticas</h1>
          <p>{esAdmin ? "Cómo van los reportes del sistema." : `Cómo van los reportes de ${usuario.institucion}.`} No cuentan los cancelados, falsos ni duplicados.</p>
        </div>
        <button type="button" className="boton boton-secundario" onClick={exportar} disabled={exportando || rangoMalo}>
          {exportando ? "Preparando..." : "Descargar en CSV"}
        </button>
      </div>
      {falloExportar && <Aviso tipo="atencion">{falloExportar}</Aviso>}

      <form className="filtros" onSubmit={(e) => e.preventDefault()} aria-label="Filtros de las estadísticas">
        <Campo id="e-desde" type="date" etiqueta="Desde" value={filtros.desde} onChange={cambiar("desde")} />
        <Campo id="e-hasta" type="date" etiqueta="Hasta" value={filtros.hasta} onChange={cambiar("hasta")} error={rangoMalo ? "La fecha final no puede ser anterior a la inicial" : undefined} />
        <Campo id="e-categoria" como="select" etiqueta="Categoría" value={filtros.categoriaId} onChange={cambiar("categoriaId")}>
          <option value="">Todas</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </Campo>
        {esAdmin && (
          <Campo id="e-institucion" como="select" etiqueta="Institución" value={filtros.institucionId} onChange={cambiar("institucionId")}>
            <option value="">Todas</option>
            {instituciones.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
          </Campo>
        )}
        {hayFiltros && <button type="button" className="boton boton-secundario" onClick={() => setFiltros(VACIOS)}>Quitar filtros</button>}
      </form>

      {cargando && !datos && !rangoMalo && <Cargando texto="Calculando estadísticas..." />}
      {error && <ErrorDeCarga error={error} alReintentar={recargar} que="las estadísticas" />}

      {datos?.sinDatos && (
        <PantallaEstado titulo={hayFiltros ? "No hay reportes con estos filtros" : "Todavía no hay reportes para medir"}>
          <p>{hayFiltros ? "Prueba con otro rango de fechas o quita los filtros." : "Cuando lleguen reportes, aquí verás cuántos hay, cuánto tardan en atenderse y dónde se concentran."}</p>
          {datos.descartados > 0 && <p>Hay {plural(datos.descartados, "reporte cancelado, falso o duplicado", "reportes cancelados, falsos o duplicados")} que no se cuentan.</p>}
        </PantallaEstado>
      )}

      {datos && !datos.sinDatos && <Resultados datos={datos} zonas={zonas} />}
    </div>
  );
}

function Resultados({ datos, zonas }) {
  const maximo = useMemo(() => Math.max(1, ...datos.porCategoria.map((c) => c.total)), [datos]);
  const conteos = ESTADOS_DEL_CONTEO.map((estado) => [estado, datos.estados[estado] ?? 0]);

  return (
    <>
      <section className="estadistica-principal" aria-labelledby="t-estados">
        <div>
          <h2 id="t-estados" className="solo-lector">Reportes por estado</h2>
          <p className="cifra-heroe">{datos.total.toLocaleString("es-DO")}</p>
          <p className="suave">{datos.total === 1 ? "reporte en el rango elegido" : "reportes en el rango elegido"}</p>
        </div>
        <div>
          <div className="segmentada" role="img" aria-label={`Reportes por estado: ${conteos.filter(([, n]) => n).map(([e, n]) => `${e} ${n}`).join(", ")}`}>
            {conteos.filter(([, n]) => n > 0).map(([estado, n]) => (
              <div key={estado} className={`segmento segmento-${claseEstado(estado)}`} style={{ flexGrow: n }} title={`${estado}: ${plural(n, "reporte", "reportes")} (${porcentaje(n, datos.total)} %)`}>
                {porcentaje(n, datos.total) >= 12 ? `${porcentaje(n, datos.total)} %` : ""}
              </div>
            ))}
          </div>
          <ul className="leyenda">
            {conteos.map(([estado, n]) => (
              <li key={estado}>
                <span className={`cuadro-estado segmento-${claseEstado(estado)}`} aria-hidden="true" />
                {estado}, {n.toLocaleString("es-DO")}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="tiempos" aria-label="Tiempos de atención">
        <div>
          <p className="suave">Tiempo promedio hasta tomar el reporte</p>
          <p className="cifra">{duracion(datos.horasPromedioRespuesta)}</p>
          <p className="ayuda">Desde que se envía hasta que pasa a En proceso.</p>
        </div>
        <div>
          <p className="suave">Tiempo promedio hasta resolverlo</p>
          <p className="cifra">{duracion(datos.horasPromedioResolucion)}</p>
          <p className="ayuda">Desde que se envía hasta que se resuelve, solo en los resueltos.</p>
        </div>
      </section>

      <div className="dos-columnas dos-iguales">
        <section aria-labelledby="t-categorias">
          <h2 id="t-categorias">Reportes por categoría</h2>
          <ul className="barras">
            {datos.porCategoria.map((c) => (
              <li key={c.categoriaId} title={`${c.categoria}: ${plural(c.total, "reporte", "reportes")}, ${c.resueltos} resueltos`}>
                <span className="barra-nombre">{c.categoria}</span>
                <span className="pista">
                  <span className="barra" style={{ "--p": c.total / maximo }} />
                  <span className="barra-valor">{c.total.toLocaleString("es-DO")}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="t-zonas">
          <h2 id="t-zonas">Reportes por zona</h2>
          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr><th scope="col">Zona</th><th scope="col" className="numero">Reportes</th><th scope="col" className="numero">Resueltos</th></tr>
              </thead>
              <tbody>
                {datos.porZona.map((z) => (
                  <tr key={z.zonaId}>
                    <th scope="row">{z.zona}</th>
                    <td className="numero">{z.total.toLocaleString("es-DO")}</td>
                    <td className="numero">{z.resueltos.toLocaleString("es-DO")} ({porcentaje(z.resueltos, z.total)} %)</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="separado" aria-labelledby="t-calor">
        <h2 id="t-calor">Dónde se concentran</h2>
        <p className="suave">Las zonas más oscuras tienen más reportes. La tabla de zonas muestra los mismos datos en texto.</p>
        <MapaCalor puntos={datos.puntosCalor} zonas={zonas} />
      </section>

      {datos.descartados > 0 && (
        <p className="ayuda separado">
          Quedaron fuera {plural(datos.descartados, "reporte cancelado, falso o duplicado", "reportes cancelados, falsos o duplicados")}.
        </p>
      )}
    </>
  );
}
