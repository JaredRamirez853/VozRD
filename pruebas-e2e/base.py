"""Utilidades comunes de los recorridos de VozRD."""
import os
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

URL = os.environ.get("E2E_URL", "http://localhost:4173")
CHROME = os.environ.get("E2E_CHROME")
CAPTURAS = Path(os.environ.get("E2E_CAPTURAS", Path(__file__).parent / "capturas"))
CAPTURAS.mkdir(parents=True, exist_ok=True)
_TEMPORAL = Path(tempfile.mkdtemp(prefix="vozrd-e2e-"))


def captura(nombre):
    return str(CAPTURAS / nombre)


def foto(nombre, tamano, color):
    """Crea una imagen de prueba para subirla en los formularios."""
    from PIL import Image

    ruta = _TEMPORAL / nombre
    Image.new("RGB", tamano, color).save(ruta)
    return str(ruta)


def sql(consulta):
    """Consulta la base de demostración. Sirve para leer códigos de reportes ya sembrados."""
    url = os.environ.get("E2E_DATABASE_URL")
    if not url:
        raise SystemExit("Define E2E_DATABASE_URL con la base donde se corrió db/seed.js todo")
    return subprocess.run(["psql", url, "-Atc", consulta], capture_output=True, text=True, check=True).stdout.strip()


def ok(nombre, condicion, detalle=""):
    print(("PASS " if condicion else "FAIL ") + nombre + (f"  [{detalle}]" if detalle else ""))


def abrir(p, ancho=1280, alto=800, **extra):
    opciones = {"args": ["--no-sandbox"]}
    if CHROME:
        opciones["executable_path"] = CHROME
    nav = p.chromium.launch(**opciones)
    ctx = nav.new_context(viewport={"width": ancho, "height": alto}, locale="es-DO", **extra)
    pag = ctx.new_page()
    errores = []

    def es_mosaico(url):
        return "tile.openstreetmap" in url

    # Sin internet los mosaicos del mapa fallan; eso no es un defecto de la aplicación.
    pag.on("console", lambda m: errores.append(f"console.{m.type}: {m.text}") if m.type in ("error", "warning") and not es_mosaico(m.location.get("url", "")) else None)
    pag.on("pageerror", lambda e: errores.append(f"pageerror: {e}"))
    pag.on("requestfailed", lambda r: errores.append(f"requestfailed: {r.url} {r.failure}") if not es_mosaico(r.url) else None)
    return nav, ctx, pag, errores


def entrar(pag, correo, clave="Demo1234!"):
    pag.goto(f"{URL}/ingresar")
    pag.get_by_label("Correo").fill(correo)
    pag.get_by_label("Contraseña", exact=True).fill(clave)
    pag.get_by_role("button", name="Ingresar").click()
    pag.wait_for_load_state("networkidle")


def ver(loc, espera=6000):
    """Espera a que el elemento aparezca. Una comprobación inmediata falla cuando los datos aún no llegan."""
    try:
        loc.first.wait_for(state="visible", timeout=espera)
        return True
    except Exception:
        return False
