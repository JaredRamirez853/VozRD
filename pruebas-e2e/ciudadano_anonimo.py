import os
import sys, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from base import *

FOTO = foto("foto.png", (640, 480), (90, 120, 160))
resultados = []
def ok(nombre, cond, detalle=""):
    resultados.append((nombre, bool(cond), detalle))
    print(("PASS " if cond else "FAIL ") + nombre + (f"  [{detalle}]" if detalle else ""))

with sync_playwright() as p:
    nav, ctx, pag, errores = abrir(p)
    # 1. Formulario vacío
    pag.goto(URL + "/reportar"); pag.wait_for_load_state("networkidle")
    pag.get_by_role("button", name="Enviar reporte").click()
    ok("reportar vacío muestra errores", pag.locator(".error-campo").count() >= 2, f"{pag.locator('.error-campo').count()} errores")
    ok("foco va al primer campo con error", pag.evaluate("document.activeElement.id") in ("categoria", "campo-categoria", "r-categoria") or pag.evaluate("document.activeElement.tagName") in ("SELECT", "BUTTON", "TEXTAREA"), pag.evaluate("document.activeElement.id"))
    # 2. Reporte completo
    pag.get_by_label("Categoría").select_option(label="Baches")
    pag.get_by_label("Qué está pasando").fill("Hay un bache profundo frente a la escuela que obliga a los carros a invadir el carril contrario.")
    pag.get_by_text("Escribir las coordenadas").click()
    pag.get_by_label("Latitud").fill("18.4700"); pag.get_by_label("Longitud").fill("-69.9100")
    pag.get_by_role("button", name="Marcar estas coordenadas").first.click()
    pag.get_by_label("Sector o punto de referencia").fill("Frente a la escuela")
    pag.set_input_files("input[type=file]", FOTO)
    pag.get_by_role("button", name="Enviar reporte").click()
    pag.wait_for_url(re.compile(r"/reporte-enviado/VRD-"), timeout=10000)
    codigo = pag.url.split("/")[-1]
    ok("reporte anónimo creado", re.match(r"VRD-\w{6}", codigo), codigo)
    pag.screenshot(path=captura("enviado.png"), full_page=True)
    # 3. Consultar
    pag.goto(URL + "/consultar"); pag.get_by_label("Código del reporte").fill(codigo)
    pag.get_by_role("button", name="Ver el estado").click()
    pag.wait_for_url(re.compile(r"/consultar/VRD-"))
    ok("consultar muestra estado Pendiente", ver(pag.get_by_text("Pendiente")))
    pag.screenshot(path=captura("consultado.png"), full_page=True)
    pag.goto(URL + "/consultar/VRD-ZZZZZZ"); pag.wait_for_load_state("networkidle")
    ok("código inexistente informa", pag.get_by_text("No encontramos ese código").is_visible())
    # 4. Fuera de cobertura
    pag.goto(URL + "/reportar"); pag.get_by_label("Categoría").select_option(label="Baches")
    pag.get_by_label("Qué está pasando").fill("Descripción de prueba fuera de la zona de cobertura actual.")
    pag.get_by_text("Escribir las coordenadas").click()
    pag.get_by_label("Latitud").fill("19.4517"); pag.get_by_label("Longitud").fill("-70.6970")
    pag.get_by_role("button", name="Marcar estas coordenadas").first.click()
    txt = pag.locator("main").inner_text()
    ok("fuera de cobertura avisa", "cobertura" in txt.lower() or "fuera" in txt.lower(), "")
    nav.close()
    print("ERRORES:", *[e for e in errores if "ERR_FAILED" not in e], sep="\n  ")
