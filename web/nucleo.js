/* críptico v2 · núcleo: utilidades, API, estado, cabecera, avisos, modales y router */
"use strict";
const CR = (window.CR = { vistas: {}, yo: null, hoy: null });

/* ───────── utilidades ───────── */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const norm = (s) => String(s || "").toLowerCase().replace(/ñ/g, "\u0001").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\u0001/g, "ñ").replace(/[^a-zñ]/g, "");
const fmt = (n) => Number(n || 0).toLocaleString("es-CO");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
function h(html) { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }
function fechaLarga(iso, opts = { weekday: "long", day: "numeric", month: "long" }) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-CO", opts);
}
/* íconos de línea del sitio (nada de emojis en la interfaz): ico("fuego") → <svg> */
const ICONOS = {
  repaso: '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/><path d="M12 7.5V12l3 2"/>',
  diana: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  libro: '<path d="M2 5h6a4 4 0 0 1 4 4v11a3 3 0 0 0-3-3H2z"/><path d="M22 5h-6a4 4 0 0 0-4 4v11a3 3 0 0 1 3-3h7z"/>',
  estrella: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
  escudo: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="m8.7 12 2.3 2.3 4.3-4.6"/>',
  fuego: '<path d="M12 22c4 0 7-2.8 7-6.6 0-3.4-2.4-5.4-3.4-8.4-1.4 1.9-2.4 2.5-3.4 2.5 0-3-1.6-5.6-4-7.5.4 3-2 5.6-3.4 8C5.3 13 5 14 5 15.4 5 19.2 8 22 12 22z"/>',
  abierto: '<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 7.7-1.5"/>',
  candado: '<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
  dobleok: '<path d="m2 12.5 4.5 4.5L15 8.5"/><path d="m11 16 1 1 9.5-9.5"/>',
  chispas: '<path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01"/>',
  rayo: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  montana: '<path d="m2.5 20 7-12 4.2 7 2.3-3.6L21.5 20z"/>',
  escalera: '<path d="M7 3v18M17 3v18M7 7.5h10M7 12h10M7 16.5h10"/>',
  pieza: '<path d="M4 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4h-4a2 2 0 1 0-4 0H4v-4a2 2 0 1 0 0-4z"/>',
  llave: '<circle cx="7.5" cy="15.5" r="4"/><path d="m10.5 12.5 9.5-9.5M16 7l3 3M13.5 9.5l2 2"/>',
  birrete: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6"/>',
  pergamino: '<path d="M6 4h12a2 2 0 0 1 2 2v1h-3"/><path d="M17 7v12a2 2 0 0 1-2 2H6a3 3 0 0 1-3-3v-1h11v1a3 3 0 0 0 3 3"/><path d="M6 4a2 2 0 0 0-2 2v11M8 9h6M8 13h5"/>',
  columnas: '<path d="M3 21h18M5 21v-9M9.7 21v-9M14.3 21v-9M19 21v-9M2.5 9 12 3.5 21.5 9z"/>',
  amanecer: '<path d="M12 3v4M5.6 9.6 4.2 8.2M18.4 9.6l1.4-1.4M2 17h20M7 17a5 5 0 0 1 10 0M5 21h14"/>',
  luna: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  caja: '<path d="M3.5 5h17v4.5h-17zM5 9.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5M10 13.5h4"/>',
  ojo: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  panal: '<path d="M8 2.8 11.5 4.8v4L8 10.8 4.5 8.8v-4zM16 2.8l3.5 2v4l-3.5 2-3.5-2v-4zM12 9.8l3.5 2v4l-3.5 2-3.5-2v-4z"/><path d="M8 13.2 4.5 15.2v4l3.5 2 3-1.7"/>',
  lapiz: '<path d="M4 20h4L19.5 8.5a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  pluma: '<path d="M20 4C11 4 6 9 5 17l-1.5 3.5"/><path d="M6.5 14.5c5-.5 9-4 10.5-9"/>',
  alerta: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/>',
  regalo: '<rect x="3" y="8" width="18" height="4.5" rx="1"/><path d="M5 12.5V20h14v-7.5M12 8v12M12 8C10.5 4.5 7 4.5 7 6.5S10 8 12 8c2 0 5-.5 5-1.5S13.5 4.5 12 8"/>',
  roto: '<path d="M12 20s-8-4.6-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6.4-8 11-8 11z"/><path d="m12 6.2-1.6 3.9 3.2 2.1-1.6 3.6"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  hola: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14a4 4 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
  basura: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
  bombilla: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>',
  amuleto: '<circle cx="12" cy="14" r="6"/><circle cx="12" cy="14" r="2.5"/><path d="M12 8V3M9.5 4.5h5"/>',
  tinta: '<path d="M8 3h8M9 3v3.5c-2.5 1-4 3.3-4 6V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6.5c0-2.7-1.5-5-4-6V3"/><path d="M5 14h14"/>',
  bandera: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  deshacer: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  borrador: '<path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l10-10a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L13 21"/><path d="M22 21H7M5 11l9 9"/>',
  reloj: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M10 2h4"/>',
  pausa: '<rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/>',
  jugar: '<path d="M7 4.8v14.4a1 1 0 0 0 1.5.9l11.3-7.2a1 1 0 0 0 0-1.8L8.5 3.9A1 1 0 0 0 7 4.8z"/>',
  amigos: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
  agregar: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M19 8v6M16 11h6"/>',
};
const ico = (n, cls = "") => (ICONOS[n] ? `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONOS[n]}</svg>` : "");
// los avisos se siguen pidiendo con un emoji (más fácil de leer en el código), pero se pintan con un ícono
const EMOJI_ICO = { "⚠️": "alerta", "🎓": "birrete", "📋": "copiar", "⭐": "estrella", "💥": "alerta", "🧠": "chispas", "💯": "dobleok",
  "🪜": "escalera", "🧩": "pieza", "🔒": "candado", "🔑": "llave", "👋": "hola", "🗑️": "basura", "🎁": "regalo", "🧿": "amuleto",
  "💔": "roto", "🖋️": "tinta", "🚩": "bandera", "🔥": "fuego", "🛡️": "escudo", "🎯": "diana" };
