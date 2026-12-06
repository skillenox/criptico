/* críptico · Cartamáticas: la mesa. Dibuja la partida del motor (cartamaticas-motor.js) y anima cada jugada con GSAP.
   La partida se guarda en este dispositivo (criptico:cartas) después de cada acción. */
"use strict";
(() => {
const { $, $$, esc, h, avisar, modal, confeti } = CR.util;
const V = CR.vistas;
const A = CR.anim;
const GUARDA = "criptico:cartas", REGISTRO = "criptico:cartas-registro", VEL = "criptico:cartas-vel";
const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches || !window.gsap;
const ancha = () => matchMedia("(pointer: fine) and (min-width: 761px)").matches;

const ls = {
  leer(k, def) { try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
  poner(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } },
};
const registro = () => Object.assign({ tiza: 1, victorias: {}, mejorAnte: 0, mejorMano: 0, partidas: 0, retos: {} }, ls.leer(REGISTRO, {}));

/* ───────── ranking ─────────
   El avance de cada partida va al servidor (solo con cuenta): al ganar cada ronda y al terminar. El servidor guarda
   el máximo de cada partida; si un envío falla no pasa nada, el siguiente lo pone al día. */
function subirPartida(p, gano = false) {
  if (!CR.yo || !p || p.semilla == null) return;
  const mejor = p.stats && isFinite(p.stats.mejor) ? p.stats.mejor : 1e300;
  CR.util.api("cartas/partida", { id: "s" + p.semilla, ante: Math.min(200, p.ante), ciega: p.ciega, pozo: p.pozo, reto: p.reto,
    mejor: Math.max(0, mejor), gano: !!(gano || p.sinFin) }).catch(() => {});
}
// lo que ya se jugó antes de que existiera el ranking (o sin cuenta): el récord del registro y la partida a medias, una vez por cuenta
CR.subirCartas = function () {
  if (!CR.yo) return;
  const clave = "criptico:cartas-subido:" + CR.yo.nombre;
  const reg = registro();
  if (!ls.leer(clave, 0) && reg.mejorAnte > 0) {
    const tizas = Object.keys(reg.victorias).map(Number);
    CR.util.api("cartas/partida", { id: "registro", ante: Math.min(200, reg.mejorAnte), ciega: 0, pozo: tizas.length ? Math.max(...tizas) : 1,
      reto: null, mejor: isFinite(reg.mejorMano) ? reg.mejorMano : 1e300, gano: tizas.length > 0 })
      .then(() => ls.poner(clave, 1)).catch(() => {});
  }
  const p = ls.leer(GUARDA, null);
  if (p && p.v === 1) subirPartida(p);
};

/* ───────── piezas de dibujo ───────── */
const PALO_SVG = {
  C: '<path d="M12 21.2s-7.6-4.7-9.7-9.5C.8 8.1 2.9 4.3 6.7 4.3c2.2 0 3.9 1.3 5.3 3.3 1.4-2 3.1-3.3 5.3-3.3 3.8 0 5.9 3.8 4.4 7.4-2.1 4.8-9.7 9.5-9.7 9.5z"/>',
  D: '<path d="M12 2 20.2 12 12 22 3.8 12z"/>',
  P: '<path d="M12 2.2S3.3 8.9 3.3 13.7c0 2.7 2.1 4.6 4.5 4.6 1.4 0 2.6-.6 3.3-1.6-.2 2-1 3.5-2.3 4.6h6.4c-1.3-1.1-2.1-2.6-2.3-4.6.7 1 1.9 1.6 3.3 1.6 2.4 0 4.5-1.9 4.5-4.6C20.7 8.9 12 2.2 12 2.2z"/>',
  T: '<path d="M12 2.6a4.1 4.1 0 0 0-3.9 5.3 4.1 4.1 0 1 0 2.6 7.4c-.3 2.4-1.2 4.3-2.6 5.4h7.8c-1.4-1.1-2.3-3-2.6-5.4a4.1 4.1 0 1 0 2.6-7.4A4.1 4.1 0 0 0 12 2.6z"/>',
};
const palo = (p, cls = "") => `<svg class="cm-palo ${cls}" viewBox="0 0 24 24" aria-hidden="true">${PALO_SVG[p]}</svg>`;
const SIMBOLO = { "♠": "P", "♥": "C", "♦": "D", "♣": "T" };
// texto de las descripciones: {f:…} fichas, {m:…} mult, {x:…} ×mult, {d:…} dinero, {k:…} clave; los palos se dibujan
function texto(s) {
  return esc(s).replace(/\{([fmxdk]):([^}]*)\}/g, (_, t, v) => `<b class="cm-t ${t}">${v}</b>`)
    .replace(/[♠♥♦♣]/g, (x) => `<span class="cm-palo-t ${CM.rojo(SIMBOLO[x]) ? "rojo" : ""}">${palo(SIMBOLO[x])}</span>`);
}
const sprite = (k, cls = "") => { const i = CM.SPR.indexOf(k); return `<i class="cm-spr ${cls}" style="--c:${i % 16};--f:${Math.floor(i / 16)}" aria-hidden="true"></i>`; };
const RAREZA = ["", "Común", "Poco común", "Rara"];
function num(n) {
  if (!isFinite(n)) return "∞";
  if (Math.abs(n) >= 1e11) return n.toExponential(2).replace(".", ",").replace("e+", "e");
  if (Number.isInteger(n)) return n.toLocaleString("es-CO");
  return (+n.toFixed(n < 10 ? 2 : 1)).toLocaleString("es-CO");
}
const nombreCarta = (c) => `${{ 11: "J", 12: "Q", 13: "K", 14: "As" }[c.r] || c.r} de ${CM.PALO_N[c.p]}`;

function caraHtml(c) {
  const fig = c.r >= 11 && c.r <= 13;
  return `<span class="cm-cara">
    <span class="cm-esq"><b>${CM.rango(c.r)}</b>${palo(c.p)}</span>
    <span class="cm-centro ${fig ? "fig" : ""}">${fig ? `<b>${CM.rango(c.r)}</b>` : ""}${palo(c.p)}</span>
    ${c.x ? `<span class="cm-extra">+${c.x}</span>` : ""}</span>`;
}
const cartaHtml = (c) => caraHtml(c) + `<span class="cm-dorso" aria-hidden="true"><b>?</b></span>`;
function consHtml(o) {
  if (o.tipo === "teo") return `<span class="cm-glifo">${esc(CM.TEOREMAS[o.id].g)}</span><span class="cm-mini">${esc(CM.MANOS[o.id].n)}</span>`;
  const d = CM.OPERACIONES[o.id];
  return `<span class="cm-glifo ${d.palo ? "palo" : ""}">${d.palo ? palo(d.palo) : esc(d.g)}</span><span class="cm-mini">${esc(d.n)}</span>`;
}
function itemHtml(o, p) {
  if (o.tipo === "com") {
    const d = CM.COMODINES[o.id];
    return `<span class="cm-item com r${d.r}${o.eterno ? " eterno" : ""}${o.perecido ? " perecido" : ""}">${sprite(o.id)}
      ${o.eterno ? '<span class="cm-marca" title="Eterno">∞</span>' : o.renta ? '<span class="cm-marca" title="Alquiler">$</span>' : o.perece != null ? `<span class="cm-marca" title="Perecedero">${o.perecido ? "×" : o.perece}</span>` : ""}
      ${p && CM.apagado(p, o) ? '<span class="cm-apagado" aria-hidden="true"></span>' : ""}</span>`;
  }
  if (o.tipo === "sobre") return `<span class="cm-item sobre ${o.id}${o.grande ? " grande" : ""}">${sprite(o.id)}<span class="cm-mini">${o.grande ? "Grande" : "Sobre"}</span></span>`;
  if (o.tipo === "mejora") return `<span class="cm-item mejora">${sprite(o.id)}</span>`;
  return `<span class="cm-item cons ${o.tipo}">${consHtml(o)}</span>`;
}
function nombreItem(o) {
  if (o.tipo === "com") return CM.COMODINES[o.id].n;
  if (o.tipo === "teo") return CM.TEOREMAS[o.id].n;
  if (o.tipo === "op") return CM.OPERACIONES[o.id].n;
  if (o.tipo === "sobre") return CM.SOBRES[o.id].n + (o.grande ? " grande" : "");
  if (o.tipo === "mejora") return CM.MEJORAS[o.id].n;
  return "";
}
function descItem(o, p) {
  if (o.tipo === "com") {
    const d = CM.COMODINES[o.id];
    const inf = d.info && p ? d.info(o, p) : null;
    const s = texto(d.d) + (inf ? `<br><span class="cm-info">${texto(inf)}</span>` : "");
    const notas = [];
    if (o.eterno) notas.push("Eterno: no se puede vender ni destruir.");
    if (o.perece != null) notas.push(o.perecido ? "Perecido: ya no funciona." : `Perecedero: se apaga en ${o.perece} ${o.perece === 1 ? "ronda" : "rondas"}.`);
    if (o.renta) notas.push("Alquiler: cobra $3 al final de cada ronda.");
    return s + (notas.length ? `<span class="cm-notas">${notas.map(esc).join(" ")}</span>` : "");
  }
  if (o.tipo === "teo") {
    const m = CM.MANOS[o.id];
    const n = p ? p.niveles[o.id].n : 1;
    return texto(`Sube de nivel {k:${m.n}}: {f:+${m.df} Fichas} y {m:+${m.dm} Mult}`) + (p ? `<br><span class="cm-info">Ahora nivel ${n}</span>` : "");
  }
  if (o.tipo === "op") return texto(CM.OPERACIONES[o.id].d);
  if (o.tipo === "sobre") { const s = CM.SOBRES[o.id]; const n = o.grande ? s.grande : s.opciones; return texto(`Elige {k:1} de {k:${n}} ${s.tipo === "com" ? "comodines" : s.tipo === "op" ? "Operaciones (se usan al momento)" : "Teoremas (se usan al momento)"}`); }
  if (o.tipo === "mejora") return texto(CM.MEJORAS[o.id].d);
  return "";
}
const TIPO_N = { com: "Comodín", op: "Operación", teo: "Teorema", sobre: "Sobre", mejora: "Mejora" };

/* ───────── sonido: notas que suben con cada suma, como una escala ───────── */
const ESCALA = [0, 2, 4, 7, 9];
const notaDe = (k) => 392 * Math.pow(2, (ESCALA[k % 5] + 12 * Math.floor(k / 5)) / 12);
const SND = {
  paso(k, tipo) { const s = CR.sonido; if (!s || !s.nota) return; s.nota(Math.min(notaDe(k), 2400) * (tipo === "x" ? 1.5 : 1), tipo === "x" ? 0.2 : 0.14, 0.45); },
  carta() { CR.sonido && CR.sonido.tecla && CR.sonido.tecla(); },
  dinero() { const s = CR.sonido; if (s && s.nota) { s.nota(1318, 0.12, 0.3); s.nota(1760, 0.12, 0.4, 0.07); } },
  gana() { CR.sonido && CR.sonido.acierto && CR.sonido.acierto(); },
  mal() { CR.sonido && CR.sonido.error && CR.sonido.error(); },
};

/* ───────── tutorial: cómo se ve cada mano, para quien nunca ha jugado póker ───────── */
const TUTO = "criptico:cartas-tuto";
const cartas = (s) => s.split(" ").map((t) => ({ r: { J: 11, Q: 12, K: 13, A: 14 }[t.slice(0, -1)] || +t.slice(0, -1), p: t.slice(-1) }));
const EJEMPLOS = [
  ["alta", "AP 9C 7T 4D 2P", "Cuando tus cartas no forman nada. Solo puntúa la más alta."],
  ["par", "KC KT 8D 5P 3C", "Dos cartas con el mismo número o la misma figura."],
  ["dpar", "QP QD 7C 7T 2D", "Dos parejas distintas en la misma jugada."],
  ["trio", "9P 9C 9D KT 4P", "Tres cartas con el mismo número o la misma figura."],
  ["esc", "5D 6T 7C 8P 9D", "Cinco números seguidos, de cualquier palo. El As puede ir al principio (A 2 3 4 5) o al final (10 J Q K A)."],
  ["color", "2C 6C 9C JC KC", "Cinco cartas del mismo palo, sin importar el orden."],
  ["full", "8T 8D 8P 3C 3T", "Un trío y una pareja a la vez."],
  ["poker", "JP JC JD JT 5D", "Cuatro cartas con el mismo número o la misma figura."],
  ["escol", "6P 7P 8P 9P 10P", "Una escalera con las cinco cartas del mismo palo. La más difícil de conseguir."],
];
const miniCarta = (c, cls = "") => `<span class="cm-carta cm-tuto-c ${CM.rojo(c.p) ? "rojo" : ""} ${cls}">${caraHtml(c)}</span>`;
// alTerminar: lo que sigue al tocar «A jugar» o «Ya sé jugar» (empezar la partida); cerrar con la X solo cierra
function tutorial(alTerminar) {
  ls.poner(TUTO, 1);
  const pasos = [
    { t: "Las cartas", html: `<p>Hay 52 cartas: 13 de cada uno de los cuatro palos.</p>
      <div class="cm-tuto-palos">${["P", "C", "T", "D"].map((x) => `<span class="${CM.rojo(x) ? "rojo" : ""}">${palo(x)}<small>${CM.PALO_N[x]}</small></span>`).join("")}</div>
      <p>De menor a mayor van así:</p>
      <div class="cm-tuto-rangos">${[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((r) => `<b>${CM.rango(r)}</b>`).join("")}</div>
      <p class="tiny">J, Q y K son las figuras. En cada jugada eliges hasta 5 cartas y el juego reconoce solo la mejor mano que formen.</p>` },
    ...EJEMPLOS.map(([t, s, d], i) => {
      const cs = cartas(s), ev = CM.evaluar(cs), si = new Set(ev.puntuan);
      const m = CM.MANOS[t];
      return { t: m.n, n: i + 1, html: `<div class="cm-tuto-mano">${cs.map((c) => miniCarta(c, si.has(c) ? "si" : "no")).join("")}</div>
        <p>${esc(d)}</p>
        <p class="tiny cm-tuto-base"><span>Vale de base <span class="cm-fm"><b class="cm-t f">${m.f}</b>×<b class="cm-t m">${m.m}</b></span></span>${si.size < cs.length ? "<span>Las cartas apagadas no suman fichas.</span>" : ""}</p>` };
    }),
    { t: "Mientras más rara, más vale", html: `<div class="cm-tabla-manos">${EJEMPLOS.slice().reverse().map(([t]) => `<span>${esc(CM.MANOS[t].n)}</span><span class="cm-fm"><b class="cm-t f">${CM.MANOS[t].f}</b>×<b class="cm-t m">${CM.MANOS[t].m}</b></span>`).join("")}</div>
      <p class="tiny" style="margin-top:12px">No hace falta jugar 5 cartas: una pareja se juega con 2. Si tu mano es mala, descarta para robar otras. Hay tres manos secretas más que solo salen con trucos.</p>` },
  ];
  let i = 0;
  const total = EJEMPLOS.length;
  const m = modal(`<div class="cm-tuto">
      <p class="cm-tuto-paso tiny" aria-live="polite"></p>
      <h2 class="h2 cm-tuto-t"></h2>
      <div class="cm-tuto-cuerpo"></div>
      <div class="cm-tuto-puntos" aria-hidden="true">${pasos.map(() => "<i></i>").join("")}</div>
      <div class="fila cm-tuto-pie"><button class="btn ghost" type="button" data-t="atras"></button><button class="btn pri" type="button" data-t="sig"></button></div>
    </div>`, { clase: "modal-cm" });
  const el = m.el;
  const pintar = (dir, primera) => {
    const s = pasos[i];
    $(".cm-tuto-paso", el).textContent = s.n ? `Mano ${s.n} de ${total}` : i === 0 ? "Antes de empezar" : "Resumen";
    $(".cm-tuto-t", el).textContent = s.t;
    const cuerpo = $(".cm-tuto-cuerpo", el);
    // al pasar de paso, el alto de la ventana viaja de uno a otro (la primera vez la ventana ya está naciendo)
    if (primera) cuerpo.innerHTML = s.html; else A.alto($(".modal", el), () => { cuerpo.innerHTML = s.html; });
    $$(".cm-tuto-puntos i", el).forEach((x, k) => x.classList.toggle("on", k <= i));
    const atras = $("[data-t=atras]", el), sig = $("[data-t=sig]", el);
    atras.textContent = i === 0 ? "Ya sé jugar" : "Atrás";
    sig.textContent = i === pasos.length - 1 ? (alTerminar ? "A jugar" : "Entendido") : "Siguiente";
    if (quieto() || !dir) return;
    gsap.fromTo([$(".cm-tuto-t", el), cuerpo], { x: 18 * dir, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.32, stagger: 0.04, ease: "cr" });
    const cs = $$(".cm-tuto-c", cuerpo);
    if (cs.length) {
      gsap.fromTo(cs, { y: 26, autoAlpha: 0, rotation: (k) => (k - 2) * 4 }, { y: 0, autoAlpha: 1, rotation: 0, duration: 0.45, stagger: 0.06, ease: "cr" });
      gsap.to($$(".cm-tuto-c.si", cuerpo), { y: -8, duration: 0.3, delay: 0.55, stagger: 0.05, ease: "cr", onStart: () => SND.carta() });
    }
  };
  const ir = (d) => {
    if (i + d < 0) return;
    if (i + d >= pasos.length) { m.quitar(); if (alTerminar) alTerminar(); return; }
    i += d; pintar(d);
  };
  $("[data-t=sig]", el).addEventListener("click", () => ir(1));
  $("[data-t=atras]", el).addEventListener("click", () => { if (i === 0) { m.quitar(); if (alTerminar) alTerminar(); } else ir(-1); });
  el.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") ir(1); else if (e.key === "ArrowLeft" && i > 0) ir(-1); });
  pintar(1, true);
}

/* ═══════════ la vista ═══════════ */
V.cartamaticas = async () => {
  CR.subirCartas();
  const raiz = h(`<div class="cm"></div>`);
  let p = ls.leer(GUARDA, null);
  if (p && (p.v !== 1 || p.estado === "fin")) p = null;
  let vel = ls.leer(VEL, 1);
  let sel = [];             // cartas elegidas de la mano (ids)
  let ocupado = false;      // hay una animación en curso
  let app = null, capa = null, ficha = null, fichaAncla = null;
  const cartasEl = new Map();
  const guardar = () => ls.poner(GUARDA, p && p.estado !== "fin" ? p : null);
  const espera = (s) => new Promise((r) => setTimeout(r, quieto() ? Math.min(60, s * 1000) : (s * 1000) / vel));
  const tw = (el, vars) => new Promise((r) => { if (quieto() || !el) { if (el) gsap.set(el, Object.assign({}, vars, { duration: 0 })); return r(); } gsap.to(el, Object.assign({ onComplete: r }, vars, { duration: (vars.duration || 0.4) / vel })); });

  /* ═══════════ portada ═══════════ */
  function portada() {
    document.body.classList.remove("foco");
    cartasEl.clear();
    const reg = registro();
    const tizaMax = Math.min(8, reg.tiza);
    raiz.replaceChildren(h(`<div class="cm-portada">
      <section class="hero"><div>${sprite("modo", "cm-hero-spr")}<h1 class="titulo">Carta<em>máticas</em></h1>
        <p class="sub">Juega manos de póker, multiplica tus puntos y arma la combinación de comodines más absurda que puedas. Ocho antes y, en cada uno, un ejercicio, un problema y un examen con reglas propias.</p>
        <button class="btn ghost cm-btn-tuto" type="button" data-a="tuto">¿Nunca has jugado póker? Mira las manos</button></div></section>
      ${p ? `<section class="card pad cm-seguir"><div><h2 class="h3">Tienes una partida a medias</h2>
        <p class="tiny">Ante ${p.ante} · ${["ejercicio", "problema", "examen"][p.ciega]} · ${CM.POZOS[p.pozo - 1].n}${p.reto ? " · reto «" + esc(CM.RETOS.find((r) => r.id === p.reto).n) + "»" : ""} · $${p.dinero}</p></div>
        <div class="fila"><button class="btn pri" type="button" data-a="seguir">Continuar</button><button class="btn ghost" type="button" data-a="abandonar">Abandonarla</button></div></section>` : ""}
      <section class="card pad">
        <h2 class="h2">Nueva partida</h2>
        <p class="tiny cm-nota">Elige la tiza: cada una suma un handicap a las anteriores. Gana con una para desbloquear la siguiente.</p>
        <div class="cm-tizas" role="radiogroup" aria-label="Dificultad">
          ${CM.POZOS.map((z, i) => `<button type="button" class="cm-tiza t${i + 1}" role="radio" aria-checked="${i + 1 === tizaMax}" data-tiza="${i + 1}" ${i + 1 > tizaMax ? "disabled" : ""}>
            <span class="cm-tiza-color" aria-hidden="true"></span><span><b>${esc(z.n)}</b><small>${i + 1 > tizaMax ? "Gana con la anterior para jugarla" : texto(z.d)}</small></span>
            ${reg.victorias[i + 1] ? `<span class="chip teal">Ganada</span>` : ""}</button>`).join("")}
        </div>
        <div class="fila" style="margin-top:16px"><button class="btn pri" type="button" data-a="empezar">Empezar${p ? " otra" : ""} con <b>${esc(CM.POZOS[tizaMax - 1].n)}</b></button>
          ${reg.partidas ? `<span class="tiny">Tu mejor ante: <b>${reg.mejorAnte}</b> · Mejor mano: <b>${num(reg.mejorMano)}</b></span>` : ""}</div>
      </section>
      <section class="card pad">
        <h2 class="h2">Retos</h2>
        <p class="tiny cm-nota">Partidas con reglas raras, siempre con tiza blanca.</p>
        <div class="cm-retos">${CM.RETOS.map((r) => `<button type="button" class="cm-reto" data-reto="${r.id}"><b>${esc(r.n)}${reg.retos[r.id] ? ' <span class="chip teal">Superado</span>' : ""}</b><span>${esc(r.d)}</span></button>`).join("")}</div>
      </section>
      <section class="card pad cm-reglas">
        <h2 class="h2">Cómo se juega</h2>
        <ul class="inf-lista">
          <li><span><b>Llega a la meta.</b> Cada ejercicio, problema o examen te pide un puntaje. Tienes 4 manos y 3 descartes: elige hasta 5 cartas y juégalas, o descártalas para robar otras.</span></li>
          <li><span><b>Fichas × Mult.</b> La mano te da fichas y multiplicador de base. Cada carta que puntúa suma su valor en fichas (el As vale 11 y las figuras 10). Al final se multiplican.</span></li>
          <li><span><b>Palabras que verás.</b> Una carta <b>puntúa</b> cuando forma parte de la mano que jugaste. Las <b>figuras</b> son J, Q y K. Las cartas que <b>siguen en tu mano</b> son las que no jugaste. Una <b>ronda</b> es cada ejercicio, problema o examen. <b>+Mult</b> suma al multiplicador y <b>×Mult</b> lo multiplica.</span></li>
          <li><span><b>Comodines.</b> Suman fichas, suman Mult o lo multiplican. Actúan de izquierda a derecha, así que pon los que suman a la izquierda y los ×Mult a la derecha. Tócalos para leerlos, moverlos o venderlos.</span></li>
          <li><span><b>Operaciones y Teoremas.</b> Se usan una vez. Las Operaciones cambian tus cartas; cada Teorema sube de nivel una mano.</span></li>
          <li><span><b>Dinero.</b> Ganas por cada ronda superada, $1 por mano que te sobre y $1 de interés por cada $5 que guardes (hasta $5).</span></li>
          <li><span><b>Exámenes.</b> La tercera ronda de cada ante es un examen con una regla que te complica la vida. Lo ves venir antes de empezar el ante.</span></li>
        </ul>
        <div class="cm-tabla-manos">${CM.ORDEN.slice().reverse().filter((t) => !CM.MANOS[t].secreta).map((t) => `<span>${esc(CM.MANOS[t].n)}</span><span class="cm-fm"><b class="cm-t f">${CM.MANOS[t].f}</b>×<b class="cm-t m">${CM.MANOS[t].m}</b></span>`).join("")}</div>
        <p class="tiny" style="margin-top:12px">Es una versión alfa: la partida se guarda en este dispositivo. Si algo se siente injusto o se rompe, cuéntanos con el botón del buzón.</p>
      </section>
    </div>`));
    let tiza = tizaMax;
    $$(".cm-tiza", raiz).forEach((b) => b.addEventListener("click", () => {
      tiza = +b.dataset.tiza;
      $$(".cm-tiza", raiz).forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      // el botón de empezar queda debajo de la lista: se acerca para que se vea (sin quedar tapado por la barra de abajo)
      const em = $("[data-a=empezar]", raiz);
      $("b", em).textContent = CM.POZOS[tiza - 1].n;
      const abajo = em.getBoundingClientRect().bottom - (innerHeight - 110);
      if (abajo > 0) window.scrollBy({ top: abajo, behavior: quieto() ? "auto" : "smooth" });
    }));
    // la primera vez, antes de la primera mano, se enseñan las manos de póker
    const conTuto = (fn) => (ls.leer(TUTO, 0) ? fn() : tutorial(fn));
    $("[data-a=empezar]", raiz).addEventListener("click", () => confirmarNueva(() => conTuto(() => empezar({ pozo: tiza }))));
    $$(".cm-reto", raiz).forEach((b) => b.addEventListener("click", () => confirmarNueva(() => conTuto(() => empezar({ reto: b.dataset.reto })))));
    $("[data-a=tuto]", raiz).addEventListener("click", () => tutorial());
    const seguir = $("[data-a=seguir]", raiz);
    if (seguir) seguir.addEventListener("click", jugarPartida);
    const ab = $("[data-a=abandonar]", raiz);
    if (ab) ab.addEventListener("click", () => confirmarNueva(() => { terminar(false); p = null; portada(); }, "¿Abandonar la partida?"));
    A.entrar($$(".card, .hero", raiz), 0.06);
  }
  function confirmarNueva(fn, titulo = "¿Empezar de nuevo?") {
    if (!p) return fn();
    const m = modal(`<h2 class="h2">${titulo}</h2><p class="muted">La partida que tienes a medias se pierde.</p>
      <div class="fila"><button class="btn pri" type="button" data-a="si">Sí, adelante</button><button class="btn ghost" type="button" data-a="no">Mejor no</button></div>`);
    $("[data-a=si]", m.el).addEventListener("click", () => { m.quitar(); fn(); });
    $("[data-a=no]", m.el).addEventListener("click", () => m.cerrar());
  }
  function empezar(op) {
    p = CM.nueva(op);
    const reg = registro(); reg.partidas += 1; ls.poner(REGISTRO, reg);
    guardar();
    jugarPartida();
  }
  // al terminar (gane o pierda): se apunta en el registro
  function terminar(gano) {
    if (!p) return;
    subirPartida(p, gano);
    const reg = registro();
    reg.mejorAnte = Math.max(reg.mejorAnte, p.ante);
    reg.mejorMano = Math.max(reg.mejorMano, p.stats.mejor);
    if (gano) {
      if (p.reto) reg.retos[p.reto] = true;
      else { reg.victorias[p.pozo] = (reg.victorias[p.pozo] || 0) + 1; reg.tiza = Math.max(reg.tiza, Math.min(8, p.pozo + 1)); }
    }
    ls.poner(REGISTRO, reg);
    if (!gano) ls.poner(GUARDA, null);
  }

  /* ═══════════ la mesa ═══════════ */
  function jugarPartida() {
    if (!ancha()) document.body.classList.add("foco");
    sel = []; ficha = null; cartasEl.clear();
    app = h(`<div class="cm-app">
      <header class="cm-hud"></header>
      <section class="cm-fila"><div class="cm-coms" aria-label="Comodines"></div><div class="cm-conss" aria-label="Consumibles"></div></section>
      <section class="cm-tablero"><div class="cm-cuerpo"></div><div class="cm-capa"></div></section>
      <footer class="cm-pie"></footer>
      <div class="cm-ficha" hidden></div>
    </div>`);
    capa = $(".cm-capa", app);
    raiz.replaceChildren(app);
    app.addEventListener("click", alTocar);
    pintar();
    // si la mesa cambia de tamaño, las cartas se reacomodan deslizándose; nunca a mitad de un reparto o de una jugada
    // (antes se colocaban de golpe y cortaban el reparto cuando la pantalla cambiaba de alto al entrar a la ronda)
    let reacomodo = 0;
    const reacomodar = () => {
      clearTimeout(reacomodo);
      reacomodo = setTimeout(() => {
        if (!app.isConnected) return;
        if (ocupado || [...cartasEl.values()].some((el) => gsap.isTweening(el))) return reacomodar();
        colocar(true);
      }, 140);
    };
    if (window.ResizeObserver) new ResizeObserver(reacomodar).observe($(".cm-tablero", app));
  }

  /* ───────── cabecera ───────── */
  function pintarHud() {
    const hud = $(".cm-hud", app);
    const r = p.ronda;
    // en la tienda (y en sus sobres) ya se mira la ciega que viene
    const viene = (p.estado === "tienda" || p.estado === "sobre") && !(p.todoJefes && p.ciega === 2);
    const ciega = viene ? (p.ciega + 1) % 3 : p.ciega, ante = viene && p.ciega === 2 ? p.ante + 1 : p.ante;
    const jid = p.jefes[ciega];
    const esJefe = ciega === 2 || p.todoJefes;
    const j = esJefe ? CM.jefeDe(jid) : null;
    const meta = r ? r.meta : CM.metaDe(p, ante, ciega);
    const nombre = (viene ? "Luego: " : "") + (esJefe ? j.n : ciega === 1 ? "Problema" : "Ejercicio");
    const pct = r ? Math.min(100, (r.puntos / r.meta) * 100) : 0;
    hud.innerHTML = `<button class="cm-menu" type="button" data-a="menu" aria-label="Menú de la partida"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
      <div class="cm-ciega ${esJefe ? "jefe" : ""}">${esJefe ? sprite(jid) : `<span class="cm-ficha-ciega c${ciega}" aria-hidden="true"></span>`}
        <span><b>${esc(nombre)}</b><small>Meta <b class="cm-meta">${num(meta)}</b></small></span></div>
      <div class="cm-ronda" style="--p:${pct}%"><small>Ronda</small><b class="cm-pts">${r ? num(r.puntos) : "—"}</b><i aria-hidden="true"></i></div>
      <div class="cm-stats">
        <span class="cm-stat manos" title="Manos que te quedan"><small>Manos</small><b>${r ? r.manos : CM.mods(p).manos}</b></span>
        <span class="cm-stat desc" title="Descartes que te quedan"><small>Descartes</small><b>${r ? r.desc : CM.mods(p).desc}</b></span>
        <span class="cm-stat dinero" title="Tu dinero"><b class="cm-dinero">$${p.dinero}</b></span>
        <span class="cm-stat ante" title="Ante"><small>Ante</small><b>${p.ante}<i>/8</i></b></span>
      </div>`;
  }

  /* ───────── comodines y consumibles ───────── */
  function pintarFila() {
    const md = CM.mods(p);
    const coms = $(".cm-coms", app), cons = $(".cm-conss", app);
    // posición de maqueta (offset, no getBoundingClientRect: un golpe o una sacudida a medias no cuenta como movimiento)
    const pos = (x) => ({ left: x.offsetLeft, top: x.offsetTop, padre: x.parentNode });
    const antes = new Map($$(".cm-slot.lleno", app).map((x) => [x.dataset.uid, pos(x)]));
    const despues = () => {
      if (quieto()) return;
      $$(".cm-slot.lleno", app).forEach((x) => {
        const a = antes.get(x.dataset.uid); if (!a || a.padre !== x.parentNode) return;
        const b = pos(x);
        if (Math.abs(a.left - b.left) > 1 || Math.abs(a.top - b.top) > 1)
          gsap.fromTo(x, { x: a.left - b.left, y: a.top - b.top }, { x: 0, y: 0, duration: 0.5, ease: "cr.abre", clearProps: "transform" });
      });
    };
    coms.style.setProperty("--n", md.ranuras);
    cons.style.setProperty("--n", md.consumibles);
    coms.innerHTML = p.comodines.map((j) => `<button type="button" class="cm-slot lleno" data-uid="${j.uid}" aria-label="${esc(CM.COMODINES[j.id].n)}">${itemHtml(j, p)}</button>`).join("")
      + Array.from({ length: Math.max(0, md.ranuras - p.comodines.length) }, () => `<span class="cm-slot vacio" aria-hidden="true"></span>`).join("")
      + `<span class="cm-cuenta">${p.comodines.length}/${md.ranuras}</span>`;
    cons.innerHTML = p.consumibles.map((c) => `<button type="button" class="cm-slot lleno" data-uid="${c.uid}" aria-label="${esc(nombreItem(c))}">${itemHtml(c, p)}</button>`).join("")
      + Array.from({ length: Math.max(0, md.consumibles - p.consumibles.length) }, () => `<span class="cm-slot vacio" aria-hidden="true"></span>`).join("")
      + `<span class="cm-cuenta">${p.consumibles.length}/${md.consumibles}</span>`;
    despues();
    if (ficha && !buscarItem(ficha.uid)) cerrarFicha();
  }
  const buscarItem = (uid) => p.comodines.find((x) => x.uid === uid) || p.consumibles.find((x) => x.uid === uid);
  const slot = (uid) => app && $(`.cm-slot[data-uid="${uid}"]`, app);

  /* ───────── la ficha de un comodín, consumible o artículo de la tienda ───────── */
  function abrirFicha(o, { uid, donde, i, ancla } = {}) {
    const f = $(".cm-ficha", app);
    ficha = { uid, donde, i };
    const enTienda = donde !== undefined;
    const precio = enTienda ? CM.precio(p, o) : 0;
    const acciones = [];
    if (enTienda) {
      acciones.push(`<button class="btn pri sm" type="button" data-f="comprar" ${CM.alcanza(p, precio) ? "" : "disabled"}>${o.tipo === "sobre" ? "Abrir" : "Comprar"} · $${precio}</button>`);
    } else if (o.tipo === "com") {
      const k = p.comodines.indexOf(o);
      acciones.push(`<button class="btn sm ghost cm-flecha" type="button" data-f="izq" aria-label="Mover a la izquierda" ${k <= 0 ? "disabled" : ""}><svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg></button>`);
      acciones.push(`<button class="btn sm ghost cm-flecha" type="button" data-f="der" aria-label="Mover a la derecha" ${k >= p.comodines.length - 1 ? "disabled" : ""}><svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg></button>`);
      acciones.push(`<button class="btn sm" type="button" data-f="vender" ${o.eterno ? "disabled" : ""}>Vender · $${CM.venta(p, o)}</button>`);
    } else {
      const ok = CM.puedeUsar(p, o, sel);
      acciones.push(`<button class="btn pri sm" type="button" data-f="usar" ${ok.error ? "disabled" : ""}>Usar</button>`);
      acciones.push(`<button class="btn sm" type="button" data-f="vender">Vender · $${CM.venta(p, o)}</button>`);
      if (ok.error) acciones.push(`<span class="cm-pista">${esc(ok.error)}</span>`);
    }
    const rare = o.tipo === "com" ? CM.COMODINES[o.id].r : 0;
    f.innerHTML = `<div class="cm-ficha-cab"><b>${esc(nombreItem(o))}</b><span class="cm-chip ${o.tipo}${rare ? " r" + rare : ""}">${rare ? RAREZA[rare] : TIPO_N[o.tipo]}</span></div>
      <p>${descItem(o, enTienda ? null : p)}</p><div class="cm-ficha-acc">${acciones.join("")}</div>`;
    // ¿ya había una ficha a la vista (de este u otro objeto)? entonces no vuelve a nacer: se desliza y cambia de alto
    const antes = f.hidden ? null : f.getBoundingClientRect();
    gsap.killTweensOf(f);
    delete f.dataset.cierra;
    gsap.set(f, { clearProps: "transform,opacity,filter" });
    f.hidden = false;
    fichaAncla = ancla;
    // se coloca debajo (o encima) de lo que se tocó, sin salirse de la mesa
    const ra = app.getBoundingClientRect(), rb = ancla.getBoundingClientRect();
    const fw = Math.min(320, ra.width - 16);
    f.style.width = fw + "px";
    let x = rb.left - ra.left + rb.width / 2 - fw / 2;
    x = Math.max(8, Math.min(ra.width - fw - 8, x));
    const abajo = rb.top - ra.top < ra.height * 0.5;
    f.style.left = x + "px";
    f.style.top = abajo ? rb.bottom - ra.top + 8 + "px" : "";
    f.style.bottom = abajo ? "" : ra.bottom - rb.top + 8 + "px";
    $$(".cm-slot.activo, .cm-tienda-item.activo", app).forEach((x) => x.classList.remove("activo"));
    ancla.classList.add("activo");
    // nace de lo que se tocó y crece hasta su sitio, como las ventanas
    if (!quieto() && antes) {
      const b = f.getBoundingClientRect();
      if (Math.abs(antes.left - b.left) > 1 || Math.abs(antes.top - b.top) > 1)
        gsap.fromTo(f, { x: antes.left - b.left, y: antes.top - b.top }, { x: 0, y: 0, duration: 0.45, ease: "cr.abre", clearProps: "transform" });
      if (Math.abs(antes.height - b.height) > 1)
        gsap.fromTo(f, { height: antes.height, overflow: "hidden" }, { height: b.height, duration: 0.45, ease: "cr.abre", clearProps: "height,overflow" });
    } else if (!quieto()) {
      gsap.fromTo(f, A.hacia(f, ancla) || { y: abajo ? -10 : 10 }, { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.55, ease: "cr.abre", clearProps: "transform" });
      gsap.fromTo(f, { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.3, ease: "power1.out", clearProps: "opacity,filter" });
    }
    f.onclick = (e) => { const b = e.target.closest("[data-f]"); if (b && !b.disabled) accionFicha(b.dataset.f, o); e.stopPropagation(); };
  }
  // vuelve a lo que la abrió y se esconde al terminar (si se abre otra mientras tanto, esta animación se cancela)
  function cerrarFicha() {
    ficha = null;
    if (!app) return;
    const f = $(".cm-ficha", app);
    $$(".activo", app).forEach((x) => x.classList.remove("activo"));
    if (f.hidden || f.dataset.cierra) return;
    if (quieto()) { f.hidden = true; return; }
    f.dataset.cierra = "1";
    gsap.killTweensOf(f);
    const fin = () => { f.hidden = true; delete f.dataset.cierra; gsap.set(f, { clearProps: "transform,opacity,filter" }); };
    gsap.to(f, Object.assign(A.hacia(f, fichaAncla) || { y: 10, scaleX: .96, scaleY: .96 }, { duration: 0.4, ease: "cr.cierra", onComplete: fin }));
    gsap.to(f, { opacity: 0, filter: "blur(6px)", duration: 0.3, ease: "power1.in", delay: 0.05 });
  }
  async function accionFicha(a, o) {
    if (ocupado) return;
    if (a === "izq" || a === "der") {
      CM.mover(p, o.uid, a === "izq" ? -1 : 1); guardar(); pintarFila();
      const s = slot(o.uid); if (s) abrirFicha(o, { uid: o.uid, ancla: s }); return;
    }
    if (a === "vender") {
      const s = slot(o.uid);
      const r = CM.vender(p, o.uid);
      if (r.error) return avisar(r.error, "⚠️");
      SND.dinero();
      cerrarFicha();
      if (s && !quieto()) await tw(s, { y: -20, autoAlpha: 0, duration: 0.25, ease: "power2.in" });
      flotar(s || $(".cm-dinero", app), "+$" + r.dinero, "d");
      guardar(); pintarHud(); pintarFila(); if (p.estado === "ronda") pintarPrevia();
      return;
    }
    if (a === "usar") return usarConsumible(o);
    if (a === "comprar") return comprar(ficha.donde, ficha.i);
  }
  async function usarConsumible(o) {
    const s = slot(o.uid);
    const antes = new Set(p.baraja.map((c) => c.id));
    const elegidas = sel.slice();
    const r = CM.usar(p, o.uid, sel);
    if (r.error) return avisar(r.error, "⚠️");
    cerrarFicha();
    ocupado = true;
    if (s && !quieto()) {
      await tw(s, { y: -10, scale: 1.15, duration: 0.18 });
      await tw(s, { y: -30, scale: 0.8, autoAlpha: 0, duration: 0.25, ease: "power2.in" });
    }
    SND.paso(4, o.tipo === "teo" ? "x" : "m");
    if (r.tipo === "teo") nivelSube(r.id);
    // las cartas tocadas giran para mostrar su cambio
    sel = sel.filter((id) => CM.carta(p, id));
    const tocadas = elegidas.filter((id) => cartasEl.has(id) && CM.carta(p, id));
    tocadas.forEach((id) => { const el = cartasEl.get(id); if (el) el.querySelector(".cm-cara").outerHTML = caraHtml(CM.carta(p, id)); });
    tocadas.forEach((id, k) => { const el = cartasEl.get(id); if (el && !quieto()) gsap.fromTo(el.querySelector(".cm-cara"), { rotationY: 90 }, { rotationY: 0, duration: 0.45, delay: k * 0.08, clearProps: "transform" }); });
    // se queman todas las que ya no existen: las elegidas (División) y las que tocaron al azar (Cero)
    [...cartasEl.keys()].filter((id) => !CM.carta(p, id)).forEach((id) => quemarCarta(id));
    const nuevas = p.baraja.filter((c) => !antes.has(c.id)).map((c) => c.id);
    if (r.msg) avisar(r.msg, r.tipo === "teo" ? "⭐" : "🧠");
    sel = [];
    guardar(); pintarHud(); pintarFila();
    if (p.estado === "ronda" || p.estado === "sobre") { colocar(true); pintarPrevia(); }
    if (p.estado === "ronda") pintarPie();
    if (p.estado === "sobre") pintarCuerpo();
    ocupado = false;
  }
  function quemarCarta(id) {
    const el = cartasEl.get(id);
    if (!el) return;
    cartasEl.delete(id);
    if (quieto()) return el.remove();
    gsap.to(el, { y: "-=40", autoAlpha: 0, scale: 0.7, filter: "blur(2px)", duration: 0.45, ease: "power2.in", onComplete: () => el.remove() });
  }
  function nivelSube(tipo) {
    const m = $(".cm-marcador", app);
    if (!m) return;
    const b = CM.baseDe(p, tipo);
    m.querySelector(".cm-mano-n").innerHTML = `${esc(CM.MANOS[tipo].n)} <span class="cm-nv">nv. ${p.niveles[tipo].n}</span>`;
    ponerFM(b.f, b.m, true);
  }

  /* ───────── tocar cosas en la mesa ───────── */
  function alTocar(e) {
    const t = e.target;
    const s = t.closest(".cm-slot.lleno");
    if (s) {
      const o = buscarItem(+s.dataset.uid);
      if (o) { if (ficha && ficha.uid === o.uid) cerrarFicha(); else abrirFicha(o, { uid: o.uid, ancla: s }); }
      return;
    }
    const it = t.closest(".cm-tienda-item");
    if (it && p.tienda) {
      const donde = it.dataset.donde, i = +it.dataset.i;
      const o = donde === "mejora" ? { tipo: "mejora", id: p.mejoraAnte } : p.tienda[donde][i];
      if (o && !o.vendido) { if (ficha && ficha.donde === donde && ficha.i === i) cerrarFicha(); else abrirFicha(o, { donde, i, ancla: it }); }
      return;
    }
    const a = t.closest("[data-a]");
    if (a && !a.disabled) { accion(a.dataset.a, a); return; }
    if (!t.closest(".cm-ficha") && !t.closest(".cm-carta")) cerrarFicha();
  }
  function accion(a, el) {
    if (a === "menu") return menu();
    if (ocupado) return;
    if (a === "jugar") return jugarMano();
    if (a === "descartar") return descartar();
    if (a === "orden-rango" || a === "orden-palo") { CM.ordenar(p, a === "orden-rango" ? "rango" : "palo"); guardar(); colocar(true); pintarPie(); return; }
    if (a === "ciega") return entrarCiega();
    if (a === "cobrar") return cobrar();
    if (a === "renovar") return renovar();
    if (a === "salir-tienda") { cerrarFicha(); CM.salirTienda(p); guardar(); return pintar(); }
    if (a === "saltar-sobre") { CM.cerrarSobre(p); guardar(); cartasFuera(); return pintar(); }
    if (a === "opcion") return elegirOpcion(+el.dataset.i);
    if (a === "baraja") return verBaraja();
    if (a === "sin-fin") { CM.seguirSinFin(p); guardar(); return pintar(); }
    if (a === "terminar") { ls.poner(GUARDA, null); p = null; return portada(); }
    if (a === "otra") { p = null; ls.poner(GUARDA, null); return portada(); }
  }

  /* ───────── qué se ve según el momento ───────── */
  function pintar() {
    if (!p) return portada();
    const c = $(".cm-cuerpo", app);
    // al cambiar de pantalla (ciegas → mesa → cobro → tienda → sobre) la vieja se desvanece encima mientras entra la nueva
    const viejo = c && c.dataset.estado && c.dataset.estado !== p.estado && !quieto() ? [...c.childNodes] : null;
    pintarHud(); pintarFila(); pintarCuerpo(); pintarPie();
    app.dataset.estado = p.estado;
    if (c) { c.dataset.estado = p.estado; if (viejo && viejo.length) fundir(c, viejo); }
    app.classList.toggle("con-mano", !!(p.estado === "sobre" && p.sobre && p.sobre.mano));
    if (p.estado === "ronda" || (p.estado === "sobre" && p.sobre && p.sobre.mano)) colocar(false);
    else cartasFuera();
    if (p.avisos && p.avisos.length) { p.avisos.forEach((x) => avisar(`${CM.COMODINES[x.id].n}: ${x.motivo}`, "💥")); p.avisos = []; guardar(); }
  }
  function pintarCuerpo() {
    const c = $(".cm-cuerpo", app);
    if (p.estado === "ronda") {
      c.innerHTML = `<div class="cm-marcador"><p class="cm-mano-n">&nbsp;</p>
        <div class="cm-fm-grande"><span class="cm-caja f"><b>0</b></span><span class="cm-por">×</span><span class="cm-caja m"><b>0</b></span></div>
        <p class="cm-total" aria-live="polite"></p></div>
        ${jefeAviso()}`;
      pintarPrevia();
    } else if (p.estado === "ciegas") c.innerHTML = htmlCiegas();
    else if (p.estado === "cobro") c.innerHTML = htmlCobro();
    else if (p.estado === "tienda") c.innerHTML = htmlTienda();
    else if (p.estado === "sobre") c.innerHTML = htmlSobre();
    else if (p.estado === "victoria") c.innerHTML = htmlFin(true);
    else if (p.estado === "fin") c.innerHTML = htmlFin(false);
    entrada(c);
  }
  function entrada(c) {
    const els = $$(".cm-entra", c);
    if (!els.length || quieto()) return;
    gsap.fromTo(els, { y: 22, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, stagger: 0.06, clearProps: "transform,opacity,visibility" });
  }
  function jefeAviso() {
    const jid = CM.idJefeActivo(p);
    if (!jid) return "";
    const j = CM.jefeDe(jid);
    return `<p class="cm-jefe-aviso">${sprite(jid)}<span>${texto(j.d)}</span></p>`;
  }
  function pintarPie() {
    const f = $(".cm-pie", app);
    if (p.estado === "ronda") {
      const r = p.ronda;
      f.innerHTML = `<button class="btn cm-desc" type="button" data-a="descartar" ${!sel.length || !r.desc ? "disabled" : ""}>Descartar</button>
        <div class="cm-orden" role="group" aria-label="Ordenar la mano"><button type="button" data-a="orden-rango" aria-pressed="${p.ordenMano !== "palo"}">Rango</button><button type="button" data-a="orden-palo" aria-pressed="${p.ordenMano === "palo"}">Palo</button></div>
        <button class="btn pri cm-jugar" type="button" data-a="jugar" ${!sel.length ? "disabled" : ""}>Jugar mano</button>
        <button class="cm-mazo" type="button" data-a="baraja" aria-label="Ver la baraja"><span>${r.mazo.length}</span><small>/${p.baraja.length}</small></button>`;
    } else if (p.estado === "sobre" && p.sobre && p.sobre.mano) {
      f.innerHTML = `<p class="cm-pie-nota">Elige cartas de la mano y luego toca Usar.</p><button class="btn" type="button" data-a="saltar-sobre">Saltar</button>`;
    } else f.innerHTML = "";
  }

  /* ───────── las cartas en la mesa ───────── */
  function medidas() {
    const W = capa.clientWidth, H = capa.clientHeight;
    const cw = Math.round(Math.max(46, Math.min(96, W / 5.2, H * 0.19)));
    capa.style.setProperty("--cw", cw + "px");
    return { W, H, cw, ch: Math.round(cw * 1.4) };
  }
  const idsMano = () => (p.estado === "ronda" ? p.ronda.mano : p.estado === "sobre" && p.sobre && p.sobre.mano ? p.sobre.mano : []);
  function elCarta(id) {
    let el = cartasEl.get(id);
    if (el) return el;
    const c = CM.carta(p, id);
    el = h(`<button type="button" class="cm-carta ${CM.rojo(c.p) ? "rojo" : ""}" data-id="${id}" aria-label="${nombreCarta(c)}">${cartaHtml(c)}</button>`);
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); tocarCarta(id); });
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tocarCarta(id); } });
    cartasEl.set(id, el);
    capa.append(el);
    return el;
  }
  function refrescarCarta(id) {
    const el = cartasEl.get(id), c = CM.carta(p, id);
    if (!el || !c) return;
    const r = p.ronda;
    el.classList.toggle("rojo", CM.rojo(c.p));
    el.classList.toggle("oculta", !!(r && r.ocultas.includes(id)));
    el.classList.toggle("nula", !!(p.estado === "ronda" && CM.anulada(p, c)));
    el.classList.toggle("forzada", !!(r && r.forzada === id));
    el.setAttribute("aria-label", r && r.ocultas.includes(id) ? "Carta boca abajo" : nombreCarta(c));
    el.setAttribute("aria-pressed", String(sel.includes(id)));
  }
  // pone cada carta de la mano en su sitio (abanico abajo); las nuevas llegan desde el mazo
  function colocar(animar = true, soloEstas) {
    if (!capa || !capa.isConnected) return;
    const ids = soloEstas || idsMano();
    const { W, H, cw, ch } = medidas();
    const r = p.ronda;
    if (r && r.forzada && ids.includes(r.forzada) && !sel.includes(r.forzada)) sel.unshift(r.forzada);
    const n = ids.length;
    const paso = n > 1 ? Math.min(cw + 6, (W - 16 - cw) / (n - 1)) : 0;
    const x0 = (W - (paso * (n - 1) + cw)) / 2;
    const yBase = H - ch - 20;
    let nuevas = 0;
    ids.forEach((id, i) => {
      const nueva = !cartasEl.has(id);
      const el = elCarta(id);
      refrescarCarta(id);
      const t = n > 1 ? i / (n - 1) - 0.5 : 0;
      const x = x0 + i * paso, y = yBase + t * t * 18 - (sel.includes(id) ? Math.round(ch * 0.26) : 0), rot = t * 7;
      el.style.zIndex = 10 + i;
      if (quieto() || (!animar && !nueva)) { gsap.set(el, { x, y, rotation: rot, autoAlpha: 1, scale: 1 }); return; }
      if (nueva) {
        gsap.set(el, { x: W + 10, y: yBase + 30, rotation: 18, autoAlpha: 1, scale: 1 });
        gsap.to(el, { x, y, rotation: rot, duration: 0.5 / vel, delay: (nuevas++ * 0.07) / vel, ease: "cr", onStart: () => SND.carta() });
      } else gsap.to(el, { x, y, rotation: rot, scale: 1, autoAlpha: 1, duration: 0.42 / vel, ease: "cr" });
    });
    // las que ya no están en la mano (y no se están animando aparte) se van
    cartasEl.forEach((el, id) => { if (!ids.includes(id) && !el.dataset.jugada) { cartasEl.delete(id); el.remove(); } });
  }
  // tiembla en su sitio: el sacudir general lleva x a 0 y limpia la transformación, y la carta perdería su lugar en el abanico
  function sacudirCarta(id) {
    const el = cartasEl.get(id);
    SND.mal();
    if (!el || quieto()) return;
    const x = gsap.getProperty(el, "x");
    gsap.killTweensOf(el, "x");
    const tl = gsap.timeline();
    [-9, 8, -6, 4, -2, 0].forEach((d) => tl.to(el, { x: x + d, duration: 0.07, ease: "cr" }));
  }
  // las cartas que quedan en la mano se van de la mesa hacia abajo, una tras otra (no desaparecen de golpe)
  function cartasFuera() {
    const els = [...cartasEl.values()];
    cartasEl.clear(); sel = [];
    if (quieto() || !els.length || !capa) { els.forEach((el) => el.remove()); return; }
    gsap.to(els, { y: "+=" + Math.round(capa.clientHeight * 0.45), rotation: (i) => (i - els.length / 2) * 3, autoAlpha: 0,
      duration: 0.45, ease: "power2.in", stagger: 0.025, onComplete: () => els.forEach((el) => el.remove()) });
  }
  // la pantalla vieja (sus nodos, ya fuera del cuerpo) se queda encima en una copia del cuerpo y se desvanece
  function fundir(c, viejo) {
    const g = c.cloneNode(false);
    g.classList.add("cm-fantasma");
    g.removeAttribute("data-estado");
    g.setAttribute("aria-hidden", "true");
    g.inert = true;
    g.append(...viejo);
    c.after(g);
    g.scrollTop = c.scrollTop;
    gsap.to(g, { autoAlpha: 0, y: -10, duration: 0.24, ease: "power1.in", onComplete: () => g.remove() });
    gsap.fromTo(c, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.5, delay: 0.1, ease: "cr", clearProps: "opacity,visibility,transform" });
  }
  function tocarCarta(id) {
    if (ocupado) return;
    const r = p.ronda;
    if (r && r.forzada === id) { sacudirCarta(id); return; }
    if (sel.includes(id)) sel = sel.filter((x) => x !== id);
    else if (sel.length < 5) sel.push(id);
    else { sacudirCarta(id); return; }
    SND.carta();
    colocar(true);
    pintarPrevia();
    if (p.estado === "ronda") pintarPie();
    if (ficha && ficha.uid) { const o = buscarItem(ficha.uid); const s = slot(ficha.uid); if (o && s && o.tipo !== "com") abrirFicha(o, { uid: o.uid, ancla: s }); }
  }
  // la vista previa de la mano elegida: nombre, nivel y fichas × mult de base
  function pintarPrevia() {
    const m = $(".cm-marcador", app);
    if (!m || p.estado !== "ronda") return;
    const pv = CM.previa(p, sel);
    const n = m.querySelector(".cm-mano-n");
    if (!pv) { n.innerHTML = "&nbsp;"; ponerFM(0, 0); m.querySelector(".cm-total").textContent = ""; m.classList.remove("prohibida"); return; }
    n.innerHTML = `${esc(pv.nombre)} <span class="cm-nv">nv. ${pv.nivel}</span>`;
    m.classList.toggle("prohibida", !!pv.prohibida);
    m.querySelector(".cm-total").textContent = pv.prohibida || "";
    ponerFM(pv.f, pv.m);
  }
  function ponerFM(f, m, pulso) {
    const cf = $(".cm-caja.f b", app), cm = $(".cm-caja.m b", app);
    if (!cf) return;
    cf.textContent = num(f); cm.textContent = num(m);
    if (pulso && !quieto()) [cf.parentNode, cm.parentNode].forEach((x) => gsap.fromTo(x, { scale: 1.12 }, { scale: 1, duration: 0.35, clearProps: "transform" }));
  }

  /* ───────── jugar una mano: la coreografía ───────── */
  async function jugarMano() {
    if (!sel.length || ocupado) return;
    const r = p.ronda;
    const ids = r.mano.filter((id) => sel.includes(id));
    if (r.forzada && !ids.includes(r.forzada)) return avisar("La Campana obliga a jugar la carta marcada", "⚠️");
    cerrarFicha();
    ocupado = true;
    app.classList.add("jugando");
    const quedan = r.mano.filter((id) => !ids.includes(id));
    const res = CM.jugar(p, ids);
    if (!res) { ocupado = false; app.classList.remove("jugando"); return; }
    sel = [];
    pintarPie();
    const { W, H, cw, ch } = medidas();
    // 1. las cartas suben a la mesa, en fila y en el orden de la mano
    const marc = $(".cm-marcador", app);
    const yJ = Math.max(marc.offsetTop + marc.offsetHeight + 8, (H - ch) / 2 - ch * 0.35);
    const pasoJ = Math.min(cw + 8, (W - 16 - cw) / Math.max(1, ids.length - 1));
    const x0 = (W - (pasoJ * (ids.length - 1) + cw)) / 2;
    ids.forEach((id, i) => {
      const el = cartasEl.get(id);
      el.dataset.jugada = "1";
      el.classList.remove("oculta");
      el.setAttribute("aria-pressed", "false");
      el.style.zIndex = 60 + i;
      if (quieto()) gsap.set(el, { x: x0 + i * pasoJ, y: yJ, rotation: 0 });
      else gsap.to(el, { x: x0 + i * pasoJ, y: yJ, rotation: 0, duration: 0.45 / vel, delay: (i * 0.05) / vel, ease: "cr" });
    });
    colocar(true, quedan);   // el resto de la mano se reacomoda; las nuevas llegan después de puntuar
    await espera(0.55);
    // 2. el tipo de mano y su base
    const base = res.ev.find((e) => e.t === "base");
    const puntuan = new Set(base.puntuan);
    marc.classList.remove("prohibida");
    marc.querySelector(".cm-mano-n").innerHTML = `${esc(CM.MANOS[res.tipo].n)} <span class="cm-nv">nv. ${base.nivel}</span>`;
    marc.querySelector(".cm-total").textContent = "";
    // lo que el jefe hizo antes de puntuar (Diente, Buey, Brazo)
    for (const e of res.ev.filter((x) => x.t === "jefe")) { flotar(marc, e.txt, "mal"); A.sacudir(marc); await espera(0.35); }
    ponerFM(base.F, base.M, true);
    ids.forEach((id) => { const el = cartasEl.get(id); if (!puntuan.has(id)) el.classList.add("apagada"); else if (!quieto()) gsap.to(el, { y: yJ - ch * 0.14, duration: 0.3 / vel }); });
    await espera(0.4);
    // 3. cada suma, una por una, cada vez un poco más rápido
    const pasos = res.ev.filter((e) => e.t === "carta" || e.t === "mano" || e.t === "com" || e.t === "nula");
    let k = 0;
    for (const e of pasos) {
      const dur = Math.max(0.17, 0.42 - k * 0.012);
      await paso(e, k++);
      await espera(dur);
    }
    // 4. el total
    const tot = marc.querySelector(".cm-total");
    tot.innerHTML = `<b>${num(res.total)}</b>`;
    if (!quieto()) gsap.fromTo(tot, { scale: 1.3, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.45, clearProps: "transform,opacity,visibility" });
    if (res.total > 0) SND.paso(k + 2, "x");
    await espera(0.45);
    const ptsEl = $(".cm-pts", app);
    const antes = p.ronda ? p.ronda.puntos - res.total : (p.cobro ? p.cobro.puntos : 0) - res.total;
    contar(ptsEl, antes, antes + res.total, 0.6);
    const ronda = $(".cm-ronda", app);
    const meta = p.ronda ? p.ronda.meta : p.cobro ? p.cobro.meta : 1;
    ronda.style.setProperty("--p", Math.min(100, ((antes + res.total) / meta) * 100) + "%");
    await espera(0.7);
    // 5. las cartas jugadas se van a un lado
    ids.forEach((id, i) => {
      const el = cartasEl.get(id);
      cartasEl.delete(id);
      if (quieto()) return el.remove();
      gsap.to(el, { x: W + 40, y: yJ - 40, rotation: 25, duration: 0.4 / vel, delay: (i * 0.04) / vel, ease: "cr.in", onComplete: () => el.remove() });
    });
    (res.garfio || []).forEach((id) => quemarCarta(id));
    await espera(0.35);
    app.classList.remove("jugando");
    guardar();
    if (res.fin === "gano") {
      SND.gana();
      ponerFM(0, 0);
      await espera(0.3);
      celebrar();
      await espera(0.9);
      ocupado = false;
      return pintar();
    }
    if (res.fin === "perdio") {
      SND.mal();
      terminar(false);
      ocupado = false;
      return finPartida();
    }
    pintarHud();
    pintarFila();
    marc.querySelector(".cm-total").textContent = "";
    ponerFM(0, 0);
    marc.querySelector(".cm-mano-n").innerHTML = "&nbsp;";
    colocar(true);
    pintarPie();
    ocupado = false;
  }
  // un paso de la cuenta: quién lo hace se sacude un poco y su número flota encima
  async function paso(e, k) {
    const cl = e.x ? "x" : e.m ? "m" : e.f ? "f" : e.d ? "d" : "aviso";
    let quien = null;
    if (e.t === "com") quien = slot(e.com);
    else if (e.t === "carta" || e.t === "mano") quien = cartasEl.get(e.carta);
    if (e.t === "carta" && e.com) { const s = slot(e.com); if (s) golpe(s, true); }
    if (e.t === "mano" && e.com) { const s = slot(e.com); if (s) golpe(s, true); }
    if (e.t === "nula") { const m = $(".cm-marcador", app); m.classList.add("prohibida"); m.querySelector(".cm-total").textContent = e.txt; A.sacudir(m); SND.mal(); return; }
    if (quien) golpe(quien, e.t === "com");
    if (e.txt) flotar(quien || $(".cm-marcador", app), e.txt, e.nula ? "mal" : cl);
    if (e.f || e.m || e.x) { ponerFM(e.F, e.M); const caja = $(e.f && !e.m && !e.x ? ".cm-caja.f" : ".cm-caja.m", app); if (caja && !quieto()) gsap.fromTo(caja, { scale: 1.14 }, { scale: 1, duration: 0.3 / vel, clearProps: "transform" }); }
    if (e.d) { $(".cm-dinero", app).textContent = "$" + e.dinero; SND.dinero(); } else if (e.f || e.m || e.x) SND.paso(k, cl);
    if (e.destruido && quien) { await espera(0.2); if (!quieto()) gsap.to(quien, { y: -24, autoAlpha: 0, duration: 0.4, ease: "power2.in" }); }
    if (e.nueva) colocar(true);
  }
  function golpe(el, joker) {
    if (quieto() || !el) return;
    if (joker) {
      const tl = gsap.timeline({ onComplete: () => gsap.set(el, { clearProps: "transform" }) });
      tl.to(el, { scale: 1.12, rotation: -5, duration: 0.09 / vel, ease: "power2.out", overwrite: false })
        .to(el, { rotation: 4, duration: 0.09 / vel, overwrite: false })
        .to(el, { scale: 1, rotation: 0, duration: 0.25 / vel, overwrite: false });
    } else {
      const s = gsap.getProperty(el, "scale");
      gsap.timeline().to(el, { scale: s * 1.12, duration: 0.08 / vel, ease: "power2.out", overwrite: false }).to(el, { scale: 1, duration: 0.25 / vel, overwrite: false });
    }
  }
  function flotar(sobre, txt, cl) {
    if (!sobre || !app) return;
    const ra = app.getBoundingClientRect(), rb = sobre.getBoundingClientRect();
    const f = h(`<span class="cm-flota ${cl}">${esc(txt)}</span>`);
    f.style.left = rb.left - ra.left + rb.width / 2 + "px";
    f.style.top = rb.top - ra.top + "px";
    app.append(f);
    if (quieto()) return setTimeout(() => f.remove(), 700);
    gsap.timeline({ onComplete: () => f.remove() })
      .fromTo(f, { y: 6, scale: 0.7, autoAlpha: 0, xPercent: -50 }, { y: -10, scale: 1, autoAlpha: 1, xPercent: -50, duration: 0.22 / vel, ease: "cr" })
      .to(f, { y: -26, autoAlpha: 0, duration: 0.3 / vel, ease: "cr.in" }, `+=${0.3 / vel}`);
  }
  function contar(el, de, a, dur) {
    if (!el) return;
    if (quieto()) { el.textContent = num(a); return; }
    const o = { v: de };
    gsap.to(o, { v: a, duration: dur / vel, ease: "power2.out", onUpdate: () => (el.textContent = num(Math.round(o.v))) });
    gsap.fromTo(el, { scale: 1.15 }, { scale: 1, duration: 0.5, clearProps: "transform" });
  }
  function celebrar() {
    const els = [...cartasEl.values()];
    if (quieto() || !els.length) return;
    gsap.timeline().to(els, { y: "-=14", duration: 0.16, stagger: 0.03, ease: "power2.out" }).to(els, { y: "+=14", duration: 0.45, stagger: 0.03, ease: "cr" }, 0.16);
  }

  /* ───────── descartar ───────── */
  async function descartar() {
    const r = p.ronda;
    if (!sel.length || !r.desc || ocupado) return;
    if (r.forzada && sel.includes(r.forzada)) return avisar("La carta marcada no se puede descartar", "⚠️");
    const ids = r.mano.filter((id) => sel.includes(id));
    const res = CM.descartar(p, ids);
    if (!res) return;
    ocupado = true;
    cerrarFicha();
    sel = [];
    const { W } = medidas();
    ids.forEach((id, i) => {
      const el = cartasEl.get(id);
      cartasEl.delete(id);
      if (quieto()) return el.remove();
      gsap.to(el, { x: W + 40, rotation: 30, duration: 0.35 / vel, delay: (i * 0.04) / vel, ease: "cr.in", onComplete: () => el.remove() });
    });
    res.efectos.forEach((e) => { if (e.nivel) { const s = slot(e.com); golpe(s, true); flotar(s, CM.MANOS[e.nivel].n + " +1 nivel", "x"); } });
    await espera(0.3);
    guardar();
    pintarHud(); pintarFila(); pintarPrevia(); pintarPie();
    colocar(true);
    ocupado = false;
  }

  /* ───────── ciegas ───────── */
  function htmlCiegas() {
    const filas = [0, 1, 2].map((c) => {
      const esJefe = c === 2 || p.todoJefes;
      const jid = p.jefes[c];
      const j = esJefe ? CM.jefeDe(jid) : null;
      const estado = c < p.ciega ? "hecha" : c === p.ciega ? "actual" : "luego";
      return `<div class="cm-ciega-card ${estado} ${esJefe ? "jefe" : ""} cm-entra">
        <div class="cm-ciega-ico">${esJefe ? sprite(jid) : `<span class="cm-ficha-ciega c${c}" aria-hidden="true"></span>`}</div>
        ${esJefe ? `<span class="cm-ciega-tipo">Examen</span>` : ""}<b>${esc(esJefe ? j.n : c === 1 ? "Problema" : "Ejercicio")}</b>
        <span class="cm-ciega-meta">Meta <b>${num(CM.metaDe(p, p.ante, c))}</b></span>
        <span class="cm-ciega-premio">${CM.premioDe(p, c) ? "$" + CM.premioDe(p, c) : "Sin premio"}</span>
        ${esJefe ? `<p class="cm-ciega-regla">${texto(j.d)}</p>` : ""}
        ${estado === "actual" ? `<button class="btn pri sm" type="button" data-a="ciega">Jugar</button>` : estado === "hecha" ? `<span class="cm-hecha">Superada</span>` : `<span class="cm-luego">Después</span>`}
      </div>`;
    }).join("");
    return `<div class="cm-panel cm-ciegas"><h2 class="cm-panel-t cm-entra">Ante ${p.ante}${p.ante > 8 ? " · sin fin" : p.ante === 8 ? " · el último" : ""}</h2><div class="cm-ciegas-fila">${filas}</div></div>`;
  }
  async function entrarCiega() {
    CM.elegirCiega(p);
    guardar();
    sel = [];
    if (p.ordenMano) CM.ordenar(p, p.ordenMano); else CM.ordenar(p, "rango");
    pintar();
  }

  /* ───────── cobro ───────── */
  function htmlCobro() {
    const c = p.cobro;
    return `<div class="cm-panel cm-cobro"><h2 class="cm-panel-t cm-entra">${p.ciega === 2 || p.todoJefes ? "¡Examen aprobado!" : p.ciega === 1 ? "¡Problema resuelto!" : "¡Ejercicio resuelto!"}</h2>
      <p class="cm-cobro-pts cm-entra">${num(c.puntos)} <small>de ${num(c.meta)}</small></p>
      <ul class="cm-lineas">${c.lineas.map((l) => `<li class="cm-entra"><span>${esc(l.txt)}</span><b class="${l.d < 0 ? "neg" : ""}">${l.d < 0 ? "−$" + -l.d : "+$" + l.d}</b></li>`).join("")}</ul>
      <button class="btn pri cm-entra" type="button" data-a="cobrar">Cobrar $${c.total}</button></div>`;
  }
  async function cobrar() {
    ocupado = true;
    const de = p.dinero, total = p.cobro.total;
    CM.cobrar(p);
    guardar();
    subirPartida(p, p.estado === "victoria");
    const din = $(".cm-dinero", app);
    if (din && total) { SND.dinero(); const o = { v: de }; if (quieto()) din.textContent = "$" + p.dinero; else await new Promise((r) => gsap.to(o, { v: de + total, duration: 0.5, ease: "power2.out", onUpdate: () => (din.textContent = "$" + Math.round(o.v)), onComplete: r })); }
    ocupado = false;
    if (p.estado === "victoria") { terminar(true); confeti(); }
    pintar();
  }

  /* ───────── tienda ───────── */
  function htmlTienda() {
    const t = p.tienda;
    const art = (o, donde, i) => o.vendido ? `<span class="cm-tienda-item vendido" aria-hidden="true"></span>`
      : `<button type="button" class="cm-tienda-item cm-entra" data-donde="${donde}" data-i="${i}" aria-label="${esc(nombreItem(o))}, $${CM.precio(p, o)}">${itemHtml(o)}<span class="cm-precio">$${CM.precio(p, o)}</span></button>`;
    return `<div class="cm-panel cm-tienda">
      <div class="cm-tienda-cab cm-entra"><h2 class="cm-panel-t">Tienda</h2>
        <button class="btn sm" type="button" data-a="renovar" ${CM.alcanza(p, t.renovar) ? "" : "disabled"}>Renovar · $${t.renovar}</button>
        <button class="btn pri sm" type="button" data-a="salir-tienda">Seguir</button></div>
      <div class="cm-estante">${t.cartas.map((o, i) => art(o, "cartas", i)).join("")}</div>
      <div class="cm-estante abajo">
        ${p.mejoraAnte ? `<div class="cm-mejora-zona"><small>Mejora del ante</small>${art({ tipo: "mejora", id: p.mejoraAnte }, "mejora", 0)}</div>` : ""}
        <div class="cm-sobres-zona"><small>Sobres</small><div>${t.sobres.map((o, i) => art(o, "sobres", i)).join("")}</div></div>
      </div>
      <p class="cm-pista-t">Toca un artículo para ver qué hace.</p>
    </div>`;
  }
  async function comprar(donde, i) {
    const it = $(`.cm-tienda-item[data-donde="${donde}"][data-i="${i}"]`, app);
    const desde = it && it.getBoundingClientRect();
    const r = CM.comprar(p, donde, i);
    if (r.error) { A.error(it); return avisar(r.error, "⚠️"); }
    cerrarFicha();
    SND.dinero();
    guardar();
    pintarHud();
    if (r.sobre) { await abrirSobreAnim(it); return; }
    pintarFila();
    // vuela de la tienda a su ranura
    const destino = r.nuevo && slot(r.nuevo.uid);
    if (destino && desde && !quieto()) {
      const hasta = destino.getBoundingClientRect();
      gsap.fromTo(destino, { x: desde.left - hasta.left, y: desde.top - hasta.top, scale: desde.width / hasta.width },
        { x: 0, y: 0, scale: 1, duration: 0.55, ease: "cr", clearProps: "transform" });
    }
    if (r.mejora) avisar(`Mejora: ${CM.MEJORAS[r.mejora].n}`, "⭐");
    if (it) {
      if (quieto()) pintarCuerpo();
      else gsap.to(it, { autoAlpha: 0, scale: 0.8, duration: 0.25, onComplete: () => { const c = $(".cm-cuerpo", app); const html = htmlTienda(); c.innerHTML = html; } });
    }
  }
  function renovar() {
    if (!CM.renovar(p)) return avisar("No te alcanza", "⚠️");
    SND.dinero();
    cerrarFicha();
    guardar(); pintarHud();
    const c = $(".cm-cuerpo", app);
    c.innerHTML = htmlTienda();
    A.cartas($$(".cm-estante:not(.abajo) .cm-tienda-item", c));
  }

  /* ───────── sobres ───────── */
  async function abrirSobreAnim(it) {
    if (it && !quieto()) await tw(it, { scale: 1.2, rotation: -6, autoAlpha: 0, duration: 0.3, ease: "power2.in" });
    pintar();
    A.cartas($$(".cm-opcion", app));
  }
  function htmlSobre() {
    const s = p.sobre;
    return `<div class="cm-panel cm-sobre"><h2 class="cm-panel-t">${esc(CM.SOBRES[s.id].n)}${s.grande ? " grande" : ""} <small>· elige ${s.elegir}</small></h2>
      <div class="cm-opciones">${s.opciones.map((o, i) => `<div class="cm-opcion ${o.usado ? "usada" : ""}">
        ${itemHtml(o)}<b>${esc(nombreItem(o))}</b><p>${descItem(o)}</p>
        ${o.usado ? "" : `<button class="btn ${o.tipo === "com" ? "pri" : "pri"} sm" type="button" data-a="opcion" data-i="${i}">${o.tipo === "com" ? "Llevar" : "Usar"}</button>`}</div>`).join("")}</div>
      ${s.mano ? "" : `<button class="btn ghost sm cm-saltar" type="button" data-a="saltar-sobre">Saltar</button>`}</div>`;
  }
  async function elegirOpcion(i) {
    const o = p.sobre.opciones[i];
    const elegidas = sel.slice();
    const antes = new Set(p.baraja.map((c) => c.id));
    const r = CM.elegirSobre(p, i, sel);
    if (r.error) return avisar(r.error, "⚠️");
    ocupado = true;
    if (o.tipo === "teo") { SND.paso(5, "x"); avisar(`${CM.MANOS[o.id].n} sube a nivel ${p.niveles[o.id].n}`, "⭐"); }
    else if (o.tipo === "op") SND.paso(4, "m"); else SND.dinero();
    guardar();
    // se queman todas las que ya no existen: las elegidas (División) y las que tocaron al azar (Cero)
    [...cartasEl.keys()].filter((id) => !CM.carta(p, id)).forEach((id) => quemarCarta(id));
    elegidas.forEach((id) => { const el = cartasEl.get(id), c = CM.carta(p, id); if (el && c) { el.querySelector(".cm-cara").outerHTML = caraHtml(c); if (!quieto()) gsap.fromTo(el.querySelector(".cm-cara"), { rotationY: 90 }, { rotationY: 0, duration: 0.45, clearProps: "transform" }); } });
    sel = [];
    const sigue = p.estado === "sobre";
    if (sigue) { pintarHud(); pintarFila(); pintarCuerpo(); colocar(true); }
    else { if (p.baraja.some((c) => !antes.has(c.id))) colocar(true); await espera(0.6); pintar(); }
    ocupado = false;
  }

  /* ───────── fin ───────── */
  function htmlFin(gano) {
    const s = p.stats;
    return `<div class="cm-panel cm-fin">
      <h2 class="cm-panel-t cm-entra">${gano ? "¡Ganaste la partida!" : "Se acabó"}</h2>
      ${gano ? `<p class="cm-entra">Aprobaste el examen final con ${esc(p.reto ? "el reto «" + CM.RETOS.find((r) => r.id === p.reto).n + "»" : CM.POZOS[p.pozo - 1].n)}.${!p.reto && p.pozo < 8 ? ` Desbloqueaste la <b>${esc(CM.POZOS[p.pozo].n)}</b>.` : ""}</p>` : ""}
      <div class="cm-fin-datos cm-entra"><span><small>Ante</small><b>${p.ante}</b></span><span><small>Mejor mano</small><b>${num(s.mejor)}</b></span>
        <span><small>Manos jugadas</small><b>${s.manos}</b></span><span><small>Compras</small><b>${s.compras}</b></span></div>
      <div class="fila cm-entra">${gano ? `<button class="btn pri" type="button" data-a="sin-fin">Seguir sin fin</button><button class="btn" type="button" data-a="terminar">Terminar</button>`
        : `<button class="btn pri" type="button" data-a="otra">Volver</button>`}</div></div>`;
  }
  function finPartida() {
    // ya se borró del guardado: el resumen sale de la partida que queda en memoria
    pintarHud();
    app.dataset.estado = "fin";
    cartasFuera();
    pintarPie();
    $(".cm-cuerpo", app).innerHTML = htmlFin(false);
    entrada($(".cm-cuerpo", app));
  }

  /* ───────── menú, baraja y manos ───────── */
  function menu() {
    const m = modal(`<h2 class="h2">Partida</h2>
      <div class="cm-menu-vel"><span>Velocidad</span><div class="cm-orden" role="group" aria-label="Velocidad de las animaciones">
        ${[1, 2, 3].map((v) => `<button type="button" data-v="${v}" aria-pressed="${vel === v}">×${v}</button>`).join("")}</div></div>
      <div class="cm-menu-manos"><h3 class="h3">Tus manos</h3><button class="btn ghost" type="button" data-m="tuto">Ver ejemplos</button></div>
      <div class="cm-tabla-manos niveles">${CM.ORDEN.slice().reverse().filter((t) => !CM.MANOS[t].secreta || p.niveles[t].veces).map((t) => { const b = CM.baseDe(p, t); return `<span>${esc(CM.MANOS[t].n)} <small>nv. ${p.niveles[t].n}</small></span><span class="cm-fm"><b class="cm-t f">${b.f}</b>×<b class="cm-t m">${b.m}</b></span><span class="tiny">${p.niveles[t].veces}×</span>`; }).join("")}</div>
      ${p.mejoras.length ? `<h3 class="h3" style="margin-top:18px">Mejoras</h3><p class="tiny">${p.mejoras.map((x) => esc(CM.MEJORAS[x].n)).join(" · ")}</p>` : ""}
      <p class="tiny" style="margin-top:10px">${esc(p.reto ? "Reto: " + CM.RETOS.find((r) => r.id === p.reto).n : CM.POZOS[p.pozo - 1].n)}</p>
      <div class="fila" style="margin-top:16px"><button class="btn pri" type="button" data-m="seguir">Seguir</button><button class="btn ghost" type="button" data-m="salir">Salir (se guarda)</button></div>`, { clase: "modal-cm" });
    $$("[data-v]", m.el).forEach((b) => b.addEventListener("click", () => { vel = +b.dataset.v; ls.poner(VEL, vel); $$("[data-v]", m.el).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }));
    $("[data-m=seguir]", m.el).addEventListener("click", () => m.cerrar());
    $("[data-m=tuto]", m.el).addEventListener("click", () => { m.quitar(); tutorial(); });
    $("[data-m=salir]", m.el).addEventListener("click", () => { m.quitar(); guardar(); portada(); });
  }
  function verBaraja() {
    const r = p.ronda;
    const enMazo = new Set(r ? r.mazo : p.baraja.map((c) => c.id));
    const filas = ["P", "C", "T", "D"].map((pa) => {
      const cs = p.baraja.filter((c) => c.p === pa).sort((a, b) => b.r - a.r);
      return `<div class="cm-baraja-fila ${CM.rojo(pa) ? "rojo" : ""}">${palo(pa)}<span>${cs.map((c) => `<i class="${enMazo.has(c.id) ? "" : "fuera"}">${CM.rango(c.r)}</i>`).join("") || "—"}</span></div>`;
    }).join("");
    modal(`<h2 class="h2">Tu baraja</h2><p class="tiny">${p.baraja.length} cartas. Las tachadas ya salieron en esta ronda.</p><div class="cm-baraja">${filas}</div>`, { clase: "modal-cm" });
  }

  if (p) jugarPartida(); else portada();
  return raiz;
};

/* El aviso del modo nuevo se quitó el 6-dic-2026: ahora sale el de la Quinta (quinta.js). */
})();
