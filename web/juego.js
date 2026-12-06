/* críptico · piezas de juego compartidas: teclado en pantalla y animaciones (GSAP) */
"use strict";
(() => {
const { h } = CR.util;
const tactil = () => matchMedia("(pointer: coarse)").matches;
const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches || !window.gsap;

/* Sonidos sintetizados con WebAudio (sin archivos), en clave «cozy»: las teclas son un «toc» corto de madera (ruido
   filtrado + un cuerpo grave), y comprobar, acertar y fallar son notas de kalimba con un poco de sala. Todo pasa por un
   filtro paso bajo y un compresor para que nada pinche. Se pueden apagar en Ajustes (criptico:sonido = 0). */
const SONIDO = "criptico:sonido";
let audio = null, salida = null, sala = null, ruido = null;
const sonidoOn = () => { try { return localStorage.getItem(SONIDO) !== "0"; } catch (e) { return true; } };
function ctx() {
  if (!audio) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try { audio = new C(); } catch (e) { return null; }
    const comp = audio.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4;
    const tono = audio.createBiquadFilter();
    tono.type = "lowpass"; tono.frequency.value = 5200;
    salida = audio.createGain(); salida.gain.value = 0.55;
    salida.connect(tono).connect(comp).connect(audio.destination);
    // una sala pequeña y cálida: respuesta de ruido que se apaga en 0,9 s
    const n = Math.round(audio.sampleRate * 0.9), ir = audio.createBuffer(2, n, audio.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
    const conv = audio.createConvolver(); conv.buffer = ir;
    sala = audio.createGain(); sala.gain.value = 0.18;
    sala.connect(conv).connect(salida);
    ruido = audio.createBuffer(1, Math.round(audio.sampleRate * 0.08), audio.sampleRate);
    const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (audio.state === "suspended") audio.resume().catch(() => {});
  return audio;
}
const var_ = (x, p) => x * (1 + (Math.random() * 2 - 1) * p);       // una pizca de variación: ningún golpe suena igual
/* «toc»: ruido por un pasa banda + un seno grave que cae; f = brillo del golpe, cuerpo = tono del cuerpo */
function toc(c, f, cuerpo, vol) {
  const t = c.currentTime;
  const n = c.createBufferSource(); n.buffer = ruido;
  const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = var_(f, 0.08); bp.Q.value = 1.4;
  const gn = c.createGain(); gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
  n.connect(bp).connect(gn).connect(salida); n.start(t); n.stop(t + 0.05);
  const o = c.createOscillator(); o.type = "sine";
  o.frequency.setValueAtTime(var_(cuerpo, 0.04), t); o.frequency.exponentialRampToValueAtTime(cuerpo * 0.55, t + 0.06);
  const go = c.createGain(); go.gain.setValueAtTime(0.0001, t); go.gain.exponentialRampToValueAtTime(vol * 0.9, t + 0.003); go.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  o.connect(go).connect(salida); o.start(t); o.stop(t + 0.08);
}
/* nota de kalimba: seno con un armónico alto que se apaga antes (el «tin» del metal), parte va a la sala */
function kalimba(c, f, t0, vol, dur = 0.9) {
  const t = c.currentTime + t0;
  [[1, 1, dur], [4.2, 0.18, dur * 0.25]].forEach(([m, g, d]) => {
    const o = c.createOscillator(); o.type = "sine"; o.frequency.value = f * m;
    const a = c.createGain();
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(vol * g, t + 0.006); a.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(a); a.connect(salida); a.connect(sala); o.start(t); o.stop(t + d + 0.05);
  });
}
const SND = {
  tecla() { const c = sonidoOn() && ctx(); if (c) toc(c, 2100, 210, 0.32); },
  borrar() { const c = sonidoOn() && ctx(); if (c) toc(c, 1200, 150, 0.28); },
  ok() { const c = sonidoOn() && ctx(); if (!c) return; toc(c, 1600, 180, 0.3); kalimba(c, 784, 0.02, 0.16, 0.5); },
  // arpegio de pentatónica mayor (sol, si, re, sol): siempre suena bien
  acierto() { const c = sonidoOn() && ctx(); if (!c) return; [392, 494, 587, 784].forEach((f, i) => kalimba(c, f, i * 0.085, 0.2, 1.1)); },
  // dos notas graves que bajan, apagadas: «uy, no», sin zumbido
  error() { const c = sonidoOn() && ctx(); if (!c) return; kalimba(c, 220, 0, 0.22, 0.35); kalimba(c, 185, 0.11, 0.2, 0.45); },
};
CR.sonido = Object.assign(SND, {
  activo: sonidoOn,
  // una nota suelta de kalimba (Cartamáticas sube la escala con cada suma)
  nota(f, vol = 0.16, dur = 0.5, t0 = 0) { const c = sonidoOn() && ctx(); if (c) kalimba(c, f, t0, vol, dur); },
  poner(on) { try { localStorage.setItem(SONIDO, on ? "1" : "0"); } catch (e) { /* nada */ } if (on) SND.tecla(); },
});

/* Teclado propio: en el móvil no se abre el del sistema (que tapa la mitad de la pantalla).
   onTecla(letra | "borrar" | "ok"). En computador sigue funcionando el teclado físico. */
CR.Teclado = function Teclado(onTecla, { ok = "Comprobar" } = {}) {
  const filas = ["QWERTYUIOP", "ASDFGHJKLÑ", "ZXCVBNM"];
  const el = h(`<div class="teclado" role="group" aria-label="Teclado">
    ${filas.map((f, i) => `<div class="tk-fila">${i === 2 ? `<button type="button" class="tk ancha ok" data-k="ok" aria-label="${ok}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></button>` : ""}${[...f].map((l) => `<button type="button" class="tk" data-k="${l}">${l}</button>`).join("")}${i === 2 ? `<button type="button" class="tk ancha borrar" data-k="borrar" aria-label="Borrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5a2 2 0 0 0-1.34.52l-5.6 5.74a1 1 0 0 0 0 1.48l5.6 5.74A2 2 0 0 0 10 19h9a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z"/><path d="m12.5 9.5 5 5m0-5-5 5"/></svg></button>` : ""}</div>`).join("")}
  </div>`);
  // pointerdown: responde al instante y no roba el foco
  el.addEventListener("pointerdown", (e) => {
    const b = e.target.closest(".tk");
    if (!b) return;
    e.preventDefault();
    b.classList.add("pulsada");
    setTimeout(() => b.classList.remove("pulsada"), 110);
    if (navigator.vibrate) navigator.vibrate(6);
    const k = b.dataset.k;
    if (k === "ok") SND.ok(); else if (k === "borrar") SND.borrar(); else SND.tecla();
    onTecla(k);
  });
  const fisico = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
    if (!el.isConnected) return document.removeEventListener("keydown", fisico);
    if (e.key === "Backspace") { e.preventDefault(); onTecla("borrar"); }
    else if (e.key === "Enter") { e.preventDefault(); onTecla("ok"); }
    else if (/^\p{L}$/u.test(e.key)) { e.preventDefault(); onTecla(e.key.toUpperCase() === "Ñ" ? "Ñ" : e.key.toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "")); }
    else return;
  };
  document.addEventListener("keydown", fisico);
  return { el, tactil };
};

/* Lo que vale una pista ahora y lo que costaría la siguiente ayuda (misma fórmula que api/app/juego.py) */
const F_AYUDA = [1, .75, .55, .4, .25];
CR.valorPista = (base, pagas, fallos, sinCastigo = false) =>
  Math.max(1, Math.round(base * F_AYUDA[Math.min(pagas, 4)] * (sinCastigo ? 1 : Math.max(.7, 1 - .1 * fallos))));
CR.costoAyuda = (base, pagas, fallos, sinCastigo) => CR.valorPista(base, pagas, fallos, sinCastigo) - CR.valorPista(base, pagas + 1, fallos, sinCastigo);
// «20 pts» o «~~20~~ 15 pts»: el original tachado deja ver cuánto se ha perdido
CR.valorHtml = (base, ahora) => (ahora < base ? `<s>${base}</s> ${ahora} pts` : `${base} pts`);

/* ═══════════ Movimiento (GSAP 3.13 + CustomEase) ═══════════
   Reglas (skills oficiales gsap-core / gsap-timeline / gsap-performance):
   · overwrite "auto" por defecto: si dos animaciones tocan la misma propiedad del mismo elemento, la nueva manda y la
     vieja suelta solo esa propiedad. Antes una terminaba y su clearProps borraba el transform de la otra a medias.
   · fromTo siempre (nunca from): un from repetido sobre un elemento a medio animar se queda en el estado intermedio.
   · Solo transform y opacidad (y alto en la tarjeta que cambia de tamaño); clearProps solo de lo que anima cada una.
   · Una curva de la casa: «cr» (desaceleración larga, como --spring del CSS); «cr.in» para salir. Sin back ni elastic.
   · Quien pide menos movimiento (prefers-reduced-motion) no ve ninguna. */
if (window.gsap) {
  // con GSAP, las entradas que antes hacía el CSS (sello, ayudas, explicación) las coreografía CR.anim
  if (!quieto()) document.documentElement.classList.add("gsap");
  if (window.CustomEase) {
    gsap.registerPlugin(CustomEase);
    CustomEase.create("cr", ".16,1,.3,1");
    CustomEase.create("cr.in", ".5,0,.75,0");
    CustomEase.create("cr.suave", ".45,0,.2,1");
    // ventanas: abren con una frenada larga y cierran sin cortarse (ninguna de las dos se pasa de 1: sin rebote)
    CustomEase.create("cr.abre", "M0,0 C0.308,0.19 0.107,0.633 0.288,0.866 0.382,0.987 0.656,1 1,1");
    CustomEase.create("cr.cierra", "M0,0 C0.28,0.08 0.10,0.55 0.28,0.78 0.38,0.95 0.64,1 1,1");
  }
  gsap.defaults({ ease: window.CustomEase ? "cr" : "expo.out", duration: .4, overwrite: "auto" });
}
const EASE = () => (window.CustomEase ? "cr" : "expo.out");
const EASE_IN = () => (window.CustomEase ? "cr.in" : "power3.in");
const LIMPIA = "transform,opacity,visibility";     // nunca el style entero (lleva --i, --n, --p…)
// quitar del style inline lo que se animó, al final de una línea de tiempo (clearProps dentro de keyframes no se aplica)
const limpiar = (el, props = "transform") => () => gsap.set(el, { clearProps: props });
// una secuencia de valores para una propiedad, paso a paso (en vez de keyframes, que con overwrite "auto" mata otras animaciones)
function pasos(tl, el, prop, valores, dur, ease = "sine.inOut") {
  valores.forEach((v) => tl.to(el, { [prop]: v, duration: dur, ease, overwrite: false }));
  return tl;
}
// el rectángulo de un elemento sin sus transformaciones (se quitan y se devuelven en el mismo instante: no se pinta nada en medio)
function rectBase(el) {
  const t = el.style.transform;
  el.style.transform = "none";
  const r = el.getBoundingClientRect();
  el.style.transform = t;
  return r;
}
// cuánto hay que mover y escalar `el` para que ocupe el sitio de `origen`: así una ventana nace del botón que la abrió
// y vuelve a él al cerrarse. Sin origen visible en pantalla, null (y quien llama hace su entrada normal).
function hacia(el, origen) {
  if (!el || !origen || !origen.isConnected) return null;
  const a = origen.getBoundingClientRect();
  if (!a.width || !a.height || a.bottom < 0 || a.top > innerHeight || a.right < 0 || a.left > innerWidth) return null;
  const b = rectBase(el);
  if (!b.width || !b.height) return null;
  return { x: a.left + a.width / 2 - (b.left + b.width / 2), y: a.top + a.height / 2 - (b.top + b.height / 2),
    scaleX: a.width / b.width, scaleY: a.height / b.height };
}
// el velo se oscurece solo en su fondo: si se animara su opacidad, también apagaría la ventana que lleva dentro
const sinFondo = (velo) => { const n = getComputedStyle(velo).backgroundColor.match(/[\d.]+/g) || [0, 0, 0]; return `rgba(${n[0]}, ${n[1]}, ${n[2]}, 0)`; };
const lista = (x) => (!x ? [] : x.length !== undefined && !x.nodeType ? [...x].filter(Boolean) : [x]);
const A = {
  // la letra cae en su casilla
  letra(el) {
    if (quieto() || !el) return;
    gsap.fromTo(el, { y: -6, scale: .88 }, { y: 0, scale: 1, duration: .32, clearProps: "transform" });
  },
  // «no»: un sacudón que se apaga solo (de fuerte a nada, como una cabeza que niega)
  error(el) { SND.error(); A.sacudir(el); },
  sacudir(el) {
    if (quieto() || !el) return;
    gsap.killTweensOf(el, "x");
    pasos(gsap.timeline({ onComplete: limpiar(el) }), el, "x", [-9, 8, -6, 4, -2, 0], .07);
  },
  // acierto: las casillas suben en ola y se asientan
  acierto(celdas) {
    SND.acierto();
    celdas = lista(celdas);
    if (quieto() || !celdas.length) return;
    gsap.timeline()
      .fromTo(celdas, { y: 0 }, { y: -10, duration: .18, ease: "power2.out", stagger: .045 })
      .to(celdas, { y: 0, duration: .55, ease: EASE(), stagger: .045, clearProps: "transform" }, .18);
  },
  // en la cuadrícula nada cambia de tamaño: la letra cae en su casilla y el fondo destella
  revela(celdas) {
    celdas = lista(celdas);
    if (quieto() || !celdas.length) return;
    const letras = celdas.map((c) => c.querySelector("b")).filter(Boolean);
    gsap.fromTo(letras, { y: -8, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .38, stagger: .05, clearProps: LIMPIA });
    celdas.forEach((c, i) => c.animate([{ boxShadow: "inset 0 0 0 40px rgba(171,246,0,.85)" }, { boxShadow: "inset 0 0 0 40px rgba(171,246,0,0)" }],
      { duration: 700, delay: i * 50, easing: "cubic-bezier(.16,1,.3,1)" }));
  },
  // al comprobar, las palabras correctas destellan en verde (sin moverse)
  bien(celdas) {
    celdas = lista(celdas);
    if (quieto() || !celdas.length) return;
    celdas.forEach((c, i) => c.animate([{ boxShadow: "inset 0 0 0 40px rgba(171,246,0,0)" }, { boxShadow: "inset 0 0 0 40px rgba(171,246,0,.75)" }, { boxShadow: "inset 0 0 0 40px rgba(171,246,0,0)" }],
      { duration: 750, delay: i * 35, easing: "ease-in-out" }));
  },
  ola(celdas) {
    celdas = lista(celdas);
    if (quieto() || !celdas.length) return;
    gsap.timeline()
      .fromTo(celdas, { y: 0 }, { y: -7, duration: .16, ease: "power2.out", stagger: .025 })
      .to(celdas, { y: 0, duration: .5, stagger: .025, clearProps: "transform" }, .16);
  },
  // algo nuevo aparece: sube un poco y se enfoca
  entrar(els, d = .06) {
    els = lista(els);
    if (quieto() || !els.length) return;
    gsap.fromTo(els, { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .55, stagger: d, clearProps: LIMPIA });
  },
  // la cuadrícula ya está en su sitio: las casillas solo se encienden en diagonal (sin cambiar de tamaño, sin solaparse)
  rejilla(celdas, cols) {
    celdas = lista(celdas);
    if (quieto() || !celdas.length) return;
    gsap.fromTo(celdas, { opacity: 0 }, { opacity: 1, duration: .32, ease: "power1.out", clearProps: "opacity",
      delay: (i) => ((i % cols) + Math.floor(i / cols)) * .018 });
  },
  // reliquias de la encrucijada: se reparten como cartas sobre la mesa
  cartas(els) {
    els = lista(els);
    if (quieto() || !els.length) return;
    gsap.fromTo(els, { y: 80, rotation: (i) => (i - 1) * 6, autoAlpha: 0 },
      { y: 0, rotation: 0, autoAlpha: 1, duration: .7, stagger: .1, clearProps: LIMPIA });
  },
  // se rompe un corazón: se hincha, tiembla y cae un poco antes de quedar apagado
  corazon(el) {
    if (quieto() || !el) return;
    const tl = gsap.timeline({ onComplete: limpiar(el) }).to(el, { scale: 1.35, duration: .14, ease: "power2.out" });
    pasos(tl, el, "x", [-3, 3, -2, 0], .06);
    tl.to(el, { scale: 1, y: 3, duration: .2, ease: "power2.in", overwrite: false }).to(el, { y: 0, duration: .4, overwrite: false });
  },
  latido(el) { if (quieto() || !el) return; gsap.fromTo(el, { scale: 1.45 }, { scale: 1, duration: .6, clearProps: "transform" }); },
  numero(el, de, a) {
    if (!el) return;
    if (quieto()) { el.textContent = a.toLocaleString("es-CO"); return; }
    const o = { v: de };
    gsap.killTweensOf(el.__n || {});
    el.__n = o;
    gsap.to(o, { v: a, duration: .8, ease: "power2.out", onUpdate: () => (el.textContent = Math.round(o.v).toLocaleString("es-CO")) });
  },
  flotar(padre, texto, clase = "") {
    if (!padre) return;
    const f = h(`<span class="flota ${clase}">${texto}</span>`);
    padre.append(f);
    if (quieto()) return setTimeout(() => f.remove(), 1100);
    gsap.timeline({ onComplete: () => f.remove() })
      .fromTo(f, { y: 8, autoAlpha: 0, scale: .9 }, { y: -18, autoAlpha: 1, scale: 1, duration: .45 })
      .to(f, { y: -34, autoAlpha: 0, duration: .4, ease: EASE_IN() }, "+=.55");
  },
  // un sello de verdad: baja desde arriba, golpea (se aplasta un pelo) y se asienta; la tarjeta acusa el golpe.
  // El sello lleva su giro en CSS: se anima el envoltorio para no pisarlo.
  sello(el, golpe) {
    if (quieto() || !el) return;
    const tl = gsap.timeline({ onComplete: limpiar(el, LIMPIA) });
    tl.fromTo(el, { scale: 2.1, rotation: -10, autoAlpha: 0 }, { scale: .94, rotation: 0, autoAlpha: 1, duration: .26, ease: "power4.in" })
      .to(el, { scale: 1, duration: .45 });
    if (golpe) {
      // solo y: el golpe no debe tocar el alto que esté animando A.alto en la misma tarjeta
      tl.to(golpe, { y: 3, duration: .07, ease: "power2.out", overwrite: false }, .26)
        .to(golpe, { y: 0, duration: .35, overwrite: false, onComplete: limpiar(golpe) }, .33);
    }
    return tl;
  },
  // la tarjeta cambia de contenido sin saltos: se mide antes y después y el alto viaja de uno a otro
  alto(el, cambiar) {
    if (quieto() || !el || !el.isConnected) return cambiar();
    gsap.killTweensOf(el, "height");
    const antes = el.getBoundingClientRect().height;
    const r = cambiar();
    const despues = el.getBoundingClientRect().height;
    if (Math.abs(despues - antes) > 2)
      gsap.fromTo(el, { height: antes, overflow: "hidden" }, { height: despues, duration: .5, ease: EASE(), overwrite: false,
        onComplete: limpiar(el, "height,overflow"), onInterrupt: limpiar(el, "height,overflow") });
    return r;
  },
  hacia,
  // modales: la ventana nace del botón que la abrió (sin botón, sube desde abajo), se enfoca mientras crece
  // y al cerrar vuelve a su botón. Fondo, forma y nitidez van en animaciones separadas que nunca se pisan.
  modalEntra(velo, caja, origen) {
    if (quieto() || !velo) return;
    const fondo = getComputedStyle(velo).backgroundColor;
    gsap.fromTo(velo, { backgroundColor: sinFondo(velo) }, { backgroundColor: fondo, duration: .35, ease: "power1.out", clearProps: "backgroundColor" });
    gsap.fromTo(caja, hacia(caja, origen) || { y: 56, scaleX: .9, scaleY: .9 },
      { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: .7, ease: "cr.abre", clearProps: "transform" });
    gsap.fromTo(caja, { opacity: 0, filter: "blur(14px)" }, { opacity: 1, filter: "blur(0px)", duration: .42, ease: "power1.out", clearProps: "opacity,filter" });
  },
  modalSale(velo, caja, fin, origen) {
    if (quieto() || !velo) return fin();
    gsap.killTweensOf([velo, caja]);
    gsap.timeline({ onComplete: fin })
      .to(velo, { backgroundColor: sinFondo(velo), duration: .45, ease: "power1.inOut" }, 0)
      .to(caja, Object.assign(hacia(caja, origen) || { x: 0, y: 40, scaleX: .92, scaleY: .92 }, { duration: .5, ease: "cr.cierra" }), 0)
      .to(caja, { opacity: 0, filter: "blur(12px)", duration: .4, ease: "power1.in" }, .06);
  },
};
CR.anim = A;

/* Buzón: reportar una pista o mandar un comentario, desde cualquier modo.
   CR.buzon({ modo, ref, cita }) → reporte de esa pista; CR.buzon({ modo }) → comentario libre */
const MOTIVOS = ["No tiene sentido", "La definición no encaja", "La palabra es muy rara", "Error de ortografía", "Otro"];
const TIPOS = [["idea", "Una idea"], ["error", "Algo falla"], ["otro", "Otra cosa"]];
document.addEventListener("click", (e) => { if (e.target.closest("[data-buzon]")) CR.buzon({ modo: "general" }); });
CR.buzon = function buzon({ modo = "general", ref = "", cita = "" } = {}) {
  const { esc, api, modal, sello, avisar } = CR.util;
  const reporte = !!ref;
  let motivo = "", tipo = "idea";
  const m = modal(`<div class="buzon">
    <p class="eyebrow">${reporte ? "Reportar pista" : "Buzón"}</p>
    <h2 class="h2">${reporte ? "¿Qué le pasa a esta pista?" : "Cuéntanos lo que quieras"}</h2>
    ${cita ? `<blockquote class="buzon-cita">${esc(cita)}</blockquote>` : ""}
    <div class="buzon-chips" role="group" aria-label="${reporte ? "Motivo" : "Tipo de comentario"}">
      ${reporte ? MOTIVOS.map((x) => `<button type="button" class="chip-op" data-v="${esc(x)}" aria-pressed="false">${esc(x)}</button>`).join("")
                : TIPOS.map(([v, t], i) => `<button type="button" class="chip-op" data-v="${v}" aria-pressed="${i === 0}">${t}</button>`).join("")}
    </div>
    <label class="buzon-txt"><span>${reporte ? "¿Algo más? (opcional)" : "Tu mensaje"}</span>
      <textarea rows="${reporte ? 3 : 5}" maxlength="1000" placeholder="${reporte ? "Por ejemplo: la respuesta debería ser otra palabra…" : "Ideas, errores, pistas que te encantaron… Lo leemos todo."}"></textarea></label>
    <p class="error" role="alert"></p>
    <div class="fila"><button class="btn pri" type="button" data-a="enviar">Enviar</button>
      <span class="tiny">${CR.yo ? `Va con tu nombre, ${esc(CR.yo.nombre)}.` : "Va sin nombre: no tienes la sesión abierta."}</span></div>
  </div>`, { clase: "modal-buzon" });
  const el = m.el;
  el.querySelectorAll(".chip-op").forEach((b) => b.addEventListener("click", () => {
    el.querySelectorAll(".chip-op").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    if (reporte) motivo = b.dataset.v; else tipo = b.dataset.v;
    A.letra(b);
  }));
  el.querySelector("[data-a=enviar]").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const texto = el.querySelector("textarea").value;
    btn.disabled = true;
    try {
      await api("buzon", { tipo: reporte ? "reporte" : tipo, modo, ref, motivo, texto, ruta: location.hash.slice(0, 120) });
      const caja = el.querySelector(".buzon");
      caja.innerHTML = `<div class="buzon-ok"><div class="buzon-sello">${sello("Recibido", { color: "verde", sub: "gracias", circ: true })}</div>
        <h2 class="h2">¡Gracias!</h2><p>${reporte ? "Revisamos las pistas reportadas. Si más personas la reportan, deja de salir." : "Lo leemos todo, de verdad. Tu mensaje ya está en el buzón."}</p>
        <button class="btn" type="button" data-a="cerrar">Seguir jugando</button></div>`;
      A.sello(caja.querySelector(".buzon-sello"));
      caja.querySelector("[data-a=cerrar]").addEventListener("click", m.cerrar);
    } catch (err) {
      el.querySelector(".error").textContent = err.message;
      btn.disabled = false;
    }
  });
  return m;
};
})();
