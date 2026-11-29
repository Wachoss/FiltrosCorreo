// Contador de visitas como Cloudflare Pages Function (misma API que contador.py):
//   GET  /api/visitas/<sitio>  -> {"visitas": N}
//   POST /api/visitas/<sitio>  -> suma una visita y devuelve {"visitas": N}
// Los números se guardan en un KV con el nombre de binding VISITAS (se crea en el panel de Cloudflare).
// No se guarda ninguna IP ni nada personal: solo un número por sitio.
// Solo se aceptan los sitios de esta lista, para que nadie pueda inventarse contadores.
const SITIOS = ["filtroscorreo"];

const responder = (codigo, cuerpo) =>
  new Response(JSON.stringify(cuerpo), {
    status: codigo,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

// Devuelve el nombre del sitio si es válido, o null.
function sitioValido(params) {
  const s = String(params.sitio || "");
  return /^[a-z0-9-]{1,40}$/.test(s) && SITIOS.includes(s) ? s : null;
}

async function leerTotal(kv, sitio) {
  const n = parseInt(await kv.get("visitas:" + sitio), 10);
  return Number.isInteger(n) && n >= 0 ? n : 0;
}

export async function onRequestGet({ env, params }) {
  const sitio = sitioValido(params);
  if (!sitio) return responder(404, { error: "sitio desconocido" });
  if (!env.VISITAS) return responder(503, { error: "contador sin configurar" });
  try {
    return responder(200, { visitas: await leerTotal(env.VISITAS, sitio) });
  } catch {
    return responder(503, { error: "contador no disponible" });
  }
}

export async function onRequestPost({ env, params }) {
  const sitio = sitioValido(params);
  if (!sitio) return responder(404, { error: "sitio desconocido" });
  if (!env.VISITAS) return responder(503, { error: "contador sin configurar" });
  try {
    // Leer y escribir no es atómico: si dos personas entran en el mismo milisegundo
    // se puede perder una visita. Para una web pequeña no importa.
    const total = (await leerTotal(env.VISITAS, sitio)) + 1;
    await env.VISITAS.put("visitas:" + sitio, String(total));
    return responder(200, { visitas: total });
  } catch {
    return responder(503, { error: "contador no disponible" });
  }
}
