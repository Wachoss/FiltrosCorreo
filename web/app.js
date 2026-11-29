// app.js
// Interfaz: lee lo que elige el usuario, pinta la página y lanza la descarga.
// La lógica de verdad está en datos.js (cargar/consultar) y generarXML.js (el XML).

import { cargarUniversidades, cargarUniversidad, universidadPorId, cursosDe, asignaturasDe, itinerariosDe, codigosPorDefecto, titulacionesDe } from "./datos.js";
import { posicionEnMapa, vistaCentradaEn, VISTA_COMPLETA } from "./mapa.js";
import { leerUniversidad, guardarUniversidad } from "./memoria.js";
import { generarXML, textoEtiqueta, nombreEnIdioma } from "./generarXML.js";

const IDIOMAS = [
  { id: "es", texto: "Castellano" },
  { id: "va", texto: "Valencià" },
  { id: "en", texto: "English" },
];

const CATEGORIAS = [
  { id: "grado", texto: "Grado" },
  { id: "doble-grado", texto: "Doble grado" },
  { id: "master", texto: "Máster" },
];

const NOMBRE_SEMESTRE = { 1: "Primer semestre", 2: "Segundo semestre" };

// Atajo para buscar elementos por id.
const $ = (id) => document.getElementById(id);

// Todo lo que el usuario ha elegido vive en este objeto. Cada vez que cambia
// algo, se actualiza aquí y se vuelve a pintar. (En React esto será un useState.)
const estado = {
  universidades: [],    // lista de universidades disponibles
  universidad: null,    // universidad elegida: { id, nombre, archivo }
  animacionMapa: 0,     // id de la animación del zoom del mapa
  seleccion: null,      // universidad marcada en el selector, antes de pulsar "Continuar"
  datos: null,          // JSON de la universidad
  categoria: "grado",   // grado, doble-grado o master
  titulacion: null,     // titulación elegida, con todos sus planes
  estudio: null,        // estudio elegido (un plan concreto de la titulación)
  cursos: [],           // cursos elegidos, ordenados: [2, 3]
  itinerario: null,     // itinerario o mención elegido (null = ninguno)
  idioma: "es",         // idioma de las etiquetas
  marcadas: new Set(),  // códigos de las asignaturas marcadas
  cursoEtiqueta: new Map(), // código → año en que la cursa el usuario, si no es el del plan
};

// ── Arranque ────────────────────────────────────────────────────────────────

async function iniciar() {
  try {
    estado.universidades = await cargarUniversidades();
  } catch (error) {
    $("pantalla-universidad").hidden = false;
    $("opciones-universidad").innerHTML =
      `<p class="error">No se ha podido cargar la lista de universidades. ${escaparHTML(error.message)}</p>`;
    return;
  }

  pintarUniversidades();
  seleccionarUniversidad(estado.universidades[0]);
  conectarEventos();

  // Si ya elegiste universidad en otra visita, te lleva directo a ella.
  const guardada = universidadPorId(estado.universidades, leerUniversidad());
  if (guardada) await elegirUniversidad(guardada);
  else mostrarPantalla("universidad");
}

/** Marca una universidad en el selector, hace zoom a su zona en el mapa y pone su nombre. */
function seleccionarUniversidad(universidad) {
  estado.seleccion = universidad;
  marcarPastilla("opciones-universidad", universidad.id);
  const punto = $("mapa-punto");
  const texto = $("mapa-ciudad");
  if (!universidad.ciudad) { // universidad sin ubicación: mapa entero y sin punto
    punto.setAttribute("visibility", "hidden");
    texto.textContent = "";
    moverVista(VISTA_COMPLETA);
    return;
  }
  const { x, y } = posicionEnMapa(universidad.lat, universidad.lon);
  const vista = vistaCentradaEn(x, y);
  // Con zoom, el punto y el texto se verían enormes; los reducimos para que midan lo mismo en pantalla.
  const escala = VISTA_COMPLETA.ancho / vista.ancho;
  punto.setAttribute("cx", x);
  punto.setAttribute("cy", y);
  punto.setAttribute("r", 7 / escala);
  punto.setAttribute("stroke-width", 2.5 / escala);
  punto.setAttribute("visibility", "visible");
  texto.setAttribute("x", x);
  texto.setAttribute("y", y - 14 / escala);
  texto.setAttribute("text-anchor", "middle");
  texto.setAttribute("font-size", 15 / escala);
  texto.setAttribute("stroke-width", 4 / escala);
  texto.textContent = universidad.nombre;
  moverVista(vista);
}

