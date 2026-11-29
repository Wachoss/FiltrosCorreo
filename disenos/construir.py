"""construir.py
Genera versiones de la web en UN SOLO archivo .html (CSS, JS y datos dentro),
para poder abrirlas con doble clic, sin servidor.

Uso:  python3 construir.py

- plantillas/90s.html            → 90s.html
- plantillas/moderno/base.html   + cada plantillas/moderno/<estilo>.css
                                 → moderno-<estilo>.html

Truco: la lógica es la MISMA que la web normal (generarXML.js, datos.js, app.js).
Solo se quitan los import/export y se cambia fetch() por una función que
devuelve los JSON ya metidos en el archivo. desplegable.js cambia el <select>
del navegador por uno propio que sí se puede pintar con CSS.
"""
import json, re
from pathlib import Path

AQUI = Path(__file__).parent
WEB = AQUI.parent / "web"
PLANTILLAS = AQUI / "plantillas"

def sin_modulos(codigo):
    codigo = re.sub(r"^import .*?;\n", "", codigo, flags=re.M)
    return re.sub(r"^export ", "", codigo, flags=re.M)

datos = {
    "universidades.json": json.loads((WEB / "data/universidades.json").read_text()),
    "uji.json": json.loads((WEB / "data/uji.json").read_text()),
}
# "</" dentro de un <script> lo cerraría antes de tiempo
datos_js = json.dumps(datos, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")

js = "(() => {\n" \
     f"const EMBEBIDOS = {datos_js};\n" \
     "// fetch falso: devuelve el JSON embebido en vez de pedirlo a un servidor\n" \
     "const fetch = async (url) => ({ ok: true, json: async () => EMBEBIDOS[url.split('/').pop()] });\n" \
     + "\n".join(sin_modulos((carpeta / f).read_text())
                 for carpeta, f in [(WEB, "generarXML.js"), (WEB, "datos.js"), (AQUI, "desplegable.js"), (WEB, "app.js")]) \
     + '\nmejorarDesplegable(document.getElementById("sel-estudio"));' \
     + '\nmejorarDesplegable(document.getElementById("sel-itinerario"));\n})();'

def escribir(nombre, html):
    html = html.replace("/*__JS__*/", js)
    (AQUI / nombre).write_text(html)
    print(f"{nombre}: {len(html) // 1024} KB")

# Versiones de una sola plantilla
for plantilla in sorted(PLANTILLAS.glob("*.html")):
    escribir(plantilla.name, plantilla.read_text())

# Estilos modernos: misma estructura, distinto CSS.
# La primera línea de cada .css dice qué fuentes cargar: /* FUENTES: family=...&family=... */
base = (PLANTILLAS / "moderno/base.html").read_text()
for css_ruta in sorted((PLANTILLAS / "moderno").glob("*.css")):
    css = css_ruta.read_text()
    m = re.match(r"/\* FUENTES: (.*?) \*/", css)
    fuentes = (f'<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
               f'<link href="https://fonts.googleapis.com/css2?{m.group(1)}&display=swap" rel="stylesheet">') if m else ""
    html = base.replace("<!--__FUENTES__-->", fuentes).replace("/*__CSS__*/", css)
    escribir(f"moderno-{css_ruta.stem}.html", html)
