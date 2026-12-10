import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import Aviso from "../componentes/Aviso.jsx";
import Campo from "../componentes/Campo.jsx";
import Cargando from "../componentes/Cargando.jsx";
import EstadoChip from "../componentes/EstadoChip.jsx";
import PantallaEstado, { ErrorDeCarga } from "../componentes/PantallaEstado.jsx";
import { useCargar } from "../hooks/cargar.js";
import { useCola } from "../hooks/cola.js";
import { useSesion } from "../sesion.jsx";
import { ESTADOS, fecha, fechaHora, plural } from "../util/formato.js";

const recortar = (texto, largo = 140) => (texto.length > largo ? `${texto.slice(0, largo).trimEnd()}...` : texto);

export default function MisReportes() {
  const { usuario } = useSesion();
  const cola = useCola();
  const [estado, setEstado] = useState("");
  const { datos, cargando, error, guardadoEn, recargar } = useCargar(() => api.get("/mis-reportes"), [], { clave: `usuario:${usuario.id}:mis-reportes` });

  const todos = datos?.datos ?? [];
  const lista = estado ? todos.filter((r) => r.estado === estado) : todos;

  return (
    <div className="pagina pagina-media">
      <div className="cabecera-pagina">
        <div>
          <h1>Mis reportes</h1>
          <p>Todo lo que has reportado y en qué va cada cosa.</p>
        </div>
        <Link className="boton boton-primario" to="/reportar">Reportar un problema</Link>
      </div>

      {guardadoEn && (
        <Aviso tipo="atencion">Sin conexión. Estás viendo lo último que descargaste, el {fechaHora(guardadoEn)}. Los estados pueden haber cambiado.</Aviso>
      )}
      {cola.length > 0 && (
        <Aviso tipo="info">
          {plural(cola.length, "reporte está esperando", "reportes están esperando")} conexión para enviarse. <Link to="/en-espera">Ver los reportes en espera</Link>.
        </Aviso>
      )}

      {cargando && <Cargando texto="Cargando tus reportes..." />}
      {error && <ErrorDeCarga error={error} alReintentar={recargar} que="tus reportes" />}

      {datos && todos.length === 0 && (
        <PantallaEstado titulo="Todavía no has enviado reportes" acciones={<Link className="boton boton-primario" to="/reportar">Reportar un problema</Link>}>
          <p>Cuando envíes uno, aparece aquí con su estado y su historial.</p>
        </PantallaEstado>
      )}

      {todos.length > 0 && (
        <>
          <div className="filtros" style={{ maxWidth: "20rem" }}>
            <Campo id="filtro-estado" como="select" etiqueta="Filtrar por estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
              <option value="">Todos</option>
              {ESTADOS.map((e) => <option key={e} value={e}>{e}</option>)}
            </Campo>
          </div>
          {lista.length === 0 ? (
            <p>Ningún reporte tuyo está en estado {estado}.</p>
          ) : (
            <ul className="lista-reportes">
              {lista.map((r) => (
                <li key={r.id}>
                  <Link className="reporte-fila" to={`/mis-reportes/${r.id}`}>
                    {r.foto ? <img src={r.foto} alt="" width="88" height="88" loading="lazy" /> : <div className="sin-foto" aria-hidden="true" />}
                    <div>
                      <h3>{r.categoria} <span className="codigo">{r.codigo}</span></h3>
                      <p>{recortar(r.descripcion)}</p>
                      <div className="reporte-meta">
                        <EstadoChip estado={r.estado} />
                        <span className="suave pequeno">{r.institucion ?? "Sin institución asignada"}</span>
                        <span className="suave pequeno">Enviado el {fecha(r.creadoEn)}</span>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
