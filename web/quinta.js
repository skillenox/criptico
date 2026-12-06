/* críptico · Quinta: adivina la palabra de cinco letras en seis intentos; una al día (paga doblones), archivo y Libre.
   También la página de los doblones (#/doblones). */
"use strict";
(() => {
const { $, $$, esc, fmt, h, api, avisar, modal, confeti, compartir, ico, fechaLarga } = CR.util;
const V = CR.vistas;
const A = () => CR.anim;
const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches || !window.gsap;
const ls = {
  leer(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  poner(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } },
  quitar(k) { try { localStorage.removeItem(k); } catch (e) { /* nada */ } },
};
const CLAVE = (f) => "criptico:quinta:" + f;          // partida del día de quien juega sin cuenta
const LIBRE = "criptico:quinta-libre";
const DIFICIL = "criptico:quinta-dificil";
const VISTO_TUTO = "criptico:quinta-tuto";
const M = (s) => s.toUpperCase();
const NOMBRE_COL = ["no está", "está en otro lugar", "en su lugar"];
const CUADRO = ["⬛", "🟨", "🟩"];

/* moneda: el doblón, dibujado (borde, cara y una D) */
const DOBLON = `<svg class="doblon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="6.6"/><path d="M10.2 8.6h1.6a3.4 3.4 0 0 1 0 6.8h-1.6z"/></svg>`;
CR.doblon = DOBLON;

/* cuánto falta para la siguiente palabra: medianoche en Colombia (UTC−5 todo el año) */
function faltaParaManana() {
  const ahora = Date.now(), bog = ahora - 5 * 3600e3;
  const finDia = Math.ceil((bog + 1) / 86400e3) * 86400e3;
  return finDia - bog;
}
const hhmm = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((x) => String(x).padStart(2, "0")).join(":"); };

/* ───────── estadísticas de quien juega sin cuenta (se cuentan las partidas guardadas en este dispositivo) ───────── */
function statsLocales() {
  const dias = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && /^criptico:quinta:\d{4}-\d\d-\d\d$/.test(k)) dias.push([k.slice(-10), ls.leer(k, {})]);
    }
  } catch (e) { /* nada */ }
  const fin = dias.filter(([, p]) => p.estado && p.estado !== "jugando");
  const dist = [0, 0, 0, 0, 0, 0];
  fin.forEach(([, p]) => { if (p.estado === "ganada") dist[p.intentos.length - 1]++; });
  const ganadas = new Set(fin.filter(([, p]) => p.estado === "ganada").map(([f]) => f));
  const dia = (d) => new Date(Date.parse(d + "T12:00:00Z"));
  const iso = (t) => t.toISOString().slice(0, 10);
  let d = dia(iso(new Date(Date.now() - 5 * 3600e3)));
  if (!ganadas.has(iso(d))) d = new Date(d - 86400e3);
  let racha = 0;
  while (ganadas.has(iso(d))) { racha++; d = new Date(d - 86400e3); }
  let mx = 0, cur = 0, prev = null;
  [...ganadas].sort().forEach((f) => { const t = dia(f); cur = prev && t - prev === 86400e3 ? cur + 1 : 1; mx = Math.max(mx, cur); prev = t; });
  return { jugadas: fin.length, ganadas: ganadas.size, racha, racha_max: mx, dist };
}

/* ───────── cómo se juega ───────── */
function ejemplo(pal, i, c) {
  return `<div class="qn-fila qn-ej" aria-hidden="true">${[...pal].map((l, k) => `<span class="qn-t ${k === i ? "c" + c + " rev" : "lleno"}"><i class="qn-f"></i><b>${l}</b></span>`).join("")}</div>`;
}
function tutorial() {
  ls.poner(VISTO_TUTO, 1);
  modal(`<div class="qn-tuto">
    <h2 class="h2">Cómo se juega la Quinta</h2>
    <p>Adivina la palabra de <b>cinco letras</b> en <b>seis intentos</b>. Cada intento tiene que ser una palabra que exista; después de cada uno, las casillas te dicen qué tan cerca estás.</p>
    ${ejemplo("GATOS", 0, 2)}<p class="tiny"><b>G</b> está en la palabra y en su lugar.</p>
    ${ejemplo("PLUMA", 2, 1)}<p class="tiny"><b>U</b> está en la palabra, pero en otro lugar.</p>
    ${ejemplo("NIEVE", 3, 0)}<p class="tiny"><b>V</b> no está en la palabra.</p>
    <p>Las tildes no cuentan (escribe ARBOL para «árbol») y la <b>Ñ</b> es una letra aparte. Valen plurales, femeninos y verbos conjugados.</p>
    <p>Hay una palabra nueva cada día a medianoche, la misma para todos. Con cuenta, ganarla te da <b>doblones</b>: más cuantos menos intentos uses, un extra por racha y ×1,5 en <b>modo difícil</b>, donde todo lo que ya descubriste tiene que aparecer en los siguientes intentos.</p>
    <p class="tiny">En el modo Libre juegas todas las que quieras, sin premio.</p>
  </div>`, { clase: "modal-qn" });
}

