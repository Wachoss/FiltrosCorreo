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

const VISTA_COMPLETA = { x: 0, y: 0, ancho: ANCHO, alto: 500 };
const ANCHO_ZOOM = 250; // cuánto mapa se ve al hacer zoom (en unidades del SVG): más pequeño = más cerca

/** Vista del mapa (el viewBox) centrada en un punto y con zoom, sin salirse del dibujo. */
export function vistaCentradaEn(x, y) {
  const ancho = ANCHO_ZOOM;
  const alto = (ancho * VISTA_COMPLETA.alto) / VISTA_COMPLETA.ancho;
  const limitar = (valor, maximo) => Math.min(Math.max(valor, 0), maximo);
  return {
    x: limitar(x - ancho * 0.62, VISTA_COMPLETA.ancho - ancho), // el punto algo a la derecha: así se ve tierra a su alrededor y no solo mar
    y: limitar(y - alto * 0.4, VISTA_COMPLETA.alto - alto),
    ancho,
    alto,
  };
}

export { VISTA_COMPLETA };
