import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import Campo from "../componentes/Campo.jsx";
import Cargando from "../componentes/Cargando.jsx";
import EstadoChip from "../componentes/EstadoChip.jsx";
import LineaDeTiempo from "../componentes/LineaDeTiempo.jsx";
import PantallaEstado, { ErrorDeCarga } from "../componentes/PantallaEstado.jsx";
import Aviso from "../componentes/Aviso.jsx";
import { useCargar } from "../hooks/cargar.js";
import { fecha } from "../util/formato.js";

export default function Consultar() {
  const { codigo } = useParams();
  const navegar = useNavigate();
  const [escrito, setEscrito] = useState(codigo ?? "");
  const [fallo, setFallo] = useState("");

  useEffect(() => setEscrito(codigo ?? ""), [codigo]);

  function buscar(evento) {
    evento.preventDefault();
    const limpio = escrito.trim().toUpperCase();
    if (!limpio) {
      setFallo("Escribe el código que recibiste al enviar el reporte");
      return;
    }
    setFallo("");
    navegar(`/consultar/${encodeURIComponent(limpio)}`);
  }

  return (
    <div className="pagina pagina-media">
      <div className="cabecera-pagina">
        <div>
          <h1>Consultar un reporte</h1>
          <p>Con el código de seguimiento ves en qué estado está y quién lo atiende.</p>
        </div>
      </div>
      <form onSubmit={buscar} noValidate className="filtros" style={{ maxWidth: "36rem" }}>
        <Campo id="codigo" etiqueta="Código del reporte" placeholder="VRD-XXXXXX" value={escrito} onChange={(e) => setEscrito(e.target.value)} error={fallo} autoComplete="off" autoCapitalize="characters" spellCheck="false" />
        <button type="submit" className="boton boton-primario">Ver el estado</button>
      </form>
      {codigo && <Resultado codigo={codigo} />}
    </div>
  );
}

function Resultado({ codigo }) {
  const { datos, cargando, error, recargar } = useCargar(() => api.get(`/reportes/codigo/${encodeURIComponent(codigo)}`), [codigo]);

  if (cargando) return <Cargando texto="Buscando el reporte..." />;
  if (error?.status === 404) {
    return (
      <PantallaEstado titulo="No encontramos ese código" acciones={<Link className="boton boton-secundario" to="/reportar">Hacer un reporte nuevo</Link>}>
        <p>Revisa que esté completo, con el VRD- del inicio y las seis letras o números que siguen.</p>
      </PantallaEstado>
    );
  }
  if (error) return <ErrorDeCarga error={error} alReintentar={recargar} que="el reporte" />;

  return (
    <section className="separado" aria-labelledby="titulo-resultado">
      <h2 id="titulo-resultado" style={{ display: "flex", flexWrap: "wrap", gap: "var(--espacio-3)", alignItems: "center" }}>
        <span className="codigo">{datos.codigo}</span>
        <EstadoChip estado={datos.estado} />
      </h2>
      {datos.unidoA && (
        <Aviso tipo="info">
          Ya existía un reporte igual a este (<Link to={`/consultar/${datos.unidoA}`}>{datos.unidoA}</Link>). Este reporte sigue su avance.
        </Aviso>
      )}
      <dl className="datos">
        <div><dt>Categoría</dt><dd>{datos.categoria}</dd></div>
        <div><dt>Lo atiende</dt><dd>{datos.institucion ?? "Todavía sin institución asignada"}</dd></div>
        <div><dt>Enviado el</dt><dd>{fecha(datos.creadoEn)}</dd></div>
      </dl>
      <h3>Historial</h3>
      <LineaDeTiempo historial={datos.historial} />
    </section>
  );
}
