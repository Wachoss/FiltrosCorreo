// app.js
// Interfaz: lee lo que elige el usuario, pinta la página y lanza la descarga.
// La lógica de verdad está en datos.js (cargar/consultar) y generarXML.js (el XML).

import { cargarUniversidades, cargarUniversidad, cargarGenerales, universidadPorId, cursosDe, asignaturasDe, itinerariosDe, codigosPorDefecto, titulacionesDe } from "./datos.js";
import { posicionEnMapa, vistaCentradaEn, VISTA_COMPLETA } from "./mapa.js";
import { leerUniversidad, guardarUniversidad } from "./memoria.js";
import { hashDePantalla, pantallaDeHash, reemplazarHash, apuntarHash, alNavegar } from "./navegacion.js";
import { mejorarDesplegable } from "./desplegable.js";
import { generarXML, textoEtiqueta, nombreEnIdioma } from "./generarXML.js";

const IDIOMAS = [
  { id: "es", texto: "Castellano" },
  { id: "va", texto: "Valencià" },
  { id: "en", texto: "English" },
];

const ORDENES = [
  { id: "nombre-codigo", texto: "Nombre - Código" },
  { id: "codigo-nombre", texto: "Código - Nombre" },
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
  orden: "nombre-codigo", // orden dentro de la etiqueta: nombre-codigo o codigo-nombre
  marcadas: new Set(),  // códigos de las asignaturas marcadas
  generales: [],        // etiquetas generales de la universidad (avisos, deportes…)
  generalesMarcadas: new Set(), // ids de las generales marcadas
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

  alNavegar(mostrarSegunHash); // botones atrás y adelante

  // Si la dirección ya dice la pantalla (recarga o enlace compartido), se respeta.
  if (pantallaDeHash(location.hash, estado.universidades)) {
    await mostrarSegunHash();
    return;
  }

  // Dirección vacía. Apuntamos primero la pantalla de universidad, así "atrás"
  // siempre llega a ella; y si ya elegiste universidad en otra visita, vas directo a sus filtros.
  reemplazarHash(hashDePantalla("universidad"));
  const guardada = universidadPorId(estado.universidades, leerUniversidad());
  if (guardada && (await mostrarFiltros(guardada))) apuntarHash(hashDePantalla("filtros", guardada));
  else mostrarPantalla("universidad");
}

/** Pone en pantalla lo que dice la dirección actual (sin tocar el historial). */
async function mostrarSegunHash() {
  const destino = pantallaDeHash(location.hash, estado.universidades);
  if (destino?.pantalla === "filtros" && (await mostrarFiltros(destino.universidad))) return;
  seleccionarUniversidad(estado.universidad || estado.universidades[0]);
  mostrarPantalla("universidad");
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
  window.scrollTo(0, 0);
}

/** Pulsar "Continuar": enseña los filtros y apunta el paso en el historial. */
async function elegirUniversidad(universidad) {
  if (await mostrarFiltros(universidad)) apuntarHash(hashDePantalla("filtros", universidad));
}

/** Carga los datos de la universidad y pasa a la pantalla de filtros. Devuelve false si falla. */
async function mostrarFiltros(universidad) {
  try {
    estado.datos = await cargarUniversidad(universidad);
  } catch (error) {
    guardarUniversidad(null); // por si el guardado apunta a algo roto
    mostrarPantalla("universidad");
    $("opciones-universidad").insertAdjacentHTML("afterend",
      `<p class="error">No se han podido cargar los datos. ${escaparHTML(error.message)}</p>`);
    return false;
  }
  // Las etiquetas generales son un extra: si no cargan, la web sigue funcionando sin ellas.
  try {
    estado.generales = await cargarGenerales(universidad);
  } catch {
    estado.generales = [];
  }
  estado.generalesMarcadas = new Set(estado.generales.filter((g) => g.marcada).map((g) => g.id));
  estado.universidad = universidad;
  guardarUniversidad(universidad.id);
  marcarPastilla("opciones-universidad", universidad.id);
  $("universidad-actual").textContent = universidad.nombre;

  pintarCategorias();
  pintarIdiomas();
  pintarOrdenes();
  elegirCategoria(estado.categoria);
  pintarGenerales();
  pintarResultado();
  mostrarPantalla("filtros");

  const { cursoAcademico, actualizado } = estado.datos;
  $("pie-datos").textContent =
    `Datos del curso ${cursoAcademico}, sacados de la web pública de la universidad el ${formatearFecha(actualizado)}.`;
  return true;
}