/* ═════════ el tablero (lo usan la del día, el archivo y Libre) ═════════
   op: { titulo, sub, intentos, estado, solucion, dificil, bloqueoDificil, enviar(palabra, dificil) → respuesta, alTerminar(r) } */
function tablero(op) {
  let intentos = op.intentos.slice();
  let estado = op.estado || "jugando";
  let actual = "", ocupado = false;
  let dificil = !!op.dificil;

  const raiz = h(`<div class="qn-juego">
    <div class="qn-barra">
      <label class="qn-dificil" title="Lo que ya descubriste tiene que aparecer en los siguientes intentos">
        <input type="checkbox" role="switch" ${dificil ? "checked" : ""}><span class="qn-sw" aria-hidden="true"></span><span>Modo difícil</span></label>
      <span class="qn-barra-d">${op.saldo ?? ""}<button class="redondo sm" type="button" data-a="ayuda" aria-label="Cómo se juega">?</button></span>
    </div>
    <div class="qn-aviso" role="status" aria-live="polite"></div>
    <div class="qn-tablero" role="grid" aria-label="Tablero, seis intentos de cinco letras">
      ${Array.from({ length: 6 }, (_, f) => `<div class="qn-fila" role="row">${Array.from({ length: 5 }, () => `<span class="qn-t" role="gridcell"><i class="qn-f"></i><b></b></span>`).join("")}</div>`).join("")}
    </div>
    <div class="qn-fin"></div>
    <div class="qn-tec"></div>
  </div>`);
  const filas = $$(".qn-fila", raiz), aviso = $(".qn-aviso", raiz), chk = $(".qn-dificil input", raiz);

  function decir(txt, tipo = "") {
    aviso.textContent = txt;
    aviso.className = "qn-aviso " + tipo;
    clearTimeout(decir.t);
    decir.t = setTimeout(() => { aviso.textContent = ""; aviso.className = "qn-aviso"; }, 2200);
  }

  function pintarFila(f, pal, colores, revelar = false) {
    const ts = $$(".qn-t", filas[f]);
    ts.forEach((t, i) => {
      const l = pal[i] || "";
      $("b", t).textContent = M(l);
      t.classList.toggle("lleno", !!l);
      t.classList.remove("c0", "c1", "c2", "rev");
      t.style.removeProperty("--d");
      t.removeAttribute("aria-label");
      if (colores) {
        t.classList.add("c" + colores[i]);
        t.setAttribute("aria-label", `${M(l)}, ${NOMBRE_COL[colores[i]]}`);
        if (revelar && !quieto()) { t.style.setProperty("--d", (i * 0.2).toFixed(2) + "s"); requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add("rev"))); }
        else t.classList.add("rev");
      }
    });
  }

  function pintarTeclado() {
    const mejor = {};
    intentos.forEach((p) => [...p.palabra].forEach((l, i) => { mejor[l] = Math.max(mejor[l] ?? -1, p.colores[i]); }));
    $$(".tk[data-k]", raiz).forEach((b) => {
      const l = b.dataset.k.toLowerCase();
      b.classList.remove("q0", "q1", "q2");
      if (l in mejor) b.classList.add("q" + mejor[l]);
    });
  }

  function pintarTodo() {
    filas.forEach((_, f) => {
      const p = intentos[f];
      if (p) pintarFila(f, p.palabra, p.colores);
      else pintarFila(f, f === intentos.length && estado === "jugando" ? actual : "", null);
    });
    filas.forEach((fl, f) => fl.classList.toggle("activa", f === intentos.length && estado === "jugando"));
    pintarTeclado();
    chk.disabled = !!intentos.length || estado !== "jugando";
    raiz.classList.toggle("terminada", estado !== "jugando");
    $(".qn-dificil", raiz).classList.toggle("fija", chk.disabled);
  }

  function tecla(k) {
    if (estado !== "jugando" || ocupado) return;
    const f = intentos.length;
    if (k === "borrar") { actual = actual.slice(0, -1); pintarFila(f, actual, null); return; }
    if (k === "ok") return enviar();
    if (actual.length >= 5) return;
    actual += k.toLowerCase();
    pintarFila(f, actual, null);
    A()?.letra($$(".qn-t", filas[f])[actual.length - 1]);
  }

  async function enviar() {
    const f = intentos.length;
    if (actual.length < 5) { decir("Faltan letras: son cinco", "mal"); A()?.sacudir(filas[f]); return; }
    ocupado = true;
    try {
      const r = await op.enviar(actual, dificil, intentos);
      if (!r.ok) { decir(r.motivo, "mal"); CR.sonido.error(); A()?.sacudir(filas[f]); return; }
      intentos.push({ palabra: r.palabra, colores: r.colores });
      actual = "";
      pintarFila(f, r.palabra, r.colores, true);
      filas[f].classList.remove("activa");
      const espera = quieto() ? 0 : 1150;
      estado = r.estado;
      setTimeout(() => {
        pintarTeclado();
        if (estado === "jugando") { filas[f + 1]?.classList.add("activa"); CR.sonido.tecla(); }
        else if (estado === "ganada") {
          A()?.acierto($$(".qn-t", filas[f]));
          decir(["¡Genio!", "¡Brillante!", "¡Muy bien!", "¡Bien!", "¡Uf, salió!", "¡Por un pelo!"][f], "bien");
        } else { decir(`Era ${M(r.solucion || "")}`, "mal"); CR.sonido.error(); }
        chk.disabled = true;
        $(".qn-dificil", raiz).classList.add("fija");
        if (estado !== "jugando") { raiz.classList.add("terminada"); op.alTerminar(r, intentos, dificil); }
      }, espera);
    } catch (e) { decir(e.message, "mal"); }
    finally { setTimeout(() => { ocupado = false; }, quieto() ? 0 : 1150); }
  }

  chk.addEventListener("change", () => {
    dificil = chk.checked;
    chk.blur();          // con el foco en la casilla, el teclado físico no escribe
    ls.poner(DIFICIL, dificil ? 1 : 0);
    decir(dificil ? "Modo difícil: lo que descubras tiene que aparecer en los siguientes intentos" : "Modo normal", "");
  });
  $('[data-a="ayuda"]', raiz).addEventListener("click", (e) => { e.currentTarget.blur(); tutorial(); });
  const tk = CR.Teclado(tecla, { ok: "Enviar" });
  $(".qn-tec", raiz).append(tk.el);
  pintarTodo();
  return { el: raiz, fin: $(".qn-fin", raiz), intentos: () => intentos, dificil: () => dificil };
}

