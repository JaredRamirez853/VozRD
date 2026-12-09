import { Pin } from "./Logo.jsx";

const AMBAR = "#f5a623";
const AZUL = "#3b82c4";
const VERDE = "#2e9e5b";

// Pines de ejemplo: posición (centro del círculo blanco) y color del estado.
const PINES = [
  { x: 95, y: 105, estado: AMBAR },
  { x: 385, y: 85, estado: AZUL },
  { x: 62, y: 250, estado: VERDE },
  { x: 160, y: 395, estado: AZUL },
  { x: 380, y: 385, estado: VERDE },
];

// Ilustración decorativa: mapa con reportes que llegan a un punto central.
export default function MapaReportes() {
  return (
    <svg viewBox="0 0 480 480" className="mapa" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="recorte"><circle cx="240" cy="240" r="236" /></clipPath>
      </defs>
      <circle cx="240" cy="240" r="236" fill="#e0f2ef" />
      <g clipPath="url(#recorte)" stroke="#fff" strokeLinecap="round" fill="none">
        <path d="M-10 120 L500 90" strokeWidth="9" />
        <path d="M-10 300 L500 250" strokeWidth="7" />
        <path d="M120 -10 L180 500" strokeWidth="8" />
        <path d="M330 -10 L300 500" strokeWidth="8" />
        <path d="M-10 60 L260 480" strokeWidth="6" />
        <path d="M500 150 L200 500" strokeWidth="6" />
        <path d="M-10 350 C120 320 260 390 500 360" stroke="#bfe0f0" strokeWidth="26" />
      </g>

      <g fill="none" stroke="#0f766e" strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round">
        {PINES.map((p) => (
          <path key={`${p.x}-${p.y}`} d={`M240 240 Q${(240 + p.x) / 2 + 20} ${(240 + p.y) / 2 - 20} ${p.x} ${p.y}`} />
        ))}
      </g>

      {PINES.map((p) => (
        <g key={`pin-${p.x}-${p.y}`}>
          <circle cx={p.x} cy={p.y} r="27" fill="#fff" />
          <Pin x={p.x - 12} y={p.y - 19} ancho={24} color="#17294d" ripple={false} />
          <circle cx={p.x + 22} cy={p.y - 22} r="8" fill={p.estado} stroke="#fff" strokeWidth="3" />
        </g>
      ))}

      <circle cx="240" cy="240" r="84" fill="#fff" stroke="#bfe3dc" strokeWidth="4" />
      <Pin x={196} y={178} ancho={88} />
    </svg>
  );
}
