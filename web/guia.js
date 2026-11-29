// guia.js
// Elige qué versión de la guía de importación se enseña: ordenador o móvil.
//   - Por defecto, según el ancho de la pantalla (matchMedia, igual que un @media de CSS).
//   - Los botones de arriba dejan cambiar a la otra; se recuerda mientras dure la pestaña.
// Solo se encarga de poner el atributo data-vista en la sección; el CSS esconde la otra versión.

const ANCHO_MOVIL = "(max-width: 520px)";
const CLAVE = "filtros-guia-vista";

// ── Datos: qué versión toca ──────────────────────────────
// Función pura: recibe lo que eligió el usuario (o null) y si la pantalla es de móvil.
export function vistaInicial(elegida, esMovil) {
  if (elegida === "ordenador" || elegida === "movil") return elegida;
  return esMovil ? "movil" : "ordenador";
}

function leerElegida() {
  try {
    return sessionStorage.getItem(CLAVE);
  } catch (e) {
    return null; // sin almacenamiento: funciona igual, sin recordar
  }
}
function guardarElegida(vista) {
  try {
    sessionStorage.setItem(CLAVE, vista);
  } catch (e) {}
}

// ── Página ───────────────────────────────────────────────
function mostrar(vista) {
  document.getElementById("guia").dataset.vista = vista;
  for (const boton of document.querySelectorAll("#guia-dispositivo button")) {
    boton.setAttribute("aria-pressed", String(boton.dataset.vista === vista));
  }
}

function iniciar() {
  const pantalla = window.matchMedia(ANCHO_MOVIL);
  const botones = document.getElementById("guia-dispositivo");
  let elegida = leerElegida();

  mostrar(vistaInicial(elegida, pantalla.matches));
  botones.hidden = false;

  botones.addEventListener("click", (evento) => {
    const boton = evento.target.closest("button");
    if (!boton) return;
    elegida = boton.dataset.vista;
    guardarElegida(elegida);
    mostrar(elegida);
  });

  // Si giras el móvil o cambias el tamaño de la ventana y aún no has elegido tú, se adapta
  pantalla.addEventListener("change", () => {
    if (!elegida) mostrar(vistaInicial(null, pantalla.matches));
  });
}

iniciar();
