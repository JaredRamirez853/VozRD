import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { api } from "../api.js";
import Aviso from "../componentes/Aviso.jsx";
import Campo from "../componentes/Campo.jsx";
import Cargando from "../componentes/Cargando.jsx";
import Dialogo from "../componentes/Dialogo.jsx";
import EstadoChip from "../componentes/EstadoChip.jsx";
import LineaDeTiempo from "../componentes/LineaDeTiempo.jsx";
import PantallaEstado, { ErrorDeCarga } from "../componentes/PantallaEstado.jsx";
import { useCatalogos } from "../hooks/catalogos.js";
import { useCargar } from "../hooks/cargar.js";
import { useConexion } from "../hooks/conexion.js";
import MapaReportes from "../mapa/MapaReportes.jsx";
import { useSesion } from "../sesion.jsx";
import { fecha, fechaHora } from "../util/formato.js";

export default function MiReporte() {
  const { id } = useParams();
  const { state } = useLocation();
  const { usuario } = useSesion();
  const enLinea = useConexion();
  const { zonas } = useCatalogos();
  const { datos, cargando, error, guardadoEn, recargar } = useCargar(() => api.get(`/mis-reportes/${id}`), [id], { clave: `usuario:${usuario.id}:reporte:${id}` });
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [fallo, setFallo] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function cancelar() {
    setEnviando(true);
    setFallo("");
    try {
      await api.post(`/mis-reportes/${id}/cancelar`, { motivo: motivo.trim() });
      setCancelando(false);
      setMotivo("");
      recargar();
    } catch (error_) {
      setFallo(error_.message);
    } finally {
      setEnviando(false);
    }
  }

  if (cargando && !datos) return <div className="pagina"><Cargando texto="Cargando tu reporte..." /></div>;
  if (error?.status === 404) {
    return (
      <div className="pagina pagina-angosta">
        <PantallaEstado principal titulo="No encontramos ese reporte entre los tuyos" acciones={<Link className="boton boton-primario" to="/mis-reportes">Volver a Mis reportes</Link>}>
          <p>Puede que el enlace esté mal o que el reporte sea de otra cuenta.</p>
        </PantallaEstado>
      </div>
    );
  }
  if (error) return <div className="pagina"><ErrorDeCarga error={error} alReintentar={recargar} que="tu reporte" /></div>;

  const punto = { id: datos.id, estado: datos.estado, categoria: datos.categoria, fecha: datos.creadoEn, latitud: datos.latitud, longitud: datos.longitud };

  return (
    <div className="pagina pagina-media">
      <p><Link to="/mis-reportes">Volver a Mis reportes</Link></p>
      {state?.guardado && <Aviso tipo="exito">Guardamos los cambios de tu reporte.</Aviso>}
      {guardadoEn && <Aviso tipo="atencion">Sin conexión. Estás viendo lo último que descargaste, el {fechaHora(guardadoEn)}.</Aviso>}

      <div className="cabecera-pagina">
        <div>
          <h1>{datos.categoria}</h1>
          <p style={{ display: "flex", gap: "var(--espacio-3)", alignItems: "center", flexWrap: "wrap" }}>
            <span className="codigo">{datos.codigo}</span>
            <EstadoChip estado={datos.estado} />
          </p>
        </div>
        {datos.editable && (
          <div className="acciones">
            {enLinea ? (
              <Link className="boton boton-secundario" to={`/mis-reportes/${id}/editar`}>Editar el reporte</Link>
            ) : (
              <button type="button" className="boton boton-secundario" disabled>Editar el reporte</button>
            )}
            <button type="button" className="boton boton-peligro" disabled={!enLinea} onClick={() => setCancelando(true)}>Cancelar el reporte</button>
          </div>
        )}
      </div>

      {!enLinea && datos.editable && <p className="ayuda">Para editar o cancelar necesitas conexión.</p>}
      {datos.unidoA && (
        <Aviso tipo="info">Ya existía un reporte igual a este (<Link to={`/consultar/${datos.unidoA}`}>{datos.unidoA}</Link>). El tuyo sigue su avance.</Aviso>
      )}
      {!datos.editable && datos.estado !== "Cancelado" && (
        <p className="ayuda">Este reporte ya no se puede editar porque la institución lo tomó o se cerró. Si algo cambió, envía un reporte nuevo.</p>
      )}

      <dl className="datos">
        <div><dt>Lo atiende</dt><dd>{datos.institucion ?? "Todavía sin institución asignada"}</dd></div>
        <div><dt>Zona</dt><dd>{datos.zona ?? "Sin zona"}</dd></div>
        {datos.sector && <div><dt>Sector o referencia</dt><dd>{datos.sector}</dd></div>}
        <div><dt>Enviado el</dt><dd>{fecha(datos.creadoEn)}</dd></div>
      </dl>

      <h2>Lo que reportaste</h2>
      <p style={{ whiteSpace: "pre-wrap" }}>{datos.descripcion}</p>
      <div className="galeria">
        {datos.fotos.map((foto, i) => (
          <a key={foto.id} href={foto.url} target="_blank" rel="noreferrer">
            <img src={foto.url} alt={`Foto ${i + 1} de tu reporte`} width="176" height="132" loading="lazy" />
          </a>
        ))}
      </div>

      <h2 className="separado">Lugar</h2>
      <MapaReportes puntos={[punto]} zonas={zonas} etiqueta="Lugar del reporte en el mapa" corto />

      <h2 className="separado">Historial</h2>
      <LineaDeTiempo historial={datos.historial} />

      <Dialogo abierto={cancelando} onCerrar={() => setCancelando(false)} titulo="¿Cancelar este reporte?">
        <p>Dejará de atenderse y quedará en el historial como cancelado. Esto no se puede deshacer.</p>
        {fallo && <Aviso tipo="error">{fallo}</Aviso>}
        <Campo id="motivo-cancelar" como="textarea" etiqueta="Motivo" opcional value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} style={{ minHeight: "5rem" }} />
        <div className="acciones">
          <button type="button" className="boton boton-secundario" onClick={() => setCancelando(false)}>No, mantenerlo</button>
          <button type="button" className="boton boton-peligro" onClick={cancelar} disabled={enviando}>{enviando ? "Cancelando..." : "Sí, cancelar el reporte"}</button>
        </div>
      </Dialogo>
    </div>
  );
}