/** Anima el zoom del mapa: pasa poco a poco de la vista actual a la nueva (sin animar si lo prefieres). */
function moverVista(destino) {
  const svg = document.querySelector(".mapa__svg");
  const origen = svg.viewBox.baseVal;
  const desde = { x: origen.x, y: origen.y, ancho: origen.width, alto: origen.height };
  cancelAnimationFrame(estado.animacionMapa);
  const poner = (v) => svg.setAttribute("viewBox", `${v.x} ${v.y} ${v.ancho} ${v.alto}`);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { poner(destino); return; }
  const inicio = performance.now();
  const DURACION = 700;
  const paso = (ahora) => {
    const t = Math.min((ahora - inicio) / DURACION, 1);
    const e = 1 - Math.pow(1 - t, 3); // frena al final
    const mezcla = (a, b) => a + (b - a) * e;
    poner({ x: mezcla(desde.x, destino.x), y: mezcla(desde.y, destino.y), ancho: mezcla(desde.ancho, destino.ancho), alto: mezcla(desde.alto, destino.alto) });
    if (t < 1) estado.animacionMapa = requestAnimationFrame(paso);
  };
  estado.animacionMapa = requestAnimationFrame(paso);
}

/** Enseña una de las dos pantallas: "universidad" o "filtros". */
function mostrarPantalla(pantalla) {
  $("pantalla-universidad").hidden = pantalla !== "universidad";
  $("pantalla-filtros").hidden = pantalla !== "filtros";
}

/** Carga los datos de la universidad y pasa a la pantalla de filtros. */
async function elegirUniversidad(universidad) {
  try {
    estado.datos = await cargarUniversidad(universidad);
  } catch (error) {
    guardarUniversidad(null); // por si el guardado apunta a algo roto
    mostrarPantalla("universidad");
    $("opciones-universidad").insertAdjacentHTML("afterend",
      `<p class="error">No se han podido cargar los datos. ${escaparHTML(error.message)}</p>`);
    return;
  }
  estado.universidad = universidad;
  guardarUniversidad(universidad.id);
  marcarPastilla("opciones-universidad", universidad.id);
  $("universidad-actual").textContent = universidad.nombre;

  pintarCategorias();
  pintarIdiomas();
  elegirCategoria(estado.categoria);
  mostrarPantalla("filtros");

  const { cursoAcademico, actualizado } = estado.datos;
  $("pie-datos").textContent =
    `Datos del curso ${cursoAcademico}, sacados de la web pública de la universidad el ${formatearFecha(actualizado)}.`;
}

/** Vuelve a la pantalla de universidades y olvida la elección guardada. */
function cambiarUniversidad() {
  guardarUniversidad(null);
  seleccionarUniversidad(estado.universidad);
  mostrarPantalla("universidad");
}

// ── Cambios de estado ───────────────────────────────────────────────────────

function elegirCategoria(categoria) {
  estado.categoria = categoria;
  marcarPastilla("opciones-categoria", categoria);
  pintarEstudios();
  elegirTitulacion(titulacionesDeCategoria()[0]);
}

/** Titulaciones del tipo elegido, ordenadas por centro y luego por nombre. */
function titulacionesDeCategoria() {
  const estudios = estado.datos.estudios.filter((e) => e.tipo === estado.categoria);
  return titulacionesDe(estudios).sort((a, b) =>
    (a.centro ?? "").localeCompare(b.centro ?? "") ||
    nombreCorto(a.nombre).localeCompare(nombreCorto(b.nombre), "ca"));
}

/** Elige una titulación y, de entrada, su primer plan (el que cubre 1.º). */
function elegirTitulacion(titulacion) {
  estado.titulacion = titulacion;
  $("sel-estudio").value = titulacion.id;
  pintarPlanes();
  elegirEstudio(titulacion.planes[0]);
}

