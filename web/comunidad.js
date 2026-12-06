/* críptico · Envía tu pista (comunidad) y su revisión en el panel de admin */
"use strict";
(() => {
const { $, $$, esc, h, api, avisar, av, ico, fechaLarga } = CR.util;
const V = CR.vistas;
const ESTADO = {
  pendiente: ["En revisión", "", "La está leyendo nuestro revisor."],
  revisada: ["Con el editor", "gold", "Ya la analizamos: falta que un editor la apruebe."],
  aprobada: ["Publicada", "teal", "Está en el Infinito con tu nombre."],
  rechazada: ["No entró", "coral", ""],
};
const BORRADOR = "criptico:propuesta";
const leer = () => { try { return JSON.parse(localStorage.getItem(BORRADOR) || "{}"); } catch (e) { return {}; } };
const guardar = (o) => { try { localStorage.setItem(BORRADOR, JSON.stringify(o)); } catch (e) { /* sin almacenamiento */ } };
const letras = (s) => CR.util.norm(s || "").replace(/[^a-zñ]/g, "");

/* ═════════ Envía tu pista ═════════ */
V.enviar = async () => {
  const mias = CR.yo ? (await api("propuestas")).propuestas : [];
  const b = leer();
  const raiz = h(`<div class="enviar">
    <section class="hero"><div><h1 class="titulo">Envía tu <em>pista</em></h1>
      <p class="sub">¿Se te ocurrió una buena? Mándala. La revisamos, un editor la aprueba y sale en el Infinito con tu nombre. Cada pista publicada te da 25 puntos.</p></div></section>
    <div class="env-mesa">
      <form class="card pad env-form" novalidate>
        <div class="campo"><label for="env-a">La respuesta</label>
          <input id="env-a" name="respuesta" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" required value="${esc(b.respuesta || "")}">
          <small class="env-cuenta" data-c="a"></small></div>
        <div class="campo"><label for="env-c">La pista</label>
          <textarea id="env-c" name="pista" rows="2" maxlength="120" required placeholder="Fruto tropical que asoma en el arroz poco cocido">${esc(b.pista || "")}</textarea>
          <small class="env-cuenta" data-c="c"></small></div>
        <div class="campo"><label for="env-x">Cómo se resuelve <span class="opcional">(opcional)</span></label>
          <textarea id="env-x" name="explicacion" rows="2" maxlength="300" placeholder="«Fruto tropical» es la definición; COCO está escondida en poCO COcido">${esc(b.explicacion || "")}</textarea>
          <small>Si nos cuentas la jugada, la revisamos más rápido y mejor.</small></div>
        <p class="env-error mal-txt" role="alert" hidden></p>
        ${CR.yo ? `<button class="btn pri ancho" type="submit">${ico("pluma")}Enviar pista</button>`
          : `<div class="env-sin"><p>Para que la pista lleve tu nombre necesitas una cuenta (solo nombre y contraseña).</p>
             <p class="fila"><a class="btn pri" href="#/crear">Crear cuenta</a><a class="btn" href="#/entrar">Entrar</a></p></div>`}
      </form>
      <aside class="card pad env-guia">
        <h2 class="h2">Una buena pista</h2>
        <ol class="env-reglas">
          <li><b>La definición va en una punta</b>, al principio o al final, y define la respuesta con exactitud.</li>
          <li><b>La jugada cuadra letra por letra:</b> un anagrama usa exactamente las mismas letras; una escondida va seguida.</li>
          <li><b>Un indicador avisa del truco:</b> «revuelto» para anagramas, «esconde» para ocultas, «al revés» para reversos.</li>
          <li><b>Se lee como una frase de verdad</b>, que despiste: así el «¡ah!» llega cuando se resuelve.</li>
          <li><b>En español de todos:</b> carro, celular, computador, jugo.</li>
        </ol>
        <p class="tiny">Puedes enviar hasta 15 al día. <a href="#/aprender">Repasa los tipos de pista</a> si dudas.</p>
      </aside>
    </div>
    ${CR.yo ? `<section class="env-mias"><h2 class="h2">Tus pistas</h2>
      ${mias.length ? `<ul class="env-lista">${mias.map((p) => {
        const [txt, color, desc] = ESTADO[p.estado] || [p.estado, "", ""];
        return `<li class="card env-item">
          <div class="env-item-cab"><span class="chip ${color}">${txt}</span>${p.estado === "aprobada" && p.l ? CR.estrellas(p.l) : ""}
            <time>${esc(fechaLarga(p.ts.slice(0, 10), { day: "numeric", month: "short" }))}</time></div>
          <p class="env-item-c">${esc(p.c)} <span class="enum">(${letras(p.a).length})</span></p>
          <p class="tiny">Respuesta: <b>${esc(p.a)}</b>${p.estado === "rechazada" ? (p.motivo ? ` · ${esc(p.motivo)}` : " · El editor no la aprobó esta vez.") : ` · ${desc}`}</p>
        </li>`;
      }).join("")}</ul>` : `<p class="tiny">Aún no has enviado ninguna. La primera siempre cuesta: empieza por una escondida.</p>`}
    </section>` : ""}
  </div>`);

  const form = $(".env-form", raiz), err = $(".env-error", raiz);
  const cuenta = () => {
    const a = letras(form.respuesta.value);
    $("[data-c=a]", raiz).textContent = a ? `${a.length} letras` : "Con o sin tildes, da igual.";
    $("[data-c=c]", raiz).textContent = `${form.pista.value.length} de 120`;
    guardar({ respuesta: form.respuesta.value, pista: form.pista.value, explicacion: form.explicacion.value });
  };
  form.addEventListener("input", cuenta);
  cuenta();
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!CR.yo) return;
    const a = form.respuesta.value.trim(), c = form.pista.value.trim();
    const falla = (m, campo) => { err.textContent = m; err.hidden = false; campo && campo.focus(); };
    if (letras(a).length < 3) return falla("La respuesta necesita al menos 3 letras.", form.respuesta);
    if (c.length < 8) return falla("La pista es muy corta: escribe la frase completa.", form.pista);
    if (CR.util.norm(c).split(/[^a-zñ]+/).includes(letras(a))) return falla("La respuesta no puede aparecer tal cual en la pista.", form.pista);
    err.hidden = true;
    const btn = $("button[type=submit]", form);
    btn.disabled = true;
    try {
      await api("propuestas", { respuesta: a, pista: c, explicacion: form.explicacion.value.trim() });
      guardar({});
      avisar("¡Recibida! Te avisamos aquí cuando la revisemos", "⭐");
      CR.navegar();
    } catch (x) { falla(x.message); btn.disabled = false; }
  });
  setTimeout(() => CR.anim.entrar($$(".env-item", raiz), .04), 0);
  return raiz;
};

