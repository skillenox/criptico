/* críptico v2 · arranque */
"use strict";
(async () => {
  try {
    const r = await CR.util.api("yo");          // pinta la cabecera con la sesión (o sin ella)
    CR.hoy = r.hoy;
  } catch (e) {
    CR.pintarCuenta();                           // sin red: la cabecera igual aparece
  }
  window.addEventListener("hashchange", CR.navegar);
  CR.navegar();
  vigilarVersion();
})();

/* La gente deja la pestaña abierta días enteros. Cada despliegue cambia index.html (sube los ?v=), así que si su etag
   cambia, CR.recargar hace que la próxima navegación recargue la página con la versión nueva. */
function vigilarVersion() {
  const pedir = () => fetch("index.html", { method: "HEAD", cache: "no-store" })
    .then((r) => r.ok ? r.headers.get("etag") || r.headers.get("last-modified") : null).catch(() => null);
  let base = null, ultima = 0, fuera = 0;
  pedir().then((v) => { base = v; });
  const revisar = async () => {
    if (!base || CR.recargar || Date.now() - ultima < 60 * 1000) return;
    ultima = Date.now();
    const v = await pedir();
    if (v && v !== base) CR.recargar = true;
  };
  window.addEventListener("hashchange", revisar);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { fuera = Date.now(); return; }
    // tras un rato fuera se revisa ya y, si hay versión nueva y está en una pantalla tranquila, se recarga al volver
    if (fuera && Date.now() - fuera >= 5 * 60 * 1000) {
      ultima = 0;
      revisar().then(() => { if (CR.recargar && !document.body.classList.contains("foco") && !document.body.classList.contains("juego") && !document.querySelector(".velo")) location.reload(); });
    }
    fuera = 0;
  });
}

/* Cuenta única de pako.lol: si llegaste desde otra app (?volver=…), al entrar con Google te devuelve allá. */
(() => {
  const q = new URLSearchParams(location.search).get("volver");
  try {
    if (q && /^https:\/\/([a-z0-9-]+\.)?pako\.lol(\/|$)/.test(q)) sessionStorage.setItem("pako-volver", q);
  } catch (e) {}
  let destino = null;
  try { destino = sessionStorage.getItem("pako-volver"); } catch (e) {}
  if (!destino) return;
  const mirar = () =>
    fetch("/api/pase-pako", { credentials: "include" }).then((r) => r.json()).then((j) => {
      if (j.pase || j.google === false) {
        if (j.google === false && !CR.avisoVolver) { CR.avisoVolver = 1; }
        if (!j.pase) return;
        try { sessionStorage.removeItem("pako-volver"); } catch (e) {}
        location.href = destino;
      }
    }).catch(() => {});
  mirar();
  setInterval(mirar, 2500);
})();
