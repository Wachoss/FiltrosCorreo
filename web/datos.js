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

/** La universidad de la lista con ese id, o undefined si no existe. */
export function universidadPorId(universidades, id) {
  return universidades.find((u) => u.id === id);
}

/** Datos completos de una universidad (formato §4). */
export function cargarUniversidad(universidad) {
  return cargarJSON(universidad.archivo);
}

/**
 * Etiquetas generales de una universidad (avisos, deportes…): [{ id, nombre, descripcion, criterio, marcada }].
 * Si la universidad no define ninguna, devuelve una lista vacía.
 */
export function cargarGenerales(universidad) {
  return universidad.generales ? cargarJSON(universidad.generales) : Promise.resolve([]);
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

/**
 * Junta los estudios que son la misma titulación con distinto plan
 * (por ejemplo, Periodismo "Pla de 2025" y Periodismo "3r i 4t curs").
 * Devuelve [{ id, nombre, centro, planes: [estudio, ...] }], con el plan más
 * nuevo primero (el que dice "Pla de 2026" va antes que el que no dice año).
 * La clave para juntar es el nombre en valenciano, que es el que siempre existe.
 */
export function titulacionesDe(estudios) {
  const porNombre = new Map();
  for (const e of estudios) {
    const clave = e.nombre.va ?? Object.values(e.nombre)[0];
    if (!porNombre.has(clave)) {
      porNombre.set(clave, { id: e.id, nombre: e.nombre, centro: e.centro, planes: [] });
    }
    porNombre.get(clave).planes.push(e);
  }
  const anyo = (e) => Number(e.plan?.match(/\b(\d{4})\b/)?.[1] ?? 0);
  for (const t of porNombre.values()) t.planes.sort((a, b) => anyo(b) - anyo(a));
  return [...porNombre.values()];
}
