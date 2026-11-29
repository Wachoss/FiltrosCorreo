"""Genera el contorno de España (SVG) para la pantalla de selector de universidad.

Fuente: Natural Earth (dominio público), ne_50m_admin_0_countries.geojson
  https://github.com/nvkelso/natural-earth-vector

Uso:  python3 herramientas/generar_mapa.py ne_50m_admin_0_countries.geojson > web/mapa.svg.txt
Imprime el atributo d del <path> y las constantes de proyección que usa web/mapa.js.
Las islas Canarias se dibujan desplazadas (recuadro) para que quepan, como en cualquier mapa de España.
"""
import json, math, sys

LAT0 = 40.0            # latitud de referencia: escala el eje x con cos(lat) para no verlo estirado
K = 50                 # píxeles por grado de latitud
LON_MIN, LAT_MAX = -9.5, 44.0
CANARIAS = (8.6, 6.4)  # cuánto se mueven (grados de lon, lat) las Canarias

def proyectar(lon, lat, canarias=False):
    if canarias:
        lon, lat = lon + CANARIAS[0], lat + CANARIAS[1]
    return ((lon - LON_MIN) * math.cos(math.radians(LAT0)) * K, (LAT_MAX - lat) * K)

def main(ruta):
    for f in json.load(open(ruta))["features"]:
        if f["properties"].get("ADM0_A3") == "ESP":
            poligonos = f["geometry"]["coordinates"]
    trozos = []
    for poly in poligonos:
        anillo = poly[0]
        canarias = anillo[0][0] < -12
        previo, pts = None, []
        for lon, lat in anillo:
            x, y = proyectar(lon, lat, canarias)
            if previo is None or math.hypot(x - previo[0], y - previo[1]) >= 0.5:
                pts.append((x, y)); previo = (x, y)
        if len(pts) >= 3:
            trozos.append("M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in pts) + "Z")
    print("".join(trozos))
    ancho, alto = proyectar(3.5, 34.0)
    print(f"viewBox 0 0 {ancho:.0f} {alto:.0f}", file=sys.stderr)

main(sys.argv[1])
