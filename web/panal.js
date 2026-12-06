/* críptico · Panal: siete letras, la del centro en todas las palabras; uno por día y su archivo */
"use strict";
(() => {
const { $, $$, esc, fmt, h, api, avisar, logros, ico, fechaLarga } = CR.util;
const V = CR.vistas;
const CLAVE = (f) => "criptico:panal:" + f;          // palabras de quien juega sin cuenta
const guardado = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const M = (s) => s.toUpperCase();
const puntosDe = (w, todas) => (w.length === 4 ? 1 : w.length) + (new Set(w).size === todas.size && [...todas].every((l) => w.includes(l)) ? 7 : 0);

// celdas hexagonales (lado plano arriba): el centro y seis alrededor
const R = 46, D = Math.sqrt(3) * R + 7;
const HEX = [0, 60, 120, 180, 240, 300].map((a) => `${(R * Math.cos(a * Math.PI / 180)).toFixed(1)},${(R * Math.sin(a * Math.PI / 180)).toFixed(1)}`).join(" ");
const POS = [[0, 0], ...[270, 330, 30, 90, 150, 210].map((a) => [D * Math.cos(a * Math.PI / 180), D * Math.sin(a * Math.PI / 180)])];

function rangoDe(pts, rangos) {
  let i = 0;
  rangos.forEach((r, k) => { if (pts >= r.min) i = k; });
  return i;
}

V.panal = async (fecha) => {
  if (fecha === "archivo") return archivo();
  const P = await api("panal" + (fecha ? "?fecha=" + encodeURIComponent(fecha) : ""));
  const todas = new Set([P.centro, ...P.letras]);
  let letras = [...P.letras];
  let encontradas = CR.yo ? [...P.encontradas] : JSON.parse(guardado(CLAVE(P.fecha)) || "[]");
  let palabra = "", ocupado = false, verSolucion = false;
  const total = () => encontradas.reduce((a, w) => a + puntosDe(w, todas), 0);

  const raiz = h(`<div class="panal">
    <section class="hero pa-hero"><div>
      <h1 class="titulo">${P.hoy ? "El <em>panal</em> de hoy" : `Panal <em>n.º ${P.numero}</em>`}</h1>
      <p class="sub">${P.hoy ? "Forma palabras de cuatro letras o más con las letras del panal. La del centro va siempre, y las letras se pueden repetir."
        : `Del ${esc(fechaLarga(P.fecha, { day: "numeric", month: "long" }))}. Los panales pasados dan la mitad de premio.`}</p></div>
      <a class="btn sm ghost" href="#/panal/archivo">${ico("calendario")}Panales anteriores</a></section>
    <div class="pa-mesa">
      <div class="pa-juego">
        <div class="pa-aviso" role="status" aria-live="polite"></div>
        <div class="pa-palabra" aria-label="Palabra que estás formando"></div>
        <svg class="pa-hex" viewBox="-130 -134 260 272" role="group" aria-label="Letras del panal"></svg>
        <div class="pa-botones">
          <button class="btn" type="button" data-a="borrar">${ico("borrador")}Borrar</button>
          <button class="redondo pa-mezclar" type="button" data-a="mezclar" aria-label="Mezclar las letras" title="Mezclar (barra espaciadora)">${ico("repaso")}</button>
          <button class="btn pri" type="button" data-a="enviar">Enviar</button>
        </div>
      </div>
      <aside class="pa-lado">
        <section class="card pad pa-rango"></section>
        <section class="card pad pa-lista"></section>
      </aside>
    </div>
  </div>`);

  const svg = $(".pa-hex", raiz), aviso = $(".pa-aviso", raiz), caja = $(".pa-palabra", raiz);

  function celdas() {
    svg.innerHTML = [P.centro, ...letras].map((l, i) => `
      <g class="hex ${i ? "" : "centro"}" role="button" tabindex="0" data-l="${l}" aria-label="Letra ${M(l)}${i ? "" : ", la del centro"}"
         transform="translate(${POS[i][0].toFixed(1)} ${POS[i][1].toFixed(1)})">
        <polygon class="hex-sombra" points="${HEX}" transform="translate(0 4)"/>
        <g class="hex-cara"><polygon points="${HEX}"/><text dy=".35em">${M(l)}</text></g>
      </g>`).join("");
  }

  function pintarPalabra() {
    caja.innerHTML = palabra ? [...palabra].map((l) => `<span class="${l === P.centro ? "c" : todas.has(l) ? "" : "fuera"}">${M(l)}</span>`).join("")
      : `<span class="pa-vacia">Toca las letras o escribe</span>`;
    caja.classList.toggle("vacia", !palabra);
  }

  function pintarRango() {
    const pts = total(), i = rangoDe(pts, P.rangos), sig = P.rangos[i + 1];
    const tramo = sig ? (pts - P.rangos[i].min) / Math.max(1, sig.min - P.rangos[i].min) : 1;
    const avance = Math.min(1, (i + tramo) / (P.rangos.length - 1));
    $(".pa-rango", raiz).innerHTML = `
      <div class="pa-rango-cab"><h2 class="h2">${esc(P.rangos[i].nombre)}</h2><span class="pa-pts">${fmt(pts)} <small>pts</small></span></div>
      <div class="pa-pista-r" style="--p:${avance}" role="progressbar" aria-valuemin="0" aria-valuemax="${P.max}" aria-valuenow="${pts}" aria-label="Rango">
        ${P.rangos.map((r, k) => `<i class="${k <= i ? "on" : ""}" title="${esc(r.nombre)} · ${r.min} pts"></i>`).join("")}</div>
      <p class="tiny">${sig ? `Te faltan <b>${sig.min - pts}</b> para <b>${esc(sig.nombre)}</b>.` : "Encontraste todas. Eres la reina de este panal."}
        ${CR.yo ? ` Abeja de oro da <b>+${P.valor["Abeja de oro"]}</b> y Reina <b>+${P.valor.Reina}</b> puntos para tu cuenta.`
          : ` <a href="#/crear">Con cuenta</a>, llegar a Abeja de oro y a Reina suma puntos.`}</p>`;
  }

  function pintarLista(nueva) {
    const orden = [...encontradas].sort((a, b) => a.localeCompare(b, "es"));
    const faltan = verSolucion && P.solucion ? P.solucion.filter((w) => !encontradas.includes(w)) : [];
    const es7 = (w) => [...todas].every((l) => w.includes(l));
    $(".pa-lista", raiz).innerHTML = `
      <div class="pa-lista-cab"><h2 class="h2">Tus palabras</h2><span class="tiny">${encontradas.length} de ${P.total}${P.maestras > 1 ? ` · ${P.maestras} usan las siete` : " · una usa las siete"}</span></div>
      ${orden.length || faltan.length ? `<ul class="pa-pals">${orden.map((w) => `<li class="${es7(w) ? "maestra" : ""} ${w === nueva ? "nueva" : ""}">${M(w)}</li>`).join("")}${faltan.map((w) => `<li class="falta ${es7(w) ? "maestra" : ""}">${M(w)}</li>`).join("")}</ul>`
        : `<p class="tiny pa-nada">Todavía nada. Palabras de cuatro letras o más, siempre con la del centro (${M(P.centro)}); las letras se pueden repetir.</p>`}
      ${P.solucion && !verSolucion && encontradas.length < P.total ? `<button class="btn sm ghost" type="button" data-a="solucion">${ico("ojo")}Ver las que faltan</button>` : ""}`;
    $("[data-a=solucion]", raiz)?.addEventListener("click", () => { verSolucion = true; pintarLista(); });
  }

  function decir(txt, tipo = "") {
    aviso.textContent = txt;
    aviso.className = "pa-aviso " + tipo;
    clearTimeout(decir.t);
    decir.t = setTimeout(() => { aviso.textContent = ""; aviso.className = "pa-aviso"; }, 1800);
  }

  function tecla(l) {
    if (palabra.length >= 20) return;
    palabra += l;
    pintarPalabra();
  }

  async function enviar() {
    if (!palabra || ocupado) return;
    const w = palabra;
    ocupado = true;
    try {
      const r = await api("panal/palabra", { palabra: w, fecha: P.fecha, ya: CR.yo ? [] : encontradas });
      if (!r.ok) {
        decir(r.motivo, "mal");
        if (CR.anim) CR.anim.sacudir(caja);
        setTimeout(() => { if (palabra === w) { palabra = ""; pintarPalabra(); } }, 600);
        return;
      }
      encontradas.push(r.palabra);
      if (!CR.yo) guardado(CLAVE(P.fecha), JSON.stringify(encontradas));
      decir(r.maestra ? `¡Usa las siete! +${r.puntos}` : `${r.puntos === 1 ? "Bien" : r.puntos >= 8 ? "¡Qué palabra!" : "Muy bien"} +${r.puntos}`, r.maestra ? "maestra" : "bien");
      palabra = "";
      pintarPalabra(); pintarRango(); pintarLista(r.palabra);
      if (r.ganados) avisar(`${r.premios.join(" y ")}: +${r.ganados} puntos para tu cuenta`, "⭐");
      if (r.logros && r.logros.length) logros(r.logros);
      if (CR.yo && r.ganados) CR.pintarCuenta && CR.pintarCuenta();
    } catch (e) { decir(e.message, "mal"); }
    finally { ocupado = false; }
  }

  function mezclar() {
    for (let i = letras.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [letras[i], letras[j]] = [letras[j], letras[i]]; }
    if (quieto() || !window.gsap) return celdas();
    const fuera = $$(".hex:not(.centro) .hex-cara", svg);
    gsap.to(fuera, { opacity: 0, duration: .12, ease: "power2.in", onComplete: () => {
      celdas();
      gsap.from($$(".hex:not(.centro) .hex-cara", svg), { opacity: 0, duration: .25, stagger: .025, ease: "power3.out" });
    } });
  }

  function accion(a) {
    if (a === "borrar") { palabra = palabra.slice(0, -1); pintarPalabra(); }
    else if (a === "mezclar") mezclar();
    else if (a === "enviar") enviar();
  }

  raiz.addEventListener("click", (e) => {
    const g = e.target.closest(".hex");
    if (g) return tecla(g.dataset.l);
    const b = e.target.closest("[data-a]");
    if (b && b.dataset.a !== "solucion") accion(b.dataset.a);
  });
  svg.addEventListener("keydown", (e) => {
    const g = e.target.closest(".hex");
    if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); tecla(g.dataset.l); }
  });
  const teclado = (e) => {
    if (!raiz.isConnected) return document.removeEventListener("keydown", teclado);
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, textarea, .modal")) return;
    if (e.target.closest(".hex") && (e.key === "Enter" || e.key === " ")) return;
    const k = CR.util.norm(e.key);
    if (/^[a-zñ]$/.test(k)) { e.preventDefault(); tecla(k); }
    else if (e.key === "Backspace") { e.preventDefault(); accion("borrar"); }
    else if (e.key === "Enter") { e.preventDefault(); enviar(); }
    else if (e.key === " ") { e.preventDefault(); mezclar(); }
  };
  document.addEventListener("keydown", teclado);

  celdas(); pintarPalabra(); pintarRango(); pintarLista();
  if (!quieto() && window.gsap) setTimeout(() => gsap.from($$(".hex-cara", svg), { opacity: 0, scale: .6, transformOrigin: "50% 50%", duration: .45, stagger: .04, ease: "expo.out" }), 0);
  return raiz;
};

