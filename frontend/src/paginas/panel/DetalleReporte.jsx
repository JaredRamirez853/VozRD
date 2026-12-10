import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, consulta } from "../../api.js";
import { useAvisos } from "../../avisos.jsx";
import Aviso from "../../componentes/Aviso.jsx";
import Campo from "../../componentes/Campo.jsx";
import Cargando from "../../componentes/Cargando.jsx";
import Dialogo from "../../componentes/Dialogo.jsx";
import EstadoChip from "../../componentes/EstadoChip.jsx";
import LineaDeTiempo from "../../componentes/LineaDeTiempo.jsx";
import PantallaEstado, { ErrorDeCarga } from "../../componentes/PantallaEstado.jsx";
import { useCargar } from "../../hooks/cargar.js";
import { useCatalogos } from "../../hooks/catalogos.js";
import MapaReportes from "../../mapa/MapaReportes.jsx";
import { useSesion } from "../../sesion.jsx";
import { reducirFoto } from "../../util/fotos.js";
import { fecha } from "../../util/formato.js";

// A qué puede pasar un reporte desde cada estado. Reabrir lo hace solo la administración.
const TRANSICIONES = {
  Pendiente: [["En proceso", "En proceso"], ["No corresponde", "No corresponde a mi institución"]],
  "En proceso": [["Resuelto", "Resuelto"], ["No corresponde", "No corresponde a mi institución"]],
  Resuelto: [["Pendiente", "Reabrir (vuelve a Pendiente)"]],
  "Sin asignar": [],
};
const MARCABLES = ["Pendiente", "En proceso", "Sin asignar"];
const REASIGNABLES = ["Pendiente", "En proceso", "Sin asignar"];

