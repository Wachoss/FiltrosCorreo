// contador.js
// Contador de visitas retro. Se activa en cualquier <div data-contador="nombre-del-sitio">.
// - Cada navegador suma una sola vez (se recuerda con una marca en localStorage); después solo consulta el total.
// - Habla con la misma web (/api/visitas/<sitio>): no hay ningún servidor de terceros.
// - Si el contador no responde, la página sigue igual y el widget pone "CONTADOR DESCONECTADO".
"use strict";
(function () {
  const DIGITOS = 7;
  const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const leer = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

  function montar(caja) {
    const sitio = caja.dataset.contador;
    if (!/^[a-z0-9-]{1,40}$/.test(sitio || "")) return;
    caja.classList.add("contador-retro");
    const etiqueta = document.createElement("span");
    etiqueta.className = "contador-retro__label";
    etiqueta.textContent = caja.dataset.etiqueta || "Nº VISITANTES";
    const odo = document.createElement("span");
    odo.className = "contador-retro__digits";
    odo.setAttribute("role", "status");
    caja.replaceChildren(etiqueta, odo);

    const pintar = (txt) => {
      odo.replaceChildren(...[...txt].map((c) => {
        const d = document.createElement("span");
        d.className = "contador-retro__digit";
        d.textContent = c;
        return d;
      }));
    };
    const mostrar = (n) => {
      const fin = Math.min(n, 10 ** DIGITOS - 1);
      odo.setAttribute("aria-label", fin + " visitantes");
      if (reducido) return pintar(String(fin).padStart(DIGITOS, "0"));
      const t0 = performance.now();
      const paso = (t) => {
        const k = Math.min((t - t0) / 900, 1);
        pintar(String(Math.round(fin * (1 - (1 - k) ** 3))).padStart(DIGITOS, "0"));
        if (k < 1) requestAnimationFrame(paso);
      };
      requestAnimationFrame(paso);
    };
    pintar("-".repeat(DIGITOS));

    // Cada navegador suma una sola vez; después solo consulta el total.
    const clave = "contado-" + sitio;
    const yaContado = leer(clave);
    fetch("/api/visitas/" + sitio, { method: yaContado ? "GET" : "POST", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (!Number.isInteger(d.visitas)) throw new Error();
        if (!yaContado) guardar(clave, "1");
        mostrar(d.visitas);
      })
      .catch(() => {
        caja.classList.add("contador-retro--off");
        etiqueta.textContent = "CONTADOR DESCONECTADO";
      });
  }

  const iniciar = () => document.querySelectorAll("[data-contador]").forEach(montar);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
