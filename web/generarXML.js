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
    <apps:property name='subject' value="{{codigo}}"/>
    <apps:property name='label' value="{{etiqueta}}"/>
    <apps:property name='sizeOperator' value='s_sl'/>
    <apps:property name='sizeUnit' value='s_smb'/>
  </entry>`;

// ── Formato de las etiquetas en cada idioma ─────────────────────────────────
// Formato acordado: "2º año/1º Semestre/Sistemas Operativos - 1014".
// Gmail anida las etiquetas usando "/".

const ORDINAL_VA = { 1: "1r", 2: "2n", 3: "3r", 4: "4t" };

const FORMATOS = {
  es: {
    anyo: (n) => `${n}º año`,
    semestre: (s) => `${s}º Semestre`,
    anual: "Anual",
  },
  va: {
    anyo: (n) => `${ORDINAL_VA[n] ?? n + "é"} any`,
    semestre: (s) => `${ORDINAL_VA[s] ?? s} semestre`,
    anual: "Anual",
  },
  en: {
    anyo: (n) => `Year ${n}`,
    semestre: (s) => `Semester ${s}`,
    anual: "Full year",
  },
};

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
 * Texto completo de la etiqueta: "1º año/1º Semestre/Programación I - 2603".
 * Si la asignatura trae `cursoEtiqueta` (el usuario la cursa en otro año que el
 * del plan), se usa ese año en la etiqueta; si no, el `curso` del plan.
 */
export function textoEtiqueta(asignatura, idioma = "es") {
  const f = FORMATOS[idioma] ?? FORMATOS.es;
  const { curso, cursoEtiqueta, semestre, codigo } = asignatura;
  const anyo = cursoEtiqueta ?? curso;
  const cuatri = semestre === "1" || semestre === "2" ? f.semestre(semestre) : f.anual;
  const nombre = nombreEnIdioma(asignatura.nombre, idioma);
  return `${f.anyo(anyo)}/${cuatri}/${nombre} - ${parteNumerica(codigo)}`;
}

/** Fecha en el formato que usa Gmail: 2026-11-04T10:08:34Z (sin milisegundos). */
function fechaGmail(fecha) {
  return fecha.toISOString().replace(/\.\d{3}Z$/, "Z");
}

// ── Función principal ───────────────────────────────────────────────────────

/**
 * Genera el XML de filtros.
 * @param {Array} asignaturas  objetos con el formato de data/uji.json
 * @param {Object} opciones    { idioma: "es" | "va" | "en", fecha: Date }
 * @returns {string} el contenido del .xml
 */
export function generarXML(asignaturas, { idioma = "es", fecha = new Date() } = {}) {
  const f = fechaGmail(fecha);

  // Una copia de PLANTILLA_ENTRY por asignatura, con sus huecos rellenos.
  const entradas = asignaturas.map((asig, i) =>
    rellenar(PLANTILLA_ENTRY, {
      n: i + 1,
      fecha: f,
      codigo: escaparXML(asig.codigo),
      etiqueta: escaparXML(textoEtiqueta(asig, idioma)),
    })
  );

  return rellenar(PLANTILLA_FEED, { fecha: f, entradas: entradas.join("\n") });
}
