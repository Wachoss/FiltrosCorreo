"""Aplica las traducciones propias de las asignaturas a web/data/uji.json.

Lee herramientas/traducciones_asignaturas.tsv (columnas: valenciano, castellano, inglés)
y rellena nombre.es y nombre.en de cada asignatura cuyo nombre en valenciano esté en la tabla.
No toca códigos, valenciano ni asignaturas que no estén en la tabla (las lista al final).
Uso: python3 herramientas/aplicar_traducciones.py
"""
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
TABLA = RAIZ / "herramientas" / "traducciones_asignaturas.tsv"
JSON = RAIZ / "web" / "data" / "uji.json"


def cargar_tabla():
    tabla = {}
    for n, linea in enumerate(TABLA.read_text(encoding="utf-8").splitlines(), 1):
        if not linea.strip() or linea.startswith("#"):
            continue
        partes = linea.split("\t")
        if len(partes) != 3:
            sys.exit(f"Línea {n} mal formada: {linea!r}")
        tabla[partes[0]] = {"es": partes[1], "en": partes[2]}
    return tabla


def main():
    tabla = cargar_tabla()
    datos = json.loads(JSON.read_text(encoding="utf-8"))
    traducidas, sin_traduccion = 0, set()
    for estudio in datos["estudios"]:
        for asig in estudio["asignaturas"]:
            va = asig["nombre"]["va"]
            if va in tabla:
                asig["nombre"] = {"va": va, **tabla[va]}
                traducidas += 1
            else:
                sin_traduccion.add(va)
    datos["traduccionesPropias"] = {
        "idiomas": ["es", "en"],
        "aviso": "Traducciones propias del proyecto, no oficiales de la UJI. Ver herramientas/traducciones_asignaturas.tsv",
    }
    JSON.write_text(json.dumps(datos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Asignaturas traducidas: {traducidas}")
    print(f"Sin traducción: {len(sin_traduccion)}")
    for n in sorted(sin_traduccion):
        print("  -", n)


if __name__ == "__main__":
    main()
