// datos.js
// Todo lo que tiene que ver con cargar y consultar los JSON de /data.
// No sabe nada de la interfaz ni del XML.

const CARPETA_DATOS = "./data/";

/** Descarga y convierte a objeto un JSON de la carpeta de datos. */
async function cargarJSON(archivo) {
  const respuesta = await fetch(CARPETA_DATOS + archivo);
  if (!respuesta.ok) {
    throw new Error(`No se pudo cargar ${archivo} (${respuesta.status})`);
  }
  return respuesta.json();
}

/** Lista de universidades disponibles: [{ id, nombre, archivo }]. */
export function cargarUniversidades() {
  return cargarJSON("universidades.json");
}

/** Datos completos de una universidad (formato §4). */
export function cargarUniversidad(universidad) {
  return cargarJSON(universidad.archivo);
}

/** Cursos que tienen asignaturas en un estudio, ordenados: [1, 2, ...]. */
export function cursosDe(estudio) {
  const cursos = new Set(estudio.asignaturas.map((a) => a.curso));
  return [...cursos].sort((a, b) => a - b);
}

/** Asignaturas de un curso, ordenadas por semestre y luego por código. */
export function asignaturasDe(estudio, curso) {
  return estudio.asignaturas
    .filter((a) => a.curso === curso)
    .sort((a, b) => a.semestre.localeCompare(b.semestre) || a.codigo.localeCompare(b.codigo));
}

/**
 * Itinerarios o menciones que cambian algo en un curso: los que tienen
 * al menos una optativa de ese curso. (Las obligatorias ya van marcadas siempre,
 * así que un itinerario sin optativas en el curso no aporta nada.)
 */
export function itinerariosDe(estudio, curso) {
  const optativas = new Set(
    asignaturasDe(estudio, curso).filter((a) => a.tipo === "optativa").map((a) => a.codigo)
  );
  return (estudio.itinerarios ?? []).filter((it) => it.asignaturas.some((c) => optativas.has(c)));
}

/**
 * Códigos que empiezan marcados en un curso.
 * Sin itinerario: todas. Con itinerario: todo lo que no es optativa,
 * más las optativas de ese itinerario.
 */
export function codigosPorDefecto(estudio, curso, itinerario = null) {
  return asignaturasDe(estudio, curso)
    .filter((a) => !itinerario || a.tipo !== "optativa" || itinerario.asignaturas.includes(a.codigo))
    .map((a) => a.codigo);
}