function elegirEstudio(estudio) {
  estado.estudio = estudio;
  estado.itinerario = null;
  marcarPastilla("opciones-plan", estudio.id);
  // Debajo del selector: el centro y, si la titulación solo tiene un plan, cuál es.
  const unSoloPlan = estado.titulacion.planes.length === 1 && estudio.plan;
  const centro = estado.datos.centros?.[estudio.centro] ?? "";
  $("nota-plan").textContent = unSoloPlan ? `${centro} · ${textoPlan(estudio.plan)}` : centro;
  estado.cursoEtiqueta = new Map();
  estado.cursos = [cursosDe(estudio)[0]];
  pintarCursos();
  actualizarCursos();
  elegirItinerario(null);
}

/**
 * Añade o quita un curso de la selección. Se pueden elegir varios, pero
 * siempre queda al menos uno. Al añadir un curso, sus asignaturas entran
 * marcadas (según el itinerario); al quitarlo, salen de la selección.
 */
function alternarCurso(curso) {
  const elegido = estado.cursos.includes(curso);
  if (elegido && estado.cursos.length === 1) return; // no dejar la lista vacía

  if (elegido) {
    estado.cursos = estado.cursos.filter((c) => c !== curso);
    for (const a of asignaturasDe(estado.estudio, curso)) estado.marcadas.delete(a.codigo);
  } else {
    estado.cursos = [...estado.cursos, curso].sort((a, b) => a - b);
    for (const c of codigosPorDefecto(estado.estudio, curso, estado.itinerario)) estado.marcadas.add(c);
  }

  actualizarCursos();
  // Si el itinerario elegido ya no tiene optativas en los cursos elegidos, se quita.
  if (!itinerariosDe(estado.estudio, estado.cursos).includes(estado.itinerario)) estado.itinerario = null;
  pintarItinerarios();
  pintarAsignaturas();
  pintarResultado();
}

/** Pone en negro las pastillas de los cursos elegidos. */
function actualizarCursos() {
  for (const b of $("opciones-curso").querySelectorAll(".pastilla")) {
    b.setAttribute("aria-checked", String(estado.cursos.includes(Number(b.dataset.valor))));
  }
}

/** Marca por defecto las asignaturas de los cursos según el itinerario (o todas si es null). */
function elegirItinerario(itinerario) {
  estado.itinerario = itinerario;
  estado.marcadas = new Set(codigosPorDefecto(estado.estudio, estado.cursos, itinerario));
  const selector = $("sel-itinerario");
  if (selector) selector.value = itinerario ? String(estado.estudio.itinerarios.indexOf(itinerario)) : "";
  pintarAsignaturas();
  pintarResultado();
}

function elegirIdioma(idioma) {
  estado.idioma = idioma;
  marcarPastilla("opciones-idioma", idioma);
  pintarItinerarios();
  pintarAsignaturas();
  pintarResultado();
}

/** Cambia el año en el que va la etiqueta de una asignatura. */
function elegirCursoEtiqueta(codigo, curso) {
  const asignatura = estado.estudio.asignaturas.find((a) => a.codigo === codigo);
  // Si vuelve a su curso del plan, se borra el cambio en vez de guardarlo.
  if (curso === asignatura.curso) estado.cursoEtiqueta.delete(codigo);
  else estado.cursoEtiqueta.set(codigo, curso);
  pintarResultado();
}

/**
 * Asignaturas marcadas de los cursos elegidos, listas para el XML.
 * Cada una lleva `cursoEtiqueta`: el año en el que irá su etiqueta.
 * Se ordenan por ese año para que el árbol salga 1º, 2º, 3º...
 */
function seleccionadas() {
  return asignaturasDe(estado.estudio, estado.cursos)
    .filter((a) => estado.marcadas.has(a.codigo))
    .map((a) => ({ ...a, cursoEtiqueta: estado.cursoEtiqueta.get(a.codigo) ?? a.curso }))
    .sort((a, b) => a.cursoEtiqueta - b.cursoEtiqueta || a.semestre.localeCompare(b.semestre));
}

// ── Pintar ──────────────────────────────────────────────────────────────────

function pintarUniversidades() {
  $("opciones-universidad").innerHTML = estado.universidades
    .map((u) => pastilla(u.id, escaparHTML(u.nombre)))
    .join("");
}

