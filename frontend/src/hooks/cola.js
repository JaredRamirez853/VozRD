import { useEffect, useState } from "react";
import { EVENTO_COLA, pendientes } from "../offline/cola.js";

export function useCola() {
  const [lista, setLista] = useState([]);
  useEffect(() => {
    let vigente = true;
    const leer = () => pendientes().then((r) => vigente && setLista(r));
    leer();
    window.addEventListener(EVENTO_COLA, leer);
    return () => {
      vigente = false;
      window.removeEventListener(EVENTO_COLA, leer);
    };
  }, []);
  return lista;
}
