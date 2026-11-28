// desplegable.js
// Sustituye visualmente un <select> por un desplegable propio que sí se puede
// pintar con CSS (la lista que abre el navegador no se deja estilizar).
//
// El <select> de verdad sigue en la página, oculto: app.js lo rellena y escucha
// su evento "change" como siempre. Este módulo solo lo "copia" y, al elegir,
// cambia su valor y lanza "change". Así app.js no tiene que saber nada de esto.

export function mejorarDesplegable(select) {
  const caja = document.createElement("div");
  caja.className = "desplegable";
  caja.innerHTML = `
    <button type="button" class="desplegable__boton" aria-haspopup="listbox" aria-expanded="false">
      <span class="desplegable__valor"></span>
    </button>
    <ul class="desplegable__lista" role="listbox" tabindex="-1" hidden></ul>`;
  select.after(caja);
  select.classList.add("desplegable__nativo");
  select.tabIndex = -1;
  select.setAttribute("aria-hidden", "true");

  const boton = caja.querySelector(".desplegable__boton");
  const valor = caja.querySelector(".desplegable__valor");
  const lista = caja.querySelector(".desplegable__lista");
  let activa = -1; // índice de la opción resaltada con el teclado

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
    copiar();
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
    const cerrada = lista.hidden;
    if (cerrada && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      return abrir();
    }
    if (cerrada) return;
    const pasos = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 };
    if (e.key in pasos) { e.preventDefault(); resaltar(activa + pasos[e.key]); }
    else if (e.key === "Home") { e.preventDefault(); resaltar(0); }
    else if (e.key === "End") { e.preventDefault(); resaltar(Infinity); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); elegir(opciones()[activa]); }
    else if (e.key === "Escape" || e.key === "Tab") cerrar(e.key === "Escape");
  });

  // Clic fuera: se cierra.
  document.addEventListener("click", (e) => {
    if (!lista.hidden && !caja.contains(e.target)) cerrar(false);
  });

  // Cuando app.js cambia las opciones (otra categoría), se vuelve a copiar.
  new MutationObserver(copiar).observe(select, { childList: true, subtree: true });
  // Y si alguien cambia el valor del select desde código y lanza "change", también.
  select.addEventListener("change", copiar);
  copiar();
}