/* ───────── resultado: compartir, estadísticas y doblones ───────── */
function textoCompartir(numero, intentos, estado, dificil) {
  const n = estado === "ganada" ? intentos.length : "X";
  return `Quinta ${numero ? "n.º " + numero : "libre"} · ${n}/6${dificil ? "*" : ""}\n` +
    intentos.map((p) => p.colores.map((c) => CUADRO[c]).join("")).join("\n") + "\ncriptico.pako.lol/#/quinta";
}
function htmlStats(s, ultimo) {
  const mx = Math.max(1, ...s.dist);
  return `<div class="qn-stats">
      <div><b>${fmt(s.jugadas)}</b><span>Jugadas</span></div>
      <div><b>${s.jugadas ? Math.round((100 * s.ganadas) / s.jugadas) : 0}<small>%</small></b><span>Ganadas</span></div>
      <div><b>${fmt(s.racha)}</b><span>Racha</span></div>
      <div><b>${fmt(s.racha_max)}</b><span>Mejor racha</span></div>
    </div>
    <div class="qn-dist" aria-label="Intentos que necesitaste">
      ${s.dist.map((v, i) => `<div class="qn-dist-f"><span>${i + 1}</span><i class="${i + 1 === ultimo ? "hoy" : ""}" style="--p:${(v / mx).toFixed(3)}"><b>${v}</b></i></div>`).join("")}
    </div>`;
}

