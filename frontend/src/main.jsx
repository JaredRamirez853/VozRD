import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { AvisosProvider } from "./avisos.jsx";
import { SesionProvider } from "./sesion.jsx";
import "./estilos/base.css";
import "./estilos/componentes.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AvisosProvider>
        <SesionProvider>
          <App />
        </SesionProvider>
      </AvisosProvider>
    </BrowserRouter>
  </React.StrictMode>
);

// El service worker solo se registra en la versión construida para no cachear archivos de desarrollo.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