/* ═════════ admin: propuestas de la comunidad ═════════ */
const FILTROS = [["revisada", "Por decidir"], ["pendiente", "En revisión"], ["aprobada", "Publicadas"], ["rechazada", "Rechazadas"]];
CR.adminTabs = (actual) => `<nav class="cruci-tabs admin-secciones" aria-label="Secciones del admin">
  <a href="#/admin" ${actual === "buzon" ? 'aria-current="page"' : ""}>Buzón</a>
  <a href="#/propuestas" ${actual === "propuestas" ? 'aria-current="page"' : ""}>Pistas de la comunidad</a></nav>`;

V.propuestas = async (ver = "revisada") => {
  if (!CR.yo) { const e = new Error("Entra"); e.status = 401; throw e; }
  if (!CR.yo.admin) throw new Error("Esta página es solo para administradores.");
  const r = await api("admin/propuestas?ver=" + encodeURIComponent(ver));
  const n = (k) => r.cuenta[k] || 0;
  const veredicto = (j) => {
    if (!j) return `<p class="tiny">El revisor todavía no la analiza (pasa cada dos minutos).</p>`;
    const comp = j.verificada === true ? `<span class="chip teal">${ico("ok")}Jugada comprobada</span>`
      : j.verificada === false ? `<span class="chip coral">${ico("alerta")}No cuadra</span>` : `<span class="chip">Sin comprobar</span>`;
    return `<div class="pr-ia">
      <div class="fila">${comp}<span class="chip">${j.ok ? "Funciona" : "No funciona"}</span><span class="chip">Nota ${j.n ?? "?"} de 5</span>${j.dif ? CR.estrellas(j.dif) : ""}
        ${j.esp && j.esp.length ? `<span class="chip gold">España: ${esc(j.esp.join(", "))}</span>` : ""}</div>
      <p>${esc(j.por || "")}</p>
      ${j.w ? `<p class="tiny">Jugada: <code>${esc(j.w)}</code>${j.t ? ` · ${esc(j.t)}` : ""}</p>` : ""}
      ${(j.problemas || []).length ? `<p class="tiny mal-txt">${esc(j.problemas.join(" · "))}</p>` : ""}
      ${j.sugerencia ? `<p class="pr-sug"><b>Sugerencia:</b> ${esc(j.sugerencia)}</p>` : ""}
      ${j.x ? `<details><summary>Explicación para el jugador</summary><p>${esc(j.x)}</p></details>` : ""}</div>`;
  };
  const raiz = h(`<div class="admin">
    <section class="hero"><div><h1 class="titulo">Pistas de la <em>comunidad</em></h1>
      <p class="sub">${n("revisada") ? `Tienes <b>${n("revisada")}</b> por decidir.` : "Nada pendiente de decisión."} Al aprobar, la pista entra al Infinito al momento y su autor gana 25 puntos.</p></div></section>
    ${CR.adminTabs("propuestas")}
    <div class="admin-barra"><div class="cruci-tabs admin-filtros" role="tablist">${FILTROS.map(([k, t]) => `<a role="tab" href="#/propuestas/${k}" aria-selected="${k === ver}">${t} <small>${n(k)}</small></a>`).join("")}</div></div>
    <div class="admin-lista">${r.propuestas.length ? r.propuestas.map((p) => {
      const j = p.juicio || {};
      const decidir = p.estado === "revisada" || p.estado === "pendiente" || p.estado === "rechazada";
      return `<article class="card admin-msj pr" data-id="${p.id}">
        <header><span class="admin-quien">${av(p.avatar)}${esc(p.nombre)}</span><time>${esc(fechaLarga(p.ts.slice(0, 10), { day: "numeric", month: "short" }))} · ${p.ts.slice(11, 16)}</time></header>
        <blockquote class="buzon-cita">${esc(p.c)}<footer>Respuesta: <b>${esc(p.a)}</b>${p.x ? ` · ${esc(p.x)}` : ""}</footer></blockquote>
        ${veredicto(p.juicio)}
        ${decidir ? `<div class="pr-decidir">
          <div class="campo"><label for="pr-c-${p.id}">Texto final</label><input id="pr-c-${p.id}" name="pista" value="${esc(p.c)}" maxlength="120"></div>
          <div class="campo pr-l"><label for="pr-l-${p.id}">Estrellas</label>
            <select id="pr-l-${p.id}" name="l">${[1, 2, 3, 4, 5].map((k) => `<option value="${k}" ${k === (j.dif || 3) ? "selected" : ""}>${k}</option>`).join("")}</select></div>
          <div class="campo pr-motivo"><label for="pr-m-${p.id}">Motivo si la rechazas</label><input id="pr-m-${p.id}" name="motivo" maxlength="200" placeholder="El anagrama no usa las mismas letras"></div>
          <div class="fila"><button class="btn pri sm" type="button" data-a="aprobar">${ico("ok")}Aprobar y publicar</button>
            ${p.estado !== "rechazada" ? `<button class="btn sm" type="button" data-a="rechazar">Rechazar</button>` : ""}</div>
        </div>` : p.motivo ? `<p class="admin-motivo">${esc(p.motivo)}</p>` : ""}
      </article>`;
    }).join("") : `<section class="card pad vacio"><h2 class="h2">Nada por aquí</h2><p>Cuando alguien envíe una pista desde «Envía tu pista», aparece aquí tras pasar por el revisor.</p></section>`}
    </div></div>`);
  $$(".pr [data-a]", raiz).forEach((b) => b.addEventListener("click", async () => {
    const art = b.closest(".pr");
    const v = (nm) => $(`[name=${nm}]`, art).value;
    b.disabled = true;
    try {
      await api("admin/propuestas/" + art.dataset.id, { accion: b.dataset.a, l: +v("l"), pista: v("pista"), motivo: v("motivo") });
      avisar(b.dataset.a === "aprobar" ? "Publicada en el Infinito" : "Rechazada", b.dataset.a === "aprobar" ? "⭐" : "📋");
      CR.navegar();
    } catch (e) { avisar(e.message, "⚠️"); b.disabled = false; }
  }));
  setTimeout(() => CR.anim.entrar($$(".pr", raiz), .04), 0);
  return raiz;
};
})();
