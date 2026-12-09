// Botón principal. Con cargando=true muestra un spinner y se deshabilita.
export default function Boton({ cargando = false, disabled = false, className = "", children, ...props }) {
  return (
    <button {...props} className={`boton ${className}`.trim()} disabled={cargando || disabled}>
      {cargando && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
