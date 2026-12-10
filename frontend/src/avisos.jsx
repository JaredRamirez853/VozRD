import { createContext, useCallback, useContext, useMemo, useState } from "react";

const Contexto = createContext(() => {});

// Mensajes cortos que confirman algo que pasó fuera de la pantalla que el usuario mira.
export function AvisosProvider({ children }) {
  const [avisos, setAvisos] = useState([]);

  const cerrar = useCallback((id) => setAvisos((lista) => lista.filter((a) => a.id !== id)), []);
  const avisar = useCallback(
    (texto) => {
      const id = Math.random().toString(36).slice(2);
      setAvisos((lista) => [...lista, { id, texto }]);
      setTimeout(() => cerrar(id), 8000);
    },
    [cerrar]
  );
  const valor = useMemo(() => avisar, [avisar]);

  return (
    <Contexto.Provider value={valor}>
      {children}
      <div className="avisos-flotantes" role="status" aria-live="polite">
        {avisos.map((aviso) => (
          <div className="aviso-flotante" key={aviso.id}>
            <span>{aviso.texto}</span>
            <button type="button" className="boton boton-enlace" onClick={() => cerrar(aviso.id)}>
              Cerrar
            </button>
          </div>
        ))}
      </div>
    </Contexto.Provider>
  );
}

export const useAvisos = () => useContext(Contexto);
