// Worker de la web: atiende solo el contador de visitas y deja el resto a los archivos estáticos de web/.
//   GET  /api/visitas/<sitio>  -> {"visitas": N}
//   POST /api/visitas/<sitio>  -> suma una visita y devuelve {"visitas": N}
// Los números se guardan en un KV (binding VISITAS, definido en wrangler.jsonc).
// No se guarda ninguna IP ni nada personal: solo un número por sitio.
// Solo se aceptan los sitios de esta lista, para que nadie pueda inventarse contadores.
const SITIOS = ["filtroscorreo"];
const RUTA = /^\/api\/visitas\/([a-z0-9-]{1,40})$/;

const responder = (codigo, cuerpo) =>
  new Response(JSON.stringify(cuerpo), {
    status: codigo,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

async function leerTotal(kv, sitio) {
  const n = parseInt(await kv.get("visitas:" + sitio), 10);
  return Number.isInteger(n) && n >= 0 ? n : 0;
}

async function contador(request, env, sitio) {
  if (request.method !== "GET" && request.method !== "POST") return responder(405, { error: "método no permitido" });
  if (!SITIOS.includes(sitio)) return responder(404, { error: "sitio desconocido" });
  if (!env.VISITAS) return responder(503, { error: "contador sin configurar" });
  try {
    let total = await leerTotal(env.VISITAS, sitio);
    if (request.method === "POST") {
      // Leer y escribir no es atómico: si dos personas entran en el mismo milisegundo
      // se puede perder una visita. Para una web pequeña no importa.
      total += 1;
      await env.VISITAS.put("visitas:" + sitio, String(total));
    }
    return responder(200, { visitas: total });
  } catch {
    return responder(503, { error: "contador no disponible" });
  }
}

export default {
  async fetch(request, env) {
    const m = RUTA.exec(new URL(request.url).pathname);
    if (m) return contador(request, env, m[1]);
    return env.ASSETS.fetch(request); // todo lo demás: la web estática
  },
};
