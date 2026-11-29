// mapa.js
// Dónde cae una ciudad dentro del dibujo de España de index.html.
// Función pura: de latitud y longitud a coordenadas del SVG. Usa la misma
// proyección que herramientas/generar_mapa.py (si cambias una, cambia la otra).

const LAT_REFERENCIA = 40; // escala el eje x con cos(lat) para que España no salga estirada
const PIXELES_POR_GRADO = 50;
const LON_MIN = -9.5;
const LAT_MAX = 44;
const ANCHO = 498; // ancho del viewBox del SVG

/** { x, y, alinear } del punto de una ciudad: alinear dice a qué lado va su nombre. */
export function posicionEnMapa(lat, lon) {
  const x = (lon - LON_MIN) * Math.cos((LAT_REFERENCIA * Math.PI) / 180) * PIXELES_POR_GRADO;
  const y = (LAT_MAX - lat) * PIXELES_POR_GRADO;
  return { x, y, alinear: x > ANCHO / 2 ? "end" : "start" };
}