const LOGRO_ICO = { primera: "abierto", reto: "diana", completo: "dobleok", perfecto: "chispas", racha3: "fuego", racha7: "calendario",
  racha14: "rayo", racha30: "montana", combo5: "estrella", combo10: "chispas", combo20: "rayo", escalera: "escalera", meta: "pieza",
  tipos: "llave", especialista: "birrete", cien: "pergamino", quinientas: "columnas", madrugador: "amanecer", nocturno: "luna",
  relampago: "rayo", archivista: "caja", repaso: "repaso", gimnasio: "ojo", cruci: "lapiz", cruci_limpio: "pluma" };
// los logros son coleccionables: sprites pixel art de logros.png (tools/logros.py, mismo orden)
const LOGRO_SPR = ["primera", "reto", "completo", "perfecto", "racha3", "racha7", "racha14", "racha30", "combo5", "combo10", "combo20",
  "escalera", "meta", "tipos", "especialista", "cien", "quinientas", "madrugador", "nocturno", "relampago", "archivista", "repaso",
  "gimnasio", "cruci", "cruci_limpio", "sudoku", "sudoku_limpio", "sudoku10"];
const icoLogro = (codigo) => {
  const i = LOGRO_SPR.indexOf(codigo);
  return i < 0 ? ico(LOGRO_ICO[codigo] || "estrella") : `<i class="lg" style="--i:${i}" aria-hidden="true"></i>`;
};

const ICON = {
  izq: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  der: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  sol: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  luna: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  bombilla: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  bandera: '<svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
  reportar: '<svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v4M12 14.5h.01"/></svg>',
  comodin: '<svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/></svg>',
  compartir: '<svg viewBox="0 0 24 24"><path d="M12 15V3M8 7l4-4 4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
};