function pintarCategorias() {
  // Solo se ofrecen las categorías que tienen algún estudio en los datos.
  const hay = new Set(estado.datos.estudios.map((e) => e.tipo));
  $("opciones-categoria").innerHTML = CATEGORIAS.filter((c) => hay.has(c.id))
    .map((c) => pastilla(c.id, c.texto))
    .join("");
}

/**
 * Desplegable de titulaciones de la categoría, agrupadas por centro (<optgroup>).
 * Una opción por titulación, con el nombre corto: el plan se elige aparte.
 */
function pintarEstudios() {
  const centros = estado.datos.centros ?? {};
  const porCentro = new Map();
  for (const t of titulacionesDeCategoria()) {
    if (!porCentro.has(t.centro)) porCentro.set(t.centro, []);
    porCentro.get(t.centro).push(t);
  }
  $("sel-estudio").innerHTML = [...porCentro]
    .map(([centro, titulaciones]) => {
      const opciones = titulaciones
        .map((t) => `<option value="${t.id}">${escaparHTML(nombreCorto(t.nombre))}</option>`)
        .join("");
      return `<optgroup label="${escaparHTML(centros[centro] ?? centro ?? "")}">${opciones}</optgroup>`;
    })
    .join("");
}

/** Botones para elegir plan. Solo se ven si la titulación tiene más de uno. */
function pintarPlanes() {
  const { planes } = estado.titulacion;
  $("paso-plan").hidden = planes.length < 2;
  $("opciones-plan").innerHTML = planes.length < 2 ? "" :
    planes.map((e) => pastilla(e.id, escaparHTML(textoPlan(e.plan || "Plan actual")))).join("");
}

function pintarCursos() {
  // role="checkbox": cada curso se marca y desmarca por separado.
  $("opciones-curso").innerHTML = cursosDe(estado.estudio)
    .map((c) => pastilla(String(c), `${c}º`, "checkbox"))
    .join("");
}

/**
 * Desplegable de itinerarios del curso. El paso entero se oculta si no hay ninguno.
 * El value de cada opción es su posición en estudio.itinerarios ("" = ninguno).
 */
function pintarItinerarios() {
  const paso = $("paso-itinerario");
  const selector = $("sel-itinerario");
  if (!paso || !selector) return; // la plantilla no tiene este paso

  const disponibles = itinerariosDe(estado.estudio, estado.cursos);
  paso.hidden = disponibles.length === 0;
  const opciones = disponibles.map((it) => {
    const indice = estado.estudio.itinerarios.indexOf(it);
    const tipo = it.tipo === "mencion" ? "Mención" : "Itinerario";
    const texto = `${tipo}: ${nombreEnIdioma(it.nombre, estado.idioma)}`;
    return `<option value="${indice}">${escaparHTML(texto)}</option>`;
  });
  selector.innerHTML =
    `<option value="">Ninguno (marcar todas las optativas)</option>` + opciones.join("");
  selector.value = estado.itinerario ? String(estado.estudio.itinerarios.indexOf(estado.itinerario)) : "";
}

function pintarIdiomas() {
  $("opciones-idioma").innerHTML = IDIOMAS.map((i) => pastilla(i.id, i.texto)).join("");
  marcarPastilla("opciones-idioma", estado.idioma);
}

/** Lista de asignaturas: un bloque por curso elegido y, dentro, uno por semestre. */
function pintarAsignaturas() {
  const varios = estado.cursos.length > 1;
  $("lista-asignaturas").innerHTML = estado.cursos
    .map((curso) => {
      const bloque = htmlSemestres(asignaturasDe(estado.estudio, curso), varios ? `${curso}º · ` : "");
      return `<div class="curso-bloque">${bloque}</div>`;
    })
    .join("");
}

function htmlSemestres(asignaturas, prefijo) {
  const semestres = [...new Set(asignaturas.map((a) => a.semestre))];
  return semestres
    .map((s) => {
      const filas = asignaturas.filter((a) => a.semestre === s).map(htmlAsignatura).join("");
      return `<div class="semestre">
          <h3 class="semestre__titulo">${prefijo}${NOMBRE_SEMESTRE[s] ?? "Anuales"}</h3>
          ${filas}
        </div>`;
    })
    .join("");
}

