/* críptico v2 · la tarjeta de una pista (sirve para el día, la semana y el repaso) */
"use strict";
(() => {
const { $, $$, esc, norm, h, api, avisar, logros, ICON, reduce, sello } = CR.util;

const ETIQUETAS = {
  4: ["¿Qué tipo de pista es?", "Señala la definición", "Señala indicador y material", "Dame la primera letra"],
  3: ["¿Qué tipo de pista es?", "Señala las dos definiciones", "Dame la primera letra"],
};
const inicio = {};              // id → momento en que se vio por primera vez (para «relámpago»)

/* resalta definición / indicador / material dentro del texto de la pista */
function marcar(texto, p) {
  const rs = [];
  const add = (frags, cls) => (frags || []).forEach((f) => {
    const re = new RegExp("(?<![\\p{L}])" + f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\p{L}])", "iu");
    const m = re.exec(texto);
    if (m) rs.push([m.index, m.index + m[0].length, cls]);
  });
  add(p.def, "def"); add(p.ind, "ind"); add(p.fod, "fod");
  rs.sort((a, b) => a[0] - b[0]);
  let out = "", pos = 0;
  for (const [s, e, c] of rs) {
    if (s < pos) continue;
    out += esc(texto.slice(pos, s)) + `<mark class="${c}">${esc(texto.slice(s, e))}</mark>`;
    pos = e;
  }
  return out + esc(texto.slice(pos));
}
CR.marcar = marcar;

// dificultad de 1 a 5 (las de 4 y 5 son las difíciles y expertas); la estrella es la del juego de íconos
const ESTRELLA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/></svg>';
const NIVEL_TXT = { 1: "muy fácil", 2: "fácil", 3: "media", 4: "difícil", 5: "experta" };
function estrellas(l) {
  return `<span class="estrellas${l >= 4 ? " alta" : ""}" role="img" aria-label="Dificultad ${l} de 5, ${NIVEL_TXT[l] || ""}" title="Dificultad ${l} de 5">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= l ? "on" : ""}">${ESTRELLA}</i>`).join("")}</span>`;
}
CR.estrellas = estrellas;
const autorDe = (p) => p.autor ? `<p class="pista-autor">Pista de <b>${esc(p.autor)}</b>, de la comunidad</p>` : "";
CR.autorDe = autorDe;

/* casillas de letras con teclado cómodo (avanza solo, borra hacia atrás, pega palabras) */
function Casillas(n, alEnviar) {
  const wrap = h(`<div class="casillas" role="group" aria-label="Casillas de la respuesta, ${n} letras"></div>`);
  const cs = [];
  for (let i = 0; i < n; i++) {
    const c = h(`<input class="casilla" type="text" inputmode="text" maxlength="2" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Letra ${i + 1} de ${n}">`);
    c.style.setProperty("--i", i);
    cs.push(c); wrap.append(c);
  }
  // en el celular, el teclado del sistema tapa media pantalla: al tocar una casilla, la pista sube arriba
  const tactil = matchMedia("(pointer: coarse)").matches;
  if (tactil) wrap.addEventListener("focusin", () => {
    const vv = window.visualViewport, tarjeta = wrap.closest(".pista") || wrap;
    const subir = () => { if (vv && vv.height < innerHeight * 0.85) tarjeta.scrollIntoView({ block: "start", behavior: "smooth" }); };
    if (vv) vv.addEventListener("resize", subir, { once: true });
    setTimeout(subir, 350);
  });
  const esLetra = (ch) => /\p{L}/u.test(ch);
  const sig = (i, d) => { let j = i + d; while (j >= 0 && j < n && cs[j].readOnly) j += d; return j; };
  cs.forEach((c, i) => {
    // la letra nueva reemplaza a la que hubiera, esté donde esté el cursor
    const poner = (ch) => {
      c.value = ch ? ch.toUpperCase() : "";
      c.dataset.v = c.value;
      c.classList.remove("bien");
      if (ch && CR.anim) CR.anim.letra(c);
      if (ch) { const j = sig(i, 1); if (j < n) cs[j].focus(); }
    };
    c.addEventListener("input", () => {
      const letras = [...c.value].filter(esLetra);
      const viejo = (c.dataset.v || "").toLowerCase();
      poner(letras.find((ch) => ch.toLowerCase() !== viejo) || letras[0] || "");
    });
    c.addEventListener("click", () => c.select());
    c.addEventListener("keydown", (e) => {
      if (e.key.length === 1 && esLetra(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !c.readOnly) { e.preventDefault(); poner(e.key); return; }
      if (e.key === "Backspace" && c.value && !c.readOnly) { e.preventDefault(); c.value = ""; c.dataset.v = ""; c.classList.remove("bien"); return; }
      if (e.key === "Backspace") { const j = sig(i, -1); if (j >= 0) { cs[j].value = ""; cs[j].dataset.v = ""; cs[j].focus(); } e.preventDefault(); }
      else if (e.key === "ArrowLeft") { const j = sig(i, -1); if (j >= 0) cs[j].focus(); e.preventDefault(); }
      else if (e.key === "ArrowRight") { const j = sig(i, 1); if (j < n) cs[j].focus(); e.preventDefault(); }
      else if (e.key === "Enter") { e.preventDefault(); alEnviar(); }
    });
    c.addEventListener("focus", () => c.select());
    c.addEventListener("paste", (e) => {
      e.preventDefault();
      const t = [...(e.clipboardData.getData("text") || "")].filter(esLetra);
      let j = i;
      t.forEach((ch) => { while (j < n && cs[j].readOnly) j++; if (j < n) { cs[j].value = cs[j].dataset.v = ch.toUpperCase(); j++; } });
      cs[Math.min(j, n - 1)].focus();
    });
  });
  return {
    el: wrap, cs,
    leer: () => cs.map((c) => c.value).join(""),
    completa: () => cs.every((c) => c.value),
    llenar(txt, cls) { [...txt].forEach((ch, i) => { if (cs[i]) { cs[i].value = ch; cs[i].readOnly = true; cs[i].className = "casilla " + cls; } }); },
    dar(i, ch) { if (!cs[i]) return; cs[i].value = ch; cs[i].readOnly = true; cs[i].classList.add("dada"); },
    marcarBien(arr) { arr.forEach((b, i) => { if (b && !cs[i].readOnly) cs[i].classList.add("bien"); }); },
    sacudir() {
      if (CR.anim && window.gsap) return CR.anim.error(wrap);
      wrap.classList.remove("sacude"); void wrap.offsetWidth; wrap.classList.add("sacude");
    },
    foco() { const c = cs.find((x) => !x.value && !x.readOnly) || cs.find((x) => !x.readOnly) || cs[0]; c && c.focus({ preventScroll: true }); },
  };
}

