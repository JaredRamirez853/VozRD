import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { api } from "../api.js";
import Aviso from "../componentes/Aviso.jsx";
import Campo from "../componentes/Campo.jsx";
import Cargando from "../componentes/Cargando.jsx";
import EstadoChip from "../componentes/EstadoChip.jsx";
import { ErrorDeCarga } from "../componentes/PantallaEstado.jsx";
import { useCargar } from "../hooks/cargar.js";
import { useSesion } from "../sesion.jsx";

export default function ReporteEnviado() {
  const { codigo } = useParams();
  const { state } = useLocation();
  const { usuario } = useSesion();
  const { datos, cargando, error, recargar } = useCargar(() => api.get(`/reportes/codigo/${encodeURIComponent(codigo)}`), [codigo]);
  const [copiado, setCopiado] = useState(false);
  const [correo, setCorreo] = useState("");
  const [errorCorreo, setErrorCorreo] = useState("");
  const [mensajeCorreo, setMensajeCorreo] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  async function enviarCorreo(evento) {
    evento.preventDefault();
    setErrorCorreo("");
    setMensajeCorreo("");
    setEnviando(true);
    try {
      const respuesta = await api.post(`/reportes/codigo/${encodeURIComponent(codigo)}/correo`, { correo });
      setMensajeCorreo(respuesta.mensaje);
    } catch (fallo) {
      setErrorCorreo(fallo.campos?.correo ?? fallo.message);
    } finally {
      setEnviando(false);
    }
  }

  if (cargando) return <div className="pagina"><Cargando texto="Buscando tu reporte..." /></div>;
  if (error) return <div className="pagina pagina-angosta"><ErrorDeCarga error={error} alReintentar={recargar} que="tu reporte" /></div>;

  return (
    <div className="pagina pagina-angosta">
      <h1>Tu reporte quedó registrado</h1>
      {state?.repetido && <Aviso tipo="info">Este reporte ya se había enviado desde tu dispositivo, así que no se creó uno nuevo.</Aviso>}

      <div className="tarjeta">
        <p className="suave">Código de seguimiento</p>
        <p style={{ fontSize: "2rem", margin: "0 0 var(--espacio-3)" }}><span className="codigo">{datos.codigo}</span></p>
        <div className="acciones">
          <button type="button" className="boton boton-secundario" onClick={copiar}>Copiar el código</button>
          <span role="status">{copiado && "Código copiado"}</span>
        </div>
      </div>

      <p className="separado">
        Estado: <EstadoChip estado={datos.estado} />.{" "}
        {datos.institucion
          ? `Lo atiende ${datos.institucion}.`
          : "Todavía no hay una institución asignada a esa categoría en esa zona. La administración de VozRD lo va a revisar."}
      </p>

      {usuario ? (
        <p>Encuentras este reporte y sus cambios en <Link to="/mis-reportes">Mis reportes</Link>.</p>
      ) : (
        <>
          <p>Guarda el código: es la única forma de consultar este reporte sin cuenta.</p>
          <form onSubmit={enviarCorreo} noValidate>
            <Campo id="correo-codigo" type="email" etiqueta="Recibir el código por correo" opcional value={correo} onChange={(e) => setCorreo(e.target.value)} error={errorCorreo} autoComplete="email" />
            <button type="submit" className="boton boton-secundario" disabled={enviando || !correo.trim()}>
              {enviando ? "Enviando..." : "Enviarme el código"}
            </button>
            {mensajeCorreo && <p role="status" className="separado">{mensajeCorreo}</p>}
          </form>
          <p className="separado">
            ¿Quieres ver todos tus reportes en un solo lugar? <Link to="/registro">Crea una cuenta</Link>.
          </p>
        </>
      )}

      <div className="acciones separado">
        <Link className="boton boton-primario" to={`/consultar/${datos.codigo}`}>Ver el seguimiento</Link>
        <Link className="boton boton-secundario" to="/reportar">Hacer otro reporte</Link>
      </div>
    </div>
  );
}