/**
 * Una fila: casilla, código, nombre y un desplegable para elegir en qué año
 * va su etiqueta (por defecto, el del plan de estudios).
 */
function htmlAsignatura(a) {
  const nombre = escaparHTML(nombreEnIdioma(a.nombre, estado.idioma));
  const actual = estado.cursoEtiqueta.get(a.codigo) ?? a.curso;
  const opciones = cursosDe(estado.estudio)
    .map((c) => `<option value="${c}" ${c === actual ? "selected" : ""}>${c}º</option>`)
    .join("");
  return `
    <div class="asig">
      <label class="asig__casilla">
        <input type="checkbox" value="${a.codigo}" ${estado.marcadas.has(a.codigo) ? "checked" : ""}>
        <span class="asig__codigo">${a.codigo}</span>
        <span class="asig__nombre">${nombre}</span>
      </label>
      <select class="asig__curso ${actual !== a.curso ? "asig__curso--movida" : ""}" data-codigo="${a.codigo}"
              aria-label="Año de la etiqueta de ${nombre}" title="Año en el que va su etiqueta">${opciones}</select>
    </div>`;
}

/** Pinta el árbol de etiquetas, el contador y el estado del botón. */
function pintarResultado() {
  const elegidas = seleccionadas();
  const total = asignaturasDe(estado.estudio, estado.cursos).length;

  $("contador").textContent = `${elegidas.length} de ${total}`;
  $("btn-descargar").disabled = elegidas.length === 0;
  $("nombre-archivo").textContent = elegidas.length
    ? `${nombreArchivo()} · ${elegidas.length} filtros`
    : "Marca al menos una asignatura.";

  // El árbol se construye con las mismas etiquetas que irán en el XML,
  // así la vista previa nunca puede ir por un lado y el archivo por otro.
  const rutas = elegidas.map((a) => textoEtiqueta(a, estado.idioma).split("/"));
  $("arbol").innerHTML = htmlArbol(construirArbol(rutas));
}

// ── Árbol de etiquetas ──────────────────────────────────────────────────────

/** [["1º año","1º Semestre","Cálculo - 2611"], ...] → { "1º año": { "1º Semestre": { "Cálculo - 2611": {} } } } */
function construirArbol(rutas) {
  const raiz = {};
  for (const ruta of rutas) {
    let nodo = raiz;
    for (const parte of ruta) nodo = nodo[parte] ??= {};
  }
  return raiz;
}

function htmlArbol(nodo) {
  return Object.entries(nodo)
    .map(([nombre, hijos]) => {
      const tieneHijos = Object.keys(hijos).length > 0;
      return `<li class="${tieneHijos ? "arbol__carpeta" : "arbol__hoja"}">
          <span>${escaparHTML(nombre)}</span>
          ${tieneHijos ? `<ul>${htmlArbol(hijos)}</ul>` : ""}
        </li>`;
    })
    .join("");
}

// ── Descarga ────────────────────────────────────────────────────────────────

function descargar() {
  const xml = generarXML(seleccionadas(), { idioma: estado.idioma });

  // Se crea un "archivo" en memoria (Blob), un enlace temporal que apunta a él
  // y se le hace clic desde código. No hace falta ningún servidor.
  const blob = new Blob([xml], { type: "application/xml" });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo();
  enlace.click();
  URL.revokeObjectURL(url);
}

function nombreArchivo() {
  const nombre = nombreEnIdioma(estado.estudio.nombre, "es").replace(/^(Doble )?Gra(u|do) en |^Màster Universitari en /, "");
  // Con varios cursos, el nombre los lleva todos: "filtros-informatica-2-3.xml".
  return `filtros-${slug(nombre)}-${estado.cursos.join("-")}.xml`;
}

// ── Eventos ─────────────────────────────────────────────────────────────────

