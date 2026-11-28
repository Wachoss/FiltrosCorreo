"""Genera el .xml de filtros de Gmail a partir de un JSON con el formato §4.

Uso:  python3 generar_xml.py uji-informatica-2026.json [va|es|en]
"""
import json
import sys
from datetime import datetime, timezone
from xml.sax.saxutils import quoteattr

PLANTILLA_FEED = """<?xml version='1.0' encoding='UTF-8'?>
<feed xmlns='http://www.w3.org/2005/Atom' xmlns:apps='http://schemas.google.com/apps/2006'>
  <title>Mail Filters</title>
  <id>tag:mail.google.com,2008:filters:1</id>
  <updated>{fecha}</updated>
  <author><name>Filtros de correo</name><email></email></author>
{entradas}
</feed>
"""

PLANTILLA_ENTRY = """  <entry>
    <category term='filter'></category>
    <title>Mail Filter</title>
    <id>tag:mail.google.com,2008:filter:{n}</id>
    <updated>{fecha}</updated>
    <content></content>
    <apps:property name='subject' value={codigo}/>
    <apps:property name='label' value={etiqueta}/>
    <apps:property name='sizeOperator' value='s_sl'/>
    <apps:property name='sizeUnit' value='s_smb'/>
  </entry>"""


def nombre_etiqueta(asignatura, idioma):
    """Texto de la etiqueta de Gmail: "3º año/1º Semestre/Nombre - 1022".

    Gmail anida las etiquetas con "/". Al final se añade la parte numérica
    del código (MT1022 -> 1022) para reconocer la asignatura de un vistazo.
    """
    nombres = asignatura["nombre"]
    nombre = nombres.get(idioma) or nombres["va"]
    semestre = asignatura["semestre"]
    cuatri = f"{semestre}º Semestre" if semestre in ("1", "2") else "Anual"
    numero = "".join(c for c in asignatura["codigo"] if c.isdigit())
    return f"{asignatura['curso']}º año/{cuatri}/{nombre} - {numero}"


def generar_xml(asignaturas, idioma="va"):
    fecha = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    entradas = [
        PLANTILLA_ENTRY.format(
            n=i,
            fecha=fecha,
            codigo=quoteattr(a["codigo"]),                     # quoteattr escapa & < > ' "
            etiqueta=quoteattr(nombre_etiqueta(a, idioma)),
        )
        for i, a in enumerate(asignaturas, start=1)
    ]
    return PLANTILLA_FEED.format(fecha=fecha, entradas="\n".join(entradas))


if __name__ == "__main__":
    ruta = sys.argv[1]
    idioma = sys.argv[2] if len(sys.argv) > 2 else "va"
    with open(ruta, encoding="utf-8") as f:
        datos = json.load(f)
    estudio = datos["estudios"][0]
    sys.stdout.write(generar_xml(estudio["asignaturas"], idioma))