export default function DetalleReporte() {
  const { id } = useParams();
  const { rol } = useSesion();
  const esAdmin = rol === "administrador";
  const { zonas } = useCatalogos();
  const avisar = useAvisos();
  const navegar = useNavigate();
  const { datos, cargando, error, recargar } = useCargar(() => api.get(`/reportes/${id}`), [id]);
  const [confirmacion, setConfirmacion] = useState("");

  if (cargando && !datos) return <div className="pagina"><Cargando texto="Cargando el reporte..." /></div>;
  if (error?.status === 404 || error?.status === 403) {
    return (
      <div className="pagina pagina-angosta">
        <PantallaEstado principal titulo={error.status === 403 ? "Este reporte no es de tu institución" : "No existe ese reporte"} acciones={<Link className="boton boton-primario" to="/panel/bandeja">Volver a la bandeja</Link>}>
          <p>{error.message}</p>
        </PantallaEstado>
      </div>
    );
  }
  if (error) return <div className="pagina"><ErrorDeCarga error={error} alReintentar={recargar} que="el reporte" /></div>;

  const punto = { id: datos.id, estado: datos.estado, categoria: datos.categoria, fecha: datos.creadoEn, latitud: datos.latitud, longitud: datos.longitud };
  const transiciones = (TRANSICIONES[datos.estado] ?? []).filter(([valor]) => valor !== "Pendiente" || esAdmin);
  const puedeMarcar = MARCABLES.includes(datos.estado);
  const puedeReasignar = esAdmin && REASIGNABLES.includes(datos.estado);

  // Al devolver el reporte, la institución deja de verlo: se vuelve a la bandeja con el aviso.
  function terminado(mensaje, saleDeLaBandeja = false) {
    if (saleDeLaBandeja) {
      avisar(mensaje);
      navegar("/panel/bandeja");
      return;
    }
    setConfirmacion(mensaje);
    recargar();
  }

  return (
    <div className="pagina">
      <p><Link to="/panel/bandeja">Volver a la bandeja</Link></p>
      {confirmacion && <Aviso tipo="exito">{confirmacion}</Aviso>}

      <div className="cabecera-pagina">
        <div>
          <h1>{datos.categoria}</h1>
          <p style={{ display: "flex", gap: "var(--espacio-3)", alignItems: "center", flexWrap: "wrap" }}>
            <span className="codigo">{datos.codigo}</span>
            <EstadoChip estado={datos.estado} />
            {datos.anonimo && <span className="suave">Enviado sin cuenta</span>}
          </p>
        </div>
      </div>

      {datos.posibleDuplicado && datos.estado !== "Duplicado" && (
        <Aviso tipo="atencion">
          Puede ser un duplicado de <Link to={`/panel/reportes/${datos.posibleDuplicado.id}`}>{datos.posibleDuplicado.codigo}</Link>, de la misma categoría, a 50 metros o menos y de las últimas 48 horas. Revísalo antes de marcarlo.
        </Aviso>
      )}
      {datos.original && (
        <Aviso tipo="info">Este reporte es duplicado de <Link to={`/panel/reportes/${datos.original.id}`}>{datos.original.codigo}</Link> ({datos.original.estado}) y sigue su avance.</Aviso>
      )}
      {datos.vinculados?.length > 0 && (
        <Aviso tipo="info">
          Se unieron a este reporte: {datos.vinculados.map((v, i) => (
            <span key={v.id}>{i > 0 && ", "}<Link to={`/panel/reportes/${v.id}`}>{v.codigo}</Link></span>
          ))}. Al cambiar su estado, todos siguen el avance.
        </Aviso>
      )}

      <div className="dos-columnas">
        <div className="col-info">
          <dl className="datos">
            <div><dt>Institución</dt><dd>{datos.institucion ?? "Sin asignar"}</dd></div>
            <div><dt>Zona</dt><dd>{datos.zona ?? "Sin zona"}</dd></div>
            <div><dt>Sector o referencia</dt><dd>{datos.sector ?? "No indicó"}</dd></div>
            <div><dt>Enviado el</dt><dd>{fecha(datos.creadoEn)}</dd></div>
          </dl>
          <h2>Descripción</h2>
          <p style={{ whiteSpace: "pre-wrap" }}>{datos.descripcion}</p>
          <div className="galeria">
            {datos.fotos.map((foto, i) => (
              <a key={foto.id} href={foto.url} target="_blank" rel="noreferrer">
                <img src={foto.url} alt={`Foto ${i + 1} del reporte`} width="176" height="132" loading="lazy" />
              </a>
            ))}
          </div>
        </div>

        <aside className="panel-acciones" aria-label="Acciones sobre el reporte">
          {transiciones.length > 0 && <CambiarEstado key={datos.estado} id={id} opciones={transiciones} esAdmin={esAdmin} alTerminar={terminado} />}
          {puedeMarcar && <MarcarReporte id={id} sugerido={datos.posibleDuplicado} alTerminar={terminado} />}
          {puedeReasignar && <Reasignar id={id} actual={datos.institucionId} alTerminar={terminado} />}
          {transiciones.length === 0 && !puedeMarcar && !puedeReasignar && (
            <p className="suave">Este reporte está {datos.estado.toLowerCase()} y ya no admite cambios.</p>
          )}
          {datos.estado === "Sin asignar" && !esAdmin && (
            <p className="suave">Este reporte espera a que la administración lo asigne.</p>
          )}
        </aside>

        <div className="col-resto">
          <h2 className="separado">Lugar</h2>
          <MapaReportes puntos={[punto]} zonas={zonas} etiqueta="Lugar del reporte en el mapa" corto />
          <h2 className="separado">Historial</h2>
          <LineaDeTiempo historial={datos.historial} />
        </div>

      </div>
    </div>
  );
}