function conectarEventos() {
  $("opciones-universidad").addEventListener("click", (e) => {
    const boton = e.target.closest("button");
    if (boton) seleccionarUniversidad(universidadPorId(estado.universidades, boton.dataset.valor));
  });
  $("btn-continuar").addEventListener("click", () => elegirUniversidad(estado.seleccion));
  $("btn-cambiar-universidad").addEventListener("click", cambiarUniversidad);

  $("opciones-categoria").addEventListener("click", (e) => {
    const boton = e.target.closest("button");
    if (boton) elegirCategoria(boton.dataset.valor);
  });

  $("sel-estudio").addEventListener("change", (e) => {
    elegirTitulacion(titulacionesDeCategoria().find((t) => t.id === e.target.value));
  });

  $("opciones-plan").addEventListener("click", (e) => {
    const boton = e.target.closest("button");
    if (boton) elegirEstudio(estado.titulacion.planes.find((p) => p.id === boton.dataset.valor));
  });

  $("opciones-curso").addEventListener("click", (e) => {
    const boton = e.target.closest("button");
    if (boton) alternarCurso(Number(boton.dataset.valor));
  });

  $("sel-itinerario")?.addEventListener("change", (e) => {
    const valor = e.target.value;
    elegirItinerario(valor === "" ? null : estado.estudio.itinerarios[Number(valor)]);
  });

  $("opciones-idioma").addEventListener("click", (e) => {
    const boton = e.target.closest("button");
    if (boton) elegirIdioma(boton.dataset.valor);
  });

  // Un solo listener para toda la lista (delegación de eventos). El "change"
  // puede venir de una casilla o de un desplegable de año: se mira cuál es.
  $("lista-asignaturas").addEventListener("change", (e) => {
    const control = e.target;
    if (control.matches(".asig__curso")) {
      elegirCursoEtiqueta(control.dataset.codigo, Number(control.value));
      control.classList.toggle("asig__curso--movida", estado.cursoEtiqueta.has(control.dataset.codigo));
      return;
    }
    if (control.checked) estado.marcadas.add(control.value);
    else estado.marcadas.delete(control.value);
    pintarResultado();
  });

  $("btn-todas").addEventListener("click", () => marcarTodas(true));
  $("btn-ninguna").addEventListener("click", () => marcarTodas(false));
  $("btn-descargar").addEventListener("click", descargar);
}

function marcarTodas(marcar) {
  const codigos = asignaturasDe(estado.estudio, estado.cursos).map((a) => a.codigo);
  estado.marcadas = new Set(marcar ? codigos : []);
  pintarAsignaturas();
  pintarResultado();
}

// ── Utilidades de interfaz ──────────────────────────────────────────────────

function pastilla(valor, texto, rol = "radio") {
  return `<button type="button" class="pastilla" role="${rol}" aria-checked="false" data-valor="${valor}">${texto}</button>`;
}

function marcarPastilla(contenedor, valor) {
  for (const b of $(contenedor).querySelectorAll(".pastilla")) {
    b.setAttribute("aria-checked", String(b.dataset.valor === valor));
  }
}

function escaparHTML(texto) {
  return String(texto).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * Nombre de la titulación sin el "Grau en" del principio: dentro de
 * "Grado" o "Máster" ya se sabe qué es, y así cabe en una línea en el móvil.
 * "Grau en Enginyeria Informàtica" → "Enginyeria Informàtica"
 */
function nombreCorto(nombres) {
  return nombreEnIdioma(nombres, "es").replace(/^(Doble Grau en |Doble Grado en |Grau en |Grado en |Màster Universitari en |Màster Universitari |Máster Universitario en )/, "");
}

/**
 * Texto del plan tal y como se enseña al usuario.
 * TODO (Daniel): ahora sale tal cual viene del SIA, en valenciano:
 *   "Pla de 2025 · Estudiantat de 1r i 2n curs"
 * Haz que salga en castellano y más corto, por ejemplo:
 *   "Plan 2025 · 1.º y 2.º curso"
 * Pistas: encadena .replace() con expresiones regulares, igual que en
 * nombreCorto() o slug(). Mira las variantes que hay con este comando:
 *   grep -o '"plan": "[^"]*"' web/data/uji.json | sort -u
 */
function textoPlan(plan) {
  return plan;
}

/** "Ingeniería Informática" → "ingenieria-informatica" */
function slug(texto) {
  return texto
    .normalize("NFD").replace(/[̀-ͯ]/g, "") // quita tildes
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function formatearFecha(iso) {
  return new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
}

iniciar();
