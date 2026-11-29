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

/**
 * Asignaturas de uno o varios cursos, ordenadas por curso, semestre y código.
 * `cursos` puede ser un número (2) o una lista ([2, 3]).
 */
export function asignaturasDe(estudio, cursos) {
  const lista = [].concat(cursos); // 2 → [2]; [2, 3] se queda igual
  return estudio.asignaturas
    .filter((a) => lista.includes(a.curso))
    .sort((a, b) =>
      a.curso - b.curso || a.semestre.localeCompare(b.semestre) || a.codigo.localeCompare(b.codigo));
}

/**
 * Itinerarios o menciones que cambian algo en los cursos elegidos: los que tienen
 * al menos una optativa de esos cursos. (Las obligatorias ya van marcadas siempre,
 * así que un itinerario sin optativas en el curso no aporta nada.)
 */
export function itinerariosDe(estudio, cursos) {
  const optativas = new Set(
    asignaturasDe(estudio, cursos).filter((a) => a.tipo === "optativa").map((a) => a.codigo)
  );
  return (estudio.itinerarios ?? []).filter((it) => it.asignaturas.some((c) => optativas.has(c)));
}

/**
 * Códigos que empiezan marcados en uno o varios cursos.
 * Sin itinerario: todas. Con itinerario: todo lo que no es optativa,
 * más las optativas de ese itinerario.
 */
export function codigosPorDefecto(estudio, cursos, itinerario = null) {
  return asignaturasDe(estudio, cursos)
    .filter((a) => !itinerario || a.tipo !== "optativa" || itinerario.asignaturas.includes(a.codigo))
    .map((a) => a.codigo);
}
