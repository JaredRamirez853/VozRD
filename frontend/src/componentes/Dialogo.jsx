import { useEffect, useId, useRef } from "react";

// Usa el diálogo nativo: atrapa el foco y se cierra con Escape sin código adicional.
export default function Dialogo({ abierto, onCerrar, titulo, children }) {
  const ref = useRef(null);
  const idTitulo = useId();

  useEffect(() => {
    const dialogo = ref.current;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);

  return (
    <dialog ref={ref} aria-labelledby={idTitulo} onClose={onCerrar}>
      {abierto && (
        <>
          <h2 id={idTitulo}>{titulo}</h2>
          {children}
        </>
      )}
    </dialog>
  );
}
