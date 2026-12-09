// Botón principal. Con cargando=true muestra un spinner y se deshabilita.
export default function Boton({ cargando = false, children, ...props }) {
  return (
    <button className="boton" disabled={cargando} {...props}>
      {cargando && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