CR.Casillas = Casillas;

/* ───────── la tarjeta ───────── */
CR.Pista = function Pista(p0, op = {}) {
  let p = Object.assign({}, p0);
  const modo = op.modo || "dia";
  const modo0 = modo;
  const el = h(`<article class="card pista" aria-label="Pista"></article>`);
  let cas = null, confirmando = false, ocupado = false;
  if (!inicio[p.id]) inicio[p.id] = Date.now();

  function pintar(animar) {
    const abierta = p.estado === "abierta";
    const n = p.e.reduce((a, b) => a + b, 0);
    const pasos = p.pasos || 4;
    const etiquetas = ETIQUETAS[pasos] || ETIQUETAS[4];
    const quedan = pasos - (p.ayudas || 0);
    const yo = CR.yo;
    const comodin = abierta && yo && modo !== "repaso" && !op.api && yo.comodines > 0 && quedan > 0;
    el.innerHTML = `
      <div class="pista-cab">
        ${op.numero ? `<span class="pista-num">${esc(op.etiqueta || "Pista")} ${op.numero}${op.total ? " de " + op.total : ""}</span>` : ""}
        ${estrellas(p.l)}
        <span class="chip ${abierta ? "" : p.estado === "resuelta" ? "teal" : ""}">${abierta ? (op.valorHtml ? op.valorHtml(p) : CR.valorHtml(p.valor, CR.valorPista(p.valor, p.ayudas || 0, p.fallos || 0))) : p.estado === "resuelta" ? `+${p.puntos || 0} pts` : "Revelada"}</span>
        ${op.caja ? `<span class="chip violet">Caja ${op.caja}</span>` : ""}
        <span class="pista-nav">
          ${!op.api ? `<button class="redondo reportar" type="button" data-a="reportar" aria-label="Reportar esta pista" title="Reportar esta pista">${ICON.reportar}</button>` : ""}
          ${op.onAnterior && !op.api ? `<button class="redondo" type="button" data-a="ant" aria-label="Pista anterior" ${op.primera ? "disabled" : ""}>${ICON.izq}</button>` : ""}
          ${op.onSiguiente && !op.api ? `<button class="redondo" type="button" data-a="sig" aria-label="Pista siguiente" ${op.ultima ? "disabled" : ""}>${ICON.der}</button>` : ""}
        </span>
      </div>
      <p class="texto">${marcar(p.c, abierta ? p : Object.assign({}, p))} <span class="enum">(${p.e.join(",")})</span></p>
      ${autorDe(p)}
      <div class="ayudas"></div>
      <div class="hueco-casillas"></div>
      ${abierta ? `
      <div class="acciones">
        <button class="btn pri" type="button" data-a="ok">${ICON.check}Comprobar</button>
        ${quedan > 0 ? `<button class="btn" type="button" data-a="ayuda" title="${esc(etiquetas[p.ayudas || 0])}">${ICON.bombilla}${esc(etiquetas[p.ayudas || 0])}${op.costoTxt ? `<small class="costo">${esc(op.costoTxt())}</small>` : yo && modo !== "repaso" ? `<small class="costo">−${CR.costoAyuda(p.valor, p.ayudas || 0, p.fallos || 0)} pts</small>` : ""}</button>` : ""}
        ${comodin ? `<button class="btn gold" type="button" data-a="comodin" title="Una ayuda gratis: no resta puntos ni rompe el combo">${ICON.comodin}Comodín · ${yo.comodines}<small class="costo">gratis</small></button>` : ""}
        <button class="btn ghost" type="button" data-a="rendir">${ICON.bandera}Rendirme</button>
      </div>
      <p class="msg" role="status" aria-live="polite">${abierta && p.fallos ? `Llevas ${p.fallos} ${p.fallos === 1 ? "intento" : "intentos"}. Las letras en verde están bien colocadas.` : ""}</p>` : ""}
      <div class="hueco-res"></div>`;

    // ayudas vistas
    const ay = $(".ayudas", el);
    if (abierta) {
      if (p.tipo) ay.append(h(`<div class="ayuda tipo"><span class="ic">1</span><div><b>${esc(p.tipo.n)}.</b> ${esc(p.tipo.h)}</div></div>`));
      if (p.def) ay.append(h(`<div class="ayuda def"><span class="ic">2</span><div>La <b>definición</b> está resaltada en <span class="muestra def">verde</span>: ${p.def.map((d) => `«${esc(d)}»`).join(" y ")}. Piensa en un sinónimo de ${n} letras.</div></div>`));
      if (p.ind) ay.append(h(`<div class="ayuda ind"><span class="ic">3</span><div>${p.ind.length ? `El <b>indicador</b> (en <span class="muestra ind">amarillo</span>) dice qué hacer` : "No hay indicador"}${p.fod && p.fod.length ? ` y el <b>material</b> (en <span class="muestra fod">azul</span>) es con qué hacerlo` : ""}.</div></div>`));
      if (p.letra) ay.append(h(`<div class="ayuda letra"><span class="ic">${pasos}</span><div>Empieza por <b>${esc(p.letra)}</b>.</div></div>`));
    } else ay.remove();

    // casillas
    cas = Casillas(n, comprobar);
    $(".hueco-casillas", el).replaceWith(cas.el);
    if (abierta) {
      if (p.letra) cas.dar(0, p.letra);
    } else {
      cas.llenar(p.a, p.estado === "resuelta" ? "ok" : "rev");
      if (animar && !reduce && !window.gsap) cas.el.classList.add("gana");
    }

    // resultado
    if (!abierta) $(".hueco-res", el).replaceWith(resultado());
    else $(".hueco-res", el).remove();

    el.querySelectorAll("[data-a]").forEach((b) => b.addEventListener("click", accion));
  }

  function resultado() {
    const r = p._r || {};
    const extra = r.mult && r.mult > 1 ? ` <small>×${r.mult.toFixed(1)} combo</small>` : r.archivo ? ` <small>archivo ×0,5</small>` : "";
    const caja = r.dominada ? " · ¡pista dominada!" : r.caja ? ` · pasa a la caja ${r.caja}` : "";
    // el sello: limpia (sin ayudas ni fallos), resuelta con ayuda, o revelada al rendirse
    const marca = p.estado === "revelada" ? sello("Revelada", { color: "rojo", nuevo: !!p._r })
      : !p.ayudas && !p.fallos ? sello("Sin ayuda", { color: "verde", sub: "descifrada", nuevo: !!p._r })
      : sello("Resuelta", { color: "azul", sub: p.ayudas ? `${p.ayudas} ${p.ayudas === 1 ? "ayuda" : "ayudas"}` : "con fallos", nuevo: !!p._r });
    const box = h(`<div class="resuelta-box">
      <div class="res-sello">${marca}</div>
      <div class="res-cab">
        <span class="res-palabra">${esc(p.ab || p.a)}</span>
        ${p.estado === "resuelta" ? (r.puntos !== undefined ? `<span class="res-pts">+${r.puntos} pts${extra}${esc(caja)}</span>` : "") : `<span class="chip">Sin puntos</span>`}
      </div>
      <div class="leyenda">
        ${p.tipo ? `<span class="chip">${esc(p.tipo.n)}</span>` : ""}
        <span class="chip teal">Definición</span>
        ${p.ind && p.ind.length ? `<span class="chip gold">Indicador</span>` : ""}
        ${p.fod && p.fod.length ? `<span class="chip violet">Material</span>` : ""}
      </div>
      <p class="res-x">${esc(p.x || "")}</p>
      ${p.n ? `<p class="res-n">${esc(p.n)}</p>` : ""}
      ${p.estado === "revelada" ? `<p class="tiny">${op.api ? esc(op.notaRevelada ? op.notaRevelada() : "") : `Rendirse no suma puntos${CR.yo ? ". Esta pista volverá a tu repaso mañana para que la fijes" : ""}.`}</p>` : ""}
      ${op.onSiguiente && !op.ultima ? `<div class="acciones" style="margin-top:16px"><button class="btn pri" type="button" data-a="sig">${esc(op.textoSiguiente ? op.textoSiguiente() : "Siguiente pista")} ${ICON.der}</button></div>` : ""}
    </div>`);
    return box;
  }

  async function accion(e) {
    const a = e.currentTarget.dataset.a;
    if (a === "ant") return op.onAnterior();
    if (a === "sig") return op.onSiguiente();
    if (a === "reportar") {
      const modo = modo0 === "repaso" || modo0 === "semana" ? modo0 : location.hash.startsWith("#/dia/") ? "archivo" : "dia";
      return CR.buzon({ modo, ref: p.id, cita: p.c });
    }
    if (ocupado) return;
    if (a === "ok") return comprobar();
    if (a === "ayuda" || a === "comodin") return pedirAyuda(a === "comodin");
    if (a === "rendir") return rendirse(e.currentTarget);
  }

  async function pedirAyuda(comodin) {
    ocupado = true;
    try {
      const nivel = (p.ayudas || 0) + 1;
      let r;
      if (op.api) r = await op.api.ayuda(nivel);
      else if (modo === "repaso") r = await api("repaso/ayuda", { id: p.id, nivel });
      else r = await api("ayuda", { id: p.id, comodin, nivel });
      const escrito = cas.leer();
      Object.assign(p, r, { ayudas: r.ayudas });
      if (!CR.yo && modo !== "repaso" && !op.api) CR.local.set(p.id, { ayudas: r.ayudas, ayudaDatos: soloAyudas(r) });
      CR.anim ? CR.anim.alto(el, () => pintar(false)) : pintar(false);
      if (CR.anim) CR.anim.entrar($$(".ayudas .ayuda", el).slice(-1));
      [...escrito].forEach((ch, i) => { if (ch && cas.cs[i] && !cas.cs[i].readOnly) cas.cs[i].value = ch; });
      if (comodin) avisar("Comodín usado: ayuda gratis", "⭐");
      else if (CR.yo && modo === "dia" && CR.yo.combo === 0 && op.combo > 0) avisar("Pedir ayuda reinicia el combo", "💥");
      op.onCambio && op.onCambio(p, r);
      cas.foco();
    } catch (err) { avisar(err.message, "⚠️"); }
    ocupado = false;
  }

  async function comprobar() {
    if (ocupado || p.estado !== "abierta") return;
    const n = p.e.reduce((a, b) => a + b, 0);
    const msg = $(".msg", el);
    if (!cas.completa()) { cas.sacudir(); msg.textContent = `Faltan letras: la respuesta tiene ${n}.`; msg.className = "msg mal"; cas.foco(); return; }
    ocupado = true;
    try {
      const datos = { id: p.id, respuesta: cas.leer(), segundos: Math.round((Date.now() - inicio[p.id]) / 1000), ayudas: p.ayudas || 0 };
      const r = op.api ? await op.api.intento(datos) : await api(modo === "repaso" ? "repaso/intento" : "intento", datos);
      if (r.ok) {
        Object.assign(p, r, { estado: "resuelta", puntos: r.puntos !== undefined ? r.puntos : p.puntos, _r: r });
        if (!CR.yo && modo !== "repaso" && !op.api) CR.local.set(p.id, { estado: "resuelta", sol: soloSol(r) });
        resuelta(true);
        logros(r.logros);
        op.onCambio && op.onCambio(p, r);
      } else {
        p.fallos = (r.fallos !== undefined ? r.fallos : (p.fallos || 0) + 1);
        if (!CR.yo && modo !== "repaso" && !op.api) CR.local.set(p.id, { fallos: p.fallos });
        cas.sacudir();
        cas.marcarBien(r.letras || []);
        const bien = (r.letras || []).filter(Boolean).length;
        msg.textContent = bien ? `No es esa, pero ${bien === 1 ? "una letra está" : bien + " letras están"} en su sitio (en verde).` : "No es esa. Ninguna letra está en su sitio todavía.";
        msg.className = "msg mal";
        const mal = cas.cs.findIndex((c, i) => !c.readOnly && !(r.letras || [])[i]);
        if (mal >= 0) cas.cs[mal].focus();
      }
    } catch (err) { avisar(err.message, "⚠️"); }
    ocupado = false;
  }

  async function rendirse(btn) {
    if (!confirmando) {
      confirmando = true;
      btn.innerHTML = `${ICON.bandera}${esc(op.textoRendir || "¿Seguro? Ver la respuesta")}`;
      btn.classList.remove("ghost");
      setTimeout(() => { confirmando = false; if (btn.isConnected) { btn.innerHTML = `${ICON.bandera}Rendirme`; btn.classList.add("ghost"); } }, 3500);
      return;
    }
    ocupado = true;
    try {
      const r = op.api ? await op.api.revelar() : await api(modo === "repaso" ? "repaso/revelar" : "revelar", { id: p.id });
      Object.assign(p, r, { estado: "revelada", puntos: 0, _r: {} });
      if (!CR.yo && modo !== "repaso" && !op.api) CR.local.set(p.id, { estado: "revelada", sol: soloSol(r) });
      resuelta(false);
      op.onCambio && op.onCambio(p, r);
    } catch (err) { avisar(err.message, "⚠️"); }
    ocupado = false;
  }

  /* resolver o rendirse: la tarjeta cambia de tamaño sin saltos y luego, en orden, las casillas suben en ola
     (solo si acertó), cae el sello con su golpe y aparece la explicación */
  function resuelta(acerto) {
    if (!CR.anim || !window.gsap || reduce) return pintar(true);
    CR.anim.alto(el, () => pintar(true));
    const box = $(".resuelta-box", el), selloEl = $(".res-sello", el);
    const resto = box ? [...box.children].filter((x) => x !== selloEl) : [];
    gsap.set(resto, { autoAlpha: 0 });
    if (selloEl) gsap.set(selloEl, { autoAlpha: 0 });
    if (acerto) CR.anim.acierto(cas.cs);
    setTimeout(() => {
      if (selloEl) { gsap.set(selloEl, { autoAlpha: 1 }); CR.anim.sello(selloEl, el); }
      gsap.fromTo(resto, { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .55, stagger: .06, delay: .18, clearProps: "transform,opacity,visibility" });
    }, acerto ? 380 : 60);
  }

  pintar(false);
  return { el, foco: () => cas && p.estado === "abierta" && cas.foco(), get p() { return p; } };
};

function soloSol(r) {
  const { a, ab, x, n, def, ind, fod, tipo } = r;
  return { a, ab, x, n, def, ind, fod, tipo };
}
function soloAyudas(r) {
  const o = {};
  ["tipo", "def", "ind", "fod", "letra"].forEach((k) => { if (r[k] !== undefined) o[k] = r[k]; });
  return o;
}
})();
