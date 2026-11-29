// desplegable.js
// Pone junto a un <select> un desplegable propio que SÍ se puede pintar con CSS
// (la lista que abre el navegador la dibuja el sistema y no se deja estilizar).
//
// El <select> de verdad sigue en la página y sigue siendo la "fuente de verdad":
// app.js lo rellena, le pone el valor y escucha su evento "change" como siempre.
// Este módulo solo lo copia y, al elegir una opción, cambia su valor y lanza "change".
//
// Qué se ve lo decide el CSS: en el estilo actual el desplegable propio está
// oculto (display: none) y se usa el select nativo; en el retro es al revés.

export function mejorarDesplegable(select) {
  const caja = document.createElement("div");
  caja.className = "desplegable";
  caja.innerHTML = `
    <button type="button" class="desplegable__boton" aria-haspopup="listbox" aria-expanded="false">
      <span class="desplegable__valor"></span>
      <span class="desplegable__flecha" aria-hidden="true"></span>
    </button>
    <ul class="desplegable__lista" role="listbox" tabindex="-1" hidden></ul>`;
  select.after(caja);

  const boton = caja.querySelector(".desplegable__boton");
  const valor = caja.querySelector(".desplegable__valor");
  const lista = caja.querySelector(".desplegable__lista");
  let activa = -1; // índice de la opción resaltada

  // El botón se lee con el nombre de la etiqueta del select, si la tiene.
  if (select.id) {
    const etiqueta = document.querySelector(`label[for="${select.id}"]`);
    if (etiqueta) {
      etiqueta.id ||= `${select.id}-etiqueta`;
      boton.setAttribute("aria-labelledby", `${etiqueta.id} ${select.id}-valor`);
      valor.id = `${select.id}-valor`;
    } else {
      const leyenda = select.closest("fieldset")?.querySelector("legend");
      if (leyenda) boton.setAttribute("aria-label", leyenda.textContent.replace(/\s+/g, " ").trim());
    }
  }

  const opciones = () => [...lista.querySelectorAll('[role="option"]')];

  /** Copia las <option> y <optgroup> del select a la lista propia. */
  function copiar() {
    lista.innerHTML = "";
    for (const hijo of select.children) {
      if (hijo.tagName === "OPTGROUP") {
        const grupo = document.createElement("li");
        grupo.className = "desplegable__grupo";
        grupo.setAttribute("role", "presentation");
        grupo.textContent = hijo.label;
        lista.append(grupo);
        for (const o of hijo.children) lista.append(opcion(o));
      } else {
        lista.append(opcion(hijo));
      }
    }
    valor.textContent = select.selectedOptions[0]?.textContent ?? "";
  }

  function opcion(o) {
    const li = document.createElement("li");
    li.className = "desplegable__opcion";
    li.setAttribute("role", "option");
    li.dataset.valor = o.value;
    li.setAttribute("aria-selected", String(o.value === select.value));
    li.textContent = o.textContent;
    return li;
  }

  function abrir() {
    lista.hidden = false;
    boton.setAttribute("aria-expanded", "true");
    caja.classList.add("desplegable--abierto");
    resaltar(opciones().findIndex((li) => li.dataset.valor === select.value));
  }

  function cerrar(devolverFoco = true) {
    lista.hidden = true;
    boton.setAttribute("aria-expanded", "false");
    caja.classList.remove("desplegable--abierto");
    if (devolverFoco) boton.focus();
  }

  function resaltar(i) {
    const todas = opciones();
    if (!todas.length) return;
    activa = Math.max(0, Math.min(i, todas.length - 1));
    todas.forEach((li, j) => li.classList.toggle("desplegable__opcion--activa", j === activa));
    todas[activa].scrollIntoView({ block: "nearest" });
  }

  function elegir(li) {
    select.value = li.dataset.valor;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    cerrar();
  }

  boton.addEventListener("click", () => (lista.hidden ? abrir() : cerrar()));
  lista.addEventListener("click", (e) => {
    const li = e.target.closest('[role="option"]');
    if (li) elegir(li);
  });
  lista.addEventListener("mousemove", (e) => {
    const li = e.target.closest('[role="option"]');
    if (li) resaltar(opciones().indexOf(li));
  });

  caja.addEventListener("keydown", (e) => {
    if (lista.hidden) {
      if (["ArrowDown", "ArrowUp"].includes(e.key)) { e.preventDefault(); abrir(); }
      return; // Enter y espacio ya abren el botón por sí solos
    }
    const pasos = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 };
    if (e.key in pasos) { e.preventDefault(); resaltar(activa + pasos[e.key]); }
    else if (e.key === "Home") { e.preventDefault(); resaltar(0); }
    else if (e.key === "End") { e.preventDefault(); resaltar(Infinity); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); elegir(opciones()[activa]); }
    else if (e.key === "Escape") { e.preventDefault(); cerrar(); }
    else if (e.key === "Tab") cerrar(false);
  });

  // Clic fuera: se cierra.
  document.addEventListener("click", (e) => {
    if (!lista.hidden && !caja.contains(e.target)) cerrar(false);
  });

  // app.js a veces cambia el valor desde código (select.value = …) y eso no lanza
  // ningún evento. Se intercepta el cambio de valor para que la copia no se quede atrás.
  const original = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  Object.defineProperty(select, "value", {
    get() { return original.get.call(this); },
    set(v) { original.set.call(this, v); copiar(); },
  });

  // Y cuando app.js cambia las opciones (otra categoría), se vuelve a copiar.
  new MutationObserver(copiar).observe(select, { childList: true, subtree: true });
  copiar();
}
