"""Une los raw/{ID}.txt (CODIGO|curso|semestre|tipo|nombre) en data/uji.json (formato §4).

Uso: python3 construir_json.py
"""
import json, re, pathlib

AQUI = pathlib.Path(__file__).parent
SALIDA = AQUI.parent.parent / "web" / "data" / "uji.json"

TIPOS = {"Formació bàsica": "basica", "Obligatòria": "obligatoria", "Optativa": "optativa",
         "Pràctiques": "practicas", "Projecte final": "tfg"}
CENTROS = {"ESTCE": "Escola Superior de Tecnologia i Ciències Experimentals",
           "FCHS": "Facultat de Ciències Humanes i Socials",
           "FCJE": "Facultat de Ciències Jurídiques i Econòmiques",
           "FCS": "Facultat de Ciències de la Salut"}

# Traducciones a mano que ya teníamos de los scrapeos anteriores
traducciones = {}
for f in ["../informatica-2026/uji-informatica-2026.json", "../matematica-2026/uji-matematica-2n-2026.json"]:
    for e in json.load(open(AQUI / f))["estudios"]:
        for a in e["asignaturas"]:
            traducciones[a["codigo"]] = a["nombre"]

def semestre(s):
    s = s.replace("Semestre", "").strip()
    return s if s in ("1", "2") else "A"   # A = anual (o en los dos semestres)

TIPOS_ITINERARIO = {"itinerari": "itinerario", "mencio": "mencion"}

def leer_itinerarios(id_):
    """Lee itinerarios/{ID}.txt (tipo|nombre|cod1,cod2,...) y devuelve una lista.

    Si el archivo no existe o pone NONE, devuelve []. Guardamos solo los códigos:
    los datos de cada asignatura ya están en "asignaturas" y así no se repiten.
    """
    archivo = AQUI / "itinerarios" / f"{id_}.txt"
    if not archivo.exists():
        return []
    itinerarios = []
    for fila in archivo.read_text(encoding="utf-8").splitlines():
        if fila.startswith("#") or fila.strip() in ("", "NONE"):
            continue
        tipo, nombre, codigos = fila.split("|")
        itinerarios.append({
            "tipo": TIPOS_ITINERARIO[tipo],
            "nombre": {"va": nombre.strip()},
            "asignaturas": codigos.split(","),
        })
    return itinerarios

estudios = []
for linea in (AQUI / "estudios.tsv").read_text(encoding="utf-8").splitlines():
    id_, tipo, centro, titulo = linea.split("\t")
    m = re.match(r"^(.*?)\s*(\(.*\))?$", titulo)
    nombre, plan = m.group(1), (m.group(2) or "")
    plan = plan.replace(") (", " · ").strip("()")
    asignaturas = []
    for fila in (AQUI / "raw" / f"{id_}.txt").read_text(encoding="utf-8").splitlines():
        if not re.match(r"^[A-Z0-9]{5,8}\|", fila):
            continue
        codigo, curso, sem, t, nom = fila.split("|", 4)
        asignaturas.append({
            "codigo": codigo,
            "nombre": traducciones.get(codigo, {"va": nom.strip()}),
            "curso": int(curso),
            "semestre": semestre(sem),
            "tipo": TIPOS.get(t.strip(), "obligatoria"),
        })
    estudios.append({"id": id_, "tipo": tipo, "centro": centro, "nombre": {"va": nombre},
                     "plan": plan, "asignaturas": asignaturas,
                     "itinerarios": leer_itinerarios(id_)})

datos = {
    "universidad": {"id": "uji", "nombre": "Universitat Jaume I", "dominioCorreo": "uji.es"},
    "cursoAcademico": "2026/2027",
    "actualizado": "2026-11-04",
    "centros": CENTROS,
    "estudios": estudios,
}
SALIDA.write_text(json.dumps(datos, ensure_ascii=False, indent=1), encoding="utf-8")
print(len(estudios), "estudios,", sum(len(e["asignaturas"]) for e in estudios), "asignaturas →", SALIDA)
