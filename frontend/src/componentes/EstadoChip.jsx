import { claseEstado } from "../util/formato.js";

export default function EstadoChip({ estado }) {
  return <span className={`estado estado-${claseEstado(estado)}`}>{estado}</span>;
}
