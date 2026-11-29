// memoria.js
// Recuerda la universidad elegida en este navegador (localStorage).
// No se envía a ningún sitio. Si localStorage no funciona (modo privado,
// bloqueado...), no pasa nada: simplemente se pregunta cada vez.

const CLAVE = "filtros-universidad";

/** Id de la universidad guardada, o null. */
export function leerUniversidad() {
  try {
    return localStorage.getItem(CLAVE);
  } catch (e) {
    return null;
  }
}

/** Guarda el id de la universidad; con null, la olvida. */
export function guardarUniversidad(id) {
  try {
    if (id) localStorage.setItem(CLAVE, id);
    else localStorage.removeItem(CLAVE);
  } catch (e) {}
}
