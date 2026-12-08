#!/usr/bin/env python3
"""Genera una página chica por ficha (m/<id>/index.html, y en/m/<id>/, fr/m/<id>/, it/m/<id>/, pt/m/<id>/)
con las etiquetas Open Graph de esa ficha: foto, nombre y descripción.

WhatsApp, Facebook, Telegram, X, etc. no leen lo que va después de "#", así que el link
santidadmatrimonial.org/#m192 siempre muestra la vista previa general del sitio. El link
santidadmatrimonial.org/m/192/ muestra la foto y el nombre de la ficha y, al abrirlo,
lleva enseguida a la ficha (/#m192). Es el link que da el botón "Compartir" de cada ficha.

Correr después de cambiar data/matrimonios.json, data/<idioma>.json o las fotos de img/:
    python3 herramientas/generar-fichas.py
"""
import html
import json
import re
import shutil
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
SITIO = "https://santidadmatrimonial.org/"
IDIOMAS = ["es", "en", "fr", "it", "pt"]
NOMBRE = "Santidad Matrimonial"
# Texto del enlace visible (solo se ve un instante, o si el navegador no tiene JavaScript).
VER = {"es": "Ver la ficha", "en": "See the couple", "fr": "Voir la fiche", "it": "Vedi la scheda", "pt": "Ver a ficha"}
LARGO_DESC = 200


def recortar(s, n):
    s = re.sub(r"\s+", " ", s).strip()
    if len(s) <= n:
        return s
    return s[: n - 1].rsplit(" ", 1)[0].rstrip(",;:.") + "…"


def mayuscula(s):
    return s[:1].upper() + s[1:] if s else s


MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"]


def textos_i18n(idioma):
    """Rótulo "Fiesta o Memoria" y nombres de los meses, tomados de i18n-<idioma>.js."""
    if idioma == "es":
        return "Fiesta o Memoria", {}
    js = (RAIZ / f"i18n-{idioma}.js").read_text(encoding="utf-8")
    rotulo = re.search(r'"Fiesta o Memoria": "([^"]+)"', js).group(1)
    meses = {m: re.search(r'"%s": "([^"]+)"' % m, js[js.index("meses:"):]).group(1) for m in MESES}
    return rotulo, meses


def fecha(s, idioma, meses):
    """Igual que fecha() de i18n-<idioma>.js: "12 de julio" -> "July 12", "12 juillet", ..."""
    x = re.match(r"^(\d{1,2}) de (\w+)$", s)
    mes = x and meses.get(x.group(2).capitalize())
    if idioma == "es" or not mes:
        return s
    d = x.group(1)
    if idioma == "en":
        return f"{mes} {d}"
    if idioma == "fr":
        return ("1er" if d == "1" else d) + " " + mes.lower()
    if idioma == "it":
        return ("1º" if d == "1" else d) + " " + mes.lower()
    return ("1º" if d == "1" else d) + " de " + mes.lower()


def descripcion(m, idioma, rotulo, meses):
    """Descripción de la ficha y su fecha de culto (no la de los siervos de Dios, que no tienen culto público)."""
    partes = [mayuscula((m.get("descripcion") or "").strip()).rstrip(".")]
    if m.get("fiesta") and m.get("proceso") != "SdD":
        partes.append(fecha(m["fiesta"], idioma, meses))
    texto = " · ".join(p for p in partes if p)
    return recortar(texto, LARGO_DESC) if texto else ""


def locale(idioma):
    index = RAIZ / ("index.html" if idioma == "es" else idioma + "/index.html")
    return re.search(r'og:locale" content="([^"]+)"', index.read_text(encoding="utf-8")).group(1)


def descripcion_sitio(idioma):
    index = RAIZ / ("index.html" if idioma == "es" else idioma + "/index.html")
    return html.unescape(re.search(r'name="description" content="([^"]+)"', index.read_text(encoding="utf-8")).group(1))


# Imagen para compartir: WhatsApp muestra la foto grande arriba solo si la imagen es
# apaisada y bastante ancha; si es chica o vertical, la pone como miniatura al costado.
# Por eso cada ficha tiene og/<id>.jpg de 1200x630: la foto entera, centrada, con los
# costados del color del borde de la foto. Las fichas sin foto usan og/sitio.jpg.
OG_W, OG_H = 1200, 630
OG_CALIDAD = 82


