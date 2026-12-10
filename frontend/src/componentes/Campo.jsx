// Etiqueta, control y mensajes de un campo de formulario, con los atributos que lo conectan a su error.
export default function Campo({ id, etiqueta, error, ayuda, opcional = false, como = "input", children, ...resto }) {
  const idError = error ? `${id}-error` : undefined;
  const idAyuda = ayuda ? `${id}-ayuda` : undefined;
  const propiedades = {
    id,
    "aria-invalid": error ? "true" : undefined,
    "aria-describedby": [idAyuda, idError].filter(Boolean).join(" ") || undefined,
    ...resto,
  };
  return (
    <div className="campo">
      <label htmlFor={id}>
        {etiqueta}
        {opcional && <span className="opcional"> (opcional)</span>}
      </label>
      {como === "select" && <select {...propiedades}>{children}</select>}
      {como === "textarea" && <textarea {...propiedades} />}
      {como === "input" && <input {...propiedades} />}
      {ayuda && (
        <p className="ayuda" id={idAyuda}>
          {ayuda}
        </p>
      )}
      {error && (
        <p className="error-campo" id={idError}>
          {error}
        </p>
      )}
    </div>
  );
}
