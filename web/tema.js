// tema.js
// Apariencia de la web: dos interruptores (el oscuro/claro solo afecta al estilo actual).
//   - oscuro / claro   → atributo data-theme  en <html>
//   - retro / actual   → atributo data-estilo en <html>
// Todo el aspecto vive en el CSS; este archivo solo pone los atributos.
//
// Es un script CLÁSICO (no módulo) cargado en <head>: así se ejecuta antes de
// que el navegador pinte nada y no hay "parpadeo" del tema equivocado.
// La CSP prohíbe scripts en línea, por eso es un archivo aparte.
//
// Se guarda la elección en localStorage (solo en el navegador de cada uno;
// no se envía a ningún sitio). Mientras no elijas nada se sigue el tema
// claro/oscuro del sistema (prefers-color-scheme).
(function () {
  var CLAVE = "filtros-apariencia";
  var raiz = document.documentElement;
  var sistemaOscuro = window.matchMedia("(prefers-color-scheme: dark)");

  // ── Datos: leer y guardar (sin tocar la página) ──────────
  function leerGuardado() {
    try {
      return JSON.parse(localStorage.getItem(CLAVE)) || {};
    } catch (e) {
      return {}; // sin localStorage (modo privado, bloqueado…): funciona igual, sin recordar
    }
  }
  function guardar(preferencias) {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(preferencias));
    } catch (e) {}
  }

  // Lo que se muestra: lo guardado o, si no hay nada, lo del sistema
  function calcular(preferencias) {
    var oscuro = preferencias.oscuro;
    if (typeof oscuro !== "boolean") oscuro = sistemaOscuro.matches;
    return { oscuro: oscuro, retro: preferencias.retro === true };
  }

  // ── Página: poner atributos y estado de los botones ──────
  function aplicar(preferencias) {
    var tema = calcular(preferencias);
    raiz.setAttribute("data-theme", tema.oscuro ? "dark" : "light");
    raiz.setAttribute("data-estilo", tema.retro ? "retro" : "actual");
    // Cada botón dice a qué cambiarías al pulsarlo
    var botones = document.querySelectorAll("[data-tema-boton]");
    for (var i = 0; i < botones.length; i++) {
      var esOscuro = botones[i].getAttribute("data-tema-boton") === "oscuro";
      botones[i].textContent = esOscuro ? (tema.oscuro ? "Claro" : "Oscuro") : (tema.retro ? "Actual" : "Retro");
    }
  }

  aplicar(leerGuardado());

  // Los botones aún no existen cuando corre el script (estamos en <head>):
  // se sincronizan al terminar de cargar y se escucha el clic en todo el documento.
  document.addEventListener("DOMContentLoaded", function () { aplicar(leerGuardado()); });
  document.addEventListener("click", function (e) {
    var boton = e.target.closest && e.target.closest("[data-tema-boton]");
    if (!boton) return;
    var preferencias = leerGuardado();
    var tema = calcular(preferencias);
    if (boton.getAttribute("data-tema-boton") === "oscuro") preferencias.oscuro = !tema.oscuro;
    else preferencias.retro = !tema.retro; // el botón "estilo"
    guardar(preferencias);
    aplicar(preferencias);
  });
  // Si el sistema cambia de tema y no has elegido el tuyo, se sigue al sistema
  sistemaOscuro.addEventListener("change", function () { aplicar(leerGuardado()); });
})();
