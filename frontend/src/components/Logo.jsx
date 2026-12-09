// Logo de VozRD: pin con ondas de sonido, más el nombre en dos colores.
export function Pin({ ancho = 28, color = "#11a091", ripple = true, ...resto }) {
  return (
    <svg width={ancho} height={ancho * 1.5} viewBox="0 0 40 60" focusable="false" aria-hidden="true" {...resto}>
      {ripple && <ellipse cx="20" cy="56" rx="15" ry="3" fill="none" stroke="#9fd6cd" strokeWidth="1.5" />}
      <path d="M20 0C9 0 0 8.5 0 19.5 0 33 20 52 20 52s20-19 20-32.5C40 8.5 31 0 20 0z" fill={color} />
      <circle cx="20" cy="19" r="12.5" fill="#fff" />
      <rect x="9.6" y="16" width="2.6" height="6" rx="1.3" fill="#17294d" />
      <rect x="14.2" y="12" width="2.6" height="14" rx="1.3" fill="#17294d" />
      <rect x="18.7" y="9" width="2.6" height="20" rx="1.3" fill="#f5a623" />
      <rect x="23.2" y="14" width="2.6" height="10" rx="1.3" fill="#17294d" />
      <rect x="27.8" y="16.5" width="2.6" height="5" rx="1.3" fill="#17294d" />
    </svg>
  );
}

export default function Logo() {
  return (
    <a className="logo" href="#/" aria-label="VozRD, inicio">
      <Pin />
      <span className="logo-nombre">
        <span className="logo-voz">Voz</span>
        <span className="logo-rd">RD</span>
      </span>
    </a>
  );
}
