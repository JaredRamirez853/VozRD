import os
import sys, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from base import *

def filas(pag):
    return pag.locator("table tbody tr").count()

def consulta(q):
    return sql(q).split()

def pendientes(cat, n):
    return consulta(f"select r.codigo from reportes r join categorias c on c.id=r.categoria_id join instituciones i on i.id=r.institucion_id where r.estado='Pendiente' and c.nombre='{cat}' and i.nombre like 'Ayuntamiento%' order by r.id limit {n}")

baches = pendientes("Baches", 3)
basura = pendientes("Basura", 1)
original = consulta("select codigo from reportes where estado='Pendiente' and categoria_id=(select id from categorias where nombre='Baches') and institucion_id=(select id from instituciones where nombre like 'Ayuntamiento%') order by id limit 1")[0]
baches = [c for c in baches if c != original]
C_ESTADO, C_FALSO = baches[0], baches[1]
C_DUP = consulta(f"select codigo from reportes where estado='Pendiente' and categoria_id=(select id from categorias where nombre='Baches') and institucion_id=(select id from instituciones where nombre like 'Ayuntamiento%') and codigo not in ('{original}','{baches[0]}','{baches[1]}') order by id limit 1")[0]
C_NOCORRESPONDE = basura[0]
print("codigos", C_ESTADO, C_FALSO, C_DUP, C_NOCORRESPONDE, "original", original)