/* avatares: el emoji guardado en la BD es la clave; se pinta su sprite de avatares.png (tools/avatares.py, mismo orden que AVATARES en main.py) */
const AVATARES = ["🦉", "🦊", "🐙", "🦁", "🐢", "🦄", "🐝", "🐧", "🐼", "🦜", "🐳", "🦔", "🐸", "🦩", "🐌", "🦋", "🌵", "🍄", "🌙", "⭐", "🔥", "🎩", "🧩", "🗝️",
  "🐉", "🔮", "👑", "🧙", "🐺", "🦅", "🪽", "🦑", "🧮", "🎲", "🗿",     // exclusivos: crucigramas, Infinito y sudoku
  "⏳", "🕯️", "🪶", "🔍", "🏮", "☄️", "🍯", "🛖", "🫅", "🃏", "🎓", "🏆", "🏅", "🪧"];   // y los de cada modo (21-nov)
const AV_NOMBRE = ["búho", "zorro", "pulpo", "león", "tortuga", "unicornio", "abeja", "pingüino", "panda", "loro", "ballena", "erizo", "rana", "flamenco", "caracol", "mariposa", "cactus", "hongo", "luna", "estrella", "fuego", "sombrero de copa", "pieza de rompecabezas", "llave",
  "dragón", "bola de cristal", "corona", "mago", "lobo", "fénix", "grifo", "kraken", "ábaco", "cubo", "esfinge",
  "reloj de arena", "vela", "pluma", "lupa", "farol", "cometa", "tarro de miel", "colmena", "abeja reina", "naipe de oro", "birrete", "copa", "medalla", "pizarra"];
function av(e) {
  const i = AVATARES.indexOf(e);
  return i < 0 ? esc(e) : `<i class="spr" style="--i:${i}" role="img" aria-label="${AV_NOMBRE[i]}"></i>`;
}

/* ───────── API ───────── */
async function api(ruta, datos, metodo) {
  const op = { method: metodo || (datos ? "POST" : "GET"), credentials: "same-origin", headers: { "X-Criptico": "1" } };
  if (datos) { op.headers["Content-Type"] = "application/json"; op.body = JSON.stringify(datos); }
  let r;
  try { r = await fetch("/api/" + ruta, op); }
  catch (e) { throw new Error("Sin conexión. Revisa tu internet e inténtalo otra vez."); }
  let j = null;
  try { j = await r.json(); } catch (e) { /* respuesta vacía */ }
  if (!r.ok) {
    let msg = j && j.detail;
    if (Array.isArray(msg)) msg = msg.map((d) => d.msg).join(". ");
    const err = new Error(msg || "Algo salió mal (" + r.status + ")");
    err.status = r.status;
    throw err;
  }
  if (j && "usuario" in j && j.usuario !== undefined) ponerYo(j.usuario);
  if (op.method !== "GET" && !/^(avatares|salir|borrar)/.test(ruta)) revisarAvatares();
  return j;
}

/* Avatares exclusivos recién ganados: tras jugar (cualquier envío al servidor) se pregunta cuáles faltan por anunciar.
   Los crucigramas y el sudoku los muestran en su pantalla de fin y el servidor ya los da por vistos. */
let avsT = null;
function revisarAvatares() {
  clearTimeout(avsT);
  avsT = setTimeout(async () => {
    if (!CR.yo) return;
    try {
      const r = await api("avatares/nuevos");
      r.nuevos.forEach((x) => avisar(`Avatar nuevo: ${x.nombre}. Póntelo desde tu perfil`, av(x.e)));
    } catch (e) { /* nada */ }
  }, 1800);
}

/* ───────── progreso local para quien juega sin cuenta ───────── */
const LOCAL = "criptico:v2";
const local = (() => {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(LOCAL)) || {}; } catch (e) { s = {}; }
  s.p = s.p || {};
  return {
    get: (id) => s.p[id],
    set(id, v) { s.p[id] = Object.assign(s.p[id] || {}, v); try { localStorage.setItem(LOCAL, JSON.stringify(s)); } catch (e) { /* sin almacenamiento */ } },
    pref(k, v) { if (v === undefined) return s[k]; s[k] = v; try { localStorage.setItem(LOCAL, JSON.stringify(s)); } catch (e) { /* nada */ } },
  };
})();
CR.local = local;

