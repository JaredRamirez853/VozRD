import { api } from "../api.js";
import { useCargar } from "./cargar.js";

// Categorías y zonas son públicas y casi no cambian, así que también sirven sin conexión.
export function useCatalogos() {
  const { datos, cargando, error, recargar } = useCargar(
    async () => {
      const [categorias, zonas] = await Promise.all([api.get("/categorias"), api.get("/zonas")]);
      return { categorias, zonas };
    },
    [],
    { clave: "catalogos" }
  );
  return { categorias: datos?.categorias ?? [], zonas: datos?.zonas ?? [], cargando, error, recargar };
}
