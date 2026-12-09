import { useEffect, useState } from "react";
import Registro from "./pages/Registro.jsx";
import Acceso from "./pages/Acceso.jsx";
import Inicio from "./pages/Inicio.jsx";
import Recuperar from "./pages/Recuperar.jsx";
import Reportar from "./pages/Reportar.jsx";
import Seguimiento from "./pages/Seguimiento.jsx";
import { leerSesion } from "./sesion.js";

// Rutas simples con hash (#/acceso). Se cambiarán por un router cuando haga falta.
const RUTAS = { "#/acceso": Acceso, "#/registro": Registro, "#/inicio": Inicio, "#/reportar": Reportar, "#/seguimiento": Seguimiento, "#/recuperar": Recuperar };

export default function App() {
  const [ruta, setRuta] = useState(window.location.hash);

  useEffect(() => {
    const alCambiar = () => setRuta(window.location.hash);
    window.addEventListener("hashchange", alCambiar);
    return () => window.removeEventListener("hashchange", alCambiar);
  }, []);

  // /inicio solo con sesión; cualquier ruta desconocida va al acceso.
  let Pantalla = RUTAS[ruta.split("?")[0]] ?? Acceso; // sin el ?codigo=...
  if (Pantalla === Inicio && !leerSesion()?.token) Pantalla = Acceso;
  return <Pantalla />;
}