function htmlPremio(P) {
  if (!P.detalle || !P.detalle.length) return "";
  return `<div class="qn-premio">
      <div class="qn-premio-cab">${DOBLON}<b>+<span class="qn-premio-n">${fmt(P.monedas)}</span></b><span>doblones</span></div>
      <ul>${P.detalle.map(([t, n]) => `<li><span>${esc(t)}</span><b>+${fmt(n)}</b></li>`).join("")}</ul>
      <p class="tiny">Llevas <b>${fmt(P.saldo)}</b> en total. <a href="#/doblones">¿Para qué sirven?</a></p>
    </div>`;
}

function pintarFin(cont, P, intentos, dificil, { libre = false, otra } = {}) {
  const gano = P.estado === "ganada";
  const sol = P.solucion || "";
  const stats = libre ? null : CR.yo && P.stats ? P.stats : statsLocales();
  cont.innerHTML = `<section class="card pad qn-res ${gano ? "gano" : "perdio"}">
      <div class="qn-res-cab">
        <div><h2 class="h2">${gano ? (intentos.length === 1 ? "¡A la primera!" : `La sacaste en ${intentos.length}`) : "Esta vez no salió"}</h2>
          <p class="qn-sol">La palabra era <b>${esc(M(sol))}</b></p></div>
        <button class="btn sm" type="button" data-a="compartir">${ico("compartir")}Compartir</button>
      </div>
      ${!libre && P.hoy && CR.yo ? htmlPremio(P) : ""}
      ${!libre && P.hoy && !CR.yo ? `<p class="qn-sin-cuenta">${DOBLON}<span><a href="#/crear">Crea una cuenta</a> y cada Quinta del día te da hasta <b>${Math.round((60 + 20) * 1.5)}</b> doblones.</span></p>` : ""}
      ${stats ? htmlStats(stats, gano ? intentos.length : 0) : ""}
      <div class="qn-res-pie">
        ${!libre && P.hoy ? `<p class="tiny">La siguiente sale en <b class="qn-cuenta" aria-live="off">${hhmm(faltaParaManana())}</b></p>` : ""}
        <div class="fila">
          ${libre ? `<button class="btn pri" type="button" data-a="otra">Otra palabra</button>` : `<a class="btn pri" href="#/quinta/libre">Jugar en Libre</a>`}
          <a class="btn ghost" href="#/quinta/archivo">${ico("calendario")}Días anteriores</a>
        </div>
      </div>
    </section>`;
  $('[data-a="compartir"]', cont).addEventListener("click", () => compartir(textoCompartir(libre ? 0 : P.numero, intentos, P.estado, dificil)));
  $('[data-a="otra"]', cont)?.addEventListener("click", otra);
  const reloj = $(".qn-cuenta", cont);
  if (reloj) {
    const t = setInterval(() => {
      if (!reloj.isConnected) return clearInterval(t);
      const ms = faltaParaManana();
      reloj.textContent = hhmm(ms);
      if (ms < 1000) { clearInterval(t); setTimeout(() => CR.navegar(), 1500); }
    }, 1000);
  }
  const caja = $(".qn-res", cont);
  setTimeout(() => {
    A()?.entrar(caja);
    const n = $(".qn-premio-n", cont);
    if (n && P.monedas) A()?.numero(n, 0, P.monedas);
    if (!quieto()) gsap.fromTo($$(".qn-dist-f i", cont), { "--q": 0 }, { "--q": 1, duration: .8, stagger: .05, ease: "expo.out", delay: .2 });
  }, 0);
  if (gano && !libre && P.hoy) confeti();
}

