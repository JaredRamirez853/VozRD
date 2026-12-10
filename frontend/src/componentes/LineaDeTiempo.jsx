import { claseEstado, fechaHora } from "../util/formato.js";
import EstadoChip from "./EstadoChip.jsx";

// El hilo de estados: un punto por cada cambio, del más antiguo al más reciente.
export default function LineaDeTiempo({ historial }) {
  return (
    <ol className="hilo">
      {historial.map((paso, i) => (
        <li key={`${paso.fecha}-${i}`} className={`h-${claseEstado(paso.estado)}`}>
          <div className="hilo-encabezado">
            <EstadoChip estado={paso.estado} />
            <strong>{i === 0 ? "Reporte enviado" : paso.autor}</strong>
            <time dateTime={paso.fecha}>{fechaHora(paso.fecha)}</time>
          </div>
          {paso.comentario && <p>{paso.comentario}</p>}
          {paso.evidenciaUrl && (
            <a href={paso.evidenciaUrl} target="_blank" rel="noreferrer">
              <img className="evidencia" src={paso.evidenciaUrl} alt="Foto de evidencia del cambio de estado" width="224" height="168" loading="lazy" />
            </a>
          )}
        </li>
      ))}
    </ol>
  );
}