/* mezcla el progreso local en una pista pública (solo sin cuenta) */
function conLocal(p) {
  if (CR.yo) return p;
  const l = local.get(p.id);
  if (!l) return p;
  const q = Object.assign({}, p, { ayudas: l.ayudas || 0, fallos: l.fallos || 0 });
  if (l.ayudaDatos) Object.assign(q, l.ayudaDatos);
  if (l.estado && l.estado !== "abierta") Object.assign(q, l.sol || {}, { estado: l.estado });
  return q;
}

/* ───────── usuario y cabecera ───────── */
function ponerYo(u) {
  const antes = CR.yo;
  CR.yo = u || null;
  pintarCuenta();
  // y lo que jugó de Cartamáticas en este dispositivo entra a su ranking
  if (u && (!antes || antes.nombre !== u.nombre) && CR.subirCartas) CR.subirCartas();
  // y los avatares que ganó sin enterarse (los que dependen de su historial, como la racha)
  if (u && (!antes || antes.nombre !== u.nombre)) revisarAvatares();
  if (antes && u && u.nivel && antes.nivel && u.nivel.n > antes.nivel.n) {
    setTimeout(() => avisar(`¡Subiste a ${u.nivel.nombre}!`, "🎓"), 900);
  }
}
CR.doblon = `<svg class="doblon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="6.6"/><path d="M10.2 8.6h1.6a3.4 3.4 0 0 1 0 6.8h-1.6z"/></svg>`;
function pintarCuenta() {
  const el = $("#cuenta");
  const u = CR.yo;
  const temaBtn = `<button class="tema-btn" type="button" id="tema-btn" aria-label="Cambiar tema">${document.documentElement.dataset.theme === "dark" ? ICON.sol : ICON.luna}</button>`;
  if (!u) {
    el.innerHTML = `${temaBtn}<a class="btn sm ghost solo-ancho" href="#/crear">Crear cuenta</a><a class="btn sm pri" href="#/entrar">Entrar</a>`;
    $("#tema-btn").addEventListener("click", cambiarTema);
    return;
  }
  /* una sola cápsula de marcador: racha · combo (solo si está vivo) · puntos (en pantallas anchas) · doblones · avatar.
     El tema, con sesión, vive en Ajustes. */
  const sol = u.solicitudes ? `. ${u.solicitudes} ${u.solicitudes === 1 ? "solicitud" : "solicitudes"} de amistad` : "";
  el.innerHTML = `<div class="marcador">
      <a class="mc racha ${u.racha ? "viva" : ""}" href="#/perfil" title="Racha: días seguidos superando el reto${u.racha_protegida ? " (protegida por un escudo)" : ""}"
        aria-label="Racha de ${u.racha} ${u.racha === 1 ? "día" : "días"}${u.racha_protegida ? ", protegida" : ""}">${ico("fuego")}<b>${u.racha}</b>${u.racha_protegida ? ico("escudo") : ""}</a>
      ${u.combo > 0 ? `<span class="mc combo" title="Combo: pistas seguidas sin ayudas. Multiplica tus puntos" aria-label="Combo por ${u.mult.toFixed(1)}">×${u.mult.toFixed(1)}</span>` : ""}
      <a class="mc pts" href="#/perfil" title="Puntos totales" aria-label="${fmt(u.puntos)} puntos"><b>${fmt(u.puntos)}</b><small>pts</small></a>
      <a class="mc dob" href="#/doblones" title="Tus doblones" aria-label="${fmt(u.doblones || 0)} doblones">${CR.doblon || ""}<b>${fmt(u.doblones || 0)}</b></a>
      <a class="mc-av" href="#/perfil" aria-label="Tu perfil, ${esc(u.nombre)}${sol}">${av(u.avatar)}${u.solicitudes ? `<b class="punto" aria-hidden="true">${u.solicitudes}</b>` : ""}</a>
    </div>`;
}
function cambiarTema() {
  const r = document.documentElement;
  r.dataset.theme = r.dataset.theme === "dark" ? "light" : "dark";
  $('meta[name="theme-color"]').content = r.dataset.theme === "dark" ? "#1c1c1c" : "#f3f3f1";
  try { localStorage.setItem("criptico:tema", r.dataset.theme); } catch (e) { /* nada */ }
  pintarCuenta();
}

