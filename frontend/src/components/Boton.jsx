// Botón principal. Con cargando=true muestra un spinner y se deshabilita.
export default function Boton({ cargando = false, disabled = false, children, ...props }) {
  return (
    <button className="boton" {...props} disabled={cargando || disabled}>
      {cargando && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