/* ═════════ la del día (o una pasada, del archivo) ═════════ */
V.quinta = async (arg) => {
  if (arg === "archivo") return archivo();
  if (arg === "libre") return libre();
  const P = await api("quinta" + (arg ? "?fecha=" + encodeURIComponent(arg) : ""));
  if (!CR.yo) {
    const l = ls.leer(CLAVE(P.fecha));
    if (l) Object.assign(P, { intentos: l.intentos || [], estado: l.estado || "jugando", solucion: l.solucion, dificil: l.dificil });
  }
  const dificilIni = P.intentos.length ? P.dificil : !!ls.leer(DIFICIL, 0);
  const raiz = h(`<div class="qn">
    <section class="hero qn-hero"><div>
      <h1 class="titulo">${P.hoy ? "La <em>Quinta</em> de hoy" : `Quinta <em>n.º ${P.numero}</em>`}</h1>
      <p class="sub">${P.hoy ? "Cinco letras, seis intentos. Una palabra nueva cada día, la misma para todos."
        : `Del ${esc(fechaLarga(P.fecha, { day: "numeric", month: "long" }))}. Las pasadas no dan doblones.`}</p></div>
    </section>
  </div>`);
  const t = tablero({
    intentos: P.intentos, estado: P.estado, dificil: dificilIni,
    saldo: CR.yo ? `<a class="qn-saldo" href="#/doblones" title="Tus doblones" aria-label="Tus doblones">${DOBLON}<b>${fmt(P.saldo ?? CR.yo.doblones ?? 0)}</b></a>` : "",
    async enviar(w, dificil, previos) {
      const r = await api("quinta/intento", { palabra: w, fecha: P.fecha, dificil, previos: CR.yo ? [] : previos.map((p) => p.palabra) });
      if (r.ok && !CR.yo) {
        const ints = [...previos, { palabra: r.palabra, colores: r.colores }];
        ls.poner(CLAVE(P.fecha), { intentos: ints, estado: r.estado, solucion: r.solucion, dificil });
      }
      return r;
    },
    alTerminar(r, intentos, dificil) {
      Object.assign(P, r, { estado: r.estado, solucion: r.solucion });
      if (CR.yo && r.monedas) {
        CR.yo.doblones = r.saldo;
        CR.pintarCuenta();
        const s = $(".qn-saldo b", raiz);
        if (s) A()?.numero(s, r.saldo - r.monedas, r.saldo);
      }
      pintarFin(t.fin, P, intentos, dificil);
      setTimeout(() => t.fin.scrollIntoView({ behavior: quieto() ? "auto" : "smooth", block: "nearest" }), 300);
    },
  });
  raiz.append(t.el);
  if (P.estado !== "jugando") pintarFin(t.fin, P, P.intentos, P.dificil);
  else if (!ls.leer(VISTO_TUTO, 0)) setTimeout(tutorial, 400);
  setTimeout(() => A()?.rejilla($$(".qn-t", raiz), 5), 0);
  return raiz;
};

/* ═════════ Libre: sin fin y sin premio ═════════ */
async function libre() {
  const raiz = h(`<div class="qn">
    <section class="hero qn-hero"><div>
      <h1 class="titulo">Quinta <em>libre</em></h1>
      <p class="sub">Todas las palabras que quieras, sin premio y sin presión. Para practicar o para seguir un rato.</p></div>
      <a class="btn sm ghost" href="#/quinta">Volver a la de hoy</a>
    </section><div class="qn-zona"></div></div>`);
  const zona = $(".qn-zona", raiz);

  async function empezar(nueva) {
    let g = nueva ? null : ls.leer(LIBRE);
    if (!g || !g.id) { const r = await api("quinta/libre", {}); g = { id: r.id, intentos: [], estado: "jugando", dificil: !!ls.leer(DIFICIL, 0) }; ls.poner(LIBRE, g); }
    const t = tablero({
      intentos: g.intentos, estado: g.estado, dificil: g.dificil,
      async enviar(w, dificil, previos) {
        let r;
        try { r = await api("quinta/libre/intento", { id: g.id, palabra: w, dificil, previos: previos.map((p) => p.palabra) }); }
        catch (e) { if (e.status === 410) { ls.quitar(LIBRE); avisar("Esa partida caducó: empezamos otra", "🔑"); empezar(true); return { ok: false, motivo: "" }; } throw e; }
        if (r.ok) { g.intentos = [...previos, { palabra: r.palabra, colores: r.colores }]; g.estado = r.estado; g.solucion = r.solucion; g.dificil = dificil; ls.poner(LIBRE, g); }
        return r;
      },
      alTerminar(r, intentos, dificil) {
        pintarFin(t.fin, { estado: r.estado, solucion: r.solucion }, intentos, dificil, { libre: true, otra: () => empezar(true) });
        setTimeout(() => t.fin.scrollIntoView({ behavior: quieto() ? "auto" : "smooth", block: "nearest" }), 300);
      },
    });
    zona.replaceChildren(t.el);
    if (g.estado !== "jugando") pintarFin(t.fin, { estado: g.estado, solucion: g.solucion }, g.intentos, g.dificil, { libre: true, otra: () => empezar(true) });
    else if (!g.intentos.length) A()?.rejilla($$(".qn-t", zona), 5);
  }
  await empezar(false);
  return raiz;
}

