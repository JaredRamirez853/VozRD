import { useEffect, useState } from "react";
import Campo from "../components/Campo.jsx";
import Boton from "../components/Boton.jsx";
import Layout from "../components/Layout.jsx";

// Pantalla del código de seguimiento (VOZ-35 / HU-05). Usa GET /api/reportes/codigo/:codigo (VOZ-33).
const CODIGO = /^VRD-[A-Z0-9]{4,10}$/;

const CLASE_ESTADO = { Pendiente: "pendiente", "En proceso": "proceso", Resuelto: "resuelto" };

// Lee ?codigo= de la ruta con hash, por ejemplo #/seguimiento?codigo=VRD-A1B2C3
function codigoDeLaRuta() {
  const consulta = window.location.hash.split("?")[1] ?? "";
  return (new URLSearchParams(consulta).get("codigo") ?? "").trim().toUpperCase();
}

function fechaLegible(iso) {
  return new Date(iso).toLocaleString("es-DO", { dateStyle: "medium", timeStyle: "short" });
}

export default function Seguimiento() {
  const [codigo, setCodigo] = useState(codigoDeLaRuta);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const [reporte, setReporte] = useState(null);

  async function consultar(texto) {
    const limpio = texto.trim().toUpperCase();
    setReporte(null);
    if (!CODIGO.test(limpio)) {
      setError("El código tiene el formato VRD-XXXXXX (por ejemplo, VRD-A1B2C3)");
      return;
    }
    setError("");
    setCargando(true);
    try {
      const respuesta = await fetch(`/api/reportes/codigo/${encodeURIComponent(limpio)}`);
      const cuerpo = await respuesta.json().catch(() => ({}));
      if (respuesta.ok) setReporte(cuerpo);
      else if (respuesta.status === 404) setError("No se encontró ningún reporte con ese código");
      else setError(cuerpo.error || "No se pudo consultar el reporte");
    } catch {
      setError("No se pudo conectar con el servidor. Inténtalo de nuevo.");
    } finally {
      setCargando(false);
    }
  }

  // Si llega con ?codigo= (desde el formulario de reporte), consulta de una vez.
  useEffect(() => {
    if (codigo) consultar(codigo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function enviar(e) {
    e.preventDefault();
    consultar(codigo);
  }

  return (
    <Layout>
      <div className="bienvenida">
        <h1>Sigue tu <span className="acento">reporte</span></h1>
        <p>Escribe el código que recibiste al enviarlo para ver en qué estado está.</p>
      </div>

      <form className="tarjeta" onSubmit={enviar} noValidate>
        <h2>Consultar <span className="acento">código</span></h2>
        <Campo id="codigo" etiqueta="Código de seguimiento" type="text" placeholder="VRD-A1B2C3"
          autoComplete="off" autoCapitalize="characters" value={codigo}
          onChange={(e) => setCodigo(e.target.value)} error={error} />
        <Boton type="submit" cargando={cargando}>Consultar</Boton>

        {reporte && (
          <section className="seguimiento" aria-live="polite">
            <p className="seguimiento-codigo">{reporte.codigo}</p>
            <p>
              Estado: <strong className={`insignia insignia-${CLASE_ESTADO[reporte.estado] ?? "pendiente"}`}>
                {reporte.estado}
              </strong>
            </p>
            <p className="seguimiento-datos">
              {reporte.categoria} · {reporte.institucion ?? "Sin institución asignada"}
            </p>
            <h3>Historial</h3>
            <ol className="historial">
              {reporte.historial.map((h, i) => (
                <li key={i}>
                  <strong>{h.estado}</strong>
                  <time dateTime={h.fecha}>{fechaLegible(h.fecha)}</time>
                  {h.comentario && <em>{h.comentario}</em>}
                  {h.evidenciaUrl && <a href={h.evidenciaUrl} target="_blank" rel="noreferrer">Ver evidencia</a>}
                </li>
              ))}
            </ol>
          </section>
        )}

        <div className="alternativas">
          <p>¿Quieres reportar algo? <a href="#/reportar">Crear un reporte</a></p>
          <p>¿Ya tienes cuenta? <a href="#/acceso">Iniciar sesión</a></p>
        </div>
      </form>
    </Layout>
  );
}
