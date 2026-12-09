import { useState } from "react";

// Campo de formulario reutilizable: etiqueta, input y mensaje de error.
// Si es de tipo contraseña, añade el botón para mostrar/ocultar el texto.
export default function Campo({ id, etiqueta, error, type = "text", ...props }) {
  const [visible, setVisible] = useState(false);
  const esClave = type === "password";

  const input = (
    <input
      id={id}
      name={id}
      type={esClave && visible ? "text" : type}
      aria-invalid={error ? "true" : "false"}
      aria-describedby={error ? `${id}-error` : undefined}
      {...props}
    />
  );

  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta} *</label>
      {esClave ? (
        <div className="campo-clave">
          {input}
          <button type="button" className="ver-clave" onClick={() => setVisible(!visible)}
            aria-pressed={visible} aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}>
            {visible ? "Ocultar" : "Ver"}
          </button>
        </div>
      ) : input}
      {error && (
        <p id={`${id}-error`} className="mensaje-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
