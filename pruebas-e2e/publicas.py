import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from base import *

RUTAS = ["/", "/reportar", "/consultar", "/mapa", "/ingresar", "/registro", "/recuperar", "/privacidad", "/en-espera", "/no-existe"]

with sync_playwright() as p:
    nav, ctx, pag, errores = abrir(p)
    for ruta in RUTAS:
        pag.goto(URL + ruta)
        pag.wait_for_load_state("networkidle")
        h1 = pag.locator("h1").count()
        ok(f"{ruta} tiene un h1 y un main", h1 == 1 and pag.locator("main#contenido").count() == 1, f"h1={h1}")
        pag.screenshot(path=captura(f"pub{ruta.replace('/', '_') or '_inicio'}.png"), full_page=True)
    ok("sin errores de consola en las páginas públicas", not errores, "; ".join(errores)[:200])
    nav.close()