/* ───────── avisos, modales y confeti ───────── */
let avisoT;
const cola = [];
function avisar(txt, ic = "") {
  cola.push([txt, ic]);
  if (cola.length === 1) siguienteAviso();
}
function siguienteAviso() {
  if (!cola.length) return;
  const [txt, ic] = cola[0];
  const el = $("#aviso");
  const svg = ic && (ic.startsWith("<svg") || ic.startsWith("<i") ? ic : ico(EMOJI_ICO[ic]));
  el.innerHTML = (svg ? `<span class="ic">${svg}</span>` : "") + `<span>${esc(txt)}</span>`;
  el.classList.remove("largo");
  // ¿el texto ocupa más de una línea? (se cuentan las líneas reales del texto, no la altura de la caja)
  const r = document.createRange();
  r.selectNodeContents($(":scope > span:last-child", el));
  if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) el.classList.add("largo");
  el.classList.add("on");
  clearTimeout(avisoT);
  avisoT = setTimeout(() => { el.classList.remove("on"); setTimeout(() => { cola.shift(); siguienteAviso(); }, 450); }, 2600);
}
function logros(lista) {
  (lista || []).forEach((l) => avisar(`Logro: ${l.nombre}`, icoLogro(l.codigo)));
}

// lo último que se tocó: de ahí nace la ventana que se abra enseguida (y ahí vuelve al cerrarse)
let toque = null;
document.addEventListener("pointerdown", (e) => { toque = { el: e.target.closest("button, a, [role=button], label, .card"), t: Date.now() }; }, true);
document.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") toque = { el: document.activeElement, t: Date.now() }; }, true);
const origenReciente = () => (toque && toque.el && toque.el !== document.body && Date.now() - toque.t < 1200 ? toque.el : null);