/* ═════════ archivo ═════════ */
async function archivo() {
  const r = await api("quinta/archivo");
  const raiz = h(`<div class="qn">
    <section class="hero"><div><h1 class="titulo">Quintas <em>anteriores</em></h1>
      <p class="sub">Todas desde la primera. Se juegan igual, pero solo la del día da doblones.</p></div>
      <a class="btn sm" href="#/quinta">Volver a la de hoy</a></section>
    <div class="qn-archivo">${r.dias.map((d) => {
      const l = CR.yo ? d : (() => { const x = ls.leer(CLAVE(d.fecha)); return x ? { estado: x.estado, intentos: (x.intentos || []).length } : { estado: null, intentos: 0 }; })();
      const txt = l.estado === "ganada" ? `En ${l.intentos} de 6` : l.estado === "perdida" ? "No salió" : l.intentos ? `Vas en ${l.intentos} de 6` : "Sin jugar";
      return `<a class="card qn-dia ${l.estado || ""}" href="#/quinta/${d.fecha}">
        <b>N.º ${d.numero}</b><small>${esc(fechaLarga(d.fecha, { day: "numeric", month: "short" }))}</small><span>${txt}</span></a>`;
    }).join("")}</div></div>`);
  setTimeout(() => A()?.entrar($$(".qn-dia", raiz), .03), 0);
  return raiz;
}

/* ═════════ doblones: saldo, de dónde salen y lo que viene ═════════ */
V.doblones = async () => {
  if (!CR.yo) {
    return h(`<div class="qn">
      <section class="hero"><div><h1 class="titulo">Los <em>doblones</em></h1>
        <p class="sub">La moneda de Críptico. Se ganan jugando y se guardan en tu cuenta para lo que viene pronto.</p></div></section>
      <section class="card pad qn-dob-vacio">${DOBLON}<p>Necesitas una cuenta para juntarlos. Es gratis y solo pide un nombre.</p>
        <div class="fila"><a class="btn pri" href="#/crear">Crear cuenta</a><a class="btn" href="#/entrar">Entrar</a></div></section></div>`);
  }
  const r = await api("monedas");
  const raiz = h(`<div class="qn">
    <section class="hero"><div><h1 class="titulo">Tus <em>doblones</em></h1>
      <p class="sub">La moneda de Críptico. Se acumulan en tu cuenta y no caducan.</p></div></section>
    <div class="qn-dob">
      <section class="card pad qn-dob-saldo">
        <span class="qn-dob-moneda">${DOBLON}</span>
        <div><b class="qn-dob-n">${fmt(r.saldo)}</b><span>doblones</span></div>
      </section>
      <section class="card pad qn-dob-como">
        <h2 class="h2">Cómo se ganan</h2>
        <ul class="qn-tabla">
          <li><span>Ganar la Quinta del día en 1 · 2 · 3 intentos</span><b>60 · 45 · 35</b></li>
          <li><span>En 4 · 5 · 6 intentos</span><b>28 · 22 · 16</b></li>
          <li><span>Jugarla hasta el final aunque no salga</span><b>5</b></li>
          <li><span>Racha: por cada día seguido</span><b>+2, hasta +20</b></li>
          <li><span>Modo difícil</span><b>×1,5</b></li>
        </ul>
        <a class="btn pri" href="#/quinta">Jugar la de hoy</a>
      </section>
      <section class="card pad qn-dob-pronto">
        <h2 class="h2">Muy pronto</h2>
        <p>Guárdalos: dentro de poco habrá en qué gastarlos. Lo que juntes desde hoy te va a servir.</p>
      </section>
      <section class="card pad qn-dob-movs">
        <h2 class="h2">Movimientos</h2>
        ${r.movimientos.length ? `<ul class="qn-tabla">${r.movimientos.map((m) => `<li><span>${esc(m.motivo)}${m.ref ? ` <small>${esc(fechaLarga(m.ref, { day: "numeric", month: "short" }))}</small>` : ""}</span><b>+${fmt(m.cantidad)}</b></li>`).join("")}</ul>`
          : `<p class="tiny">Todavía nada. Gana la Quinta de hoy y aquí aparece tu primer premio.</p>`}
      </section>
    </div></div>`);
  setTimeout(() => A()?.entrar($$(".qn-dob > .card", raiz), .06), 0);
  return raiz;
};

/* El aviso del modo nuevo ahora es un dato en https://pako.lol/avisos.js (lo muestra pako-avisos.js en todas las apps). */
})();