/** Vuelve a la pantalla de universidades (con "adelante" se regresa a los filtros). */
function cambiarUniversidad() {
  seleccionarUniversidad(estado.universidad);
  mostrarPantalla("universidad");
  apuntarHash(hashDePantalla("universidad"));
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

/** Cambia el orden de la etiqueta; solo hay que repintar la vista previa. */
function elegirOrden(orden) {
  estado.orden = orden;
  marcarPastilla("opciones-orden", orden);
  pintarResultado();
}

function elegirIdioma(idioma) {
  estado.idioma = idioma;
  marcarPastilla("opciones-idioma", idioma);
  pintarItinerarios();
  pintarAsignaturas();
  pintarGenerales();
  pintarResultado();
}

/**
 * Asignaturas marcadas de los cursos elegidos, listas para el XML.
 * Se ordenan por curso y semestre para que la vista previa salga en orden.
 */
function seleccionadas() {
  return asignaturasDe(estado.estudio, estado.cursos)
    .filter((a) => estado.marcadas.has(a.codigo))
    .sort((a, b) => a.curso - b.curso || a.semestre.localeCompare(b.semestre));
}

/** Etiquetas generales marcadas, en el orden en que las define la universidad. */
function generalesElegidas() {
  return estado.generales.filter((g) => estado.generalesMarcadas.has(g.id));
}

// ── Pintar ──────────────────────────────────────────────────────────────────

/** Casillas de las etiquetas generales. El paso se oculta si la universidad no tiene ninguna. */
function pintarGenerales() {
  $("paso-generales").hidden = estado.generales.length === 0;
  $("lista-generales").innerHTML = estado.generales
    .map((g) => `
    <div class="asig asig--general">
      <label class="asig__casilla">
        <input type="checkbox" value="${escaparHTML(g.id)}" ${estado.generalesMarcadas.has(g.id) ? "checked" : ""}>
        <span class="asig__nombre">${escaparHTML(nombreEnIdioma(g.nombre, estado.idioma))}
          <span class="asig__detalle">${escaparHTML(g.descripcion ?? "")}</span></span>
      </label>
    </div>`)
    .join("");
}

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

function pintarOrdenes() {
  $("opciones-orden").innerHTML = ORDENES.map((o) => pastilla(o.id, o.texto)).join("");
  marcarPastilla("opciones-orden", estado.orden);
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

/** Una fila: casilla, código y nombre. */
function htmlAsignatura(a) {
  const nombre = escaparHTML(nombreEnIdioma(a.nombre, estado.idioma));
  return `
    <div class="asig">
      <label class="asig__casilla">
        <input type="checkbox" value="${a.codigo}" ${estado.marcadas.has(a.codigo) ? "checked" : ""}>
        <span class="asig__codigo">${a.codigo}</span>
        <span class="asig__nombre">${nombre}</span>
      </label>
    </div>`;
}

/** Pinta el árbol de etiquetas, el contador y el estado del botón. */
function pintarResultado() {
  const elegidas = seleccionadas();
  const generales = generalesElegidas();
  const total = asignaturasDe(estado.estudio, estado.cursos).length;
  const filtros = elegidas.length + generales.length;

  $("contador").textContent = `${elegidas.length} de ${total}`;
  $("btn-descargar").disabled = filtros === 0;
  $("nombre-archivo").textContent = filtros
    ? `${nombreArchivo()} · ${filtros}\u00a0filtros`
    : "Marca al menos una asignatura.";

  // La lista usa las mismas etiquetas que irán en el XML,
  // así la vista previa nunca puede ir por un lado y el archivo por otro.
  const etiquetas = [
    ...elegidas.map((a) => textoEtiqueta(a, estado.idioma, estado.orden)),
    ...generales.map((g) => nombreEnIdioma(g.nombre, estado.idioma)),
  ];
  $("arbol").innerHTML = etiquetas
    .map((texto) => `<li class="arbol__hoja"><span>${escaparHTML(texto)}</span></li>`)
    .join("");
}

// ── Descarga ────────────────────────────────────────────────────────────────

function descargar() {
  const xml = generarXML(seleccionadas(), { idioma: estado.idioma, orden: estado.orden, generales: generalesElegidas() });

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
  // Desplegables propios (solo se ven en el estilo retro; ver retro.css)
  mejorarDesplegable($("sel-estudio"));
  if ($("sel-itinerario")) mejorarDesplegable($("sel-itinerario"));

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

  $("opciones-orden").addEventListener("click", (e) => {
    const boton = e.target.closest("button");
    if (boton) elegirOrden(boton.dataset.valor);
  });

  // Un solo listener para toda la lista (delegación de eventos).
  $("lista-asignaturas").addEventListener("change", (e) => {
    if (e.target.checked) estado.marcadas.add(e.target.value);
    else estado.marcadas.delete(e.target.value);
    pintarResultado();
  });

  $("lista-generales").addEventListener("change", (e) => {
    if (e.target.checked) estado.generalesMarcadas.add(e.target.value);
    else estado.generalesMarcadas.delete(e.target.value);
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
