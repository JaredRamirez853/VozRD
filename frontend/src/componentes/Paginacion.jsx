export default function Paginacion({ pagina, paginas, total, alCambiar }) {
  if (paginas <= 1) return null;
  return (
    <nav className="paginacion" aria-label="Páginas de resultados">
      <button type="button" className="boton boton-secundario" disabled={pagina <= 1} onClick={() => alCambiar(pagina - 1)}>
        Anterior
      </button>
      <span>
        Página {pagina} de {paginas} ({total.toLocaleString("es-DO")} reportes)
      </span>
      <button type="button" className="boton boton-secundario" disabled={pagina >= paginas} onClick={() => alCambiar(pagina + 1)}>
        Siguiente
      </button>
    </nav>
  );
}
