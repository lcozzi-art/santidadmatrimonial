#!/usr/bin/env python3
"""Pone las versiones de caché (?v=...) al publicar el sitio.

Lo corre el workflow .github/workflows/publicar.yml sobre la copia que se publica,
no sobre el repositorio: en el código las versiones quedan como "dev" y ningún
cambio tiene que tocarlas (así dos PR abiertos a la vez no chocan por la versión).

- DATOS_V en app.js: huella del contenido de data/ e img/ (cambia si cambia
  cualquier json o foto; si no, los navegadores siguen usando lo guardado).
- app.js, styles.css e i18n-<idioma>.js en las páginas index.html: huella de cada archivo.

Uso: python3 herramientas/versionar.py [carpeta]   (por defecto, la raíz del repositorio)
"""
import hashlib
import re
import sys
from pathlib import Path

RAIZ = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent


def huella(*rutas):
    h = hashlib.sha256()
    for ruta in rutas:
        archivos = sorted(p for p in ruta.rglob("*") if p.is_file()) if ruta.is_dir() else [ruta]
        for p in archivos:
            h.update(str(p.relative_to(RAIZ)).encode() + b"\0" + p.read_bytes() + b"\0")
    return h.hexdigest()[:10]


def main():
    app = RAIZ / "app.js"
    js = app.read_text(encoding="utf-8")
    datos_v = huella(RAIZ / "data", RAIZ / "img")
    js, n = re.subn(r'var DATOS_V = "[^"]*";', 'var DATOS_V = "%s";' % datos_v, js)
    if n != 1:
        sys.exit("No encontré 'var DATOS_V = \"...\";' en app.js")
    app.write_text(js, encoding="utf-8")
    print("DATOS_V =", datos_v)

    # Después de cambiar DATOS_V, así la huella de app.js también cambia con los datos.
    versiones = {p.name: huella(p) for p in [app, RAIZ / "styles.css", *sorted(RAIZ.glob("i18n-*.js"))]}
    patron = re.compile(r'((?:\.\./)?(app\.js|styles\.css|i18n-[a-z]{2}\.js))\?v=[^"]*"')
    for pagina in [RAIZ / "index.html", *sorted(RAIZ.glob("*/index.html"))]:
        html = pagina.read_text(encoding="utf-8")
        nuevo = patron.sub(lambda m: '%s?v=%s"' % (m.group(1), versiones[m.group(2)]), html)
        if nuevo != html:
            pagina.write_text(nuevo, encoding="utf-8")
            print("Versionado", pagina.relative_to(RAIZ))


if __name__ == "__main__":
    main()
