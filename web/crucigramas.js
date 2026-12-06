/* críptico · crucigramas: críptico (pistas crípticas) y clásico (solo definiciones) */
"use strict";
(() => {
const { $, $$, esc, fmt, h, api, avisar, logros, av, ICON } = CR.util;
const V = CR.vistas;
const NOMBRE = { criptico: "Crucigrama críptico", dificil: "Críptico difícil", experto: "Críptico experto", clasico: "Crucigrama clásico" };
const PESTANA = { criptico: "Críptico", dificil: "Difícil", experto: "Experto", clasico: "Clásico" };
const DESCRIPCION = {
  criptico: "Cada palabra tiene una pista críptica: definición más juego de palabras. Los cruces te dan letras para descifrar las difíciles.",
  dificil: "Sin comillas ni avisos claros: el juego de palabras se esconde en una frase que parece normal. Piezas como «cien» = C o «sodio» = NA.",
  experto: "Jugadas compuestas y nada literal: símbolos químicos, códigos de país, ríos, dioses y números romanos. Ten un buscador a mano.",
  clasico: "Crucigrama de siempre: cada palabra tiene solo su definición. Ideal para calentar o para jugar sin trucos.",
};
const LOCAL = (id) => "criptico:cruci:" + id;
const local = (id, v) => {
  try { if (v === undefined) return localStorage.getItem(LOCAL(id)) || ""; localStorage.setItem(LOCAL(id), v); } catch (e) { return ""; }
};
const esLetra = (ch) => /^\p{L}$/u.test(ch);
const normal = (ch) => { const u = ch.toUpperCase(); return u === "Ñ" ? u : u.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); };

function recompensasHtml(r) {
  const ex = r.exclusivos || [];
  return `<section class="card pad cruci-premios">
    <p class="eyebrow">Al terminar un crucigrama</p>
    <ul class="cruci-premios-lista">
      <li><b>${r.base.criptico} pts</b> el críptico, <b>${r.base.dificil}</b> el difícil, <b>${r.base.experto}</b> el experto y <b>${r.base.clasico}</b> el clásico (cada letra revelada resta un 5 %)</li>
      <li><b>+1 comodín</b> para las pistas del día</li>
      <li><b>+1 escudo de racha</b> cada dos crucigramas</li>
      <li><b>Avatares exclusivos</b> que no se consiguen de otra forma</li>
    </ul>
    ${ex.length ? `<div class="cruci-exclusivos">${ex.map((x) => `<span class="${x.tiene ? "tiene" : "falta"}" title="${esc(x.nombre)}: ${esc(x.como)}">${av(x.e)}<small>${esc(x.tiene ? x.nombre : x.como)}</small></span>`).join("")}</div>` : ""}
    ${CR.yo ? "" : `<p class="tiny" style="margin-top:12px"><a href="#/crear">Crea una cuenta</a> para ganar las recompensas: sin cuenta puedes jugar, pero no se guardan.</p>`}
  </section>`;
}

/* ═════════════════ lista ═════════════════ */
V.crucigramas = async (tipo = "criptico") => {
  if (!NOMBRE[tipo]) tipo = "criptico";
  const r = await api("crucigramas");
  const lista = r.tipos[tipo];
  const hechos = lista.filter((c) => c.estado === "terminado").length;
  // sin cuenta, el avance vive en este navegador
  if (!CR.yo) lista.forEach((c) => { const l = local(c.id); if (l.trim() && c.estado === "nuevo") { c.estado = "empezado"; c.avance = 0; } });
  const encurso = lista.filter((c) => c.estado === "empezado");
  return h(`<div>
    <section class="hero"><div><p class="eyebrow">Crucigramas</p><h1 class="titulo">Cruza las <em>palabras</em></h1>
      <p class="sub">${DESCRIPCION[tipo]}</p></div></section>
    <div class="cruci-tabs" role="tablist">
      ${Object.keys(PESTANA).filter((k) => r.tipos[k] && r.tipos[k].length).map((k) => `<a role="tab" href="#/crucigramas/${k}" aria-selected="${tipo === k}">${PESTANA[k]}</a>`).join("")}
    </div>
    <p class="tiny" style="margin:0 0 12px">${hechos} de ${lista.length} terminados${encurso.length ? ` · ${encurso.length} en curso` : ""}</p>
    <div class="dias">${lista.map((c) => `<a class="dia-t cruci-t ${c.estado === "terminado" ? "superado" : c.estado === "empezado" ? "encurso" : ""}" href="#/crucigrama/${c.id}"${c.estado === "empezado" ? ` style="--p:${c.avance || 0}%"` : ""}>
      <b>#${c.numero}</b><span>${c.palabras} palabras</span>
      ${c.estado === "empezado" ? `<span class="en-curso">Sigue${c.avance ? ` · ${c.avance} %` : ""}</span>`
        : `<span>${c.estado === "terminado" ? "Terminado" : "Nuevo"}</span>`}</a>`).join("")}</div>
    <div style="margin-top:22px">${recompensasHtml(r)}</div>
  </div>`);
};

/* ═════════════════ jugar ═════════════════ */
V.crucigrama = async (id) => {
  const C = await api("crucigramas/" + encodeURIComponent(id));
  const T = C.tam;
  const E = C.entradas;
  const celdasDe = (e) => Array.from({ length: e.len }, (_, k) => (e.dir === "h" ? [e.x + k, e.y] : [e.x, e.y + k]));
  const clave = (x, y) => y * T + x;
  const blancas = new Set();
  const numeros = {};
  E.forEach((e) => { celdasDe(e).forEach(([x, y]) => blancas.add(clave(x, y))); numeros[clave(e.x, e.y)] = e.n; });
  // se dibuja solo el rectángulo que ocupan las palabras (sin bordes negros vacíos)
  const usadas = [...blancas].map((k) => [k % T, Math.floor(k / T)]);
  const X0 = Math.min(...usadas.map((c) => c[0])), X1 = Math.max(...usadas.map((c) => c[0]));
  const Y0 = Math.min(...usadas.map((c) => c[1])), Y1 = Math.max(...usadas.map((c) => c[1]));
  let letras = Array.from({ length: T * T }, (_, k) => ((C.letras || local(id) || "")[k] || " ").replace(/[^\p{L}]/u, " "));
  if (C.terminado && C.soluciones) C.soluciones.forEach((s) => celdasDe(E[s.i]).forEach(([x, y], k) => (letras[clave(x, y)] = s.a[k])));
  const fijas = new Set();          // casillas reveladas o de palabras comprobadas: no se borran
  let terminado = !!C.terminado;
  let revelados = C.revelados || 0;
  // el premio: base menos un 5 % por letra revelada (como mucho baja al 30 %); solo cuenta con cuenta
  const premio = (n) => Math.max(1, Math.round(C.base * Math.max(.3, 1 - .05 * n)));
  let entrada = E[0];
  let cur = [E[0].x, E[0].y];
  let guardarT = null;

  const raiz = h(`<div class="cruci">
    <section class="hero" style="margin-bottom:12px"><div><p class="eyebrow"><a href="#/crucigramas/${C.lista || C.tipo}">${esc(C.nombre)}</a> · #${C.numero}</p>
      <h1 class="titulo" style="font-size:clamp(30px,4vw,44px)">${PESTANA[C.lista || C.tipo] || "Críptico"} <em>#${C.numero}</em></h1></div></section>
    <div class="cruci-juego">
      <div class="cruci-izq">
        <div class="cruci-acc">
          <a class="btn sm ghost cruci-volver" href="#/crucigramas/${C.lista || C.tipo}" aria-label="Volver a la lista">${ICON.izq}<span>${PESTANA[C.lista || C.tipo] || "Críptico"} #${C.numero}</span></a>
          <button class="btn sm pri" type="button" data-a="comprobar">${ICON.check}Comprobar</button>
          <button class="btn sm" type="button" data-a="letra">${ICON.bombilla}Letra<small class="costo"></small></button>
          <button class="btn sm" type="button" data-a="palabra">Palabra<small class="costo"></small></button>
        </div>
        <p class="cruci-premio" hidden></p>
        <div class="cruci-rejilla" style="--t:${X1 - X0 + 1}" role="grid" aria-label="Cuadrícula del crucigrama"></div>
        <p class="msg" role="status"></p>
        <div class="cruci-abajo">
          <div class="cruci-pista" aria-live="polite">
            <button type="button" class="cp-flecha" data-a="ant" aria-label="Pista anterior">${ICON.izq}</button>
            <div class="cp-txt"></div>
            <button type="button" class="cp-flecha" data-a="sig" aria-label="Pista siguiente">${ICON.der}</button>
          </div>
        </div>
      </div>
      <div class="cruci-listas">
        <section><h3>Horizontales</h3><ol data-dir="h"></ol></section>
        <section><h3>Verticales</h3><ol data-dir="v"></ol></section>
      </div>
    </div>
    <div class="cruci-final"></div>
  </div>`);
  const rej = $(".cruci-rejilla", raiz);
  const msg = $(".msg", raiz);
  const A = CR.anim;
  const teclado = CR.Teclado((k) => {
    if (!raiz.isConnected) return;
    if (k === "ok") comprobar();
    else if (k === "borrar") borrar();
    else escribir(k);
  });
  $(".cruci-abajo", raiz).append(teclado.el);
  document.body.classList.add("juego");
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const k = clave(x, y);
    rej.append(blancas.has(k)
      ? h(`<button type="button" class="cc" data-x="${x}" data-y="${y}" aria-label="Casilla ${x + 1}, ${y + 1}">${numeros[k] ? `<i>${numeros[k]}</i>` : ""}<b></b></button>`)
      : h(`<span class="cc negra" aria-hidden="true"></span>`));
  }
  ["h", "v"].forEach((d) => {
    $(`ol[data-dir="${d}"]`, raiz).innerHTML = E.filter((e) => e.dir === d).map((e) =>
      `<li data-i="${e.i}"><b>${e.n}</b><span>${esc(e.pista)} <small>(${e.len})</small></span></li>`).join("");
  });

  const celda = (x, y) => rej.querySelector(`[data-x="${x}"][data-y="${y}"]`);
  const entradasEn = (x, y) => E.filter((e) => celdasDe(e).some(([a, b]) => a === x && b === y));

  function pintar() {
    $$(".cc[data-x]", rej).forEach((c) => {
      const x = +c.dataset.x, y = +c.dataset.y;
      c.querySelector("b").textContent = letras[clave(x, y)].trim();
      c.classList.toggle("en", celdasDe(entrada).some(([a, b]) => a === x && b === y));
      c.classList.toggle("cur", x === cur[0] && y === cur[1]);
      c.classList.toggle("fija", fijas.has(clave(x, y)) || terminado);
    });
    $$(".cruci-listas li", raiz).forEach((li) => li.classList.toggle("sel", +li.dataset.i === entrada.i));
    pintarCostos();
    $(".cp-txt", raiz).innerHTML = `<span class="cp-n">${entrada.n} ${entrada.dir === "h" ? "Horizontal" : "Vertical"}<button type="button" class="cp-rep" data-a="reportar" aria-label="Reportar esta pista">${ICON.reportar}Reportar</button></span><span class="cp-t">${esc(entrada.pista)} <small>(${entrada.len})</small></span>`;
  }

  function pintarCostos() {
    if (!CR.yo || terminado || !C.base) return;
    // revelar solo cobra las letras que faltan o están mal: se muestra lo que cuestan las vacías
    const faltan = celdasDe(entrada).filter(([x, y]) => !fijas.has(clave(x, y)) && !letras[clave(x, y)].trim()).length;
    const ahora = premio(revelados);
    const tras = (n) => ahora - premio(revelados + n);
    const curVacia = !fijas.has(clave(cur[0], cur[1]));
    $(".cruci-premio", raiz).hidden = false;
    $(".cruci-premio", raiz).innerHTML = `Premio <b>${CR.valorHtml(C.base, ahora)}</b>`;
    $('[data-a="letra"] .costo', raiz).textContent = curVacia && tras(1) ? `−${tras(1)}` : "";
    $('[data-a="palabra"] .costo', raiz).textContent = faltan && tras(faltan) ? `−${tras(faltan)}` : "";
  }

  function guardar() {
    const s = letras.join("");
    local(id, s);
    if (!CR.yo || terminado) return;
    clearTimeout(guardarT);
    guardarT = setTimeout(() => api(`crucigramas/${id}/letras`, { letras: s }, "PUT").catch(() => {}), 1200);
  }

  function elegir(e, xy) {
    entrada = e;
    cur = xy || celdasDe(e).find(([x, y]) => !letras[clave(x, y)].trim()) || [e.x, e.y];
    pintar();
  }

  function mover(paso) {
    const cs = celdasDe(entrada);
    const i = cs.findIndex(([x, y]) => x === cur[0] && y === cur[1]);
    const j = i + paso;
    if (j >= 0 && j < cs.length) cur = cs[j];
    else if (paso > 0) {   // al terminar una palabra, a la siguiente sin completar
      const resto = [...E.slice(entrada.i + 1), ...E.slice(0, entrada.i)];
      const sig = resto.find((e) => celdasDe(e).some(([x, y]) => !letras[clave(x, y)].trim()));
      if (sig) { entrada = sig; cur = celdasDe(sig).find(([x, y]) => !letras[clave(x, y)].trim()); }
    }
    pintar();
  }

  function escribir(ch) {
    if (terminado) return;
    const k = clave(cur[0], cur[1]);
    if (!fijas.has(k)) letras[k] = normal(ch);
    $$(".cc.mal", rej).forEach((c) => c.classList.remove("mal"));
    const c = celda(cur[0], cur[1]);
    guardar();
    mover(1);
    if (c && window.gsap && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      gsap.fromTo(c.querySelector("b"), { y: -5, opacity: .3 }, { y: 0, opacity: 1, duration: .18, ease: "power2.out", clearProps: "transform,opacity" });
  }

  function borrar() {
    if (terminado) return;
    const k = clave(cur[0], cur[1]);
    if (letras[k].trim() && !fijas.has(k)) letras[k] = " ";
    else { mover(-1); const k2 = clave(cur[0], cur[1]); if (!fijas.has(k2)) letras[k2] = " "; }
    guardar(); pintar();
  }

  rej.addEventListener("click", (ev) => {
    const c = ev.target.closest(".cc[data-x]");
    if (!c) return;
    const x = +c.dataset.x, y = +c.dataset.y;
    const es = entradasEn(x, y);
    // segundo toque en la misma casilla: cambia de dirección
    const misma = x === cur[0] && y === cur[1];
    const e = misma && es.length > 1 ? es.find((q) => q !== entrada) : es.find((q) => q.dir === entrada.dir) || es[0];
    elegir(e, [x, y]);
  });
  $$(".cruci-listas li", raiz).forEach((li) => li.addEventListener("click", () => {
    elegir(E[+li.dataset.i]);
    if (innerWidth < 760) $(".cruci-pista", raiz).scrollIntoView({ behavior: "smooth", block: "center" });
  }));
  $$(".cp-flecha", raiz).forEach((b) => b.addEventListener("click", () =>
    elegir(E[(entrada.i + (b.dataset.a === "sig" ? 1 : E.length - 1)) % E.length])));
  // tocar la pista cambia de dirección en la casilla actual (como en los crucigramas de periódico)
  $(".cp-txt", raiz).addEventListener("click", () => { const otra = entradasEn(cur[0], cur[1]).find((q) => q !== entrada); if (otra) elegir(otra, cur); });
  const flechasFn = (ev) => {
    if (!raiz.isConnected) return document.removeEventListener("keydown", flechasFn);
    const flechas = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (flechas[ev.key]) {
      ev.preventDefault();
      const [dx, dy] = flechas[ev.key];
      let [x, y] = [cur[0] + dx, cur[1] + dy];
      while (x >= X0 && y >= Y0 && x <= X1 && y <= Y1 && !blancas.has(clave(x, y))) { x += dx; y += dy; }
      if (blancas.has(clave(x, y))) {
        const es = entradasEn(x, y);
        elegir(es.find((q) => q.dir === (dx ? "h" : "v")) || es[0], [x, y]);
      }
    } else if (ev.key === "Tab") { ev.preventDefault(); elegir(E[(entrada.i + (ev.shiftKey ? E.length - 1 : 1)) % E.length]); }
  };
  document.addEventListener("keydown", flechasFn);

  async function comprobar() {
    if (terminado) return;
    try {
      const r = await api(`crucigramas/${id}/comprobar`, { letras: letras.join("") });
      const nuevasBien = r.bien.filter((i) => !celdasDe(E[i]).every(([x, y]) => fijas.has(clave(x, y))));
      r.bien.forEach((i) => celdasDe(E[i]).forEach(([x, y]) => fijas.add(clave(x, y))));
      r.mal.forEach((i) => celdasDe(E[i]).forEach(([x, y]) => celda(x, y).classList.add("mal")));
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        rej.querySelectorAll(".cc.mal").forEach((c) => c.animate([{ boxShadow: "inset 0 0 0 40px rgba(216,24,24,.55)" }, { boxShadow: "inset 0 0 0 40px rgba(216,24,24,0)" }], { duration: 600, easing: "ease-out" }));
      nuevasBien.forEach((i, n) => setTimeout(() => A.bien(celdasDe(E[i]).map(([x, y]) => celda(x, y))), n * 120));
      $$(".cruci-listas li", raiz).forEach((li) => li.classList.toggle("hecha", r.bien.includes(+li.dataset.i)));
      if (r.completo) return final(r);
      msg.className = "msg" + (r.mal.length ? " mal" : "");
      msg.textContent = `${r.bien.length} de ${E.length} palabras bien.` + (r.mal.length ? ` ${r.mal.length} ${r.mal.length === 1 ? "tiene" : "tienen"} algún error (en rojo).` : "") + (r.vacias.length ? ` Faltan ${r.vacias.length} por llenar.` : "");
      pintar();
    } catch (e) { avisar(e.message, "⚠️"); }
  }

  async function revelar(todo) {
    if (terminado) return;
    try {
      const r = await api(`crucigramas/${id}/revelar`, todo ? { i: entrada.i, letras: letras.join("") } : { i: entrada.i, x: cur[0], y: cur[1], letras: letras.join("") });
      revelados += r.nuevas || 0;
      r.letras.forEach((l) => { letras[clave(l.x, l.y)] = l.l; fijas.add(clave(l.x, l.y)); });
      guardar();
      const dadas = r.letras.map((l) => celda(l.x, l.y));
      if (todo) mover(99); else mover(1);
      A.revela(dadas);
      if (r.nuevas && CR.yo) msg.textContent = `Revelaste ${r.nuevas} ${r.nuevas === 1 ? "letra" : "letras"}: cada una resta un 5 % de los puntos.`;
      if (letras.every((l, k) => !blancas.has(k) || l.trim())) comprobar();
    } catch (e) { avisar(e.message, "⚠️"); }
  }

  function final(r) {
    terminado = true;
    if (r.soluciones) r.soluciones.forEach((s) => celdasDe(E[s.i]).forEach(([x, y], k) => (letras[clave(x, y)] = s.a[k])));
    local(id, letras.join(""));
    pintar();
    msg.textContent = "";
    $$(".cruci-acc .btn", raiz).forEach((b) => (b.disabled = true));
    $(".cruci-abajo", raiz).hidden = true;
    document.body.classList.remove("juego");
    A.bien([...rej.querySelectorAll(".cc[data-x]")]);
    if (r.puntos) CR.util.confeti();
    const premios = [];
    if (r.puntos) premios.push(`<b>+${r.puntos} puntos</b>`);
    if ((r.premios || []).includes("comodin")) premios.push("<b>+1 comodín</b>");
    if ((r.premios || []).includes("escudo")) premios.push("<b>+1 escudo de racha</b>");
    const avs = r.avatares || [];
    $(".cruci-final", raiz).innerHTML = `<section class="card pad cruci-fin">
      <p class="eyebrow">¡Terminado!</p><h2 class="h2">Crucigrama completo</h2>
      ${premios.length ? `<p class="cruci-fin-premios">${premios.join(" · ")}</p>` : CR.yo ? `<p class="tiny">Este ya lo habías terminado: las recompensas se dan una vez.</p>` : `<p class="tiny"><a href="#/crear">Crea una cuenta</a> para ganar puntos, comodines, escudos y avatares exclusivos.</p>`}
      ${r.premios && !r.premios.includes("escudo") && r.siguiente_escudo ? `<p class="tiny">Con ${r.siguiente_escudo === 1 ? "uno más" : "dos más"} ganas un escudo de racha.</p>` : ""}
      ${avs.length ? `<div class="cruci-nuevo-av">${avs.map((x) => `<div>${av(x.e)}<b>¡Avatar exclusivo: ${esc(x.nombre)}!</b><span>Póntelo en Perfil › Ajustes.</span></div>`).join("")}</div>` : ""}
      ${C.tipo === "criptico" && r.soluciones ? `<details class="cruci-sol"><summary>Ver cómo se resolvía cada pista</summary><ol>${r.soluciones.map((s) =>
        `<li><b>${E[s.i].n}${E[s.i].dir === "h" ? "H" : "V"} · ${esc(s.ab)}</b><span>${esc(s.x)}</span></li>`).join("")}</ol></details>` : ""}
      <div class="fila" style="margin-top:16px"><a class="btn pri" href="#/crucigramas/${C.lista || C.tipo}">Otro crucigrama</a></div>
    </section>`;
    logros(r.logros);
    if (avs.length) avisar(`Nuevo avatar exclusivo: ${avs[0].nombre}`, "🎁");
    CR.util.api("yo").catch(() => {});
    $(".cruci-final", raiz).scrollIntoView({ behavior: "smooth", block: "start" });
  }

  $('[data-a="comprobar"]', raiz).addEventListener("click", comprobar);
  $('[data-a="letra"]', raiz).addEventListener("click", () => revelar(false));
  $('[data-a="palabra"]', raiz).addEventListener("click", () => revelar(true));
  $(".cp-txt", raiz).addEventListener("click", (e) => {
    if (!e.target.closest(".cp-rep")) return;
    e.stopImmediatePropagation();
    CR.buzon({ modo: "crucigrama", ref: `${id}:${entrada.i}`, cita: entrada.pista });
  }, true);
  pintar();
  if (terminado && C.soluciones) setTimeout(() => final({ soluciones: C.soluciones, puntos: 0 }), 0);
  // el orden diagonal se calcula con la posición real de cada casilla
  if (window.gsap && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    gsap.killTweensOf(rej.querySelectorAll(".cc"));
    gsap.fromTo(rej.querySelectorAll(".cc[data-x]"), { opacity: 0 }, { opacity: 1, duration: .28, ease: "power1.out", clearProps: "opacity",
      delay: (i, el) => ((+el.dataset.x - X0) + (+el.dataset.y - Y0)) * .02 });
  }
  return raiz;
};
})();