with sync_playwright() as p:
    nav, ctx, pag, errores = abrir(p)
    entrar(pag, "encargado.ayuntamiento@vozrd.test")
    ok("institución entra a la bandeja", "/panel/bandeja" in pag.url, pag.url)
    ver(pag.locator("table tbody tr"))
    ok("bandeja lista reportes", filas(pag) > 0, f"{filas(pag)} filas")
    pag.screenshot(path=captura("bandeja.png"), full_page=True)
    nav_txt = pag.locator("nav#navegacion").inner_text()
    ok("nav de institución sin Instituciones ni Alertas", "Instituciones" not in nav_txt and "Alertas" not in nav_txt, nav_txt.replace("\n", " | "))

    # Filtros
    pag.get_by_label("Estado", exact=True).select_option("Pendiente")
    pag.get_by_role("button", name="Aplicar filtros").click()
    pag.wait_for_url(re.compile("estado=Pendiente")); ver(pag.locator("table tbody tr"))
    estados = pag.locator("table tbody tr td[data-etiqueta='Estado']").all_inner_texts()
    ok("filtro por estado", estados and all("Pendiente" in e for e in estados), f"{len(estados)} filas")
    pag.get_by_label("Código o palabra").fill(original)
    pag.get_by_role("button", name="Aplicar filtros").click()
    pag.wait_for_url(re.compile("q=VRD-")); pag.wait_for_timeout(500)
    ok("búsqueda por código", filas(pag) == 1, f"{filas(pag)} filas")
    pag.get_by_role("button", name="Quitar filtros").click()
    pag.wait_for_timeout(600)
    ok("quitar filtros limpia la URL", "estado=" not in pag.url and "q=" not in pag.url, pag.url)
    pag.get_by_label("Código o palabra").fill("zzzzzz")
    pag.get_by_role("button", name="Aplicar filtros").click()
    ok("vacío filtrado", ver(pag.get_by_text("Ningún reporte coincide con estos filtros")))
    pag.get_by_role("button", name="Quitar filtros").click()
    # Mapa
    pag.get_by_role("button", name="Mapa", exact=True).click()
    ok("vista mapa", ver(pag.locator(".mapa")) and pag.get_by_role("button", name="Mapa", exact=True).get_attribute("aria-pressed") == "true")
    pag.wait_for_timeout(800)
    pag.screenshot(path=captura("bandeja_mapa.png"))
    pag.get_by_role("button", name="Lista", exact=True).click()
    ok("volver a lista", ver(pag.locator("table")))

    def abrir_reporte(codigo):
        pag.goto(URL + "/panel/bandeja?q=" + codigo); ver(pag.locator("table tbody tr"))
        pag.get_by_role("link", name=codigo).click()
        pag.wait_for_url(re.compile(r"/panel/reportes/\d+")); ver(pag.get_by_role("heading", level=2, name="Historial"))

    # Cambio de estado
    abrir_reporte(C_ESTADO)
    pag.screenshot(path=captura("detalle.png"), full_page=True)
    pag.get_by_label("Nuevo estado").select_option("En proceso")
    pag.get_by_role("button", name="Guardar el cambio").click()
    ok("pasa a En proceso", ver(pag.get_by_text("El reporte ahora está en estado En proceso")))
    pag.get_by_label("Nuevo estado").select_option("Resuelto")
    pag.get_by_role("button", name="Guardar el cambio").click()
    ok("Resuelto sin comentario ni foto se rechaza", ver(pag.locator(".error-campo")), pag.locator(".error-campo").first.inner_text() if pag.locator(".error-campo").count() else "")
    pag.locator("#comentario-estado").fill("Se tapó el bache con asfalto nuevo.")
    pag.get_by_role("button", name="Guardar el cambio").click()
    ok("Resuelto con comentario", ver(pag.get_by_text("El reporte ahora está en estado Resuelto")))
    ok("historial muestra el comentario", ver(pag.get_by_text("Se tapó el bache con asfalto nuevo.")))
    ok("Resuelto ya no ofrece marcar falso", pag.get_by_role("button", name="Marcar como falso").count() == 0)
    pag.screenshot(path=captura("detalle_resuelto.png"), full_page=True)

    # No corresponde
    abrir_reporte(C_NOCORRESPONDE)
    pag.get_by_label("Nuevo estado").select_option("No corresponde")
    pag.get_by_role("button", name="Guardar el cambio").click()
    ok("No corresponde sin comentario se rechaza", ver(pag.locator(".error-campo")))
    pag.locator("#comentario-estado").fill("Es una vía privada, la recoge la junta de vecinos.")
    pag.get_by_role("button", name="Guardar el cambio").click()
    ok("No corresponde vuelve a la bandeja con aviso", ver(pag.get_by_text("volvió a la administración")) and pag.url.endswith("/panel/bandeja"), pag.url)
    pag.goto(URL + "/panel/bandeja?q=" + C_NOCORRESPONDE); pag.wait_for_timeout(800)
    ok("la institución ya no lo ve", pag.locator("table tbody tr").count() == 0)

    # Falso
    abrir_reporte(C_FALSO)
    pag.get_by_role("button", name="Marcar como falso").click()
    dlg = pag.locator("dialog[open]")
    dlg.get_by_label("Por qué no es real").fill("no")
    dlg.get_by_role("button", name="Marcar como falso").click()
    ok("falso con motivo corto se rechaza", ver(dlg.locator(".aviso-error, [role=alert]")), "")
    dlg.get_by_label("Por qué no es real").fill("La dirección no existe y la foto es de internet.")
    dlg.get_by_role("button", name="Marcar como falso").click()
    ok("falso confirmado", ver(pag.get_by_text("quedó marcado como falso")))

    # Duplicado
    abrir_reporte(C_DUP)
    pag.get_by_role("button", name="Marcar como duplicado").click()
    dlg = pag.locator("dialog[open]")
    dlg.get_by_label("Código del reporte original").fill("VRD-NOEXISTE")
    dlg.get_by_role("button", name="Marcar como duplicado").click()
    ok("duplicado con código inexistente avisa", ver(dlg.get_by_text("No encontramos VRD-NOEXISTE")))
    dlg.get_by_label("Código del reporte original").fill(original.lower())
    dlg.get_by_role("button", name="Marcar como duplicado").click()
    ok("duplicado confirmado", ver(pag.get_by_text("quedó unido al original")))
    ok("detalle enlaza al original", ver(pag.get_by_role("link", name=original)))

    # Otra institución no abre reporte ajeno
    pag.goto(URL + "/panel/reportes/4"); 
    ok("reporte de otra institución", ver(pag.get_by_text(re.compile("no es de tu institución|No existe ese reporte"))))
    pag.goto(URL + "/panel/instituciones")
    ok("institución no entra a Instituciones", ver(pag.get_by_text("Esta sección no es para tu cuenta")))

    # Estadísticas
    pag.goto(URL + "/panel/estadisticas"); ver(pag.get_by_text("Reportes por categoría"))
    pag.wait_for_timeout(800)
    pag.screenshot(path=captura("estadisticas.png"), full_page=True)
    ok("estadísticas muestran cifra principal", pag.locator(".cifra-heroe").count() == 1, pag.locator(".cifra-heroe").inner_text())
    with pag.expect_download(timeout=10000) as d:
        pag.get_by_role("button", name="Descargar en CSV").click()
    ok("CSV descargado", d.value.suggested_filename.endswith(".csv"), d.value.suggested_filename)
    pag.get_by_label("Desde").fill("2030-01-01")
    ok("sin datos en el rango", ver(pag.get_by_text("No hay reportes con estos filtros")))
    pag.get_by_label("Desde").fill("2030-01-01"); pag.get_by_label("Hasta").fill("2029-01-01")
    ok("rango invertido avisa", ver(pag.get_by_text("La fecha final no puede ser anterior")))
    nav.close()
    print("ERRORES:", *[e for e in errores if "ERR_" not in e and "404" not in e], sep="\n  ")