/* ═════════ archivo ═════════ */
async function archivo() {
  const r = await api("panal/archivo");
  const loc = (f) => { try { return JSON.parse(localStorage.getItem(CLAVE(f)) || "[]"); } catch (e) { return []; } };
  const raiz = h(`<div class="panal">
    <section class="hero"><div><h1 class="titulo">Panales <em>anteriores</em></h1>
      <p class="sub">Todos los panales desde el primero. Los pasados dan la mitad de premio y al terminar puedes ver las palabras que faltaron.</p></div>
      <a class="btn sm" href="#/panal">Volver al de hoy</a></section>
    <div class="pa-archivo">${r.panales.map((p) => {
      const pts = CR.yo ? p.puntos : loc(p.fecha).length;
      return `<a class="card pa-dia" href="#/panal/${p.fecha}">
        <span class="pa-mini" aria-hidden="true"><b>${M(p.centro)}</b>${p.letras.map(M).join("")}</span>
        <span class="pa-dia-txt"><b>N.º ${p.numero}</b><small>${esc(fechaLarga(p.fecha, { day: "numeric", month: "short" }))}</small></span>
        <span class="pa-dia-r">${CR.yo ? `${esc(p.rango)}<small>${fmt(p.puntos)} de ${fmt(p.max)} pts</small>` : pts ? `<small>${pts} palabras</small>` : "<small>Sin empezar</small>"}</span>
      </a>`;
    }).join("")}</div></div>`);
  setTimeout(() => CR.anim.entrar($$(".pa-dia", raiz), .03), 0);
  return raiz;
}
})();
