import { useState } from "react";
import Campo from "./Campo.jsx";

// Con la opción de ver lo escrito: en el teléfono es la forma más rápida de detectar un error al teclear.
export default function CampoContrasena({ id, etiqueta = "Contraseña", autoComplete, ...resto }) {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <Campo id={id} etiqueta={etiqueta} type={visible ? "text" : "password"} autoComplete={autoComplete} autoCapitalize="none" spellCheck="false" {...resto} />
      <div className="opcion" style={{ marginTop: "calc(-1 * var(--espacio-3))" }}>
        <input id={`${id}-ver`} type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
        <label htmlFor={`${id}-ver`}>Mostrar contraseña</label>
      </div>
    </>
  );
}