let modalN = 0;
function modal(html, { alCerrar, clase = "", origen } = {}) {
  const capa = $("#capa");
  const v = h(`<div class="velo"><div class="modal ${clase}" role="dialog" aria-modal="true">
      <button class="redondo cerrar" type="button" aria-label="Cerrar">${ICON.x}</button>${html}</div></div>`);
  const previo = document.activeElement;
  if (origen === undefined) origen = origenReciente();
  const caja = $(".modal", v);
  const titulo = () => { const t = $("h2", caja); if (t) { t.id = t.id || "modal-t" + ++modalN; caja.setAttribute("aria-labelledby", t.id); } };
  titulo(); new MutationObserver(titulo).observe(caja, { childList: true, subtree: true });
  let cerrado = false;
  // sale animado (CR.anim.modalSale) y se quita del DOM al terminar; mientras sale ya no recibe toques
  const salir = () => {
    v.classList.add("sale"); document.removeEventListener("keydown", tecla); document.documentElement.classList.remove("con-modal");
    if (CR.anim) CR.anim.modalSale(v, caja, () => v.remove(), origen); else v.remove();
  };
  const cerrar = () => {
    if (cerrado) return; cerrado = true;
    salir();
    alCerrar && alCerrar(); previo && previo.focus && previo.focus({ preventScroll: true });
  };
  // cerrar sin avisar a alCerrar (p. ej. tras iniciar sesión, que navega por su cuenta)
  const quitar = () => { if (cerrado) return; cerrado = true; salir(); };
  const tecla = (e) => {
    if (e.key === "Escape") return cerrar();
    if (e.key !== "Tab") return;
    const f = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', caja).filter((x) => !x.disabled && x.offsetParent);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  };
  document.documentElement.classList.add("con-modal");
  v.addEventListener("pointerdown", (e) => e.target === v && cerrar());
  $(".cerrar", v).addEventListener("click", cerrar);
  document.addEventListener("keydown", tecla);
  capa.append(v);
  if (CR.anim) CR.anim.modalEntra(v, caja, origen);
  setTimeout(() => ($("input, .btn", v) || $(".cerrar", v)).focus(), 60);
  // si otro código quita el velo directamente, se limpia igual
  new MutationObserver((_, o) => { if (!v.isConnected) { o.disconnect(); document.removeEventListener("keydown", tecla); document.documentElement.classList.remove("con-modal"); } }).observe(capa, { childList: true });
  return { el: v, cerrar, quitar };
}

/* ───────── sellos de goma ─────────
   rectangulares (estado de una pista) o matasellos circulares (reto superado, ex libris).
   La textura de tinta la pone el filtro #tinta definido en index.html. */
let selloN = 0;
function sello(texto, { color = "rojo", sub = "", circ = false, nuevo = false, giro } = {}) {
  const g = giro !== undefined ? giro : Math.round(Math.random() * 10 - 5);
  const cls = `sello ${circ ? "circ" : "rect"} ${color}${nuevo && !reduce ? " nuevo" : ""}`;
  const etiqueta = esc(texto + (sub ? ", " + sub : ""));
  if (circ) {
    const id = "arco" + ++selloN;
    return `<span class="${cls}" style="--giro:${g}deg" role="img" aria-label="${etiqueta}"><svg viewBox="0 0 120 120" aria-hidden="true">
      <g filter="url(#tinta)">
        <circle cx="60" cy="60" r="55" fill="none" stroke="currentColor" stroke-width="3.2"/>
        <circle cx="60" cy="60" r="47.5" fill="none" stroke="currentColor" stroke-width="1.3"/>
        <path id="${id}" d="M20 62a40 40 0 1 1 80 0" fill="none"/>
        <text class="arco" fill="currentColor"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${esc(texto)}</textPath></text>
        <path d="M22 66h76M22 88h76" stroke="currentColor" stroke-width="1.3"/>
        <text class="centro" x="60" y="81.5" text-anchor="middle" fill="currentColor" textLength="${sub.length > 9 ? 70 : sub.length * 7.4}" lengthAdjust="spacingAndGlyphs">${esc(sub)}</text>
        <path d="M30 100l4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-3" fill="none" stroke="currentColor" stroke-width="1.1"/>
      </g></svg></span>`;
  }
  return `<span class="${cls}" style="--giro:${g}deg" role="img" aria-label="${etiqueta}"><span>${esc(texto)}</span>${sub ? `<small>${esc(sub)}</small>` : ""}</span>`;
}
/* fecha para sellos: «15 NOV 2026» */
function fechaSello(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"][m - 1]} ${y}`;
}

function confeti() {
  if (reduce) return;
  const c = h('<div class="confeti" aria-hidden="true"></div>');
  const colores = ["#abf600", "#f2fed1", "#15161c", "#5fd6f5", "#ffc44d"];
  for (let i = 0; i < 90; i++) {
    const p = document.createElement("i");
    p.style.left = Math.random() * 100 + "vw";
    p.style.background = colores[i % colores.length];
    p.style.setProperty("--dx", (Math.random() * 200 - 100).toFixed(0) + "px");
    p.style.setProperty("--rot", (Math.random() * 900 - 450).toFixed(0) + "deg");
    p.style.animationDuration = (1.8 + Math.random() * 1.6).toFixed(2) + "s";
    p.style.animationDelay = (Math.random() * .4).toFixed(2) + "s";
    c.append(p);
  }
  document.body.append(c);
  setTimeout(() => c.remove(), 4200);
}

async function compartir(texto) {
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ text: texto }); return; }
    await navigator.clipboard.writeText(texto);
    avisar("Copiado: pégalo donde quieras", "📋");
  } catch (e) { /* cancelado */ }
}