def imagen_compartir(origen, destino):
    """Arma destino (JPEG 1200x630) a partir de origen; no la rehace si ya está al día."""
    o, d = RAIZ / origen, RAIZ / destino
    if d.exists() and d.stat().st_mtime >= max(o.stat().st_mtime, Path(__file__).stat().st_mtime):
        return
    with Image.open(o) as im:
        im = im.convert("RGB")
    w, h = im.size
    # La foto entera, lo más grande que entre.
    k = min(OG_W / w, OG_H / h)
    frente = im.resize((round(w * k), round(h * k)), Image.LANCZOS)
    x, y = (OG_W - frente.width) // 2, (OG_H - frente.height) // 2
    # Los costados que sobran se pintan con el color promedio del borde de la foto de ese
    # lado, así la foto parece seguir (blanco si tiene margen blanco, sepia si es sepia...).
    fondo = Image.new("RGB", (OG_W, OG_H))
    def promedio(caja):
        return frente.crop(caja).resize((1, 1), Image.BOX).getpixel((0, 0))
    fw, fh = frente.size
    if x > 0:
        fondo.paste(promedio((0, 0, 3, fh)), (0, 0, x + 1, OG_H))
        fondo.paste(promedio((fw - 3, 0, fw, fh)), (x + fw - 1, 0, OG_W, OG_H))
    if y > 0:
        fondo.paste(promedio((0, 0, fw, 3)), (0, 0, OG_W, y + 1))
        fondo.paste(promedio((0, fh - 3, fw, fh)), (0, y + fh - 1, OG_W, OG_H))
    fondo.paste(frente, (x, y))
    d.parent.mkdir(parents=True, exist_ok=True)
    fondo.save(d, "JPEG", quality=OG_CALIDAD, optimize=True, progressive=True)


_medidas = {}


def medidas(ruta):
    if ruta not in _medidas:
        with Image.open(RAIZ / ruta) as im:
            _medidas[ruta] = im.size
    return _medidas[ruta]


def pagina(m, idioma, loc, desc_sitio, rotulo, meses):
    e = html.escape
    pre = "" if idioma == "es" else idioma + "/"
    url = SITIO + pre + "m/%d/" % m["id"]
    destino = "../../#m%d" % m["id"]
    if m.get("foto") and (RAIZ / m["foto"]).exists():
        og = "og/%d.jpg" % m["id"]
        imagen_compartir(m["foto"], og)
    else:
        og = "og/sitio.jpg"
    img, (w, h) = SITIO + og, (OG_W, OG_H)
    titulo = m.get("titulo") or m.get("nombres")
    desc = descripcion(m, idioma, rotulo, meses) or desc_sitio
    return f"""<!doctype html>
<html lang="{idioma}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(titulo)} · {NOMBRE}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="{NOMBRE}">
<meta property="og:locale" content="{loc}">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{e(titulo)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{img}">
<meta property="og:image:width" content="{w}">
<meta property="og:image:height" content="{h}">
<meta property="og:image:alt" content="{e(m.get('nombres') or titulo)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../../{'../' if pre else ''}favicon.svg" type="image/svg+xml">
<script>location.replace("{destino}");</script>
<style>body{{font-family:system-ui,sans-serif;max-width:520px;margin:40px auto;padding:0 16px;text-align:center;color:#2b2b2b}}img{{max-width:100%;border-radius:12px}}a{{color:#26467a;font-weight:700}}</style>
</head>
<body>
<img src="{img}" alt="{e(m.get('nombres') or titulo)}" width="{w}" height="{h}">
<h1>{e(titulo)}</h1>
<p>{e(desc)}</p>
<p><a href="{destino}">{VER[idioma]}</a></p>
</body>
</html>
"""


def main():
    base = json.loads((RAIZ / "data/matrimonios.json").read_text(encoding="utf-8"))["matrimonios"]
    imagen_compartir("og-image.png", "og/sitio.jpg")
    # Borra las imágenes de fichas que ya no tienen foto o no existen.
    vigentes = {"sitio.jpg"} | {"%d.jpg" % m["id"] for m in base if m.get("foto") and (RAIZ / m["foto"]).exists()}
    for f in (RAIZ / "og").glob("*.jpg"):
        if f.name not in vigentes:
            f.unlink()
    total = 0
    for idioma in IDIOMAS:
        carpeta = RAIZ / ("m" if idioma == "es" else idioma + "/m")
        tr = {}
        if idioma != "es":
            tr = json.loads((RAIZ / f"data/{idioma}.json").read_text(encoding="utf-8")).get("matrimonios", {})
        loc, desc_sitio = locale(idioma), descripcion_sitio(idioma)
        rotulo, meses = textos_i18n(idioma)
        if carpeta.exists():
            shutil.rmtree(carpeta)  # así no quedan páginas de fichas borradas
        for m0 in base:
            m = dict(m0)
            x = tr.get(str(m["id"]))
            if x:
                for k in ("titulo", "nombres", "descripcion"):
                    if x.get(k) is not None and m.get(k):
                        m[k] = x[k]
            destino = carpeta / str(m["id"]) / "index.html"
            destino.parent.mkdir(parents=True, exist_ok=True)
            destino.write_text(pagina(m, idioma, loc, desc_sitio, rotulo, meses), encoding="utf-8")
            total += 1
    print(f"{total} páginas generadas ({len(base)} fichas × {len(IDIOMAS)} idiomas)")


if __name__ == "__main__":
    main()
