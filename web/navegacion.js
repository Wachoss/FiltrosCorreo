// navegacion.js
// Qué pantalla toca según la dirección (el "#" del final de la URL) y cómo
// apuntarse en el historial del navegador. Así los botones atrás y adelante
// (y el gesto del móvil) pasan de una pantalla a otra, y recargar la página
// o compartir el enlace deja la misma pantalla.
//
//   página#universidad  → pantalla de elegir universidad
//   página#uji          → pantalla de filtros de la universidad con id "uji"
//
// Las dos primeras funciones son puras (solo reciben datos y devuelven datos).
// Las otras tocan el historial, y por eso están separadas.

const HASH_UNIVERSIDAD = "universidad";

/** Dirección (con "#") de una pantalla: "universidad" o "filtros" (esta pide la universidad). */
export function hashDePantalla(pantalla, universidad) {
  return pantalla === "filtros" && universidad ? `#${universidad.id}` : `#${HASH_UNIVERSIDAD}`;
}

/**
 * Pantalla que corresponde a una dirección, o null si no dice nada válido
 * (vacía, o con una universidad que no existe).
 * Devuelve { pantalla: "universidad" } o { pantalla: "filtros", universidad }.
 */
export function pantallaDeHash(hash, universidades) {
  const id = decodeURIComponent((hash || "").replace(/^#/, ""));
  if (id === HASH_UNIVERSIDAD) return { pantalla: "universidad" };
  const universidad = universidades.find((u) => u.id === id);
  return universidad ? { pantalla: "filtros", universidad } : null;
}

/** Cambia la dirección sin crear entrada nueva (para el estado inicial). */
export function reemplazarHash(hash) {
  history.replaceState(null, "", hash);
}

/** Crea una entrada nueva en el historial: es lo que luego recorren atrás y adelante. */
export function apuntarHash(hash) {
  if (location.hash !== hash) history.pushState(null, "", hash);
}

/** Avisa con alSeguir() cuando el usuario va atrás o adelante. */
export function alNavegar(alSeguir) {
  window.addEventListener("popstate", alSeguir);
}
