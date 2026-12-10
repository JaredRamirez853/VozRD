import { useCallback, useEffect, useState } from "react";
import { guardarCache, leerCache } from "../offline/cache.js";

// Carga datos de la API. Con `clave`, guarda la última respuesta y la muestra marcada como
// desactualizada cuando no hay conexión.
export function useCargar(cargador, dependencias, { clave } = {}) {
  const [estado, setEstado] = useState({ cargando: true, datos: null, error: null, guardadoEn: null });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    setEstado((previo) => ({ ...previo, cargando: true, error: null }));
    cargador()
      .then((datos) => {
        if (!vigente) return;
        if (clave) guardarCache(clave, datos);
        setEstado({ cargando: false, datos, error: null, guardadoEn: null });
      })
      .catch((error) => {
        if (!vigente) return;
        const guardado = clave && error.sinConexion ? leerCache(clave) : null;
        if (guardado) setEstado({ cargando: false, datos: guardado.datos, error: null, guardadoEn: guardado.guardadoEn });
        else setEstado({ cargando: false, datos: null, error, guardadoEn: null });
      });
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...dependencias, intento]);

  const recargar = useCallback(() => setIntento((n) => n + 1), []);
  return { ...estado, recargar };
}