/* ───────── router ───────── */
function ruta() {
  const partes = (location.hash.replace(/^#\/?/, "") || "").split("/").filter(Boolean);
  const dec = (x) => { try { return decodeURIComponent(x); } catch (e) { return x; } };
  return { vista: partes[0] || "hoy", args: partes.slice(1).map(dec) };
}
let renderando = 0;
async function navegar() {
  const { vista, args } = ruta();
  // hay una versión nueva publicada (arranque.js): se recarga al cambiar de pantalla, que es cuando nada se pierde
  if (CR.recargar && vista !== "entrar" && vista !== "crear") { location.reload(); return; }
  if (vista === "entrar" || vista === "crear") {
    CR.abrirEntrar(vista);
    if ($("#app").children.length && !$("#app .esqueleto")) return;   // ya hay una vista detrás (y la barra sigue marcándola)
  }
  // la pantalla que queda detrás de «Entrar»: al cerrarlo se vuelve a ella sin recargar nada
  CR.rutaVista = vista === "entrar" || vista === "crear" ? "#/" : location.hash || "#/";
  const fn = CR.vistas[vista] || CR.vistas.hoy;
  const nav = vista === "jugador" ? "ranking" : ["dia", "archivo", "semana", "infinito", "crucigramas", "crucigrama", "sudoku", "panal", "enviar", "cartamaticas", "quinta", "doblones"].includes(vista) ? "modos"
    : ["entrenar", "aprender", "repaso", "gimnasio", "admin", "propuestas"].includes(vista) ? "perfil" : vista;
  $$("[data-r]").forEach((a) => { if (a.dataset.r !== nav) a.removeAttribute("aria-current"); else a.setAttribute("aria-current", "page"); });
  const app = $("#app");
  document.body.classList.remove("juego", "foco");     // modos de pantalla completa de crucigrama e Infinito
  const id = ++renderando;
  // el cuadro de «cargando» solo aparece si de verdad tarda (si no, parpadea)
  const esperaT = setTimeout(() => { if (id === renderando) app.innerHTML = '<div class="esqueleto" aria-hidden="true"></div>'; }, 220);
  try {
    const el = await fn(...args);
    clearTimeout(esperaT);
    if (id !== renderando) return;
    const poner = () => { app.replaceChildren(el); window.scrollTo({ top: 0, behavior: "instant" }); };
    // transición nativa entre pantallas donde el navegador la tiene (Safari 18, Chrome)
    // si la transición se aborta (p. ej. cambia el tamaño de la pantalla), la vista se pone igual
    let puesta = false;
    const unaVez = () => { if (!puesta) { puesta = true; poner(); } };
    // con una ventana abierta o cerrándose no: la captura de la pantalla la congelaría a medio camino
    if (document.startViewTransition && !reduce && app.children.length && !$(".velo")) {
      try {
        const t = document.startViewTransition(unaVez);
        t.updateCallbackDone.catch(unaVez); t.ready.catch(() => {}); t.finished.catch(() => {});
        setTimeout(unaVez, 500);
      } catch (e) { unaVez(); }
    } else unaVez();
  } catch (e) {
    clearTimeout(esperaT);
    if (id !== renderando) return;
    if (e.status === 401) {
      app.replaceChildren(h(`<section class="card pad vacio"><h2 class="h2">Entra para ver esto</h2>
        <p>Con tu cuenta guardas el progreso, sumas puntos y apareces en el ranking.</p>
        <p class="fila" style="justify-content:center"><a class="btn pri" href="#/entrar">Entrar</a><a class="btn" href="#/crear">Crear cuenta</a></p></section>`));
    } else {
      app.replaceChildren(h(`<section class="card pad vacio"><h2 class="h2">Uy</h2><p>${esc(e.message)}</p>
        <p><a class="btn" href="#/">Volver a hoy</a></p></section>`));
    }
  }
}
CR.navegar = navegar;
CR.pintarCuenta = pintarCuenta;
CR.cambiarTema = cambiarTema;
CR.util = { $, $$, esc, av, ico, icoLogro, norm, fmt, h, api, avisar, logros, modal, confeti, compartir, fechaLarga, ICON, conLocal, reduce, sello, fechaSello };
