/* críptico v2 · entrenamiento: repaso espaciado, gimnasio de indicadores y guía */
"use strict";
(() => {
const { $, $$, esc, fmt, h, api, avisar, logros, ICON, fechaLarga, ico } = CR.util;
const V = CR.vistas;
const hoyISO = () => CR.hoy || new Date().toISOString().slice(0, 10);
const masDias = (iso, n) => { const [y, m, d] = iso.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.toISOString().slice(0, 10); };

/* ═════════════════ portada de Entrenar ═════════════════ */
/* las tres tarjetas, también usadas en el perfil */
CR.tarjetasEntrenar = () => {
  const u = CR.yo;
  return `<div class="rejilla">
      <a class="card mod" href="#/repaso"><span class="ico">${ico("repaso")}</span><h3>Repaso</h3>
        <p>Las pistas que te costaron vuelven al día siguiente, luego a los 3, 7, 16 y 35 días. Cada acierto las espacia más; así se graban en la memoria a largo plazo.</p>
        <span class="pie-mod"><span class="chip ${u && u.repaso ? "gold" : ""}">${u ? (u.repaso ? `${u.repaso} pendientes hoy` : "Nada pendiente") : "Con cuenta"}</span>${ICON.der}</span></a>
      <a class="card mod" href="#/gimnasio"><span class="ico">${ico("diana")}</span><h3>Gimnasio</h3>
        <p>Tarjetas rápidas: te enseño un indicador («a la deriva», «guarda», «regresa») y dices qué truco anuncia. Doce por sesión, con repetición espaciada.</p>
        <span class="pie-mod"><span class="chip">2 minutos</span>${ICON.der}</span></a>
      <a class="card mod" href="#/aprender"><span class="ico">${ico("libro")}</span><h3>Aprender</h3>
        <p>Los diez tipos de pista explicados con ejemplos que se resuelven paso a paso, y todas las reglas de puntos, combos y rachas.</p>
        <span class="pie-mod"><span class="chip">Guía</span>${ICON.der}</span></a>
    </div>`;
};

V.entrenar = async () => {
  const u = CR.yo;
  return h(`<div>
    <section class="hero"><div><p class="eyebrow">Entrenar</p><h1 class="titulo">Afila <em>la mente</em></h1>
      <p class="sub">Descifrar crípticas es reconocer patrones: qué palabra es la definición, qué palabra da la orden y sobre qué letras actúa. Esto se entrena, y aquí se entrena con ciencia: repetición espaciada y práctica deliberada.</p></div></section>
    <div class="rejilla">
      <a class="card mod" href="#/repaso"><span class="ico">${ico("repaso")}</span><h3>Repaso</h3>
        <p>Las pistas que te costaron vuelven al día siguiente, luego a los 3, 7, 16 y 35 días. Cada acierto las espacia más; así se graban en la memoria a largo plazo.</p>
        <span class="pie-mod"><span class="chip ${u && u.repaso ? "gold" : ""}">${u ? (u.repaso ? `${u.repaso} pendientes hoy` : "Nada pendiente") : "Con cuenta"}</span>${ICON.der}</span></a>
      <a class="card mod" href="#/gimnasio"><span class="ico">${ico("diana")}</span><h3>Gimnasio</h3>
        <p>Tarjetas rápidas: te enseño un indicador («a la deriva», «guarda», «regresa») y dices qué truco anuncia. Doce por sesión, con repetición espaciada.</p>
        <span class="pie-mod"><span class="chip">2 minutos</span>${ICON.der}</span></a>
      <a class="card mod" href="#/aprender"><span class="ico">${ico("libro")}</span><h3>Aprender</h3>
        <p>Los diez tipos de pista explicados con ejemplos que se resuelven paso a paso, y todas las reglas de puntos, combos y rachas.</p>
        <span class="pie-mod"><span class="chip">Guía</span>${ICON.der}</span></a>
    </div>
  </div>`);
};

/* ═════════════════ repaso espaciado ═════════════════ */
V.repaso = async () => {
  if (!CR.yo) { const e = new Error("Entra"); e.status = 401; throw e; }
  const r = await api("repaso");
  const raiz = h(`<div></div>`);
  let i = 0;
  const cajas = [1, 2, 3, 4, 5].map((k) => `<div class="caja"><b>${r.cajas[k] || 0}</b><span>caja ${k} · ${r.intervalos[k - 1]} d</span></div>`).join("");
  function pintar() {
    const cab = h(`<section class="hero"><div><p class="eyebrow">Repaso espaciado</p><h1 class="titulo">Lo que <em>costó</em>, vuelve</h1>
      <p class="sub">Si aciertas sin ayudas, la pista sube de caja y tarda más en volver. Si fallas o te rindes, regresa a la caja 1. A la quinta caja superada, queda dominada.</p></div></section>`);
    const tablero = h(`<div class="card pad" style="margin-bottom:18px"><div class="cajas">${cajas}</div></div>`);
    raiz.replaceChildren(cab, tablero);
    if (!r.pistas.length) {
      raiz.append(h(`<section class="card pad vacio"><h2 class="h2">Todo al día</h2>
        <p>${r.proxima ? `La próxima pista vuelve el ${esc(fechaLarga(r.proxima))}.` : "Cuando una pista te cueste (ayudas, fallos o rendirte), aparecerá aquí al día siguiente."}</p>
        <a class="btn pri" href="#/">Ir al reto de hoy</a></section>`));
      return;
    }
    if (i >= r.pistas.length) {
      raiz.append(h(`<section class="card pad vacio"><div class="fin-ico">${ico("dobleok")}</div><h2 class="h2">Repaso terminado</h2>
        <p>Vuelve mañana: las que fallaste estarán esperando.</p><a class="btn pri" href="#/">Volver a hoy</a></section>`));
      return;
    }
    const p = r.pistas[i];
    const t = CR.Pista(p, {
      modo: "repaso", numero: i + 1, total: r.pistas.length, etiqueta: "Repaso", caja: p.caja,
      onSiguiente: () => { i++; pintar(); }, ultima: false,
      onCambio: (q, res) => { r.pistas[i] = q; if (res && res.logros) logros(res.logros); },
    });
    raiz.append(t.el);
    setTimeout(() => t.foco(), 60);
  }
  pintar();
  return raiz;
};

/* ═════════════════ gimnasio de indicadores ═════════════════ */
const PRINCIPALES = ["anagrama", "oculta", "reverso", "contenedor", "sustraccion", "selector", "homofono", "charada"];
const INTERVALOS_GYM = [0, 1, 3, 7, 14, 30];

V.gimnasio = async () => {
  const datos = await api("indicadores");
  let estado = CR.local.pref("gym") || {};
  if (CR.yo) { try { const g = await api("gimnasio"); if (g.estado && Object.keys(g.estado).length) estado = g.estado; } catch (e) { /* sin red */ } }
  estado.cajas = estado.cajas || {}; estado.aciertos = estado.aciertos || 0; estado.fallos = estado.fallos || 0;
  const hoy = hoyISO();
  const cartas = datos.indicadores.filter((x) => PRINCIPALES.includes(x.tipos[0]));
  const vence = cartas.filter((c) => estado.cajas[c.txt] && estado.cajas[c.txt][1] <= hoy).sort((a, b) => estado.cajas[a.txt][0] - estado.cajas[b.txt][0]);
  const nuevas = cartas.filter((c) => !estado.cajas[c.txt]).sort(() => Math.random() - .5);
  const sesion = [...vence, ...nuevas].slice(0, 12);
  let k = 0, bien = 0, respondida = false;
  const raiz = h(`<div></div>`);
  const dominadas = Object.values(estado.cajas).filter((c) => c[0] >= 4).length;

  function opciones(tipo) {
    const otros = PRINCIPALES.filter((t) => t !== tipo).sort(() => Math.random() - .5).slice(0, 3);
    return [tipo, ...otros].sort(() => Math.random() - .5);
  }
  function pintar() {
    const cab = h(`<section class="hero"><div><p class="eyebrow">Gimnasio de indicadores</p><h1 class="titulo">¿Qué <em>truco</em> anuncia?</h1>
      <p class="sub">Los indicadores son las palabras que dicen qué hacer con las letras. Reconocerlos al vuelo es medio camino. Llevas ${fmt(estado.aciertos)} aciertos y ${dominadas} de ${cartas.length} indicadores dominados.</p></div></section>`);
    raiz.replaceChildren(cab);
    if (k >= sesion.length) {
      guardar();
      raiz.append(h(`<section class="card tarjeta-gym"><div class="fin-ico">${ico(bien >= sesion.length * .8 ? "ojo" : "diana")}</div>
        <h2 class="h2">${bien} de ${sesion.length}</h2><p class="muted">${bien === sesion.length ? "Sesión perfecta." : "Las que fallaste volverán mañana; las que acertaste, más adelante."}</p>
        <div class="fila" style="justify-content:center;margin-top:16px"><button class="btn pri" type="button" data-a="otra">Otra sesión</button><a class="btn" href="#/">Ir al reto</a></div></section>`));
      $('[data-a="otra"]', raiz).addEventListener("click", () => CR.navegar());
      return;
    }
    const c = sesion[k], tipo = c.tipos[0];
    respondida = false;
    const ops = opciones(tipo);
    const card = h(`<section class="card tarjeta-gym">
      <div class="barra"><i style="width:${(k / sesion.length) * 100}%"></i></div>
      <p class="eyebrow" style="margin-top:16px">Tarjeta ${k + 1} de ${sesion.length}${estado.cajas[c.txt] ? " · caja " + estado.cajas[c.txt][0] : " · nueva"}</p>
      <p class="gym-ind"><q>${esc(c.txt)}</q></p>
      <p class="muted">¿Qué tipo de pista suele anunciar?</p>
      <div class="opciones">${ops.map((t) => `<button class="opcion" type="button" data-t="${t}">${esc(datos.tipos[t].n)}</button>`).join("")}</div>
      <div class="explica"></div>
    </section>`);
    $$(".opcion", card).forEach((b) => b.addEventListener("click", () => responder(b, c, tipo, card)));
    raiz.append(card);
  }
  function responder(b, c, tipo, card) {
    if (respondida) return;
    respondida = true;
    const ok = b.dataset.t === tipo;
    $$(".opcion", card).forEach((x) => { if (x.dataset.t === tipo) x.classList.add("si"); else if (x === b) x.classList.add("no"); x.disabled = true; });
    const actual = estado.cajas[c.txt] ? estado.cajas[c.txt][0] : 0;
    const caja = ok ? Math.min(actual + 1, 5) : 1;
    estado.cajas[c.txt] = [caja, masDias(hoyISO(), INTERVALOS_GYM[caja])];
    if (ok) { bien++; estado.aciertos++; } else estado.fallos++;
    $(".explica", card).replaceWith(h(`<div style="margin-top:18px;text-align:left">
      <p><b>${ok ? "¡Bien!" : "Casi."}</b> «${esc(c.txt)}» anuncia un <b>${esc(datos.tipos[tipo].n.toLowerCase())}</b>. ${esc(datos.tipos[tipo].h)}</p>
      <div class="fila"><button class="btn pri" type="button">Siguiente ${ICON.der}</button><a class="tiny" href="#/aprender/${tipo}">Ver la ficha del tipo</a></div></div>`));
    const sig = $("button.pri", card);
    sig.addEventListener("click", () => { k++; pintar(); });
    sig.focus();
  }
  async function guardar() {
    CR.local.pref("gym", estado);
    if (CR.yo) { try { const r = await api("gimnasio", { estado }, "PUT"); logros(r.logros); } catch (e) { /* se guardó en local */ } }
  }
  if (!sesion.length) {
    raiz.append(h(`<section class="card pad vacio"><h2 class="h2">Por hoy, nada</h2><p>Has repasado todos los indicadores que tocaban. Vuelve mañana.</p></section>`));
    return raiz;
  }
  pintar();
  return raiz;
};

/* ═════════════════ aprender ═════════════════ */
let GUIA = null;
V.aprender = async (tipo) => {
  GUIA = GUIA || (await api("aprender")).tipos;
  if (tipo && GUIA[tipo]) return fichaTipo(tipo, GUIA[tipo]);
  const raiz = h(`<div>
    <section class="hero"><div><p class="eyebrow">Cómo se juega</p><h1 class="titulo">Leer una <em>pista críptica</em></h1>
      <p class="sub">Cada pista tiene dos partes: una <b>definición</b> normal y corriente (al principio o al final) y un <b>juego de palabras</b> que lleva a la misma respuesta por otro camino. Cuando las dos coinciden, lo tienes.</p></div></section>
    <section class="card pad">
      <p class="eyebrow">Ejemplo</p>
      <p class="texto" id="ej-txt">Masa de agua algo agitada <span class="enum">(4)</span></p>
      <div class="paso-ej" id="ej-pasos"></div>
      <div class="fila" style="margin-top:14px"><button class="btn pri" type="button" id="ej-sig">Ver el primer paso ${ICON.der}</button></div>
    </section>
    <h2 class="h2" style="margin:34px 0 14px">Los diez tipos</h2>
    <div class="tipos">${Object.entries(GUIA).map(([k, t]) => `<a class="card tipo-card" href="#/aprender/${k}"><h3>${esc(t.n)}</h3><p>${esc(t.h)}</p></a>`).join("")}</div>
    <section class="card pad" style="margin-top:34px"><p class="eyebrow">Reglas</p><h2 class="h2" style="margin-bottom:12px">Puntos, combos y rachas</h2>
      <div class="ayudas">
        <div class="ayuda"><span class="ic">${ico("estrella")}</span><div><b>Cada pista vale de 10 a 60 puntos</b> según su dificultad: 10, 20, 30, 45 o 60 por cada estrella, de una a cinco. Las de cuatro y cinco estrellas son difíciles de verdad.</div></div>
        <div class="ayuda"><span class="ic">${ico("bombilla")}</span><div><b>Hay cuatro ayudas</b>: el tipo, la definición, el indicador y el material, y la primera letra. Cada una baja el valor de la pista (75 %, 55 %, 40 %, 25 %). Cada intento fallido resta un 10 % (como mucho, un 30 %).</div></div>
        <div class="ayuda"><span class="ic">×</span><div><b>Combo</b>: cada pista resuelta sin ayudas sube tu multiplicador ×0,1 (hasta ×2). Pedir ayuda o rendirte lo reinicia; los fallos no.</div></div>
        <div class="ayuda"><span class="ic">${ico("diana")}</span><div><b>Reto diario</b>: resuelve 7 de las 10 para superarlo (+30, más 5 por cada día de racha, hasta +50). Las 10 dan +20 y las 10 sin ayudas, +50 más.</div></div>
        <div class="ayuda"><span class="ic">${ico("fuego")}</span><div><b>Racha</b>: días seguidos superando el reto. Cada 3 días ganas un <b>comodín</b> (una ayuda gratis que no resta ni rompe el combo). Cada 7, un <b>escudo</b> que salva la racha si un día no juegas.</div></div>
        <div class="ayuda"><span class="ic">${ico("calendario")}</span><div><b>Semana</b>: la escalera completa da +25 y la respuesta final de la meta, +40. El archivo vale la mitad.</div></div>
      </div></section>
  </div>`);
  // ejemplo guiado
  const ej = { c: "Masa de agua algo agitada", def: ["Masa de agua"], ind: ["agitada"], fod: ["algo"] };
  const pasos = [
    ["def", "<b>1. Busca la definición</b> al principio o al final: «Masa de agua». Puede ser lago, mar, río…, pero de 4 letras."],
    ["ind", "<b>2. Busca el indicador</b>: «agitada» suena a movimiento, a desorden. Anuncia un anagrama."],
    ["fod", "<b>3. ¿Sobre qué actúa?</b> Sobre «algo», que tiene justo 4 letras: A, L, G, O."],
    ["fin", "<b>4. Reordena y comprueba</b>: ALGO agitado → <b>LAGO</b>, que es una masa de agua. Las dos partes coinciden: resuelta."],
  ];
  let k = 0;
  const btn = $("#ej-sig", raiz);
  btn.addEventListener("click", () => {
    if (k >= pasos.length) { k = 0; $("#ej-pasos", raiz).innerHTML = ""; $("#ej-txt", raiz).innerHTML = `${esc(ej.c)} <span class="enum">(4)</span>`; btn.innerHTML = `Ver el primer paso ${ICON.der}`; return; }
    const [cl, txt] = pasos[k];
    const vis = { def: k >= 0 ? ej.def : [], ind: k >= 1 ? ej.ind : [], fod: k >= 2 ? ej.fod : [] };
    $("#ej-txt", raiz).innerHTML = CR.marcar(ej.c, vis) + ' <span class="enum">(4)</span>';
    $("#ej-pasos", raiz).append(h(`<div class="ayuda ${cl === "fod" ? "letra" : cl === "fin" ? "tipo" : cl}"><span class="ic">${k + 1}</span><div>${txt}</div></div>`));
    k++;
    btn.innerHTML = k < pasos.length ? `Siguiente paso ${ICON.der}` : "Volver a empezar";
  });
  return raiz;
};

function fichaTipo(id, t) {
  const raiz = h(`<div>
    <section class="hero"><div><p class="eyebrow"><a href="#/aprender">Aprender</a> · tipo de pista</p><h1 class="titulo">${esc(t.n)}</h1>
      <p class="sub">${esc(t.h)}</p></div></section>
    <section class="card pad"><p class="eyebrow">Indicadores típicos</p>
      <div class="fila">${t.ind.split(",").map((x) => `<span class="chip gold">${esc(x.trim())}</span>`).join("")}</div></section>
    <div class="ejemplos" style="display:grid;gap:16px;margin-top:16px"></div>
    <div class="fila" style="margin-top:20px"><a class="btn" href="#/gimnasio">Practicar indicadores</a><a class="btn pri" href="#/">Al reto de hoy</a></div>
  </div>`);
  t.ejemplos.forEach((e, n) => {
    const card = h(`<section class="card pad"><p class="eyebrow">Ejemplo ${n + 1}</p>
      <p class="texto">${esc(e.c)} <span class="enum">(${e.e.join(",")})</span></p><div class="pasos"></div>
      <div class="fila"><button class="btn pri" type="button">Mostrar la definición ${ICON.der}</button></div></section>`);
    const pasos = [
      ["Mostrar la definición", () => ({ def: e.def })],
      [e.ind && e.ind.length ? "Mostrar indicador y material" : "Mostrar el material", () => ({ def: e.def, ind: e.ind, fod: e.fod })],
      ["Ver la respuesta", null],
    ];
    let k = 0;
    const b = $("button", card);
    b.addEventListener("click", () => {
      if (k < 2) {
        $(".texto", card).innerHTML = CR.marcar(e.c, pasos[k][1]()) + ` <span class="enum">(${e.e.join(",")})</span>`;
        k++;
        b.innerHTML = `${pasos[k][0]} ${ICON.der}`;
      } else {
        $(".pasos", card).append(h(`<div class="resuelta-box"><div class="res-cab"><span class="res-palabra">${esc(e.ab || e.a)}</span></div><p class="res-x">${esc(e.x)}</p>${e.n ? `<p class="res-n">${esc(e.n)}</p>` : ""}</div>`));
        b.remove();
      }
    });
    $(".ejemplos", raiz).append(card);
  });
  return raiz;
}
})();
