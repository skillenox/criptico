/* críptico v2 · vistas: hoy/día, semana, ranking, perfil, archivo y cuenta */
"use strict";
(() => {
const { $, $$, esc, av, norm, fmt, h, api, avisar, logros, modal, confeti, compartir, fechaLarga, ICON, conLocal, sello, fechaSello, ico, icoLogro } = CR.util;
const V = CR.vistas;

/* ═════════════════ HOY y días del archivo ═════════════════ */
V.hoy = () => vistaDia(null);
V.dia = (fecha) => vistaDia(fecha);

const RETO = 7;
const emoji = (p) => p.estado === "resuelta" ? (p.ayudas ? "🟨" : "🟩") : p.estado === "revelada" ? "⬛" : "⬜";

async function vistaDia(fecha) {
  const d = await api("dia" + (fecha ? "?fecha=" + encodeURIComponent(fecha) : ""));
  const pistas = d.pistas.map(conLocal);
  const clave = "idx:" + d.fecha;
  let idx = Number(sessionStorage.getItem(clave));
  if (!(idx >= 0 && idx < pistas.length)) { idx = pistas.findIndex((p) => p.estado === "abierta"); if (idx < 0) idx = 0; }
  const deHoy = d.es_hoy;
  const raiz = h(`<div class="vista-dia"></div>`);
  let tarjeta = null;

  const hechas = () => pistas.filter((p) => p.estado === "resuelta").length;
  const ptsDia = () => pistas.reduce((s, p) => s + (p.puntos || 0), 0);

  function cabecera() {
    const u = CR.yo;
    const tit = deHoy ? `Diez pistas <em>para hoy</em>` : `<em>Archivo</em> · ${esc(fechaLarga(d.fecha, { day: "numeric", month: "long" }))}`;
    const sub = deHoy
      ? (u ? `Supera el reto resolviendo ${RETO} de 10. Sin pedir ayudas, tu combo multiplica los puntos.` : `Juega sin cuenta o <a href="#/crear">crea una</a> para sumar puntos, rachas y entrar al ranking.`)
      : `Los días pasados valen la mitad de puntos y no cuentan para la racha, pero sí para tu nivel.`;
    return h(`<section class="hero">
      <div>
        <p class="eyebrow">${deHoy ? "Reto diario" : "Archivo"} · #${d.numero} · ${esc(fechaLarga(d.fecha))}${d.repetido ? " · repetición" : ""}</p>
        <h1 class="titulo">${tit}</h1>
        <p class="sub">${sub}</p>
      </div>
      ${hechas() >= RETO ? `<div class="matasellos">${sello(hechas() === 10 ? "Día completo" : "Reto superado", { circ: true, sub: fechaSello(d.fecha), giro: -8 })}</div>` : ""}
      <div class="hero-stats">
        <div class="mini"><b>${hechas()}<small>/10</small></b><span>resueltas</span></div>
        ${u ? `<div class="mini"><b>${fmt(deHoy ? u.hoy : ptsDia())}</b><span>${deHoy ? "puntos hoy" : "puntos del día"}</span></div>` : ""}
        ${u && deHoy ? `<div class="mini combo" title="Pistas seguidas sin ayudas"><b>×${u.mult.toFixed(1)}</b><span>combo ${u.combo}</span></div>` : ""}
        ${u ? `<div class="mini racha"><b>${u.racha}</b><span>${u.racha === 1 ? "día" : "días"} de racha</span></div>` : ""}
      </div>
    </section>`);
  }

  function barra() {
    const n = hechas();
    const txt = n >= RETO
      ? (n === 10 ? "¡Día completo! " + (pistas.every((p) => p.estado === "resuelta" && !p.ayudas) ? "Y sin una sola ayuda." : "") : `<b>¡Reto superado!</b> A por las ${10 - n} que quedan.`)
      : `Resuelve ${RETO} de las 10, en cualquier orden${deHoy ? "" : ", para superar el reto de este día"}.`;
    const el = h(`<div class="reto">
      <div class="puntos10" role="tablist" aria-label="Las diez pistas">
        ${pistas.map((p, i) => `<button class="pt ${p.estado} ${p.estado === "resuelta" && p.ayudas ? "ayudada" : ""}" role="tab" type="button"
           aria-label="Pista ${i + 1}${p.estado === "resuelta" ? (p.ayudas ? `, resuelta con ${p.ayudas} ${p.ayudas === 1 ? "ayuda" : "ayudas"}` : ", resuelta sin ayuda") : p.estado === "revelada" ? ", revelada" : ""}" aria-current="${i === idx}" data-i="${i}">${i + 1}${p.estado === "resuelta" && p.ayudas ? `<span class="pt-ay" aria-hidden="true">${ICON.bombilla}${p.ayudas}</span>` : ""}${p.estado === "revelada" ? `<span class="pt-ay pt-rev" aria-hidden="true">${ICON.bandera}</span>` : ""}</button>`).join("")}
      </div>
      <div class="reto-info">
        <div class="reto-prog" role="progressbar" aria-label="Reto del día" aria-valuemin="0" aria-valuemax="${RETO}" aria-valuenow="${Math.min(n, RETO)}">
          <span class="reto-barra"><i style="width:${(Math.min(n, RETO) / RETO) * 100}%"></i></span>
          <span class="reto-n">Reto <b>${Math.min(n, RETO)} de ${RETO}</b></span>
        </div>
        <span class="reto-txt">${txt}</span>
      </div>
      ${n >= RETO || pistas.every((p) => p.estado !== "abierta") ? `<button class="btn sm" type="button" data-a="compartir">${ICON.compartir}Compartir</button>` : ""}
    </div>`);
    $$(".pt", el).forEach((b) => b.addEventListener("click", () => ir(Number(b.dataset.i))));
    const c = $('[data-a="compartir"]', el);
    if (c) c.addEventListener("click", () => compartir(textoCompartir()));
    return el;
  }

  function lista() {
    const el = h(`<div class="card lista">
      <div class="lista-t"><span class="h3">Las diez</span><span class="tiny">${pistas.filter((p) => p.estado !== "abierta").length}/10</span></div>
      ${pistas.map((p, i) => `<button class="li ${p.estado}" type="button" data-i="${i}" aria-current="${i === idx}">
          <span class="n">${i + 1}</span><span class="t">${p.estado === "abierta" ? esc(p.c) : esc(p.ab || p.a)}</span>
          <span class="p">${p.estado === "resuelta" ? (p.ayudas ? `<span class="li-ay" title="${p.ayudas} ${p.ayudas === 1 ? "ayuda" : "ayudas"}">${ICON.bombilla}${p.ayudas}</span>` : "") + "+" + (p.puntos || 0) : p.estado === "revelada" ? `<span class="li-band" title="Revelada">${ICON.bandera}</span>` : p.valor}</span></button>`).join("")}
    </div>`);
    $$(".li", el).forEach((b) => b.addEventListener("click", () => ir(Number(b.dataset.i))));
    return el;
  }

  function lateral() {
    const lado = h(`<aside class="lado"></aside>`);
    lado.append(lista());
    if (!CR.yo) lado.append(h(`<div class="card cta"><span class="h3">Guarda tu progreso</span>
      <p>Con una cuenta sumas puntos, encadenas combos, mantienes la racha, ganas comodines y entras al ranking.</p>
      <a class="btn pri" href="#/crear">Crear cuenta gratis</a><a class="btn ghost" href="#/entrar">Ya tengo cuenta</a></div>`));
    else if (CR.yo.repaso) lado.append(h(`<a class="card cta" href="#/repaso" style="text-decoration:none"><span class="h3">Repaso pendiente</span>
      <p>Tienes ${CR.yo.repaso} ${CR.yo.repaso === 1 ? "pista" : "pistas"} que te costaron. Repasarlas fija el truco en la memoria.</p>
      <span class="btn sm">Repasar ahora ${ICON.der}</span></a>`));
    lado.append(h(`<a class="card cta" href="#/aprender" style="text-decoration:none"><span class="h3">¿Primera vez?</span>
      <p>Una pista críptica tiene una definición y un juego de palabras. Aprende a leerlas en dos minutos.</p>
      <span class="btn sm">Cómo se juega ${ICON.der}</span></a>`));
    return lado;
  }

  function pintar(foco) {
    sessionStorage.setItem(clave, idx);
    tarjeta = CR.Pista(pistas[idx], {
      numero: idx + 1, total: pistas.length, modo: "dia", combo: CR.yo ? CR.yo.combo : 0,
      primera: idx === 0, ultima: idx === pistas.length - 1,
      onAnterior: () => ir(idx - 1), onSiguiente: () => ir(siguienteAbierta()),
      onCambio: alCambiar,
    });
    raiz.replaceChildren(cabecera(), barra(), h(`<div class="escenario"></div>`));
    const esc_ = $(".escenario", raiz);
    esc_.append(tarjeta.el, lateral());
    if (foco) tarjeta.foco();
  }
  function siguienteAbierta() {
    for (let k = 1; k <= pistas.length; k++) { const j = (idx + k) % pistas.length; if (pistas[j].estado === "abierta") return j; }
    return Math.min(idx + 1, pistas.length - 1);
  }
  function ir(i) {
    if (i < 0 || i >= pistas.length) return;
    const dir = i > idx ? 1 : -1;
    idx = i; pintar(true);
    // la pista nueva entra desde el lado hacia el que avanzas (sin animar la barra ni la cabecera, que no cambian)
    if (window.gsap && !CR.util.reduce) gsap.fromTo(tarjeta.el, { x: 36 * dir, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: .5, clearProps: "transform,opacity,visibility" });
    tarjeta.el.scrollIntoView({ behavior: CR.util.reduce ? "auto" : "smooth", block: "nearest" });
  }
  function alCambiar(p, r) {
    pistas[idx] = p;
    const pos = tarjeta.el;
    // refresca cabecera, barra y lista sin rehacer la tarjeta
    raiz.replaceChild(cabecera(), raiz.children[0]);
    // la barra nueva conserva el ancho anterior del progreso y lo hace crecer; el punto de esta pista late
    const anchoAntes = $(".reto-barra i", raiz)?.style.width;
    raiz.replaceChild(barra(), raiz.children[1]);
    if (window.gsap && !CR.util.reduce && p.estado !== "abierta") {
      const i = $(".reto-barra i", raiz);
      if (i && anchoAntes && anchoAntes !== i.style.width) gsap.fromTo(i, { width: anchoAntes }, { width: i.style.width, duration: .8, delay: .3 });
      CR.anim.latido($$(".puntos10 .pt", raiz)[idx]);
    }
    const lado = $(".lado", raiz); lado.replaceWith(lateral());
    if (r && r.reto) celebrarReto(r);
    else if (r && (r.completo || r.perfecto)) avisar(r.perfecto ? `Día perfecto: +${r.completo + r.perfecto} pts` : `Día completo: +${r.completo} pts`, r.perfecto ? "🧠" : "💯");
    if (pistas.every((x) => x.estado !== "abierta") && !(r && r.reto)) setTimeout(() => resumenDia(), 900);
    void pos;
  }
  function celebrarReto(r) {
    confeti();
    const R = r.reto;
    const premios = [
      `<div class="premio"><span class="ic">${ico("diana")}</span><div><b>+${R.bono} pts</b><div class="tiny">bono por superar el reto (incluye ${R.bono - 30} por la racha)</div></div></div>`,
      `<div class="premio"><span class="ic">${ico("fuego")}</span><div><b>${R.racha} ${R.racha === 1 ? "día" : "días"} de racha</b><div class="tiny">${R.escudo_usado ? "Un escudo salvó tu racha. " : ""}Vuelve mañana para mantenerla.</div></div></div>`,
      ...(R.premios || []).map((x) => x === "comodin"
        ? `<div class="premio"><span class="ic">${ico("estrella")}</span><div><b>+1 comodín</b><div class="tiny">Una ayuda gratis que no resta ni rompe el combo.</div></div></div>`
        : `<div class="premio"><span class="ic">${ico("escudo")}</span><div><b>+1 escudo</b><div class="tiny">Si un día no juegas, tu racha sigue viva.</div></div></div>`),
    ];
    modal(`<div class="celebra"><div class="grande">${sello("Reto superado", { circ: true, sub: fechaSello(d.fecha), nuevo: true, giro: -6 })}</div><h2 class="h2">¡Reto superado!</h2>
      <p class="muted">${hechas()} de 10 resueltas. Si sigues, resolver las 10 da +20 y hacerlo sin ayudas, +50 más.</p>
      <div class="premios">${premios.join("")}</div>
      <div class="fila" style="justify-content:center"><button class="btn pri" type="button" data-a="seguir">Seguir jugando</button>
      <button class="btn" type="button" data-a="compartir">${ICON.compartir}Compartir</button></div></div>`, { origen: null });
    const m = $(".modal");
    $('[data-a="seguir"]', m).addEventListener("click", () => $(".velo").remove());
    $('[data-a="compartir"]', m).addEventListener("click", () => compartir(textoCompartir()));
  }
  function resumenDia() {
    if (!$(".vista-dia")) return;
    const txt = textoCompartir();
    modal(`<div class="celebra"><div class="grande">${sello(hechas() === 10 ? "Las diez" : "Día cerrado", { circ: true, sub: fechaSello(d.fecha), nuevo: true, color: hechas() === 10 ? "rojo" : "azul", giro: 5 })}</div>
      <h2 class="h2">${hechas() === 10 ? "¡Las diez!" : "Día terminado"}</h2>
      <p class="muted">${CR.yo ? `Hoy llevas ${fmt(deHoy ? CR.yo.hoy : ptsDia())} puntos.` : "Crea una cuenta para que estos aciertos sumen puntos y racha."} Mañana a medianoche hay diez nuevas.</p>
      <div class="compartir">${esc(txt)}</div>
      <div class="fila" style="justify-content:center"><button class="btn pri" type="button" data-a="compartir">${ICON.compartir}Compartir resultado</button>
      ${CR.yo ? `<a class="btn" href="#/ranking">Ver ranking</a>` : `<a class="btn" href="#/crear">Crear cuenta</a>`}</div></div>`, { origen: null });
    $('.modal [data-a="compartir"]').addEventListener("click", () => compartir(txt));
  }
  function textoCompartir() {
    const u = CR.yo;
    return `Críptico nº ${d.numero} · ${fechaLarga(d.fecha, { day: "numeric", month: "short" })}\n` +
      pistas.map(emoji).join("") + `\n${hechas()}/10` + (u ? ` · ${fmt(ptsDia())} pts · 🔥${u.racha}` : "") + `\ncriptico.pako.lol`;
  }

  pintar(false);
  return raiz;
}

/* ═════════════════ SEMANA: escalera y meta ═════════════════ */
V.semana = async (fecha) => {
  const s = await api("semana" + (fecha ? "?fecha=" + encodeURIComponent(fecha) : ""));
  const raiz = h(`<div></div>`);
  const esc_ = s.escalera, met = s.meta;
  let abierta = { e: esc_.pasos.findIndex((p) => conLocal(p).estado === "abierta"), m: -1 };
  esc_.pasos = esc_.pasos.map(conLocal);
  met.items = met.items.map(conLocal);
  if (!CR.yo) { const l = CR.local.get("final-" + met.id); if (l) Object.assign(met, l); }

  function cambioLetra(prev, cur) {
    if (!prev || !cur || prev.length !== cur.length) return esc(cur || "");
    return [...cur].map((ch, i) => ch !== prev[i] ? `<u>${esc(ch)}</u>` : esc(ch)).join("");
  }
  function peldano(p, i, grupo, prevA) {
    const abierto = abierta[grupo] === i;
    const el = h(`<div class="peldano ${p.estado}">
      <button type="button" aria-expanded="${abierto}"><span class="k">${grupo === "m" ? esc((p.a || "?")[0]) : i + 1}</span>
        <span class="q">${p.estado === "abierta" ? (abierto ? "" : esc(p.c)) : ""}${p.estado !== "abierta" ? `<span class="w">${cambioLetra(prevA, p.a)}</span>` : ""}</span>
        <span class="tiny">${p.estado === "resuelta" ? "+" + (p.puntos || 0) : p.estado === "revelada" ? "revelada" : p.e[0] + " letras"}</span></button>
    </div>`);
    $("button", el).addEventListener("click", () => { abierta[grupo] = abierto ? -1 : i; pintar(); });
    if (abierto) {
      const t = CR.Pista(p, { modo: "semana", onCambio: (q, r) => {
        (grupo === "e" ? esc_.pasos : met.items)[i] = q;
        if (r && r.escalera) avisar(`Escalera completa: +${r.escalera} pts`, "🪜");
        if (q.estado !== "abierta") { const lista = grupo === "e" ? esc_.pasos : met.items; const j = lista.findIndex((x) => x.estado === "abierta"); setTimeout(() => { abierta[grupo] = j; pintar(); }, 1600); }
        else pintar();
      } });
      t.el.classList.remove("card"); t.el.style.padding = "4px 0 0"; t.el.style.background = "none";
      const cuerpo = h(`<div class="cuerpo"></div>`); cuerpo.append(t.el); el.append(cuerpo);
      setTimeout(() => t.foco(), 50);
    }
    return el;
  }
  function finalMeta() {
    const n = met.e[0];
    const iniciales = met.items.map((p) => (p.a || "")[0] || "");
    const box = h(`<div class="final">
      <p class="eyebrow">Respuesta final</p>
      <p class="texto">${esc(met.c)} <span class="enum">(${n})</span></p>
      ${met.resuelta ? `<p class="res-palabra">${esc(met.ab || met.a)}</p><p class="tiny">¡Meta resuelta!</p>` : `
      <div class="hueco-final"></div>
      <div class="acciones"><button class="btn pri" type="button">${ICON.check}Comprobar meta</button><span class="tiny">Se puede adivinar antes de tener las cinco.</span></div>
      <p class="msg"></p>`}
    </div>`);
    if (!met.resuelta) {
      const cas = CR.Casillas(n, () => $("button.pri", box).click());
      iniciales.forEach((ch, i) => ch && cas.dar(i, ch));
      $(".hueco-final", box).replaceWith(cas.el);
      $("button.pri", box).addEventListener("click", async () => {
        const v = cas.leer();
        const msg = $(".msg", box);
        if (!cas.completa()) { msg.textContent = "Faltan letras."; msg.className = "msg mal"; return; }
        try {
          const r = await api("meta", { id: met.id, respuesta: v });
          if (r.ok) {
            Object.assign(met, { resuelta: true, a: r.a, ab: r.ab });
            if (!CR.yo) CR.local.set("final-" + met.id, { resuelta: true, a: r.a, ab: r.ab });
            confeti(); if (r.puntos) avisar(`Meta resuelta: +${r.puntos} pts`, "🧩"); logros(r.logros); pintar();
          } else { msg.textContent = "No es esa. Mira bien las iniciales que ya tienes."; msg.className = "msg mal"; }
        } catch (e) { avisar(e.message, "⚠️"); }
      });
    }
    return box;
  }
  function pintar() {
    const fin = fechaLarga(s.fin, { day: "numeric", month: "long" });
    const ini = fechaLarga(s.inicio, { day: "numeric", month: "long" });
    const cab = h(`<section class="hero"><div>
        <p class="eyebrow">${s.actual ? "Esta semana" : "Archivo"} · del ${esc(ini)} al ${esc(fin)}</p>
        <h1 class="titulo">Escalera <em>y</em> meta</h1>
        <p class="sub">Dos retos que duran toda la semana. La escalera cambia una letra en cada paso; en la meta, las iniciales de cinco respuestas forman la final.</p>
      </div></section>`);
    const col1 = h(`<section class="card pad"><p class="eyebrow">Escalera · ${esc_.pasos.filter((p) => p.estado === "resuelta").length}/5</p>
      <h2 class="h2">${esc(esc_.titulo)}</h2><p class="muted">${esc(esc_.intro)}</p><div class="peldanos"></div>
      <p class="tiny">Completa la escalera: +25 pts${s.actual ? "" : " (+12 en el archivo)"}.</p></section>`);
    let prev = null;
    esc_.pasos.forEach((p, i) => { $(".peldanos", col1).append(peldano(p, i, "e", prev)); prev = p.a || null; });
    const col2 = h(`<section class="card pad"><p class="eyebrow">Meta · ${met.items.filter((p) => p.estado !== "abierta").length}/${met.items.length}</p>
      <h2 class="h2">${esc(met.titulo)}</h2><p class="muted">${esc(met.intro)}</p><div class="peldanos"></div></section>`);
    met.items.forEach((p, i) => $(".peldanos", col2).append(peldano(p, i, "m", null)));
    col2.append(finalMeta());
    col2.append(h(`<p class="tiny">Respuesta final: +40 pts${s.actual ? "" : " (+20 en el archivo)"}.</p>`));
    raiz.replaceChildren(cab, h(`<div class="dos"></div>`));
    $(".dos", raiz).append(col1, col2);
  }
  pintar();
  return raiz;
};

/* ═════════════════ RANKING ═════════════════ */
// cada modo tiene su ranking: el general suma todos los puntos; Cartamáticas e Infinito premian el récord
const MODOS_RANKING = [
  ["general", "General", "Quién <em>descifra</em> más", "Puntos por pistas, retos, rachas, escaleras y metas. La semana empieza el lunes."],
  ["cartas", "Cartamáticas", "Quién llega <em>más lejos</em>", "La mejor partida de cada cuenta: el ante más alto, y a igual ante, la tiza más difícil."],
  ["infinito", "Infinito", "Quién baja <em>más hondo</em>", "El récord de puntos de una sola partida de Infinito."],
  ["crucigramas", "Crucigramas", "Quién <em>cruza</em> más", "Puntos ganados terminando crucigramas, crípticos y clásicos."],
  ["sudoku", "Sudoku", "Quién <em>resuelve</em> más", "Puntos ganados con sudokus: más por nivel, menos por errores y pistas."],
  ["panal", "Panal", "Quién <em>zumba</em> más", "Puntos ganados encontrando palabras en el panal de cada día."],
];
V.ranking = async (periodo, modo, orden) => {
  periodo = ["hoy", "semana", "mes", "total"].includes(periodo) ? periodo : "semana";
  const info = MODOS_RANKING.find((m) => m[0] === modo) || MODOS_RANKING[0];
  modo = info[0];
  orden = orden === "mano" ? "mano" : "lejos";
  if (modo === "cartas" && CR.subirCartas) CR.subirCartas();
  const r = modo === "general" ? await api("ranking?periodo=" + periodo)
    : await api(`ranking-modo?modo=${modo}&periodo=${periodo}&orden=${orden}`);
  const nombres = { hoy: "Hoy", semana: "Semana", mes: "Mes", total: "Siempre" };
  const ruta = (p, m, o) => `#/ranking/${p}${m !== "general" ? "/" + m : ""}${m === "cartas" && o === "mano" ? "/mano" : ""}`;
  const titulo = modo === "cartas" && orden === "mano" ? "La mano <em>más bestia</em>" : info[2];
  const sub = modo === "cartas" && orden === "mano" ? "La jugada con más puntos de toda una partida." : info[3];
  // el valor de cada fila: puntos, o en Cartamáticas el ante alcanzado o la mejor mano
  const valor = (f) => modo === "general" ? fmt(f.puntos) + " pts"
    : r.unidad === "ante" ? "Ante " + f.valor : r.unidad === "mano" ? numGrande(f.valor) : fmt(f.valor) + " pts";
  const det = (f) => modo === "general" ? f.nivel : f.detalle;
  const raiz = h(`<div>
    <section class="hero"><div><p class="eyebrow">Ranking · ${info[1]} · ${r.jugadores} ${r.jugadores === 1 ? "jugador" : "jugadores"}</p>
      <h1 class="titulo">${titulo}</h1>
      <p class="sub">${sub}</p></div></section>
    <nav class="rk-modos" aria-label="Modo">${MODOS_RANKING.map(([k, n]) => `<a href="${ruta(periodo, k, orden)}" ${k === modo ? 'aria-current="page"' : ""}>${n}</a>`).join("")}</nav>
    <div class="rk-filtros">
      <div class="tabs" role="tablist">${Object.entries(nombres).map(([k, v]) => `<button role="tab" type="button" aria-selected="${k === periodo}" data-p="${k}">${v}</button>`).join("")}</div>
      ${modo === "cartas" ? `<div class="tabs" role="tablist" aria-label="Ordenar por">${[["lejos", "Más lejos"], ["mano", "Mejor mano"]].map(([k, v]) => `<button role="tab" type="button" aria-selected="${k === orden}" data-o="${k}">${v}</button>`).join("")}</div>` : ""}
    </div>
  </div>`);
  $$("[data-p]", raiz).forEach((b) => b.addEventListener("click", () => { location.hash = ruta(b.dataset.p, modo, orden); }));
  $$("[data-o]", raiz).forEach((b) => b.addEventListener("click", () => { location.hash = ruta(periodo, modo, b.dataset.o); }));
  // el modo elegido queda a la vista en la fila (en celular se desliza de lado)
  requestAnimationFrame(() => { const a = $(".rk-modos [aria-current]", raiz); if (a) a.scrollIntoView({ block: "nearest", inline: "center" }); });
  if (!r.filas.length) {
    const vacio = modo === "general" ? ["El primero en resolver una pista se queda con el trono.", "#/", "Jugar ahora"]
      : [`Nadie ha jugado ${info[1]} ${periodo === "total" ? "todavía" : "en este periodo"}. El primero se queda con el trono.`, { cartas: "#/cartamaticas", infinito: "#/infinito", crucigramas: "#/crucigramas", sudoku: "#/sudoku", panal: "#/panal" }[modo], "Jugar " + info[1]];
    raiz.append(h(`<section class="card pad vacio" style="margin-top:20px"><h2 class="h2">Nadie todavía</h2><p>${vacio[0]}</p><a class="btn pri" href="${vacio[1]}">${vacio[2]}</a></section>`));
  } else {
    const top = r.filas.slice(0, 3);
    const orden3 = [top[1], top[0], top[2]];
    const podio = h(`<div class="podio">${orden3.map((f) => f ? `<a class="card pod p${f.pos}" href="${rutaJugador(f.nombre)}"><span class="lugar">${f.pos}</span><span class="av">${av(f.avatar)}</span>
        <span class="nom">${esc(f.nombre)}</span><span class="pts">${valor(f)}</span><span class="tiny">${esc(det(f))}</span></a>` : `<div></div>`).join("")}</div>`);
    raiz.append(podio);
    const tabla = h(`<div class="card tabla">${r.filas.map((f) => `<a class="fila-r ${f.yo ? "yo" : ""}" href="${rutaJugador(f.nombre)}">
        <span class="pos">${f.pos}</span><span class="av">${av(f.avatar)}</span>
        <span class="nom">${esc(f.nombre)}${f.yo ? " (tú)" : ""}<small>${esc(det(f))}</small></span>
        <span class="racha tiny">${modo === "general" && f.racha ? ico("fuego") + f.racha : ""}</span><span class="pts">${valor(f)}</span></a>`).join("")}</div>`);
    raiz.append(tabla);
    if (r.yo && r.yo.pos > 50) raiz.append(h(`<div class="card tabla" style="margin-top:10px"><a class="fila-r yo" href="${rutaJugador(r.yo.nombre)}"><span class="pos">${r.yo.pos}</span><span class="av">${av(r.yo.avatar)}</span><span class="nom">${esc(r.yo.nombre)} (tú)</span><span></span><span class="pts">${valor(r.yo)}</span></a></div>`));
  }
  if (!CR.yo) raiz.append(h(`<div class="card cta" style="margin-top:16px"><span class="h3">¿Quieres aparecer aquí?</span><p>Crea una cuenta: solo pide un nombre y una contraseña.</p><a class="btn pri" href="#/crear">Crear cuenta</a></div>`));
  if (r.filas.length) raiz.append(h(`<p class="tiny rk-nota">Toca a alguien para ver su perfil${CR.yo ? " y agregarlo de amigo" : ""}.</p>`));
  if (CR.yo && modo === "cartas") raiz.append(h(`<p class="tiny rk-nota">Tus partidas de Cartamáticas se guardan en este dispositivo; al ranking sube su avance cada vez que ganas una ronda.</p>`));
  return raiz;
};
const rutaJugador = (nombre) => "#/jugador/" + encodeURIComponent(nombre);
// números enormes de Cartamáticas: con puntos de miles y, si no caben, en notación científica
const numGrande = (n) => (!isFinite(n) ? "∞" : n >= 1e11 ? n.toExponential(2).replace(".", ",").replace("e+", "e") : Math.round(n).toLocaleString("es-CO"));

/* ═════════════════ PERFIL ═════════════════ */
function radar(tipos) {
  const n = tipos.length, R = 110, cx = 160, cy = 140;
  const pt = (i, v) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n; return [cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v]; };
  const anillo = (v) => tipos.map((_, i) => pt(i, v).join(",")).join(" ");
  const area = tipos.map((t, i) => pt(i, Math.max(.06, (t.dominio || 0) / 100)).join(",")).join(" ");
  const corto = { oculta: "Escondida", doble: "Doble", simbolos: "Símbolos" };
  const etiquetas = tipos.map((t, i) => { const [x, y] = pt(i, 1.2); return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle">${esc(corto[t.id] || t.n.split(" ")[0])}</text>`; }).join("");
  return `<svg class="radar" viewBox="0 0 320 280" role="img" aria-label="Dominio por tipo de pista">
    ${[.25, .5, .75, 1].map((v) => `<polygon class="malla" points="${anillo(v)}"/>`).join("")}
    ${tipos.map((_, i) => `<line class="malla" x1="${cx}" y1="${cy}" x2="${pt(i, 1)[0]}" y2="${pt(i, 1)[1]}"/>`).join("")}
    <polygon class="area" points="${area}"/>${etiquetas}</svg>`;
}

/* Lo que comparten tu perfil y el de los demás: avances por modo, avatares por modo, constancia y amigos */
const MODOS_AV = [["diario", "Pistas del día"], ["cartas", "Cartamáticas"], ["infinito", "Infinito"], ["crucigramas", "Crucigramas"], ["sudoku", "Sudoku"], ["panal", "Panal"]];
const plural = (n, uno, varios) => `${fmt(n)} ${n === 1 ? uno : varios}`;
function avancesHtml(m, propio) {
  const nada = propio ? "Todavía no juegas este modo" : "Todavía no juega este modo";
  const c = m.cartas || {}, k = m.infinito || {}, cr = m.crucigramas || {}, su = m.sudoku || {}, pa = m.panal || {}, d = m.diario;
  const t = {
    diario: [d.pistas ? plural(d.pistas, "pista", "pistas") : "", d.pistas ? `${plural(d.retos, "reto cumplido", "retos cumplidos")} · ${plural(d.perfectos, "día perfecto", "días perfectos")}` : ""],
    cartas: [c.ante ? "Ante " + c.ante : "", c.ante ? `${c.gano && c.ante <= 8 ? "Examen final aprobado" : esc(c.tiza)} · mejor mano ${numGrande(c.mano)}` : ""],
    infinito: [k.prof ? fmt(k.record) + " pts" : "", k.prof ? `Récord: pista ${k.prof}` : ""],
    crucigramas: [cr.terminados ? plural(cr.terminados, "terminado", "terminados") : "", cr.terminados ? fmt(cr.puntos) + " pts" : ""],
    sudoku: [su.ganados ? plural(su.ganados, "resuelto", "resueltos") : "", su.ganados ? `${plural(su.dificiles, "difícil", "difíciles")} · ${fmt(su.puntos)} pts` : ""],
    panal: [pa.dias ? plural(pa.dias, "día", "días") : "", pa.dias ? `${plural(pa.reinas, "vez reina", "veces reina")} · ${fmt(pa.puntos)} pts` : ""],
  };
  const rk = { diario: "general", cartas: "cartas", infinito: "infinito", crucigramas: "crucigramas", sudoku: "sudoku", panal: "panal" };
  return `<div class="avances">${MODOS_AV.map(([id, n]) => `<a class="avance ${t[id][0] ? "" : "vacio-m"}" href="#/ranking/total${rk[id] === "general" ? "" : "/" + rk[id]}">
    <span class="avance-modo">${n}</span><b>${t[id][0] || "—"}</b><span class="avance-det">${t[id][1] || nada}</span></a>`).join("")}</div>`;
}
function coleccionHtml(avs, propio) {
  return MODOS_AV.map(([id, n]) => {
    const g = avs.filter((x) => x.modo === id);
    if (!g.length) return "";
    const una = (x) => {
      const dentro = `${av(x.e)}<b>${esc(x.nombre)}</b><small>${esc(x.como)}</small>`;
      if (x.tiene && propio) return `<button type="button" class="col-av tiene" data-av="${esc(x.e)}" aria-pressed="${x.e === CR.yo.avatar}">${dentro}</button>`;
      return `<span class="col-av ${x.tiene ? "tiene" : "falta"}">${dentro}</span>`;
    };
    return `<div class="col-modo"><h3 class="h3">${n} <small>${g.filter((x) => x.tiene).length} de ${g.length}</small></h3><div class="col-avs">${g.map(una).join("")}</div></div>`;
  }).join("");
}
function calorHtml(historial) {
  return historial.map((d) => {
    const c = d.puntos >= 200 ? 4 : d.puntos >= 120 ? 3 : d.puntos >= 60 ? 2 : d.puntos > 0 ? 1 : 0;
    return `<i class="${c ? "c" + c : ""} ${d.perfecto ? "perf" : ""}" title="${esc(fechaLarga(d.fecha, { day: "numeric", month: "short" }))}: ${d.puntos} pts${d.superado ? " · reto superado" : ""}"></i>`;
  }).join("");
}
const logroHtml = (l) => `<div class="logro ${l.ts ? "" : "no"}" title="${l.ts ? "Conseguido el " + esc(fechaLarga(l.ts.slice(0, 10), { day: "numeric", month: "long" })) : "Aún no"}"><span class="ic">${icoLogro(l.codigo)}</span><b>${esc(l.nombre)}</b><span>${esc(l.desc)}</span></div>`;

/* Botones de amistad de un perfil ajeno. La amistad es mutua: se envía una solicitud y la otra persona la acepta. */
function botonesAmistad(rel) {
  if (rel === null) return `<a class="btn sm" href="#/entrar">Entra para agregar amigos</a>`;
  if (rel === "yo") return `<a class="btn sm" href="#/perfil">Ir a tu perfil</a>`;
  if (rel === "amigos") return `<span class="amistad ok">${ico("amigos")}Son amigos</span><button class="btn sm ghost" type="button" data-am="quitar">Quitar</button>`;
  if (rel === "enviada") return `<span class="amistad">Solicitud enviada</span><button class="btn sm ghost" type="button" data-am="quitar">Cancelar</button>`;
  if (rel === "recibida") return `<button class="btn sm pri" type="button" data-am="pedir">Aceptar solicitud</button><button class="btn sm ghost" type="button" data-am="quitar">Rechazar</button>`;
  return `<button class="btn sm pri" type="button" data-am="pedir">${ico("agregar")}Agregar amigo</button>`;
}
async function cambiarAmistad(nombre, accion, rel) {
  if (accion === "quitar" && rel === "amigos" && !confirm(`¿Quitar a ${nombre} de tus amigos?`)) return null;
  const r = await api(accion === "pedir" ? "amigos" : "amigos/quitar", { nombre });
  if (r.relacion === "amigos") avisar(`Ahora tú y ${nombre} son amigos`, ICON.check);
  else if (r.relacion === "enviada") avisar(`Le enviaste una solicitud a ${nombre}`, ICON.check);
  if (rel === "recibida") api("yo").catch(() => {});      // el punto de solicitudes de la cabecera
  return r.relacion;
}
function ligarAmistad(cont, nombre, rel) {
  cont.innerHTML = botonesAmistad(rel);
  $$("[data-am]", cont).forEach((b) => b.addEventListener("click", async () => {
    b.disabled = true;
    try { const nuevo = await cambiarAmistad(nombre, b.dataset.am, rel); if (nuevo) ligarAmistad(cont, nombre, nuevo); else b.disabled = false; }
    catch (e) { avisar(e.message, "⚠️"); b.disabled = false; }
  }));
}
function amigosHtml(A) {
  const fila = (f, acc) => `<div class="amigo"><a class="amigo-quien" href="${rutaJugador(f.nombre)}"><span class="av">${av(f.avatar)}</span>
      <span><b>${esc(f.nombre)}</b><small>${esc(f.nivel)}${f.racha ? ` · racha ${f.racha}` : ""}</small></span></a>${acc ? `<div class="amigo-acc">${acc}</div>` : ""}</div>`;
  const n = A.amigos.length;
  return `<h2 class="h2">Amigos${n ? ` <small>${n}</small>` : ""}</h2>
    ${A.recibidas.length ? `<h3 class="h3 amigos-sub">Quieren ser tus amigos</h3>${A.recibidas.map((f) => fila(f, `<button class="btn sm pri" type="button" data-am="pedir" data-n="${esc(f.nombre)}">Aceptar</button><button class="btn sm ghost" type="button" data-am="quitar" data-n="${esc(f.nombre)}">Rechazar</button>`)).join("")}` : ""}
    ${n ? `${A.recibidas.length ? `<h3 class="h3 amigos-sub">Tus amigos</h3>` : ""}${A.amigos.map((f) => fila(f)).join("")}`
      : `<p class="muted amigos-vacio">Todavía no tienes amigos aquí. En el ranking, toca a alguien para ver su perfil y agregarlo.</p>`}
    ${A.enviadas.length ? `<h3 class="h3 amigos-sub">Esperando respuesta</h3>${A.enviadas.map((f) => fila(f, `<button class="btn sm ghost" type="button" data-am="quitar" data-n="${esc(f.nombre)}">Cancelar</button>`)).join("")}` : ""}
    ${n ? "" : `<a class="btn sm" href="#/ranking">Ir al ranking</a>`}`;
}
function ligarAmigos(sec, A) {
  sec.innerHTML = amigosHtml(A);
  $$("[data-am]", sec).forEach((b) => b.addEventListener("click", async () => {
    b.disabled = true;
    try {
      const nombre = b.dataset.n, rel = A.recibidas.some((f) => f.nombre === nombre) ? "recibida" : "enviada";
      if (await cambiarAmistad(nombre, b.dataset.am, rel) === null) { b.disabled = false; return; }
      const nuevo = await api("amigos");
      if (CR.anim?.alto) CR.anim.alto(sec, () => ligarAmigos(sec, nuevo)); else ligarAmigos(sec, nuevo);
    } catch (e) { avisar(e.message, "⚠️"); b.disabled = false; }
  }));
}

/* ═════════════════ PERFIL DE OTRA PERSONA (desde el ranking) ═════════════════ */
V.jugador = async (nombre) => {
  if (!nombre) { location.hash = "#/ranking"; return h("<div></div>"); }
  const P = await api("jugador?nombre=" + encodeURIComponent(nombre));
  const nv = P.nivel, st = P.stats;
  const ganados = P.avatares.filter((x) => x.tiene).length;
  const raiz = h(`<div>
    <section class="card pad">
      <div class="perfil-cab">
        <div class="perfil-av">${av(P.avatar)}</div>
        <div><p class="nivel-n">Nivel ${nv.n} · ${esc(nv.nombre)}</p><h1 class="titulo" style="font-size:clamp(38px,5vw,56px)">${esc(P.nombre)}</h1>
          <p class="tiny">Juega desde el ${esc(fechaLarga(P.creado, { day: "numeric", month: "long", year: "numeric" }))} · ${plural(P.amigos, "amigo", "amigos")}</p></div>
        <div class="acc fila amistad-acc"></div>
      </div>
      <div class="stats">
        <div class="mini racha"><b>${P.racha}</b><span>racha actual · récord ${P.racha_max}</span></div>
        <div class="mini"><b>${fmt(P.puntos)}</b><span>puntos</span></div>
        <div class="mini"><b>${fmt(st.res || 0)}</b><span>pistas resueltas</span></div>
        <div class="mini"><b>${st.res ? Math.round(((st.limpias || 0) / st.res) * 100) : 0}%</b><span>sin ayudas</span></div>
      </div>
    </section>
    <section class="card pad" style="margin-top:18px"><h2 class="h2">Avances por modo</h2>${avancesHtml(P.avances, false)}</section>
    <div class="dos" style="margin-top:18px">
      <section class="card pad"><h2 class="h2">Su mapa mental</h2>${radar(P.tipos)}
        <p class="tiny">Qué tan bien resuelve cada tipo de pista.</p></section>
      <section class="card pad"><h2 class="h2">Constancia</h2>
        <div class="mapa-calor">${calorHtml(P.historial)}</div>
        <p class="tiny" style="margin-top:10px">Las últimas 16 semanas. Cada cuadro es un día; más intenso, más puntos. Borde: día perfecto.</p>
      </section>
    </div>
    <section class="card pad" style="margin-top:18px"><h2 class="h2">Avatares <small>${ganados} de ${P.avatares.length}</small></h2>
      <p class="tiny">Los exclusivos se ganan con hitos y retos de cada modo.</p>${coleccionHtml(P.avatares, false)}</section>
    <section class="card pad" style="margin-top:18px"><h2 class="h2" style="margin-bottom:14px">Logros <small>${P.logros.length} de ${P.logros_total}</small></h2>
      ${P.logros.length ? `<div class="logros">${P.logros.map(logroHtml).join("")}</div>` : `<p class="muted">Todavía no tiene logros.</p>`}
    </section>
  </div>`);
  ligarAmistad($(".amistad-acc", raiz), P.nombre, P.relacion);
  return raiz;
};

const entrenarHtml = () => `<section class="perfil-entrenar"><p class="eyebrow">Entrenar</p><h2 class="h2" style="margin-bottom:14px">Afila la mente</h2>${CR.tarjetasEntrenar()}</section>`;

V.perfil = async () => {
  if (!CR.yo) return h(`<div>
    <section class="card pad vacio"><h2 class="h2">Tu perfil</h2>
      <p>Con una cuenta guardas el progreso, sumas puntos, mantienes la racha y apareces en el ranking. Solo pide un nombre y una contraseña.</p>
      <p class="fila" style="justify-content:center"><a class="btn pri" href="#/crear">Crear cuenta</a><a class="btn" href="#/entrar">Entrar</a></p></section>
    ${entrenarHtml()}</div>`);
  const [P, A, Y] = await Promise.all([api("perfil"), api("amigos"), api("yo")]);
  const u = P.usuario, nv = u.nivel, st = P.stats;
  const avs = Y.exclusivos || [];
  const pct = nv.hasta ? Math.round(((u.puntos - nv.desde) / (nv.hasta - nv.desde)) * 100) : 100;
  const calor = calorHtml(P.historial);
  const raiz = h(`<div>
    <section class="card pad">
      <div class="perfil-cab">
        <div class="perfil-av">${av(u.avatar)}</div>
        <div><p class="nivel-n">Nivel ${nv.n} · ${esc(nv.nombre)}</p><h1 class="titulo" style="font-size:clamp(38px,5vw,56px)">${esc(u.nombre)}</h1>
          <p class="tiny">Juegas desde el ${esc(fechaLarga(P.creado, { day: "numeric", month: "long", year: "numeric" }))}</p></div>
        <div class="acc fila"><button class="btn sm" type="button" data-a="ajustes">Ajustes</button></div>
      </div>
      <div style="margin-top:18px"><div class="fila" style="justify-content:space-between;margin-bottom:6px"><span class="tiny">${fmt(u.puntos)} pts</span>
        <span class="tiny">${nv.hasta ? `${fmt(nv.hasta - u.puntos)} para ${esc(nv.siguiente)}` : "Nivel máximo"}</span></div>
        <div class="barra gold"><i style="width:${pct}%"></i></div></div>
      <div class="stats">
        <div class="mini racha"><b>${u.racha}</b><span>racha actual · récord ${u.racha_max}</span></div>
        <div class="mini combo"><b>${u.combo_max}</b><span>mejor combo</span></div>
        <div class="mini"><b>${fmt(st.res || 0)}</b><span>pistas resueltas</span></div>
        <div class="mini"><b>${st.res ? Math.round(((st.limpias || 0) / st.res) * 100) : 0}%</b><span>sin ayudas</span></div>
        <div class="mini mini-ico"><b>${ico("estrella")}${u.comodines}</b><span>comodines</span></div>
        <div class="mini mini-ico esc"><b>${ico("escudo")}${u.escudos}</b><span>escudos de racha</span></div>
        <div class="mini"><b>${u.repaso}</b><span>en repaso hoy</span></div>
        <a class="mini mini-ico mini-dob" href="#/doblones"><b>${CR.doblon || ""}${fmt(u.doblones || 0)}</b><span>doblones</span></a>
      </div>
    </section>
    ${u.admin ? `<a class="card pad admin-acceso" href="#/admin"><div><p class="eyebrow">Solo para ti · administrador</p><h2 class="h2">Panel del buzón</h2>
      <p class="tiny">Reportes de pistas y comentarios de los jugadores.</p></div><span class="btn pri">Abrir</span></a>` : ""}
    <section class="card pad amigos-card" style="margin-top:18px"></section>
    <section class="card pad" style="margin-top:18px"><h2 class="h2">Tus avances por modo</h2>${avancesHtml(P.avances, true)}
      <p class="tiny" style="margin-top:12px">Así te ven los demás cuando abren tu perfil desde el ranking.</p></section>
    ${entrenarHtml()}
    <section class="card pad buzon-card" style="margin-top:18px"><div><p class="eyebrow">Buzón</p><h2 class="h2">¿Ideas, errores, pistas raras?</h2>
      <p class="tiny">Críptico lo hace una sola persona y lee todo lo que llega. Cuéntale qué mejorar.</p></div>
      <button class="btn pri" type="button" data-buzon>Escribir</button></section>
    <div class="dos" style="margin-top:18px">
      <section class="card pad"><p class="eyebrow">Habilidad por tipo</p><h2 class="h2">Tu mapa mental</h2>
        ${radar(P.tipos)}
        <p class="muted" style="margin-bottom:12px">${esc(P.consejo.texto)}</p>
        ${P.consejo.tipo ? `<div class="fila"><a class="btn sm" href="#/aprender/${P.consejo.tipo}">Repasar el tipo</a><a class="btn sm" href="#/gimnasio">Gimnasio</a></div>` : ""}
      </section>
      <section class="card pad"><p class="eyebrow">Últimas 16 semanas</p><h2 class="h2">Constancia</h2>
        <div class="mapa-calor">${calor}</div>
        <p class="tiny" style="margin-top:10px">Cada cuadro es un día; más intenso, más puntos. Borde dorado: día perfecto.</p>
      </section>
    </div>
    <section class="card pad" style="margin-top:18px"><p class="eyebrow">${P.logros.filter((l) => l.ts).length} de ${P.logros.length}</p><h2 class="h2" style="margin-bottom:14px">Logros</h2>
      <div class="logros">${P.logros.map(logroHtml).join("")}</div>
    </section>
    ${avs.length ? `<section class="card pad" style="margin-top:18px"><h2 class="h2">Avatares exclusivos <small>${avs.filter((x) => x.tiene).length} de ${avs.length}</small></h2>
      <p class="tiny">Se ganan con hitos y retos de cada modo. Toca uno de los tuyos para ponértelo.</p>
      <div class="coleccion">${coleccionHtml(avs, true)}</div></section>` : ""}
  </div>`);
  $('[data-a="ajustes"]', raiz).addEventListener("click", ajustes);
  ligarAmigos($(".amigos-card", raiz), A);
  $$(".coleccion [data-av]", raiz).forEach((b) => b.addEventListener("click", async () => {
    try {
      await api("yo", { avatar: b.dataset.av }, "PUT");
      CR.yo.avatar = b.dataset.av; CR.pintarCuenta();
      $$(".coleccion [data-av]", raiz).forEach((x) => x.setAttribute("aria-pressed", x === b));
      $(".perfil-av", raiz).innerHTML = av(b.dataset.av);
      avisar(`Ahora usas ${$("b", b).textContent}`, ICON.check);
    } catch (e) { avisar(e.message, "⚠️"); }
  }));
  return raiz;
};

const GOOGLE_ID = "766430034831-8edhclkmha0kig4bdq30869gn4fitkn4.apps.googleusercontent.com";
let gsi = null;
function cargarGoogle() {
  return gsi || (gsi = new Promise((ok, mal) => {
    if (window.google?.accounts?.id) return ok();
    const sc = document.createElement("script");
    sc.src = "https://accounts.google.com/gsi/client"; sc.async = true;
    sc.onload = ok; sc.onerror = () => { gsi = null; mal(new Error("No se pudo cargar Google")); };
    document.head.appendChild(sc);
  }));
}
/* Pinta el botón oficial de Google dentro de `cont`; `alRecibir(credencial)` se llama al elegir la cuenta. */
async function botonGoogle(cont, texto, alRecibir) {
  try {
    await cargarGoogle();
    google.accounts.id.initialize({ client_id: GOOGLE_ID, callback: (r) => alRecibir(r.credential), use_fedcm_for_prompt: true });
    const ancho = Math.min(320, Math.max(200, Math.round(cont.clientWidth || 280)));
    google.accounts.id.renderButton(cont, { type: "standard", theme: document.documentElement.dataset.theme === "dark" ? "filled_black" : "outline", size: "large", text: texto, shape: "rectangular", logo_alignment: "left", width: ancho, locale: "es" });
  } catch (e) { cont.innerHTML = `<p class="tiny">No se pudo cargar el botón de Google.</p>`; }
}

CR.botonGoogle = botonGoogle;

/* El aviso del gato para vincular Google se quitó el 6-dic-2026 (pedido de Santi); se vincula desde Ajustes. */

async function ajustes() {
  const { avatares, exclusivos = [] } = await api("yo");
  const m = modal(`<h2 class="h2">Ajustes</h2>
    <p class="eyebrow" style="margin-top:18px">Tu avatar</p>
    <div class="avatares">${avatares.map((a) => `<button type="button" aria-pressed="${a === CR.yo.avatar}" data-av="${esc(a)}">${av(a)}</button>`).join("")}</div>
    ${exclusivos.length ? `<p class="eyebrow" style="margin-top:18px">Exclusivos · ${exclusivos.filter((x) => x.tiene).length} de ${exclusivos.length}</p>
    <div class="avatares exclusivos">${exclusivos.map((x) => x.tiene
      ? `<button type="button" aria-pressed="${x.e === CR.yo.avatar}" data-av="${esc(x.e)}" title="${esc(x.nombre)}">${av(x.e)}</button>`
      : `<span class="bloqueado" title="${esc(x.nombre)}: ${esc(x.como)}" aria-label="${esc(x.nombre)}, bloqueado: ${esc(x.como)}">${av(x.e)}</span>`).join("")}</div>
    <p class="tiny" style="margin-top:8px">Se ganan con hitos y retos de cada modo. Toca uno bloqueado para ver cómo conseguirlo; en tu perfil están todos por modo.</p>` : ""}
    <p class="eyebrow" style="margin-top:22px">Tema</p>
    <div class="segmento" role="radiogroup" aria-label="Tema">
      <button type="button" role="radio" data-tema="light" aria-checked="${document.documentElement.dataset.theme !== "dark"}">${CR.util.ICON.sol}Claro</button>
      <button type="button" role="radio" data-tema="dark" aria-checked="${document.documentElement.dataset.theme === "dark"}">${CR.util.ICON.luna}Oscuro</button>
    </div>
    <p class="eyebrow" style="margin-top:22px">Sonido</p>
    <label class="fila" style="gap:10px;align-items:center"><input type="checkbox" id="snd" ${CR.sonido?.activo() ? "checked" : ""}> Sonidos del teclado y de los aciertos</label>
    <p class="eyebrow" style="margin-top:22px">Google</p>
    <div id="g-zona">${CR.yo.google ? `<p class="tiny">Tu cuenta está vinculada con Google: puedes entrar con el botón de Google.</p>
      <div class="fila"><button class="btn sm ghost" type="button" data-a="gdes">Desvincular Google</button></div>`
      : `<p class="tiny">Vincula tu cuenta para entrar con un toque, sin contraseña. Conservas tus puntos y tu racha.</p><div id="g-btn" style="min-height:44px"></div>`}<p class="error" id="g-err"></p></div>
    <p class="eyebrow" style="margin-top:22px">${CR.yo.sin_clave ? "Crear una contraseña (opcional)" : "Cambiar contraseña"}</p>
    ${CR.yo.sin_clave ? "" : `<div class="campo"><input type="password" id="c-act" placeholder="Contraseña actual" autocomplete="current-password"></div>`}
    <div class="campo"><input type="password" id="c-new" placeholder="Nueva (8 o más)" autocomplete="new-password"></div>
    <p class="error" id="c-err"></p>
    <div class="fila"><button class="btn sm" type="button" data-a="clave">Guardar contraseña</button></div>
    <p class="eyebrow" style="margin-top:22px">Sesión</p>
    <div class="fila"><button class="btn sm" type="button" data-a="salir">Cerrar sesión</button><button class="btn sm ghost" type="button" data-a="borrar">Borrar mi cuenta</button></div>`);
  const el = m.el;
  $$(".bloqueado", el).forEach((b) => b.addEventListener("click", () => avisar(b.title, "🔒")));
  $$("[data-av]", el).forEach((b) => b.addEventListener("click", async () => {
    try { await api("yo", { avatar: b.dataset.av }, "PUT"); CR.yo.avatar = b.dataset.av; $$("[data-av]", el).forEach((x) => x.setAttribute("aria-pressed", x === b)); CR.navegar(); } catch (e) { avisar(e.message, "⚠️"); }
  }));
  $('[data-a="clave"]', el).addEventListener("click", async () => {
    try { await api("clave", { actual: $("#c-act", el)?.value || "", nueva: $("#c-new", el).value }); avisar("Contraseña cambiada", "🔑"); m.cerrar(); }
    catch (e) { $("#c-err", el).textContent = e.message; }
  });
  $("#snd", el).addEventListener("change", (e) => CR.sonido.poner(e.target.checked));
  $$("[data-tema]", el).forEach((b) => b.addEventListener("click", () => {
    if ((document.documentElement.dataset.theme === "dark" ? "dark" : "light") !== b.dataset.tema) CR.cambiarTema();
    $$("[data-tema]", el).forEach((x) => x.setAttribute("aria-checked", x === b));
  }));
  if ($("#g-btn", el)) botonGoogle($("#g-btn", el), "continue_with", async (credencial) => {
    try { const r = await api("google/vincular", { credencial }); CR.yo = r.usuario; avisar("Cuenta vinculada con Google", "⭐"); m.cerrar(); CR.navegar(); }
    catch (e) { $("#g-err", el).textContent = e.message; }
  });
  $('[data-a="gdes"]', el)?.addEventListener("click", async () => {
    try { await api("google/desvincular", {}); CR.yo.google = false; avisar("Google desvinculado", "👋"); m.cerrar(); }
    catch (e) { $("#g-err", el).textContent = e.message; }
  });
  $('[data-a="salir"]', el).addEventListener("click", async () => { await api("salir", {}); CR.yo = null; m.cerrar(); CR.util.avisar("Sesión cerrada", "👋"); location.hash = "#/"; CR.navegar(); });
  $('[data-a="borrar"]', el).addEventListener("click", async () => {
    const clave = prompt(`Esto borra tu cuenta, tus puntos y tus logros para siempre. ${CR.yo.sin_clave ? "Escribe BORRAR" : "Escribe tu contraseña"} para confirmar:`);
    if (!clave) return;
    try { await api("borrar", { clave }); CR.yo = null; m.cerrar(); avisar("Cuenta borrada", "🗑️"); location.hash = "#/"; CR.navegar(); } catch (e) { avisar(e.message, "⚠️"); }
  });
}

/* ═════════════════ ARCHIVO ═════════════════ */
V.archivo = async () => {
  const a = await api("archivo");
  const meses = {};
  a.dias.forEach((d) => { const k = d.fecha.slice(0, 7); (meses[k] = meses[k] || []).push(d); });
  const raiz = h(`<div><section class="hero"><div><p class="eyebrow">Archivo</p><h1 class="titulo">Todos los <em>días</em></h1>
    <p class="sub">Juega cualquier día pasado. Valen la mitad de puntos y no cuentan para la racha, pero entrenan igual.</p></div></section></div>`);
  if (CR.yo) raiz.append(h(`<ul class="leyenda-arch" aria-label="Qué significa cada color">
    <li><i class="dia-mini superado">✓</i><span><b>Reto del día cumplido:</b> resolviste 7 o más ese mismo día. Cuenta para la racha.</span></li>
    <li><i class="dia-mini superado">★</i><span><b>Perfecto:</b> además, las 10 sin pedir ayudas.</span></li>
    <li><i class="dia-mini">✓</i><span><b>Completo desde el archivo:</b> lo terminaste otro día. Suma, pero no cuenta para la racha.</span></li>
  </ul>`));
  Object.entries(meses).forEach(([k, ds]) => {
    const [y, m] = k.split("-").map(Number);
    const nombre = new Date(y, m - 1, 1).toLocaleDateString("es-CO", { month: "long", year: "numeric" });
    raiz.append(h(`<section class="mes"><h3>${esc(nombre)}</h3><div class="dias">${ds.map((d) => {
      const luego = !d.superado && d.resueltas === d.n;
      const estado = d.perfecto ? "Perfecto" : d.superado ? "Reto cumplido" : luego ? "Completo · archivo" : "";
      const titulo = d.perfecto ? "Perfecto: reto cumplido ese día y las 10 sin ayudas" : d.superado ? "Reto del día cumplido ese mismo día: cuenta para la racha"
        : luego ? "Completo desde el archivo: no cuenta para la racha" : "";
      return `
      <a class="dia-t ${d.superado ? "superado" : ""} ${d.perfecto ? "perfecto" : ""} ${luego ? "luego" : ""}" href="#/dia/${d.fecha}"${titulo ? ` title="${titulo}"` : ""}>
        <b>${Number(d.fecha.slice(8))}</b><span>${esc(fechaLarga(d.fecha, { weekday: "long" }))}${d.fecha === a.hoy ? " · hoy" : ""}</span>
        <span>${d.resueltas ? `${d.resueltas}/${d.n} resueltas` : `${d.n} pistas`}${d.temporada === 1 ? " · T1" : ""}</span>
        ${estado ? `<span class="dia-estado">${estado}</span>` : ""}</a>`;
    }).join("")}</div></section>`));
  });
  raiz.append(h(`<section class="mes"><h3>Semanas</h3><div class="dias">${a.semanas.map((s) => `
    <a class="dia-t" href="#/semana/${s.inicio}"><b>${Number(s.inicio.slice(8))}</b><span>${esc(fechaLarga(s.inicio, { day: "numeric", month: "short" }))}</span><span>${esc(s.escalera)}</span></a>`).join("")}</div></section>`));
  return raiz;
};

/* ═════════════════ CUENTA ═════════════════ */
CR.abrirEntrar = async function (modoInicial) {
  let modo = modoInicial === "crear" ? "crear" : "entrar";
  let avatares = [];
  try { avatares = (await api("yo")).avatares; } catch (e) { /* nada */ }
  let avatar = avatares[Math.floor(Math.random() * avatares.length)] || "🦉";
  const enRuta = () => /^#\/(entrar|crear)/.test(location.hash);
  // al cerrar se vuelve a la pantalla de detrás (que ya está pintada); al entrar con éxito se repinta para mostrar la cuenta
  const atras = () => CR.rutaVista || "#/";
  const volver = () => { if (enRuta()) history.replaceState(null, "", atras()); CR.navegar(); };
  const m = modal(`<div id="entrar"></div>`, { clase: "modal-entrar", alCerrar: () => { if (enRuta()) history.replaceState(null, "", atras()); } });
  // lo escrito se conserva al cambiar de pestaña
  let nombre = "", clave = "";
  function pintar() {
    const cont = $("#entrar", m.el);
    const crear = modo === "crear";
    cont.innerHTML = `<div class="entrar-cab">
        ${sello("Críptico", { circ: true, sub: crear ? "NUEVO" : "DE VUELTA", giro: -6 })}
        <div><h2 class="h2">${crear ? "Crea tu cuenta" : "Bienvenido de vuelta"}</h2>
        <p class="muted">${crear ? "Solo un nombre y una contraseña. Sin correo, sin anuncios." : "Escribe tu nombre y tu contraseña para seguir donde lo dejaste."}</p></div>
      </div>
      <div class="tabs pestanas" role="tablist" aria-label="Cuenta">
        <button type="button" role="tab" aria-selected="${!crear}" data-m="entrar">Ya tengo cuenta</button>
        <button type="button" role="tab" aria-selected="${crear}" data-m="crear">Soy nuevo</button>
      </div>
      <div class="g-entrar"><div id="g-btn" style="min-height:44px"></div><p class="error" id="g-err" role="alert"></p><p class="tiny centro g-o">o con tu nombre y contraseña</p></div>
      <form novalidate>
        <div class="campo"><label for="f-nom">Nombre</label><input id="f-nom" name="nombre" autocomplete="username" minlength="3" maxlength="20" required value="${esc(nombre)}">
          ${crear ? `<small>El que verán en el ranking. De 3 a 20 letras o números.</small>` : ""}</div>
        <div class="campo"><label for="f-clave">Contraseña</label>
          <div class="clave"><input id="f-clave" name="clave" type="password" autocomplete="${crear ? "new-password" : "current-password"}" minlength="8" required value="${esc(clave)}">
          <button type="button" class="ver" aria-label="Mostrar contraseña" aria-pressed="false">Ver</button></div>
          ${crear ? `<small>Mínimo 8 caracteres. No se puede recuperar por correo: apúntala.</small>` : ""}</div>
        ${crear ? `<fieldset class="campo"><legend>Elige tu avatar</legend><div class="avatares">${avatares.map((a) => `<button type="button" aria-pressed="${a === avatar}" data-av="${esc(a)}">${av(a)}</button>`).join("")}</div></fieldset>` : ""}
        <p class="error" role="alert"></p>
        <button class="btn pri ancho" type="submit">${crear ? "Crear cuenta y jugar" : "Entrar"}</button>
      </form>
      <p class="tiny centro">${crear ? `¿Ya tienes cuenta? <a href="#" data-m="entrar">Entra aquí</a>` : `¿Es tu primera vez? <a href="#" data-m="crear">Crea una cuenta gratis</a>`}</p>`;
    $$("[data-av]", cont).forEach((b) => b.addEventListener("click", () => { avatar = b.dataset.av; $$("[data-av]", cont).forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
    $$("[data-m]", cont).forEach((x) => x.addEventListener("click", (e) => {
      e.preventDefault(); if (x.dataset.m === modo) return;
      nombre = $("#f-nom", cont).value; clave = $("#f-clave", cont).value; modo = x.dataset.m; pintar();
      history.replaceState(null, "", "#/" + modo);
    }));
    const ver = $(".ver", cont);
    ver.addEventListener("click", () => { const i = $("#f-clave", cont); const on = i.type === "password"; i.type = on ? "text" : "password"; ver.textContent = on ? "Ocultar" : "Ver"; ver.setAttribute("aria-pressed", on); ver.setAttribute("aria-label", on ? "Ocultar contraseña" : "Mostrar contraseña"); });
    $("form", cont).addEventListener("submit", async (e) => {
      e.preventDefault();
      const nom = $("#f-nom", cont).value.trim(), cl = $("#f-clave", cont).value;
      const err = $(".error", cont);
      if (nom.length < 3) { err.textContent = "El nombre necesita al menos 3 caracteres."; $("#f-nom", cont).focus(); return; }
      if (cl.length < 8) { err.textContent = "La contraseña necesita al menos 8 caracteres."; $("#f-clave", cont).focus(); return; }
      const b = $('button[type="submit"]', cont); b.disabled = true; b.textContent = crear ? "Creando…" : "Entrando…";
      try {
        await api(crear ? "registro" : "entrar", { nombre: nom, clave: cl, avatar });
        m.quitar();
        avisar(crear ? `¡Bienvenido, ${nom}! Empiezas con un comodín` : `Hola de nuevo, ${nom}`, crear ? "⭐" : "👋");
        volver();
      } catch (ex) { err.textContent = ex.message; b.disabled = false; b.textContent = crear ? "Crear cuenta y jugar" : "Entrar"; }
    });
    botonGoogle($("#g-btn", cont), crear ? "signup_with" : "signin_with", (cr) => conGoogle(cr));
    setTimeout(() => $(nombre ? "#f-clave" : "#f-nom", cont).focus(), 50);
  }
  const listo = (txt, ico) => { m.quitar(); avisar(txt, ico); volver(); };
  async function conGoogle(cr, nom, av2) {
    const cont = $("#entrar", m.el);
    try {
      const r = await api("google/entrar", { credencial: cr, nombre: nom, avatar: av2 });
      if (r.nuevo) return nuevoGoogle(cr, r.sugerido);
      listo(r.creada ? `¡Bienvenido, ${r.usuario.nombre}! Empiezas con un comodín` : `Hola de nuevo, ${r.usuario.nombre}`, r.creada ? "⭐" : "👋");
    } catch (ex) { const e = $("#g-err", cont) || $(".error", cont); if (e) e.textContent = ex.message; }
  }
  // primera vez con Google: elegir nombre y avatar
  function nuevoGoogle(cr, sugerido) {
    const cont = $("#entrar", m.el);
    cont.innerHTML = `<div class="entrar-cab">${sello("Críptico", { circ: true, sub: "NUEVO", giro: -6 })}
        <div><h2 class="h2">Casi listo</h2><p class="muted">Elige el nombre que verán en el ranking y tu avatar.</p></div></div>
      <form novalidate>
        <div class="campo"><label for="f-nom">Nombre</label><input id="f-nom" autocomplete="nickname" minlength="3" maxlength="20" required value="${esc(sugerido)}"><small>De 3 a 20 letras o números.</small></div>
        <fieldset class="campo"><legend>Elige tu avatar</legend><div class="avatares">${avatares.map((a) => `<button type="button" aria-pressed="${a === avatar}" data-av="${esc(a)}">${av(a)}</button>`).join("")}</div></fieldset>
        <p class="error" role="alert"></p>
        <button class="btn pri ancho" type="submit">Crear cuenta y jugar</button>
      </form>`;
    $$("[data-av]", cont).forEach((b) => b.addEventListener("click", () => { avatar = b.dataset.av; $$("[data-av]", cont).forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
    $("form", cont).addEventListener("submit", (e) => { e.preventDefault(); const n = $("#f-nom", cont).value.trim(); if (n.length < 3) { $(".error", cont).textContent = "El nombre necesita al menos 3 caracteres."; return; } conGoogle(cr, n, avatar); });
  }
  pintar();
};
})();
