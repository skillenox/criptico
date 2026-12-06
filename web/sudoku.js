/* críptico · sudoku (alfa): fácil, medio y difícil, con notas, errores y recompensas propias */
"use strict";
(() => {
const { $, $$, esc, fmt, h, api, avisar, logros, av, ico, ICON } = CR.util;
const V = CR.vistas;
const NIVEL = {
  facil: { n: "Fácil", d: "Cada casilla tiene un solo número posible: ideal para calentar." },
  medio: { n: "Medio", d: "Hay que buscar el único lugar de un número en su fila, columna o caja." },
  dificil: { n: "Difícil", d: "Pocas pistas y técnicas de verdad: pares, descartes, paciencia." },
};
const CLAVE = (nv) => "criptico:sudoku:" + nv;            // partida de quien juega sin cuenta
const NOTAS = (id) => "criptico:sudoku-notas:" + id;      // notas y números en rojo (solo en este navegador)
const guardado = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const fila = (i) => Math.floor(i / 9), col = (i) => i % 9, caja = (i) => Math.floor(fila(i) / 3) * 3 + Math.floor(col(i) / 3);
const unidad = (i, t) => [...Array(81).keys()].filter((j) => (t === "f" ? fila(j) === fila(i) : t === "c" ? col(j) === col(i) : caja(j) === caja(i)));
const vecinas = (i) => [...new Set([...unidad(i, "f"), ...unidad(i, "c"), ...unidad(i, "b")])].filter((j) => j !== i);
const REL = { corazon: 0, roto: 1 };
const spr = (k, clase = "") => `<i class="rel ${clase}" style="--i:${REL[k]}" aria-hidden="true"></i>`;

/* ═════════════════ portada: elegir nivel ═════════════════ */
V.sudoku = async (nivel) => {
  if (nivel && NIVEL[nivel]) return jugar(nivel);
  const r = await api("sudoku");
  const ex = CR.yo ? ((await api("yo")).exclusivos || []).filter((x) => ["🧮", "🎲", "🗿"].includes(x.e)) : [];
  const raiz = h(`<div class="sudoku">
    <section class="hero"><div><h1 class="titulo">Sudoku <em>alfa</em></h1>
      <p class="sub">El clásico de nueve por nueve, con puntos para tu cuenta. Está en alfa: puede cambiar y tener detalles por pulir; si ves algo raro, cuéntanos desde el buzón.</p></div></section>
    <div class="su-niveles">${Object.entries(NIVEL).map(([k, x]) => {
      const viva = (r.vivas || {})[k];
      return `<a class="card su-nivel" href="#/sudoku/${k}">
        <div class="su-nivel-cab"><h2 class="h2">${x.n}</h2>${viva ? `<span class="chip teal">En curso</span>` : ""}</div>
        <p>${x.d}</p>
        <dl class="su-datos"><div><dt>Premio</dt><dd>${r.base[k]} pts</dd></div><div><dt>Bono</dt><dd>+25 % en menos de ${Math.round(r.objetivo[k] / 60)} min</dd></div>
          ${CR.yo ? `<div><dt>Ganados</dt><dd>${r.ganadas[k] || 0}</dd></div>` : ""}</dl>
        <span class="btn ${viva ? "pri" : ""}">${viva ? `Seguir · ${viva.llenas} de 81` : "Jugar"}</span></a>`;
    }).join("")}</div>
    <section class="card pad su-premios">
      <h2 class="h2">Lo que se gana aquí</h2>
      <ul class="su-reglas">
        <li>Cada sudoku ganado suma puntos a tu cuenta y al ranking. Cada pista resta un 15 % y cada error un 10 %.</li>
        <li>Tres errores y se acaba la partida, como en Sudoku.com: piensa antes de poner.</li>
        <li>Tres avatares que solo salen del sudoku, y tres logros nuevos.</li>
      </ul>
      ${ex.length ? `<div class="cruci-exclusivos">${ex.map((x) => `<span class="${x.tiene ? "tiene" : "falta"}" title="${esc(x.nombre)}: ${esc(x.como)}">${av(x.e)}<small>${esc(x.tiene ? x.nombre : x.como)}</small></span>`).join("")}</div>`
        : CR.yo ? "" : `<p class="tiny"><a href="#/crear">Crea una cuenta</a> para sumar puntos y ganar los avatares exclusivos.</p>`}
    </section>
  </div>`);
  setTimeout(() => CR.anim.entrar($$(".su-nivel", raiz), .06), 0);
  return raiz;
};

/* ═════════════════ el tablero ═════════════════ */
async function jugar(nivel) {
  // la partida en curso de ese nivel (cuenta: el servidor la recuerda; sin cuenta: este navegador)
  let S = null;
  const est = await api("sudoku");
  const viva = (est.vivas || {})[nivel];
  try {
    if (viva) S = await api("sudoku/" + viva.id);
    else if (!CR.yo && guardado(CLAVE(nivel))) S = await api("sudoku/" + guardado(CLAVE(nivel)));
  } catch (e) { S = null; }
  if (!S || S.estado !== "viva") { S = await api("sudoku/nueva", { nivel }); if (!CR.yo) guardado(CLAVE(nivel), S.id); }

  const loc = JSON.parse(guardado(NOTAS(S.id)) || "{}");
  const notas = loc.notas || {};            // i → [números]
  const malos = loc.malos || {};            // i → número equivocado (se queda en rojo hasta borrarlo)
  const historia = [];                      // para deshacer: notas y borrados
  let sel = S.tablero.indexOf("0"); if (sel < 0) sel = 0;
  let modoNotas = false, ocupado = false, segundos = S.segundos, reloj = null, pausado = false;
  const fin = () => S.estado !== "viva";
  const persistir = () => guardado(NOTAS(S.id), JSON.stringify({ notas, malos }));

  document.body.classList.add("juego");
  const raiz = h(`<div class="su-juego">
    <header class="su-barra">
      <a class="btn sm ghost su-volver" href="#/sudoku" aria-label="Volver a los niveles">${ICON.izq}<span>${esc(S.nombre)}</span></a>
      <span class="chip su-alfa" title="El sudoku está en alfa">Alfa</span>
      <div class="su-errores" role="img"></div>
      <button type="button" class="su-reloj" aria-pressed="false" aria-label="Pausar" title="Pausar (P)">${ico("pausa")}<b>${mmss(segundos)}</b></button>
    </header>
    <p class="su-premio" aria-live="polite"></p>
    <div class="su-marco">
      <div class="su-tablero" role="grid" aria-label="Tablero de sudoku"></div>
      <div class="su-pausa" hidden><p class="h2">En pausa</p><p>El reloj está parado y el tablero, tapado.</p>
        <button type="button" class="btn pri" data-a="seguir">${ico("jugar")}Seguir</button></div>
    </div>
    <div class="su-herr">
      <button type="button" class="su-h" data-a="deshacer">${ico("deshacer")}<span>Deshacer</span></button>
      <button type="button" class="su-h" data-a="borrar">${ico("borrador")}<span>Borrar</span></button>
      <button type="button" class="su-h" data-a="notas" aria-pressed="false">${ico("lapiz")}<span>Notas</span><small class="su-sw">No</small></button>
      <button type="button" class="su-h" data-a="pista">${ico("bombilla")}<span>Pista</span><small class="su-costo"></small></button>
    </div>
    <div class="su-pad" role="group" aria-label="Números">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" class="su-n" data-n="${n}"><b>${n}</b><small></small></button>`).join("")}</div>
    <div class="su-rendir"><button type="button" class="btn sm ghost" data-a="rendir">Rendirme</button></div>
    <div class="su-final"></div>
  </div>`);
  const tablero = $(".su-tablero", raiz);
  // 9 cajas de 3×3: las líneas gruesas salen solas del espacio entre cajas
  for (let b = 0; b < 9; b++) {
    const cj = h(`<div class="su-caja"></div>`);
    for (let k = 0; k < 9; k++) {
      const i = (Math.floor(b / 3) * 3 + Math.floor(k / 3)) * 9 + (b % 3) * 3 + (k % 3);
      cj.append(h(`<button type="button" class="su-c" data-i="${i}" aria-label="Fila ${fila(i) + 1}, columna ${col(i) + 1}"></button>`));
    }
    tablero.append(cj);
  }
  const celda = (i) => tablero.querySelector(`[data-i="${i}"]`);
  const valor = (i) => +S.tablero[i];
  const dada = (i) => S.dadas[i] !== "0";

  function pintarCelda(i) {
    const c = celda(i);
    const v = valor(i) || (fin() && S.solucion ? +S.solucion[i] : 0);
    c.className = "su-c" + (dada(i) ? " dada" : v ? " puesta" : malos[i] ? " mala" : "")
      + (fin() && !valor(i) && S.solucion ? " revelada" : "");
    if (v) c.innerHTML = `<b>${v}</b>`;
    else if (malos[i]) c.innerHTML = `<b>${malos[i]}</b>`;
    else if (notas[i] && notas[i].length) c.innerHTML = `<span class="su-notas">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<i>${notas[i].includes(n) ? n : ""}</i>`).join("")}</span>`;
    else c.innerHTML = "";
  }

  function resaltar() {
    const vs = valor(sel) || +malos[sel] || 0;
    $$(".su-c", tablero).forEach((c) => {
      const i = +c.dataset.i;
      c.classList.toggle("sel", i === sel);
      c.classList.toggle("par", i !== sel && (fila(i) === fila(sel) || col(i) === col(sel) || caja(i) === caja(sel)));
      c.classList.toggle("igual", !!vs && i !== sel && valor(i) === vs);
    });
  }

  function pintarTodo() {
    for (let i = 0; i < 81; i++) pintarCelda(i);
    resaltar();
    pintarBarra();
  }

  function pintarBarra() {
    $(".su-errores", raiz).innerHTML = Array.from({ length: S.max_errores }, (_, k) => spr(k < S.max_errores - S.errores ? "corazon" : "roto", k < S.max_errores - S.errores ? "" : "apagado")).join("");
    $(".su-errores", raiz).setAttribute("aria-label", `${S.errores} de ${S.max_errores} errores`);
    const cuenta = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 81; i++) cuenta[valor(i)]++;
    $$(".su-n", raiz).forEach((b) => {
      const n = +b.dataset.n, quedan = 9 - cuenta[n];
      b.querySelector("small").textContent = quedan || "";
      b.disabled = quedan === 0 || fin();
      b.classList.toggle("hecho", quedan === 0);
    });
    // el premio que queda (lo mismo que calcula el servidor; el bono de rapidez se suma al final)
    if (CR.yo && !fin()) {
      const ahora = Math.max(1, Math.round(S.base * Math.max(.3, 1 - .15 * S.pistas - .1 * S.errores)));
      const trasPista = Math.max(1, Math.round(S.base * Math.max(.3, 1 - .15 * (S.pistas + 1) - .1 * S.errores)));
      $(".su-premio", raiz).innerHTML = `Premio <b>${CR.valorHtml(S.base, ahora)}</b> · +25 % si terminas antes de ${mmss(S.objetivo)}`;
      $(".su-costo", raiz).textContent = `−${ahora - trasPista}`;
    } else if (!CR.yo && !fin()) $(".su-premio", raiz).innerHTML = `<a href="#/crear">Crea una cuenta</a> para sumar puntos`;
  }

  /* ── las animaciones que hacen que valga la pena: nada se mueve de sitio, la luz recorre el tablero ── */
  const destello = (celdas, color = "171,246,0", base = 0, paso = 35) => {
    if (quieto()) return;
    celdas.forEach((c, k) => c.animate([{ boxShadow: `inset 0 0 0 40px rgba(${color},0)` }, { boxShadow: `inset 0 0 0 40px rgba(${color},.7)` }, { boxShadow: `inset 0 0 0 40px rgba(${color},0)` }],
      { duration: 520, delay: base + k * paso, easing: "ease-in-out" }));
  };
  function celebrar(i) {
    // fila, columna y caja que se completaron con este número: la luz sale desde la casilla puesta
    const hechas = ["f", "c", "b"].map((t) => unidad(i, t)).filter((u) => u.every((j) => valor(j)));
    hechas.forEach((u, n) => destello(u.slice().sort((a, b) => dist(a, i) - dist(b, i)).map(celda), "171,246,0", n * 90));
    return hechas.length;
  }
  const dist = (a, b) => Math.abs(fila(a) - fila(b)) + Math.abs(col(a) - col(b));
  function caer(c) {
    if (quieto() || !window.gsap || !c) return;
    gsap.fromTo(c.querySelector("b"), { y: -8, opacity: 0 }, { y: 0, opacity: 1, duration: .24, ease: "power3.out", clearProps: "transform,opacity" });
  }

  async function poner(n) {
    if (fin() || ocupado || pausado || dada(sel) || valor(sel)) return;
    if (modoNotas) {
      const antes = (notas[sel] || []).slice();
      notas[sel] = antes.includes(n) ? antes.filter((x) => x !== n) : [...antes, n].sort();
      historia.push({ i: sel, notas: antes, malo: malos[sel] });
      delete malos[sel];
      persistir(); pintarCelda(sel); resaltar();
      return;
    }
    if (+malos[sel] === n) return;
    ocupado = true;
    const i = sel;
    try {
      const r = await api(`sudoku/${S.id}/poner`, { i, v: n });
      S = r.sudoku;
      if (r.ok) {
        delete malos[i]; delete notas[i];
        vecinas(i).forEach((j) => { if (notas[j]) notas[j] = notas[j].filter((x) => x !== n); });   // la nota sobra en las vecinas
        persistir();
        pintarTodo();
        caer(celda(i));
        const completas = celebrar(i);
        if (completas && navigator.vibrate) navigator.vibrate(12);
        const cuenta = [...S.tablero].filter((x) => +x === n).length;
        if (cuenta === 9) destello([$(`.su-n[data-n="${n}"]`, raiz)], "171,246,0", 0, 0);
        if (S.estado === "ganada") return ganar(r);
      } else {
        historia.push({ i, notas: (notas[i] || []).slice(), malo: malos[i] });
        malos[i] = n;
        persistir();
        pintarTodo();
        const c = celda(i);
        caer(c);
        destello([c], "216,24,24", 0, 0);
        CR.anim.corazon($$(".su-errores .rel", raiz)[S.max_errores - S.errores]);
        if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
        if (S.estado === "perdida") return perder();
      }
    } catch (e) { avisar(e.message, "⚠️"); }
    ocupado = false;
  }

  function borrar() {
    if (fin() || pausado || dada(sel) || valor(sel)) return;
    if (!malos[sel] && !(notas[sel] || []).length) return;
    historia.push({ i: sel, notas: (notas[sel] || []).slice(), malo: malos[sel] });
    delete malos[sel]; delete notas[sel];
    persistir(); pintarCelda(sel); resaltar();
  }

  function deshacer() {
    const h0 = historia.pop();
    if (!h0 || fin() || pausado) { if (h0) historia.push(h0); return; }
    if (h0.notas && h0.notas.length) notas[h0.i] = h0.notas; else delete notas[h0.i];
    if (h0.malo) malos[h0.i] = h0.malo; else delete malos[h0.i];
    sel = h0.i;
    persistir(); pintarCelda(h0.i); resaltar();
  }

  async function pista() {
    if (fin() || ocupado || pausado) return;
    ocupado = true;
    try {
      const r = await api(`sudoku/${S.id}/pista`, { i: !valor(sel) && !dada(sel) ? sel : -1 });
      S = r.sudoku;
      delete malos[r.i]; delete notas[r.i];
      vecinas(r.i).forEach((j) => { if (notas[j]) notas[j] = notas[j].filter((x) => x !== r.v); });
      persistir();
      sel = r.i;
      pintarTodo();
      caer(celda(r.i));
      destello([celda(r.i)], "255,201,74", 0, 0);
      celebrar(r.i);
      if (S.estado === "ganada") return ganar(r);
    } catch (e) { avisar(e.message, "⚠️"); }
    ocupado = false;
  }

  function terminar() {
    clearInterval(reloj);
    $(".su-reloj", raiz).disabled = true;
    guardado(NOTAS(S.id), null);
    if (!CR.yo) guardado(CLAVE(nivel), null);
    document.body.classList.remove("juego");
    $(".su-herr", raiz).hidden = true;
    $(".su-pad", raiz).hidden = true;
    $(".su-rendir", raiz).hidden = true;
    $(".su-premio", raiz).textContent = "";
    ocupado = false;
  }

  function ganar(r) {
    terminar();
    // la ola: diagonal desde la esquina, toda la tabla se ilumina una vez
    const todas = [...Array(81).keys()].sort((a, b) => (fila(a) + col(a)) - (fila(b) + col(b))).map(celda);
    destello(todas, "171,246,0", 150, 9);
    setTimeout(() => CR.util.confeti(), 700);
    const avs = r.avatares || [];
    $(".su-final", raiz).innerHTML = `<section class="card pad su-fin">
      <h2 class="h2">¡Sudoku resuelto!</h2>
      <dl class="su-datos"><div><dt>Tiempo</dt><dd>${mmss(r.segundos ?? segundos)}${r.rapido ? " · bono +25 %" : ""}</dd></div>
        <div><dt>Errores</dt><dd>${S.errores} de ${S.max_errores}</dd></div><div><dt>Pistas</dt><dd>${S.pistas}</dd></div>
        ${r.puntos ? `<div><dt>Puntos</dt><dd>+${r.puntos}</dd></div>` : ""}</dl>
      ${r.puntos_sin_cuenta ? `<p class="tiny">Con una cuenta habrías sumado ${r.puntos_sin_cuenta} puntos. <a href="#/crear">Créala gratis</a>.</p>` : ""}
      ${avs.length ? `<div class="cruci-nuevo-av">${avs.map((x) => `<div>${av(x.e)}<b>¡Avatar exclusivo: ${esc(x.nombre)}!</b><span>Póntelo en Perfil › Ajustes.</span></div>`).join("")}</div>` : ""}
      <div class="fila" style="margin-top:14px"><button class="btn pri" type="button" data-a="otro">Otro ${esc(NIVEL[nivel].n.toLowerCase())}</button><a class="btn" href="#/sudoku">Cambiar de nivel</a></div>
    </section>`;
    logros(r.logros);
    if (avs.length) avisar(`Nuevo avatar exclusivo: ${avs[0].nombre}`, "🎁");
    CR.util.api("yo").catch(() => {});
    $('[data-a="otro"]', raiz).addEventListener("click", otro);
    setTimeout(() => $(".su-final", raiz).scrollIntoView({ behavior: "smooth", block: "start" }), 900);
  }

  function perder(rendido) {
    terminar();
    pintarTodo();
    $(".su-final", raiz).innerHTML = `<section class="card pad su-fin">
      <h2 class="h2">${rendido ? "Te rendiste" : "Tres errores: se acabó"}</h2>
      <p>En gris quedó la solución, para que veas dónde estaba cada número.</p>
      <div class="fila" style="margin-top:14px"><button class="btn pri" type="button" data-a="otro">Intentar otro</button><a class="btn" href="#/sudoku">Cambiar de nivel</a></div>
    </section>`;
    $('[data-a="otro"]', raiz).addEventListener("click", otro);
    setTimeout(() => $(".su-final", raiz).scrollIntoView({ behavior: "smooth", block: "start" }), 300);
  }

  async function otro() {
    try { const n = await api("sudoku/nueva", { nivel }); if (!CR.yo) guardado(CLAVE(nivel), n.id); CR.navegar(); } catch (e) { avisar(e.message, "⚠️"); }
  }

  /* ── entrada: toques, número del teclado en pantalla y teclado físico ── */
  /* ── la pausa: el tablero se tapa y el reloj del servidor se para (no cuenta para el bono) ── */
  function verPausa() {
    raiz.classList.toggle("pausado", pausado);
    $(".su-pausa", raiz).hidden = !pausado;
    const b = $(".su-reloj", raiz);
    b.setAttribute("aria-pressed", String(pausado));
    b.setAttribute("aria-label", pausado ? "Seguir" : "Pausar");
    b.title = pausado ? "Seguir (P)" : "Pausar (P)";
    b.querySelector("svg").outerHTML = ico(pausado ? "jugar" : "pausa");
    $$(".su-h, .su-n", raiz).forEach((x) => x.toggleAttribute("inert", pausado));
    if (pausado) $('[data-a="seguir"]', raiz).focus({ preventScroll: true });
  }
  async function pausar(si) {
    if (fin() || si === pausado) return;
    pausado = si; verPausa();
    try { const r = await api(`sudoku/${S.id}/pausa`, { pausar: si }); segundos = r.segundos; $(".su-reloj b", raiz).textContent = mmss(segundos); }
    catch (e) { avisar(e.message, "⚠️"); }
  }
  // al salir de la página o esconder la pestaña se pausa sola (keepalive: llega aunque se cierre)
  const pausarAlSalir = () => {
    if (fin() || pausado) return;
    pausado = true;
    try { fetch(`/api/sudoku/${S.id}/pausa`, { method: "POST", keepalive: true, credentials: "same-origin",
      headers: { "X-Criptico": "1", "Content-Type": "application/json" }, body: '{"pausar":true}' }); } catch (e) { /* sin red */ }
    if (raiz.isConnected) verPausa();
  };
  const alOcultar = () => {
    if (!raiz.isConnected) return document.removeEventListener("visibilitychange", alOcultar);
    if (document.hidden) pausarAlSalir();
  };
  document.addEventListener("visibilitychange", alOcultar);
  // salir a otra ventana (la pestaña sigue "visible" pero ya no estás jugando) también pausa
  const alPerderFoco = () => {
    if (!raiz.isConnected) return window.removeEventListener("blur", alPerderFoco);
    pausarAlSalir();
  };
  window.addEventListener("blur", alPerderFoco);
  $(".su-reloj", raiz).addEventListener("click", () => pausar(!pausado));
  // rendirse pide un segundo toque (se desarma solo a los 4 s)
  let seguro = null;
  $('[data-a="rendir"]', raiz).addEventListener("click", async (e) => {
    const b = e.currentTarget;
    if (fin() || ocupado) return;
    if (!seguro) {
      b.textContent = "¿Seguro? Toca otra vez";
      seguro = setTimeout(() => { seguro = null; b.textContent = "Rendirme"; }, 4000);
      return;
    }
    clearTimeout(seguro); seguro = null;
    ocupado = true;
    try { S = await api(`sudoku/${S.id}/rendir`, {}); pausado = false; verPausa(); perder(true); }
    catch (err) { ocupado = false; b.textContent = "Rendirme"; avisar(err.message, "⚠️"); }
  });
  $('[data-a="seguir"]', raiz).addEventListener("click", () => pausar(false));

  tablero.addEventListener("click", (e) => { const c = e.target.closest(".su-c"); if (c) { sel = +c.dataset.i; resaltar(); } });
  $(".su-pad", raiz).addEventListener("click", (e) => { const b = e.target.closest(".su-n"); if (b) poner(+b.dataset.n); });
  $(".su-herr", raiz).addEventListener("click", (e) => {
    const b = e.target.closest(".su-h"); if (!b) return;
    const a = b.dataset.a;
    if (a === "deshacer") deshacer();
    else if (a === "borrar") borrar();
    else if (a === "pista") pista();
    else if (a === "notas") { modoNotas = !modoNotas; b.setAttribute("aria-pressed", String(modoNotas)); b.querySelector(".su-sw").textContent = modoNotas ? "Sí" : "No"; raiz.classList.toggle("anotando", modoNotas); }
  });
  const teclas = (e) => {
    if (!raiz.isConnected) return document.removeEventListener("keydown", teclas);
    if (e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    if (!e.ctrlKey && e.key.toLowerCase() === "p" && !fin()) { e.preventDefault(); return pausar(!pausado); }
    if (pausado) return;
    if ((e.ctrlKey && e.key.toLowerCase() === "z")) { e.preventDefault(); return deshacer(); }
    if (e.ctrlKey) return;
    const mov = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (mov) { e.preventDefault(); const j = sel + mov; if (j >= 0 && j < 81 && (Math.abs(mov) === 9 || fila(j) === fila(sel))) { sel = j; resaltar(); } return; }
    if (/^[1-9]$/.test(e.key)) { e.preventDefault(); return poner(+e.key); }
    if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") { e.preventDefault(); return borrar(); }
    if (e.key.toLowerCase() === "n") { e.preventDefault(); $('[data-a="notas"]', raiz).click(); }
  };
  document.addEventListener("keydown", teclas);

  // el reloj solo corre con la pestaña a la vista
  // y manda un latido cada 15 s: si el servidor deja de oírlo (cerraste, bloqueaste el celular, se cayó la red),
  // el reloj queda parado en el último latido aunque el aviso de salida no haya llegado
  const latir = async () => {
    try { const r = await api(`sudoku/${S.id}/latido`, {}); if (r.pausa && !pausado && !fin()) { pausado = true; verPausa(); } }
    catch (e) { /* sin red: el servidor para el reloj solo */ }
  };
  let ticks = 0;
  if (!fin()) latir();
  reloj = setInterval(() => {
    if (!raiz.isConnected) { clearInterval(reloj); return pausarAlSalir(); }
    if (document.hidden || fin() || pausado) return;
    if (++ticks % 15 === 0) latir();
    segundos++;
    $(".su-reloj b", raiz).textContent = mmss(segundos);
    $(".su-reloj", raiz).classList.toggle("pasado", segundos > S.objetivo);
  }, 1000);

  pintarTodo();
  if (S.pausa && !fin()) { pausado = true; verPausa(); }
  // la entrada: las casillas se encienden en diagonal, pero solo cuando el tablero ya está en la página
  // (las animaciones de algo que aún no se ve se quedan congeladas)
  if (!quieto() && window.gsap) {
    const empezar = (n = 0) => {
      if (!raiz.isConnected) return n < 120 && requestAnimationFrame(() => empezar(n + 1));
      gsap.fromTo($$(".su-c", tablero), { opacity: 0 }, { opacity: 1, duration: .26, ease: "power2.out", clearProps: "opacity",
        delay: (k, el) => (fila(+el.dataset.i) + col(+el.dataset.i)) * .018 });
    };
    requestAnimationFrame(() => empezar());
  }
  if (fin()) { terminar(); pintarTodo(); }
  return raiz;
}
})();
