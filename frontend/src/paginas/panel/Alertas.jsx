import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api.js";
import { useAvisos } from "../../avisos.jsx";
import Campo from "../../componentes/Campo.jsx";
import Cargando from "../../componentes/Cargando.jsx";
import PantallaEstado, { ErrorDeCarga } from "../../componentes/PantallaEstado.jsx";
import { useCargar } from "../../hooks/cargar.js";
import { fechaHora, plural } from "../../util/formato.js";

const TIPOS = {
  reporte_estancado: "Reporte estancado",
  institucion_inactiva: "Institución sin actividad",
  reincidencia: "Cuenta con reportes falsos",
};

export default function Alertas() {
  const avisar = useAvisos();
  const [estado, setEstado] = useState("abiertas");
  const [revisando, setRevisando] = useState(false);
  const { datos, cargando, error, recargar } = useCargar(() => api.get(`/alertas?estado=${estado}`), [estado]);

  async function cerrar(alerta) {
    try {
      await api.patch(`/alertas/${alerta.id}/cerrar`);
      recargar();
    } catch (fallo) {
      avisar(fallo.message);
    }
  }

  async function revisarAhora() {
    setRevisando(true);
    try {
      const r = await api.post("/alertas/revisar");
      avisar(`Revisión terminada: ${plural(r.nuevas, "alerta nueva", "alertas nuevas")} y ${plural(r.cerradas, "cerrada", "cerradas")}.`);
      recargar();
    } catch (fallo) {
      avisar(fallo.message);
    } finally {
      setRevisando(false);
    }
  }

  return (
    <div className="pagina pagina-media">
      <div className="cabecera-pagina">
        <div>
          <h1>Alertas</h1>
          <p>Reportes que llevan más de 7 días sin avanzar, instituciones sin actividad en 15 días y cuentas con reportes falsos repetidos. Se revisan una vez al día.</p>
        </div>
        <button type="button" className="boton boton-secundario" onClick={revisarAhora} disabled={revisando}>{revisando ? "Revisando..." : "Revisar ahora"}</button>
      </div>

      <div className="filtros" style={{ maxWidth: "18rem" }}>
        <Campo id="alertas-estado" como="select" etiqueta="Mostrar" value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="abiertas">Abiertas</option>
          <option value="cerradas">Cerradas</option>
          <option value="todas">Todas</option>
        </Campo>
      </div>

      {cargando && !datos && <Cargando texto="Cargando alertas..." />}
      {error && <ErrorDeCarga error={error} alReintentar={recargar} que="las alertas" />}
      {datos?.datos.length === 0 && (
        <PantallaEstado titulo={estado === "abiertas" ? "No hay alertas abiertas" : "No hay alertas para mostrar"}>
          <p>{estado === "abiertas" ? "Todo está al día. Cuando algo se atrase, aparece aquí y se avisa por correo." : "Cambia el filtro para ver las otras."}</p>
        </PantallaEstado>
      )}
      {datos?.datos.length > 0 && (
        <ul className="lista-reportes">
          {datos.datos.map((a) => (
            <li key={a.id} className="tarjeta">
              <h2 style={{ fontSize: "1.125rem" }}>{TIPOS[a.tipo] ?? a.tipo}</h2>
              <p>{a.mensaje}</p>
              <p className="suave pequeno">
                Creada el {fechaHora(a.creadaEn)}
                {!a.abierta && a.cerradaEn && `. Cerrada el ${fechaHora(a.cerradaEn)}`}
              </p>
              <div className="acciones">
                {a.reporteId && <Link className="boton boton-secundario" to={`/panel/reportes/${a.reporteId}`}>Abrir {a.reporteCodigo}</Link>}
                {a.institucionId && <Link className="boton boton-secundario" to={`/panel/instituciones/${a.institucionId}`}>Ver {a.institucion}</Link>}
                {a.usuarioCorreo && <span className="pequeno">{a.usuario} ({a.usuarioCorreo})</span>}
                {a.abierta && <button type="button" className="boton boton-primario" onClick={() => cerrar(a)}>Marcar como revisada</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
