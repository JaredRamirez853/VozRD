import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Campo from "../componentes/Campo.jsx";
import { useCatalogos } from "../hooks/catalogos.js";

const PASOS = [
  { clase: "h-pendiente", estado: "Pendiente", texto: "El reporte llegó a la institución que cubre esa categoría en esa zona. Todavía nadie lo ha tomado." },
  { clase: "h-en-proceso", estado: "En proceso", texto: "La institución lo tomó y está trabajando en el problema." },
  { clase: "h-resuelto", estado: "Resuelto", texto: "La institución lo cerró y dejó un comentario o una foto de lo que hizo." },
];

export default function Inicio() {
  const navegar = useNavigate();
  const { categorias, error } = useCatalogos();
  const [codigo, setCodigo] = useState("");
  const [fallo, setFallo] = useState("");

  function consultar(evento) {
    evento.preventDefault();
    const limpio = codigo.trim().toUpperCase();
    if (!limpio) {
      setFallo("Escribe el código que recibiste al enviar el reporte");
      return;
    }
    navegar(`/consultar/${encodeURIComponent(limpio)}`);
  }

  return (
    <div className="pagina">
      <section className="portada" aria-labelledby="titulo-portada">
        <div>
          <h1 id="titulo-portada">Reporta lo que está dañado en tu comunidad</h1>
          <p className="portada-texto">
            Marca el lugar en el mapa, sube una foto y recibe un código para seguir el reporte hasta que lo resuelvan. No necesitas cuenta.
          </p>
          <div className="acciones">
            <Link className="boton boton-primario" to="/reportar">Reportar un problema</Link>
            <Link className="boton boton-secundario" to="/mapa">Ver el mapa de reportes</Link>
          </div>
        </div>
        <form className="tarjeta" onSubmit={consultar} noValidate aria-labelledby="titulo-codigo">
          <h2 id="titulo-codigo">¿Ya enviaste un reporte?</h2>
          <Campo id="codigo-inicio" etiqueta="Código del reporte" placeholder="VRD-XXXXXX" value={codigo} onChange={(e) => setCodigo(e.target.value)} error={fallo} ayuda="Lo recibiste al enviarlo." autoComplete="off" autoCapitalize="characters" spellCheck="false" />
          <button type="submit" className="boton boton-secundario boton-ancho">Ver el estado</button>
        </form>
      </section>

      <section className="proceso" aria-labelledby="titulo-proceso">
        <div>
          <h2 id="titulo-proceso">Qué pasa después de enviar</h2>
          <p>
            Cada reporte avanza por estados y cada cambio queda en su historial, con la fecha y quién lo hizo. Si ninguna institución cubre esa categoría en esa zona, el reporte queda sin asignar y la administración de VozRD lo revisa.
          </p>
          <p>Si te quedas sin señal, el reporte se guarda en tu teléfono y se envía solo cuando vuelve la conexión.</p>
        </div>
        <ol className="hilo">
          {PASOS.map((paso) => (
            <li key={paso.estado} className={paso.clase}>
              <div className="hilo-encabezado">
                <strong>{paso.estado}</strong>
              </div>
              <p>{paso.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="titulo-categorias">
        <h2 id="titulo-categorias">Qué puedes reportar</h2>
        {error && <p className="suave">No pudimos cargar la lista de categorías. Aparecerá aquí cuando vuelva la conexión.</p>}
        {categorias.length > 0 && <p>{categorias.map((c) => c.nombre).join(", ")}.</p>}
      </section>
    </div>
  );
}
