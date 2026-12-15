// generarXML.js
// Lógica pura: recibe asignaturas y devuelve el texto del .xml de filtros de Gmail.
// No toca la página (nada de document ni window), así que se podrá reutilizar
// tal cual cuando migremos a React.

// ── Plantillas ──────────────────────────────────────────────────────────────
// Los huecos {{asi}} se rellenan con la función rellenar(). Hay una plantilla
// para el archivo entero y otra que se repite una vez por asignatura.

const PLANTILLA_FEED = `<?xml version='1.0' encoding='UTF-8'?>
<feed xmlns='http://www.w3.org/2005/Atom' xmlns:apps='http://schemas.google.com/apps/2006'>
  <title>Mail Filters</title>
  <id>tag:mail.google.com,2008:filters:1</id>
  <updated>{{fecha}}</updated>
  <author><name>Filtros de correo</name><email></email></author>
{{entradas}}
</feed>
`;

const PLANTILLA_ENTRY = `  <entry>
    <category term='filter'></category>
    <title>Mail Filter</title>
    <id>tag:mail.google.com,2008:filter:{{n}}</id>
    <updated>{{fecha}}</updated>
    <content></content>
    <apps:property name='{{propiedad}}' value="{{criterio}}"/>
    <apps:property name='label' value="{{etiqueta}}"/>
    <apps:property name='sizeOperator' value='s_sl'/>
    <apps:property name='sizeUnit' value='s_smb'/>
  </entry>`;

// ── Formato de las etiquetas ────────────────────────────────────────────────
// La etiqueta es plana: "Sistemas Operativos - 1014". No lleva "/" (curso ni semestre):
// Gmail solo crea la etiqueta del filtro, no las carpetas padre, así que una ruta
// "3º año/1º Semestre/..." sale en la barra lateral como un nombre larguísimo y cortado.

// ── Funciones auxiliares ────────────────────────────────────────────────────

/** Sustituye cada {{clave}} de la plantilla por valores[clave]. */
export function rellenar(plantilla, valores) {
  return plantilla.replace(/\{\{(\w+)\}\}/g, (_, clave) => String(valores[clave] ?? ""));
}

/** Escapa los cinco caracteres que romperían un atributo XML. */
export function escaparXML(texto) {
  return String(texto)
    .replace(/&/g, "&amp;") // el & primero, si no escaparíamos los & que añadimos
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Nombre de la asignatura en el idioma pedido; si falta, el primero que haya. */
export function nombreEnIdioma(nombres, idioma) {
  return nombres[idioma] || nombres.va || Object.values(nombres)[0];
}

/** "EI2603" → "2603" */
export function parteNumerica(codigo) {
  return codigo.replace(/\D/g, "");
}

/**
 * Texto de la etiqueta. Según el orden:
 *   "nombre-codigo" (por defecto) → "Programación I - 2603"
 *   "codigo-nombre"               → "2603 - Programación I"
 */
export function textoEtiqueta(asignatura, idioma = "es", orden = "nombre-codigo") {
  const nombre = nombreEnIdioma(asignatura.nombre, idioma);
  const codigo = parteNumerica(asignatura.codigo);
  return orden === "codigo-nombre" ? `${codigo} - ${nombre}` : `${nombre} - ${codigo}`;
}

/**
 * Una entrada del feed. `propiedad` es el criterio de Gmail: "subject" (el asunto
 * contiene el texto) o "hasTheWord" (cualquier búsqueda de Gmail, como "from:a@b.es").
 */
function entrada(n, fecha, propiedad, criterio, etiqueta) {
  return rellenar(PLANTILLA_ENTRY, {
    n,
    fecha,
    propiedad,
    criterio: escaparXML(criterio),
    etiqueta: escaparXML(etiqueta),
  });
}

/** Fecha en el formato que usa Gmail: 2026-11-04T10:08:34Z (sin milisegundos). */
function fechaGmail(fecha) {
  return fecha.toISOString().replace(/\.\d{3}Z$/, "Z");
}

// ── Función principal ───────────────────────────────────────────────────────

/**
 * Genera el XML de filtros.
 * @param {Array} asignaturas  objetos con el formato de data/uji.json (un filtro por asunto)
 * @param {Object} opciones    { idioma, orden, fecha, generales }
 *   generales: etiquetas generales { nombre, criterio } (un filtro por búsqueda de Gmail)
 * @returns {string} el contenido del .xml
 */
export function generarXML(
  asignaturas,
  { idioma = "es", orden = "nombre-codigo", fecha = new Date(), generales = [] } = {}
) {
  const f = fechaGmail(fecha);

  const entradas = [
    ...asignaturas.map((asig) => ["subject", asig.codigo, textoEtiqueta(asig, idioma, orden)]),
    ...generales.map((gen) => ["hasTheWord", gen.criterio, nombreEnIdioma(gen.nombre, idioma)]),
  ].map(([propiedad, criterio, etiqueta], i) => entrada(i + 1, f, propiedad, criterio, etiqueta));

  return rellenar(PLANTILLA_FEED, { fecha: f, entradas: entradas.join("\n") });
}
