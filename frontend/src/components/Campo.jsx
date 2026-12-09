// Campo de formulario reutilizable: etiqueta, input y mensaje de error.
export default function Campo({ id, etiqueta, error, ...props }) {
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta} *</label>
      <input
        id={id}
        name={id}
        aria-invalid={error ? "true" : "false"}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      />
      {error && (
        <p id={`${id}-error`} className="mensaje-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
