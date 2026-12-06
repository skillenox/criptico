/* críptico · modo Infinito: pantalla completa estilo feed (una pista por pantalla, se desliza entre las del tramo) */
"use strict";
(() => {
const { $, $$, esc, fmt, h, api, avisar, av, sello, ico, ICON, modal } = CR.util;
const V = CR.vistas;
const A = CR.anim;
const CLAVE = "criptico:infinito";      // id de la partida de quien juega sin cuenta
const VISTO_GESTO = "criptico:inf-gesto";

// sprites de reliquias.png (tools/reliquias.py), mismo orden
const REL = { corazon: 0, roto: 1, tinta: 2, tintero: 2, amuleto: 3, lupa: 4, pluma: 5, marcador: 6, reloj: 7, cartero: 8, pergamino: 9 };
const spr = (k, clase = "") => `<i class="rel ${clase}" style="--i:${REL[k] ?? 9}" aria-hidden="true"></i>`;
const CLASE = { uso: "Se usa al tomarla", carga: "Una carga, se acumula", pasiva: "Dura toda la partida" };
const PASO = { 4: ["el tipo", "la definición", "indicador y material", "la 1.ª letra"], 3: ["el tipo", "las definiciones", "la 1.ª letra"] };

const guardado = (k, v) => {
  try { if (v === undefined) return localStorage.getItem(k); if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); }
  catch (e) { return null; }
};

/* Modos: las formas de jugar además de la pista diaria */
V.modos = async () => {
  const el = h(`<div>
  <section class="hero"><div><p class="eyebrow">Modos de juego</p><h1 class="titulo">Más allá de las <em>diez</em></h1>
    <p class="sub">Las diez del día son el corazón de Críptico. Aquí tienes más formas de jugar.</p></div></section>
  <div class="modos-rejilla">
    <a class="card modo estrella" href="#/quinta"><span class="qn-ico" aria-hidden="true">${[2, 1, 0, 2, 2].map((c) => `<i class="c${c}"></i>`).join("")}</span><h3>Quinta <span class="chip teal">Nuevo</span></h3>
      <p>Adivina la palabra de cinco letras en seis intentos. Una nueva cada día, la misma para todos, y te paga en doblones, la moneda nueva.</p>
      <span class="btn pri ir">Jugar</span></a>
    <a class="card modo" href="#/infinito">${spr("corazon")}<h3>Infinito</h3>
      <p>Pistas sin fin y cada vez más difíciles, una por pantalla. Cinco corazones, tinta para pagar ayudas y reliquias en cada encrucijada.</p>
      <span class="btn pri ir">Jugar</span></a>
    <a class="card modo" href="#/cartamaticas"><i class="cm-spr modo-cm" style="--c:${CM.SPR.indexOf("modo") % 16};--f:${Math.floor(CM.SPR.indexOf("modo") / 16)}" aria-hidden="true"></i><h3>Cartamáticas <span class="chip">Alfa</span></h3>
      <p>Manos de póker, fichas por Mult y más de 90 comodines para armar combos absurdos. Ocho antes, exámenes con reglas propias, tienda y retos.</p></a>
    <a class="card modo" href="#/crucigramas/criptico">${spr("pluma")}<h3>Crucigrama críptico</h3>
      <p>Una cuadrícula de pistas crípticas: los cruces te regalan letras. Gana avatares exclusivos y escudos de racha.</p></a>
    <a class="card modo" href="#/crucigramas/clasico">${spr("marcador")}<h3>Crucigrama clásico</h3>
      <p>El de toda la vida, con pistas con contexto. Perfecto para calentar, y también da recompensas.</p></a>
    <a class="card modo" href="#/panal"><i class="spr modo-av" style="--i:6" aria-hidden="true"></i><h3>Panal</h3>
      <p>Siete letras en un panal y la del centro siempre va. ¿Cuántas palabras encuentras? Uno nuevo cada día.</p></a>
    <a class="card modo" href="#/sudoku"><i class="spr modo-av" style="--i:33" aria-hidden="true"></i><h3>Sudoku <span class="chip">Alfa</span></h3>
      <p>Fácil, medio y difícil, sin fin. Suma puntos a tu cuenta y tiene sus propios avatares y logros.</p></a>
    <a class="card modo" href="#/semana">${spr("reloj")}<h3>Semana</h3>
      <p>Una escalera de pistas encadenadas y una meta final que cambian cada lunes.</p></a>
    <a class="card modo" href="#/archivo">${spr("pergamino")}<h3>Archivo</h3>
      <p>Todos los días pasados para jugar a tu ritmo. Valen la mitad y no tocan la racha.</p></a>
    <a class="card modo" href="#/enviar">${spr("tintero")}<h3>Envía tu pista</h3>
      <p>Escribe tu propia pista críptica. Si el editor la aprueba, sale en el Infinito con tu nombre y ganas 25 puntos.</p></a>
  </div></div>`);
  setTimeout(() => A.entrar($$(".modo", el), .07), 0);
  return el;
};

V.infinito = async () => {
  const raiz = h(`<div class="inf"></div>`);
  let k = null;          // la partida tal como la ve el servidor
  let record = 0, banco = 0;

  const ini = await api("infinito/actual");
  record = ini.record || 0;
  banco = ini.banco || 0;
  if (ini.corrida) k = ini.corrida;
  else if (!CR.yo && guardado(CLAVE)) {
    try { k = await api("infinito/" + encodeURIComponent(guardado(CLAVE))); } catch (e) { guardado(CLAVE, null); }
  }
  if (k && k.estado !== "viva") k = null;

  /* ═══════════ portada ═══════════ */
  function portada(fin) {
    document.body.classList.remove("foco");
    raiz.replaceChildren(h(`<div>
      <section class="hero"><div><p class="eyebrow">Modo Infinito</p><h1 class="titulo">¿Hasta dónde <em>llegas</em>?</h1>
        <p class="sub">Pistas sin parar, una por pantalla y cada vez más difíciles. Cinco corazones: cada vez que pierdes una pista pierdes uno.</p></div></section>
      ${fin ? finHtml(fin) : ""}
      <section class="card pad inf-arranque">
        <div class="fila">
          ${k ? `<button class="btn pri" type="button" data-a="seguir">Continuar · pista ${k.prof + 1}</button><button class="btn" type="button" data-a="empezar">Nueva partida</button>`
              : `<button class="btn pri" type="button" data-a="empezar">${fin ? "Otra partida" : "Empezar partida"}</button>`}
          ${CR.yo && record ? `<span class="chip">Tu récord: ${fmt(record)} pts</span>` : ""}
        </div>
        ${CR.yo ? "" : `<p class="tiny" style="margin-top:12px"><a href="#/crear">Crea una cuenta</a> para guardar tu récord y salir en el ranking.</p>`}
      </section>
      <section class="card pad inf-reglas">
        <h2 class="h2">Cómo se juega</h2>
        <ul class="inf-lista">
          <li>${spr("corazon")}<span><b>Corazones.</b> Empiezas con 5. Rendirte cuesta uno, y también gastar todos los intentos de una pista; sin corazones, se acaba. Algunas pistas son de riesgo: valen 1,5 veces más, pero perderlas cuesta 2.</span></li>
          <li>${spr("tinta")}<span><b>Intentos.</b> Cada pista tiene 6 intentos; desde la 11 tiene 5, desde la 21 tiene 4 y desde la 36 solo 3. Si se acaban, pierdes la pista y un corazón.</span></li>
          <li>${spr("tinta")}<span><b>Tinta.</b> Las ayudas se pagan con tinta (máximo 10). Ganas 1 por cada pista que resuelvas sin ayudas. Desde la pista 16 cada ayuda cuesta 2, y desde la 31 cuesta 3.</span></li>
          <li>${spr("pergamino")}<span><b>Tramos.</b> Las pistas llegan de 5 en 5: desliza hacia arriba o abajo para moverte entre ellas y resuélvelas en el orden que quieras. Al cerrar el tramo eliges 1 de 3 reliquias.</span></li>
          <li>${spr("pluma")}<span><b>Puntos.</b> Cada pista vale más que la anterior y las difíciles más que las fáciles. Seguidas sin ayudas, el combo sube hasta ×2.</span></li>
        </ul>
        <p class="inf-aviso"><b>Ojo:</b> estas pistas se fabrican por procedimiento (un léxico del español y una IA las arman, y otra pasada de IA las revisa), así que la calidad puede bajar un poco frente a las del día. Si alguna no tiene sentido, repórtala y deja de salir.</p>
        ${banco ? `<p class="tiny" style="margin-top:12px">${fmt(banco)} pistas en el banco y ninguna se te repite.</p>` : ""}
      </section>
      <section class="card pad inf-rank"><h2 class="h2">Los que más lejos llegaron</h2><div class="inf-rank-lista"><p class="tiny">Cargando…</p></div></section>
    </div>`));
    raiz.querySelector("[data-a=empezar]").addEventListener("click", empezar);
    raiz.querySelector("[data-a=seguir]")?.addEventListener("click", jugar);
    A.entrar($$(".card, .hero", raiz), .06);
    api("infinito-ranking").then((r) => {
      const el = raiz.querySelector(".inf-rank-lista");
      if (!el) return;
      el.innerHTML = r.filas.length ? r.filas.map((f) => `<div class="fila-r${f.yo ? " yo" : ""}"><span class="pos">${f.pos}</span><span class="av">${av(f.avatar)}</span>
        <span class="nom">${esc(f.nombre)}<small>hasta la pista ${f.prof}</small></span><span></span><span class="pts">${fmt(f.puntos)}</span></div>`).join("")
        : `<p class="tiny">Nadie todavía. El primer récord puede ser tuyo.</p>`;
    }).catch(() => {});
  }

  function finHtml(f) {
    const nuevo = CR.yo && f.puntos > 0 && f.puntos >= (f.record || 0);
    return `<section class="card pad inf-fin">
      <div class="inf-fin-ico">${spr("roto", "xl")}</div>
      <div><p class="eyebrow">Se acabaron los corazones</p>
        <h2 class="h2">Llegaste a la pista ${f.prof}</h2>
        <p class="inf-fin-pts"><b>${fmt(f.puntos)}</b> puntos${nuevo ? ` <span class="chip teal">¡Nuevo récord!</span>` : ""}</p>
        <p class="tiny">${f.resueltas} resueltas · combo máximo ${f.combo_max}${f.reliquias.length ? ` · ${f.reliquias.length} ${f.reliquias.length === 1 ? "reliquia" : "reliquias"}` : ""}</p></div></section>`;
  }

  async function empezar(e) {
    e.currentTarget.disabled = true;
    try {
      k = await api("infinito/nueva", {});
      if (!CR.yo) guardado(CLAVE, k.id);
      sel = null;
      jugar();
    } catch (err) { avisar(err.message, "⚠️"); e.currentTarget.disabled = false; }
  }

  /* ═══════════ pantalla de juego ═══════════ */
  let sel = null;              // id de la pista que se ve
  const escrito = {};          // id → letras que lleva escritas
  let ocupado = false;
  let obs = null;
  let moviendo = 0;            // irA está deslizando el feed
  let ultimo = {};             // lo que mostraba la barra antes del último cambio (para animar la diferencia)

  function hudHtml(s) {
    const vidas = Array.from({ length: s.vidas_max }, (_, i) => spr(i < s.vidas ? "corazon" : "roto", i < s.vidas ? "" : "apagado")).join("");
    return `<button type="button" class="foco-x" data-a="salir" aria-label="Salir al menú del modo Infinito">${ICON.x}</button>
      <div class="foco-vidas" role="img" aria-label="${s.vidas} de ${s.vidas_max} corazones">${vidas}</div>
      <div class="foco-dato foco-tinta" title="Tinta para pagar ayudas">${spr("tinta", "sm")}<b>${s.tinta}</b></div>
      <div class="foco-dato foco-pts"><b>${fmt(s.puntos)}</b><small>pts</small></div>
      <div class="foco-dato foco-combo ${s.combo ? "vivo" : ""}"><b>×${s.mult.toFixed(1)}</b></div>`;
  }

  function railHtml(s) {
    return `<div class="foco-puntos">${(s.bloque || []).map((x) => `<button type="button" data-p="${esc(x.id)}" class="${x.estado}${x.id === sel ? " actual" : ""}" aria-label="Pista ${x.numero}">${x.numero}</button>`).join("")}</div>
      ${mochilaBtn(s)}
      <button type="button" class="foco-rep" data-a="reportar" aria-label="Reportar esta pista" title="Reportar esta pista">${ICON.reportar}</button>`;
  }

  /* ═══════════ mochila: las reliquias que llevas en la partida ═══════════ */
  function mochilaBtn(s) {
    const n = (s.reliquias || []).length;
    return `<button type="button" class="foco-mochila" data-a="mochila" aria-label="Tu mochila: ${n} ${n === 1 ? "reliquia" : "reliquias"}" title="Tu mochila">
      <i class="mochila-ico" aria-hidden="true"></i>${n ? `<span class="mochila-n">${n}</span>` : ""}</button>`;
  }
  function mochila() {
    const rs = k.reliquias || [];
    const nota = (r) => r.clase === "carga" ? `${r.n} ${r.n === 1 ? "carga" : "cargas"} · se gasta al usarla` : "Dura toda la partida";
    const m = modal(`<div class="mochila">
      <div class="mochila-cab"><i class="mochila-ico grande" aria-hidden="true"></i>
        <div><h2 class="h2">Tu mochila</h2><p class="muted">${rs.length ? `${rs.length} ${rs.length === 1 ? "reliquia" : "reliquias"} en esta partida.` : "Todavía está vacía."}</p></div></div>
      ${rs.length ? `<ul class="mochila-lista">${rs.map((r) => `<li>${spr(r.id, "lg")}<div><b>${esc(r.nombre)}${r.n > 1 ? ` <span class="chip">×${r.n}</span>` : ""}</b>
          <span>${esc(r.desc)}</span><small>${nota(r)}</small></div></li>`).join("")}</ul>`
        : `<p class="tiny">Cada ${k.cada} pistas llegas a una encrucijada y eliges una reliquia. Aquí se guardan las que duran toda la partida y las que tienen cargas. El corazón y el tintero se usan en el momento.</p>`}
    </div>`, { clase: "modal-mochila" });
    A.entrar($$(".mochila-lista li", m.el), .06);
  }

  function casillasHtml(p, n) {
    const txt = p.estado === "abierta" ? (escrito[p.id] || (p.letra || "")) : p.a;
    const cls = p.estado === "resuelta" ? "ok" : p.estado === "revelada" ? "rev" : "";
    return `<div class="foco-casillas" style="--n:${n}">${Array.from({ length: n }, (_, i) => {
      const dada = i === 0 && p.letra && p.estado === "abierta";
      return `<span class="fc ${cls}${dada ? " dada" : ""}${p.estado === "abierta" && i === Math.min(txt.length, n - 1) ? " cursor" : ""}">${esc(txt[i] || "")}</span>`;
    }).join("")}</div>`;
  }

  function slideHtml(p) {
    const n = p.e.reduce((a, b) => a + b, 0);
    const abierta = p.estado === "abierta";
    const estrellas = CR.estrellas(p.l);
    const ay = [];
    if (abierta) {
      if (p.tipo) ay.push(`<div class="fa"><b>${esc(p.tipo.n)}.</b> ${esc(p.tipo.h)}</div>`);
      if (p.def) ay.push(`<div class="fa"><span class="muestra def">Definición</span> ${p.def.map((d) => `«${esc(d)}»`).join(" y ")}</div>`);
      if (p.ind) ay.push(`<div class="fa">${p.ind.length ? `<span class="muestra ind">Indicador</span> ` : ""}${p.fod && p.fod.length ? `<span class="muestra fod">Material</span>` : ""} ya están resaltados en la pista.</div>`);
    }
    const marca = p.estado === "revelada" ? sello("Revelada", { color: "rojo" })
      : !p.ayudas && !p.fallos ? sello("Sin ayuda", { color: "verde", sub: "descifrada" }) : sello("Resuelta", { color: "azul", sub: p.ayudas ? `${p.ayudas} ayuda${p.ayudas > 1 ? "s" : ""}` : "con fallos" });
    return `<section class="foco-slide ${p.estado}" data-p="${esc(p.id)}">
      <div class="foco-carta">
        <div class="foco-meta"><span>Pista ${p.numero}</span>${estrellas}${p.riesgo ? `<span class="riesgo">Riesgo · −2 ♥</span>` : ""}<span class="chip">${abierta ? CR.valorHtml(p.valor, valorAhora(p)) : p.estado === "resuelta" ? `+${p.puntos} pts` : "0 pts"}</span></div>
        <p class="foco-texto">${CR.marcar(p.c, p)} <span class="enum">(${p.e.join(",")})</span></p>
        ${CR.autorDe(p)}
        ${ay.length ? `<div class="foco-ayudas">${ay.join("")}</div>` : ""}
        ${casillasHtml(p, n)}
        <p class="foco-msg" role="status">${abierta && p.fallos ? msgIntentos(p) : ""}</p>
        ${abierta ? "" : `<div class="foco-res"><div class="foco-sello">${marca}</div><p>${esc(p.x || "")}</p></div>`}
      </div>
    </section>`;
  }

  const actual = () => (k.bloque || []).find((x) => x.id === sel);
  const tiene = (r) => (k.reliquias || []).some((x) => x.id === r);
  const valorAhora = (p) => CR.valorPista(p.valor, Math.max(0, p.ayudas - (tiene("lupa") ? 1 : 0)), p.fallos, tiene("marcador"));
  function siguienteAbierta() {
    const b = k.bloque || [];
    const i = b.findIndex((x) => x.id === sel);
    return [...b.slice(i + 1), ...b.slice(0, i)].find((x) => x.estado === "abierta");
  }

  function pieHtml() {
    const p = actual();
    const abierta = p && p.estado === "abierta";
    const quedan = abierta ? p.pasos - p.ayudas : 0;
    const otra = siguienteAbierta();
    let botones;
    if (abierta) {
      const pagas = p.ayudas - (tiene("lupa") ? 1 : 0);
      const resta = CR.costoAyuda(p.valor, Math.max(0, pagas), p.fallos, tiene("marcador"));
      botones = `${quedan > 0 ? `<button type="button" class="btn sm" data-a="ayuda">${ICON.bombilla}Ver ${PASO[p.pasos]?.[p.ayudas] || "una ayuda"} <small class="costo">${k.costo} tinta · −${resta} pts</small></button>` : ""}
        <button type="button" class="btn sm ghost" data-a="rendir">${ICON.bandera}Rendirme</button>
        <button type="button" class="btn sm pri solo-fino" data-a="ok">${ICON.check}Comprobar</button>`;
    } else {
      botones = k.estado === "fin" ? `<button type="button" class="btn pri" data-a="fin">Ver cómo te fue</button>`
        : k.oferta ? `<button type="button" class="btn pri" data-a="cruce">Ir a la encrucijada ${ICON.der}</button>`
        : otra ? `<button type="button" class="btn pri" data-a="ir" data-p="${esc(otra.id)}">Siguiente pista ${ICON.der}</button>` : "";
    }
    return `<div class="foco-acc">${botones}</div>`;
  }

  function jugar() {
    if (!k || k.estado === "fin") { const f = k; k = null; guardado(CLAVE, null); record = Math.max(record, f ? f.puntos : 0); return portada(f && { ...f, record }); }
    document.body.classList.add("foco");
    window.scrollTo(0, 0);
    if (k.oferta) return encrucijada();
    const b = k.bloque || [];
    if (!b.some((x) => x.id === sel)) sel = (b.find((x) => x.estado === "abierta") || b[0] || {}).id;
    raiz.replaceChildren(h(`<div class="foco-app">
      <header class="foco-hud">${hudHtml(k)}</header>
      <div class="foco-cuerpo">
        <div class="foco-feed">${b.map(slideHtml).join("")}</div>
        <aside class="foco-rail">${railHtml(k)}</aside>
      </div>
      <footer class="foco-pie">${pieHtml()}</footer>
    </div>`));
    $(".foco-pie", raiz).append(CR.Teclado(tecla).el);
    ultimo = { pts: k.puntos, vidas: k.vidas, tinta: k.tinta };
    conectar();
    const s = slide(sel);
    if (s) s.scrollIntoView({ block: "start" });
    A.entrar([$(".foco-carta", s)]);
    if (b.length > 1 && !guardado(VISTO_GESTO)) {        // la primera vez, enseñar el gesto
      guardado(VISTO_GESTO, "1");
      const g = h(`<div class="foco-gesto" aria-hidden="true"><span>↕</span>${matchMedia("(pointer: fine)").matches ? "Usa la rueda del mouse o los números" : "Desliza"} para moverte entre las ${b.length} pistas del tramo</div>`);
      $(".foco-cuerpo", raiz).append(g);
      setTimeout(() => g.remove(), 3400);
    }
  }

  const slide = (id) => id && raiz.querySelector(`.foco-slide[data-p="${CSS.escape(id)}"]`);

  function conectar() {
    const feed = $(".foco-feed", raiz);
    obs?.disconnect();
    obs = new IntersectionObserver((es) => {
      if (moviendo) return;          // mientras irA desliza, los cortes intermedios no cuentan
      es.forEach((e) => {
        if (e.isIntersecting && e.intersectionRatio > .6 && e.target.dataset.p !== sel) { sel = e.target.dataset.p; cambioSlide(); }
      });
    }, { root: feed, threshold: [.6] });
    $$(".foco-slide", raiz).forEach((s) => obs.observe(s));
    $(".foco-app", raiz).addEventListener("click", clic);
  }

  // Se desliza el feed a mano y sin imán (scroll-snap) mientras dura: en el iPhone, scrollIntoView suave dentro de un
  // contenedor con snap a veces no se mueve, y solo cambiaba el pie. Al final se comprueba que llegó y, si no, salta.
  function irA(id) {
    const feed = $(".foco-feed", raiz), s = slide(id);
    sel = id;
    cambioSlide();
    if (!feed || !s) return;
    const destino = () => feed.scrollTop + s.getBoundingClientRect().top - feed.getBoundingClientRect().top;
    const suave = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const yo = ++moviendo;
    feed.style.scrollSnapType = "none";
    feed.scrollTo({ top: destino(), behavior: suave ? "smooth" : "auto" });
    const fin = () => {
      if (yo !== moviendo) return;
      if (Math.abs(s.getBoundingClientRect().top - feed.getBoundingClientRect().top) > 2) feed.scrollTop = destino();
      feed.style.scrollSnapType = "";
      moviendo = 0;
    };
    setTimeout(fin, suave ? 650 : 30);
  }

  // al deslizar entre pistas solo cambian el punto marcado y los botones (nada salta mientras se desliza)
  function cambioSlide() {
    $$(".foco-puntos button", raiz).forEach((b) => b.classList.toggle("actual", b.dataset.p === sel));
    ponerPie();
  }

  function ponerPie() {
    const acc = $(".foco-acc", raiz);
    const nuevo = pieHtml();
    if (acc && acc.outerHTML !== nuevo) acc.replaceWith(h(nuevo));
  }

  function refrescar() {
    // la barra de arriba se actualiza pieza por pieza: así las animaciones no se cortan a la mitad
    const antes = { ...ultimo };
    if (antes.vidas !== k.vidas) {
      const v = $(".foco-vidas", raiz);
      v.innerHTML = Array.from({ length: k.vidas_max }, (_, i) => spr(i < k.vidas ? "corazon" : "roto", i < k.vidas ? "" : "apagado")).join("");
      v.setAttribute("aria-label", `${k.vidas} de ${k.vidas_max} corazones`);
    }
    $(".foco-tinta b", raiz).textContent = k.tinta;
    const combo = $(".foco-combo", raiz);
    combo.classList.toggle("vivo", k.combo > 0);
    combo.querySelector("b").textContent = `×${k.mult.toFixed(1)}`;
    if (antes.pts !== k.puntos) A.numero($(".foco-pts b", raiz), antes.pts ?? k.puntos, k.puntos);
    $(".foco-rail", raiz).innerHTML = railHtml(k);
    ponerPie();
    if (antes.tinta !== undefined && k.tinta > antes.tinta) A.latido($(".foco-tinta .rel", raiz));
    if (antes.vidas !== undefined && k.vidas < antes.vidas) A.corazon($$(".foco-vidas .rel", raiz)[k.vidas]);
    ultimo = { pts: k.puntos, vidas: k.vidas, tinta: k.tinta };
  }

  function repintarSlide(p) {
    const s = slide(p.id);
    if (!s) return null;
    const nuevo = h(slideHtml(p));
    obs?.unobserve(s);
    s.replaceWith(nuevo);
    obs?.observe(nuevo);
    return nuevo;
  }

  function msgIntentos(p) {
    const q = p.intentos - p.fallos;
    return q === 1 ? "Último intento." : `Te quedan ${q} intentos.`;
  }

  function tecla(t) {
    if (!raiz.isConnected || !document.body.classList.contains("foco") || ocupado || !k || k.oferta) return;
    const p = actual();
    if (!p) return;
    if (p.estado !== "abierta") { if (t === "ok") { const o = siguienteAbierta(); if (o) irA(o.id); } return; }
    const n = p.e.reduce((a, b) => a + b, 0);
    let txt = escrito[p.id] || (p.letra || "");
    if (t === "ok") return comprobar(p, txt, n);
    if (t === "borrar") { if (txt.length > (p.letra ? 1 : 0)) txt = txt.slice(0, -1); }
    else if (txt.length < n) txt += t;
    escrito[p.id] = txt;
    const s = slide(p.id);
    $(".foco-casillas", s).replaceWith(h(casillasHtml(p, n)));
    $(".foco-msg", s).textContent = "";
    if (t !== "borrar") A.letra($$(".foco-casillas .fc", s)[txt.length - 1]);
  }

  async function comprobar(p, txt, n) {
    const s = slide(p.id);
    if (txt.length < n) { A.error($(".foco-casillas", s)); $(".foco-msg", s).textContent = `Faltan letras: la respuesta tiene ${n}.`; return; }
    ocupado = true;
    try {
      const r = await api(`infinito/${k.id}/intento`, { pista: p.id, respuesta: txt });
      k = r.corrida;
      if (r.agotada) {
        const q = (k.bloque || []).find((x) => x.id === p.id) || { ...p, ...r, estado: "revelada", puntos: 0 };
        const nuevo = repintarSlide(q);
        if (nuevo) A.sello($(".foco-sello", nuevo));
        refrescar();
        avisar(r.amuleto ? "Sin intentos, pero el amuleto te salvó: no pierdes corazón" : `Sin intentos: pierdes la pista y ${p.riesgo ? "dos corazones" : "un corazón"}`, r.amuleto ? "🧿" : "💔");
      } else if (r.ok) {
        const q = (k.bloque || []).find((x) => x.id === p.id) || { ...p, ...r, estado: "resuelta" };
        const nuevo = repintarSlide(q);
        if (nuevo) { A.acierto($$(".fc", nuevo)); A.sello($(".foco-sello", nuevo)); }
        refrescar();
        A.flotar($(".foco-hud", raiz), `+${r.puntos} pts`);
        if (r.tinta_ganada) setTimeout(() => A.flotar($(".foco-tinta", raiz), `+${r.tinta_ganada} tinta`), 400);
      } else {
        const nuevo = repintarSlide(actual());
        $$(".fc", nuevo).forEach((c, i) => { c.textContent = txt[i] || ""; if ((r.letras || [])[i]) c.classList.add("bien"); else c.classList.add("mal"); });
        $(".foco-msg", nuevo).textContent = ((r.letras || []).some(Boolean) ? "No es esa, pero hay letras en verde bien puestas. " : "No es esa. ") + msgIntentos(actual());
        A.error($(".foco-casillas", nuevo));
        escrito[p.id] = p.letra || "";
        refrescar();
      }
    } catch (e) { avisar(e.message, "⚠️"); }
    ocupado = false;
  }

  let confirmar = false;
  async function clic(e) {
    const b = e.target.closest("[data-a], .foco-puntos [data-p]");
    if (!b || ocupado) return;
    const a = b.dataset.a;
    if (!a) return irA(b.dataset.p);
    const p = actual();
    if (a === "salir") { obs?.disconnect(); return portada(); }
    if (a === "ir") return irA(b.dataset.p);
    if (a === "cruce") return encrucijada();
    if (a === "fin") return jugar();
    if (a === "ok") return tecla("ok");
    if (a === "mochila") return mochila();
    if (a === "reportar") return CR.buzon({ modo: "infinito", ref: sel, cita: p ? p.c : "" });
    if (a === "ayuda" && p) {
      ocupado = true;
      try {
        const r = await api(`infinito/${k.id}/ayuda`, { pista: p.id });
        k = r.corrida;
        const nuevo = repintarSlide(actual());
        if (nuevo) A.entrar($$(".fa", nuevo).slice(-1));
        refrescar();
      } catch (err) { avisar(err.message, "⚠️"); }
      ocupado = false;
    }
    if (a === "rendir" && p) {
      if (!confirmar) {
        confirmar = true;
        b.innerHTML = `${ICON.bandera}¿Seguro? Pierdes ${p.riesgo ? "dos corazones" : "un corazón"}`;
        b.classList.remove("ghost");
        setTimeout(() => { confirmar = false; if (b.isConnected) { b.innerHTML = `${ICON.bandera}Rendirme`; b.classList.add("ghost"); } }, 3500);
        return;
      }
      confirmar = false;
      ocupado = true;
      try {
        const r = await api(`infinito/${k.id}/rendirse`, { pista: p.id });
        k = r.corrida;
        const q = (k.bloque || []).find((x) => x.id === p.id) || { ...p, ...r, estado: "revelada", puntos: 0 };
        const nuevo = repintarSlide(q);
        if (nuevo) A.sello($(".foco-sello", nuevo));
        refrescar();
        if (r.amuleto) avisar("El amuleto te salvó: no pierdes corazón", "🧿");
      } catch (err) { avisar(err.message, "⚠️"); }
      ocupado = false;
    }
  }

  function encrucijada() {
    document.body.classList.add("foco");
    obs?.disconnect();
    raiz.replaceChildren(h(`<div class="foco-app">
      <header class="foco-hud">${hudHtml(k)}</header>
      <div class="foco-cuerpo foco-cruce">
        <div><p class="eyebrow">Encrucijada · pista ${k.prof}</p><h2 class="h2">Elige una reliquia</h2>
        <p class="tiny">Solo te llevas una. Después viene un tramo nuevo de ${k.cada} pistas, un poco más difícil.</p>
        ${(k.reliquias || []).length ? `<button type="button" class="btn sm ghost cruce-mochila" data-a="mochila"><i class="mochila-ico" aria-hidden="true"></i>Ver tu mochila · ${k.reliquias.length}</button>` : ""}</div>
        <div class="inf-ofertas">${k.oferta.map((o) => `<button class="inf-oferta" type="button" data-r="${esc(o.id)}">
          ${spr(o.id, "lg")}<b>${esc(o.nombre)}</b><span>${esc(o.desc)}</span><small>${esc(CLASE[o.clase] || "")}</small></button>`).join("")}</div>
      </div>
    </div>`));
    raiz.querySelector("[data-a=salir]").addEventListener("click", () => portada());
    raiz.querySelector("[data-a=mochila]")?.addEventListener("click", mochila);
    A.cartas($$(".inf-oferta", raiz));
    $$(".inf-oferta", raiz).forEach((b) => b.addEventListener("click", async () => {
      $$(".inf-oferta", raiz).forEach((x) => (x.disabled = true));
      if (window.gsap && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        // las otras se retiran de la mesa; la elegida se levanta y su reliquia late
        const otras = $$(".inf-oferta", raiz).filter((x) => x !== b);
        gsap.to(otras, { y: 50, rotation: (i) => (i ? 5 : -5), autoAlpha: 0, duration: .38, stagger: .05, ease: "cr.in" });
        A.latido($(".rel", b));
        await gsap.to(b, { y: -10, scale: 1.04, duration: .45 });
      }
      try {
        k = await api(`infinito/${k.id}/elegir`, { reliquia: b.dataset.r }); sel = null; jugar();
        // la reliquia guardada: la mochila late (si es de las que se quedan)
        if ((k.reliquias || []).some((r) => r.id === b.dataset.r)) setTimeout(() => A.latido($(".foco-mochila", raiz)), 450);
      }
      catch (err) { avisar(err.message, "⚠️"); $$(".inf-oferta", raiz).forEach((x) => (x.disabled = false)); }
    }));
  }

  portada();
  return raiz;
};
})();
