import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { alVencerSesion, api, borrarSesion, guardarSesion, leerSesion } from "./api.js";
import { limpiarCacheDeUsuario } from "./offline/cache.js";

const Contexto = createContext(null);

export function SesionProvider({ children }) {
  const [usuario, setUsuario] = useState(() => leerSesion()?.usuario ?? null);
  const [verificando, setVerificando] = useState(() => Boolean(leerSesion()?.token));

  useEffect(() => {
    alVencerSesion(() => {
      limpiarCacheDeUsuario();
      setUsuario(null);
    });
  }, []);

  // Al abrir la app se confirma que la cuenta siga activa. Sin conexión se conserva lo guardado.
  useEffect(() => {
    const guardada = leerSesion();
    if (!guardada?.token) return;
    api
      .get("/auth/me")
      .then((perfil) => {
        guardarSesion({ ...guardada, usuario: perfil });
        setUsuario(perfil);
      })
      .catch(() => {})
      .finally(() => setVerificando(false));
  }, []);

  const iniciarSesion = useCallback(async (correo, contrasena) => {
    const { token, usuario: perfil } = await api.post("/auth/login", { correo, contrasena }, { sinSesion: true });
    guardarSesion({ token, usuario: perfil });
    setUsuario(perfil);
    return perfil;
  }, []);

  const registrar = useCallback(async (nombre, correo, contrasena) => {
    const { token } = await api.post("/auth/register", { nombre, correo, contrasena }, { sinSesion: true });
    guardarSesion({ token, usuario: null });
    const perfil = await api.get("/auth/me");
    guardarSesion({ token, usuario: perfil });
    setUsuario(perfil);
    return perfil;
  }, []);

  const cerrarSesion = useCallback(() => {
    borrarSesion();
    limpiarCacheDeUsuario();
    setUsuario(null);
  }, []);

  const actualizarUsuario = useCallback((perfil) => {
    const guardada = leerSesion();
    if (guardada) guardarSesion({ ...guardada, usuario: perfil });
    setUsuario(perfil);
  }, []);

  const valor = useMemo(
    () => ({ usuario, rol: usuario?.rol ?? null, verificando, iniciarSesion, registrar, cerrarSesion, actualizarUsuario }),
    [usuario, verificando, iniciarSesion, registrar, cerrarSesion, actualizarUsuario]
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export const useSesion = () => useContext(Contexto);

export const inicioDelRol = (rol) => (rol === "ciudadano" ? "/mis-reportes" : rol ? "/panel/bandeja" : "/");