function CambiarEstado({ id, opciones, esAdmin, alTerminar }) {
  const [estado, setEstado] = useState(opciones[0][0]);
  const [comentario, setComentario] = useState("");
  const [evidencia, setEvidencia] = useState(null);
  const [errores, setErrores] = useState({});
  const [fallo, setFallo] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function elegirFoto(evento) {
    const archivo = evento.target.files[0];
    if (!archivo) return setEvidencia(null);
    if (!archivo.type.startsWith("image/")) {
      setErrores((e) => ({ ...e, evidencia: "Elige un archivo de imagen" }));
      evento.target.value = "";
      return undefined;
    }
    setErrores((e) => ({ ...e, evidencia: undefined }));
    return setEvidencia(await reducirFoto(archivo));
  }

  async function enviar(evento) {
    evento.preventDefault();
    const nuevos = {};
    if (estado === "Resuelto" && !comentario.trim() && !evidencia) nuevos.evidencia = "Agrega un comentario o una foto de evidencia para marcarlo como resuelto";
    if (estado === "No corresponde" && !comentario.trim()) nuevos.comentario = "Indica por qué no corresponde a tu institución";
    setErrores(nuevos);
    setFallo("");
    if (Object.keys(nuevos).length) return;
    const formulario = new FormData();
    formulario.append("estado", estado);
    if (comentario.trim()) formulario.append("comentario", comentario.trim());
    if (evidencia) formulario.append("evidencia", evidencia, evidencia.name);
    setEnviando(true);
    try {
      await api.enviar(`/reportes/${id}/estado`, "PATCH", formulario);
      setComentario("");
      setEvidencia(null);
      if (estado === "No corresponde") alTerminar("El reporte volvió a la administración para que lo asigne a otra institución.", !esAdmin);
      else alTerminar(`El reporte ahora está en estado ${estado}. Se avisó a quien lo reportó.`);
    } catch (error) {
      setErrores(error.campos);
      setFallo(error.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="tarjeta" aria-labelledby="titulo-estado">
      <h2 id="titulo-estado">Cambiar el estado</h2>
      {fallo && <Aviso tipo="error">{fallo}</Aviso>}
      <Campo id="nuevo-estado" como="select" etiqueta="Nuevo estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
        {opciones.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
      </Campo>
      <Campo
        id="comentario-estado"
        como="textarea"
        etiqueta="Comentario"
        opcional={estado === "En proceso" || estado === "Pendiente"}
        value={comentario}
        onChange={(e) => setComentario(e.target.value)}
        error={errores.comentario}
        ayuda={estado === "Resuelto" ? "Para resolver hace falta un comentario o una foto. Quien reportó los verá." : "Quien reportó verá este comentario en el historial."}
        maxLength={1000}
      />
      {estado === "Resuelto" && (
        <div className="campo">
          <label htmlFor="evidencia-estado">Foto de evidencia <span className="opcional">(opcional si hay comentario)</span></label>
          <input id="evidencia-estado" type="file" accept="image/*" onChange={elegirFoto} aria-invalid={errores.evidencia ? "true" : undefined} aria-describedby={errores.evidencia ? "evidencia-error" : undefined} />
          {errores.evidencia && <p className="error-campo" id="evidencia-error">{errores.evidencia}</p>}
        </div>
      )}
      <button type="submit" className="boton boton-primario boton-ancho" disabled={enviando}>{enviando ? "Guardando..." : "Guardar el cambio"}</button>
    </form>
  );
}

function MarcarReporte({ id, sugerido, alTerminar }) {
  const [tipo, setTipo] = useState(null);
  const [motivo, setMotivo] = useState("");
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  function abrir(nuevo) {
    setTipo(nuevo);
    setMotivo("");
    setCodigo(nuevo === "duplicado" && sugerido ? sugerido.codigo : "");
    setError("");
  }

  async function confirmar(evento) {
    evento.preventDefault();
    setError("");
    setEnviando(true);
    try {
      const cuerpo = { tipo, motivo: motivo.trim() };
      if (tipo === "falso" && motivo.trim().length < 5) throw Object.assign(new Error("Explica por qué el reporte no es real"), { campos: {} });
      if (tipo === "duplicado") {
        const limpio = codigo.trim().toUpperCase();
        if (!limpio) throw new Error("Escribe el código del reporte original");
        const encontrados = await api.get(`/reportes${consulta({ q: limpio, limite: 5 })}`);
        const original = encontrados.datos.find((r) => r.codigo === limpio);
        if (!original) throw new Error(`No encontramos ${limpio} entre los reportes que puedes ver`);
        cuerpo.duplicadoDe = original.id;
      }
      await api.patch(`/reportes/${id}/marca`, cuerpo);
      setTipo(null);
      alTerminar(tipo === "falso" ? "El reporte quedó marcado como falso." : "El reporte quedó unido al original y seguirá su avance.");
    } catch (fallo) {
      setError(fallo.campos?.motivo ?? fallo.campos?.duplicadoDe ?? fallo.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="tarjeta">
      <h2>Si no es un reporte válido</h2>
      <p className="ayuda">Un reporte falso o duplicado sale del mapa y de las estadísticas, pero queda en el historial.</p>
      <div className="acciones">
        <button type="button" className="boton boton-peligro" onClick={() => abrir("falso")}>Marcar como falso</button>
        <button type="button" className="boton boton-secundario" onClick={() => abrir("duplicado")}>Marcar como duplicado</button>
      </div>
      <Dialogo abierto={Boolean(tipo)} onCerrar={() => setTipo(null)} titulo={tipo === "falso" ? "Marcar como falso" : "Marcar como duplicado"}>
        <form onSubmit={confirmar} noValidate>
          {error && <Aviso tipo="error">{error}</Aviso>}
          {tipo === "duplicado" && (
            <Campo id="codigo-original" etiqueta="Código del reporte original" value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="VRD-XXXXXX" ayuda="Debe ser de la misma categoría y seguir activo." autoComplete="off" />
          )}
          <Campo
            id="motivo-marca"
            como="textarea"
            etiqueta={tipo === "falso" ? "Por qué no es real" : "Nota"}
            opcional={tipo === "duplicado"}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            ayuda={tipo === "falso" ? "Quien reportó verá este motivo. Tres reportes falsos de una misma cuenta avisan a la administración." : undefined}
            maxLength={500}
            style={{ minHeight: "5rem" }}
          />
          <div className="acciones">
            <button type="button" className="boton boton-secundario" onClick={() => setTipo(null)}>Volver</button>
            <button type="submit" className="boton boton-peligro" disabled={enviando}>{enviando ? "Guardando..." : tipo === "falso" ? "Marcar como falso" : "Marcar como duplicado"}</button>
          </div>
        </form>
      </Dialogo>
    </div>
  );
}

function Reasignar({ id, actual, alTerminar }) {
  const { datos: instituciones, cargando } = useCargar(() => api.get("/instituciones"), []);
  const [destino, setDestino] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  const activas = (instituciones ?? []).filter((i) => i.activa && i.id !== actual);

  async function asignar(evento) {
    evento.preventDefault();
    if (!destino) return setError("Elige una institución");
    setError("");
    setEnviando(true);
    try {
      const respuesta = await api.patch(`/reportes/${id}/asignacion`, { institucionId: Number(destino) });
      setDestino("");
      alTerminar(`El reporte se asignó a ${respuesta.institucion} y quedó Pendiente.`);
    } catch (fallo) {
      setError(fallo.message);
    } finally {
      setEnviando(false);
    }
    return undefined;
  }

  return (
    <form className="tarjeta" onSubmit={asignar} noValidate>
      <h2>Asignar a otra institución</h2>
      <Campo id="reasignar" como="select" etiqueta="Institución" value={destino} onChange={(e) => setDestino(e.target.value)} error={error} disabled={cargando}>
        <option value="">Elige una institución</option>
        {activas.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
      </Campo>
      <button type="submit" className="boton boton-secundario boton-ancho" disabled={enviando || cargando}>{enviando ? "Asignando..." : "Asignar"}</button>
    </form>
  );
}
