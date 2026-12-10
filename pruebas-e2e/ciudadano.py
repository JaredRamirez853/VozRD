import os
import sys, re, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from base import *
FOTO = foto("foto.png", (640, 480), (90, 120, 160))

with sync_playwright() as p:
    nav, ctx, pag, errores = abrir(p)
    # Registro con errores y luego válido
    pag.goto(URL + "/registro"); pag.wait_for_load_state("networkidle")
    pag.get_by_role("button", name=re.compile("Crear cuenta|Registrarme")).click()
    ok("registro vacío marca errores", pag.locator(".error-campo").count() >= 2, str(pag.locator(".error-campo").count()))
    correo = f"qa{int(time.time())}@vozrd.test"
    pag.get_by_label("Nombre").fill("Prueba QA")
    pag.get_by_label("Correo").fill(correo)
    pag.get_by_label("Contraseña", exact=True).fill("corta")
    pag.get_by_role("button", name=re.compile("Crear cuenta|Registrarme")).click()
    ok("contraseña corta rechazada", pag.locator(".error-campo").count() >= 1)
    pag.get_by_label("Contraseña", exact=True).fill("Prueba1234!")
    pag.get_by_role("button", name=re.compile("Crear cuenta|Registrarme")).click()
    pag.wait_for_url(re.compile("/mis-reportes"), timeout=10000)
    ok("registro lleva a Mis reportes", True, pag.url)
    pag.wait_for_load_state("networkidle")
    ok("vacío de Mis reportes", ver(pag.get_by_text("Todavía no has enviado reportes")))
    pag.screenshot(path=captura("mis_vacio.png"))

    # Reportar con sesión
    pag.get_by_role("link", name="Reportar un problema").first.click()
    pag.get_by_label("Categoría").select_option(label="Basura")
    pag.get_by_label("Qué está pasando").fill("Se acumula basura en la esquina desde hace una semana y nadie la recoge.")
    pag.get_by_text("Escribir las coordenadas").click()
    pag.get_by_label("Latitud").fill("18.4650"); pag.get_by_label("Longitud").fill("-69.9000")
    pag.get_by_role("button", name="Marcar estas coordenadas").click()
    pag.set_input_files("input[type=file]", FOTO)
    pag.get_by_role("button", name="Enviar reporte").click()
    pag.wait_for_url(re.compile(r"/reporte-enviado/"), timeout=10000)
    codigo = pag.url.split("/")[-1]
    ok("reporte con sesión creado", codigo.startswith("VRD-"), codigo)
    pag.goto(URL + "/mis-reportes"); pag.wait_for_load_state("networkidle")
    ok("aparece en Mis reportes", ver(pag.get_by_text(codigo).first))
    pag.screenshot(path=captura("mis_reportes.png"), full_page=True)
    pag.get_by_text(codigo).first.click()
    pag.wait_for_url(re.compile(r"/mis-reportes/\d+"))
    ok("detalle propio abre", ver(pag.get_by_role("heading", level=1).first))
    pag.screenshot(path=captura("mi_reporte.png"), full_page=True)
    # Editar
    pag.get_by_role("link", name=re.compile("Editar")).first.click()
    pag.wait_for_url(re.compile("/editar"))
    pag.get_by_label("Qué está pasando").fill("Se acumula basura en la esquina desde hace diez días y ya huele mal.")
    pag.get_by_role("button", name=re.compile("Guardar")).click()
    pag.wait_for_url(re.compile(r"/mis-reportes/\d+$"), timeout=10000)
    ok("edición guardada", ver(pag.get_by_text("diez días").first))
    # Cancelar con diálogo
    pag.get_by_role("button", name=re.compile("Cancelar")).first.click()
    dlg = pag.locator("dialog[open]")
    ok("diálogo de cancelación abre", dlg.count() == 1)
    pag.screenshot(path=captura("dialogo_cancelar.png"))
    dlg.get_by_role("button", name=re.compile("Cancelar el reporte|Sí, cancelar|Confirmar")).click()
    pag.wait_for_load_state("networkidle")
    ok("reporte queda Cancelado", ver(pag.get_by_text("Cancelado").first))
    # Perfil
    pag.goto(URL + "/perfil"); pag.wait_for_load_state("networkidle")
    ok("perfil abre", ver(pag.get_by_role("heading", level=1).first))
    # Salir
    pag.get_by_role("button", name="Salir").click()
    pag.wait_for_url(URL + "/")
    ok("salir limpia sesión", pag.evaluate("localStorage.getItem('vozrd:sesion')") is None)
    pag.goto(URL + "/mis-reportes"); pag.wait_for_url(re.compile("/ingresar"))
    ok("ruta protegida redirige", True)
    # Un ciudadano no entra al panel
    entrar(pag, "carlos.mejia@vozrd.test")
    pag.goto(URL + "/panel/bandeja"); pag.wait_for_load_state("networkidle")
    ok("ciudadano no entra al panel", ver(pag.get_by_text("Esta sección no es para tu cuenta")))
    nav.close()
    print("ERRORES:", *[e for e in errores if "ERR_" not in e], sep="\n  ")
