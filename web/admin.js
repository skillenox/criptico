/* críptico · panel de administración: el buzón de reportes y comentarios */
"use strict";
(() => {
const { $$, esc, h, api, avisar, av, fechaLarga } = CR.util;
const V = CR.vistas;
const FILTROS = [["nuevos", "Nuevos"], ["reporte", "Reportes"], ["idea", "Ideas"], ["error", "Errores"], ["todos", "Todo"]];
const TIPO = { reporte: "Reporte", idea: "Idea", error: "Algo falla", otro: "Otro" };
const MODO = { dia: "Pista del día", archivo: "Archivo", semana: "Semana", repaso: "Repaso", infinito: "Infinito", crucigrama: "Crucigrama", general: "General" };

V.admin = async (ver = "nuevos") => {
  if (!CR.yo) { const e = new Error("Entra"); e.status = 401; throw e; }
  if (!CR.yo.admin) throw new Error("Esta página es solo para administradores.");
  const r = await api("admin/buzon?ver=" + encodeURIComponent(ver));
  const n = (k) => r.cuenta[k] || 0;
  const hora = (ts) => `${fechaLarga(ts.slice(0, 10), { day: "numeric", month: "short" })} · ${ts.slice(11, 16)}`;
  const raiz = h(`<div class="admin">
    <section class="hero"><div><p class="eyebrow">Administración</p><h1 class="titulo">El <em>buzón</em></h1>
      <p class="sub">Reportes de pistas y comentarios de los jugadores. ${n("nuevos") ? `Tienes <b>${n("nuevos")}</b> sin leer.` : "Estás al día."}</p></div></section>
    ${CR.adminTabs ? CR.adminTabs("buzon") : ""}
    <div class="admin-barra">
      <div class="cruci-tabs admin-filtros" role="tablist">${FILTROS.map(([k, t]) => `<a role="tab" href="#/admin/${k}" aria-selected="${k === ver}">${t} <small>${n(k)}</small></a>`).join("")}</div>
      ${n("nuevos") ? `<button class="btn sm" type="button" data-a="todo">Marcar todo como leído</button>` : ""}
    </div>
    <div class="admin-lista">${r.mensajes.length ? r.mensajes.map((m) => `
      <article class="card admin-msj ${m.leido ? "leido" : ""} t-${m.tipo}" data-id="${m.id}">
        <header>
          <span class="chip ${m.tipo === "reporte" ? "coral" : m.tipo === "idea" ? "teal" : m.tipo === "error" ? "gold" : ""}">${TIPO[m.tipo] || m.tipo}</span>
          <span class="admin-modo">${MODO[m.modo] || m.modo}</span>
          <span class="admin-quien">${m.nombre ? `${av(m.avatar)}${esc(m.nombre)}` : "Sin cuenta"}</span>
          <time>${hora(m.ts)}</time>
        </header>
        ${m.contexto ? `<blockquote class="buzon-cita">${esc(m.contexto.pista)}
          <footer>Respuesta: <b>${esc(m.contexto.respuesta)}</b>${m.contexto.donde ? ` · ${esc(m.contexto.donde)}` : ""}${m.contexto.reportes !== undefined ? ` · ${m.contexto.reportes} ${m.contexto.reportes === 1 ? "reporte" : "reportes"}${m.contexto.fuera ? " · <span class=\"mal-txt\">ya no sale</span>" : ""}` : ""}</footer>
          ${m.contexto.x ? `<details><summary>Cómo se resuelve</summary><p>${esc(m.contexto.x)}</p></details>` : ""}</blockquote>` : m.ref ? `<p class="tiny">Pista: ${esc(m.ref)}</p>` : ""}
        ${m.motivo ? `<p class="admin-motivo">${esc(m.motivo)}</p>` : ""}
        ${m.texto ? `<p class="admin-texto">${esc(m.texto)}</p>` : ""}
        <div class="fila"><button class="btn sm ${m.leido ? "ghost" : ""}" type="button" data-a="leido" data-v="${m.leido ? 0 : 1}">${m.leido ? "Marcar como nuevo" : "Marcar como leído"}</button></div>
      </article>`).join("") : `<section class="card pad vacio"><h2 class="h2">Nada por aquí</h2><p>Cuando alguien reporte una pista o mande un comentario, aparece aquí.</p></section>`}
    </div>
  </div>`);
  $$("[data-a=leido]", raiz).forEach((b) => b.addEventListener("click", async () => {
    const art = b.closest(".admin-msj");
    try {
      await api("admin/buzon/" + art.dataset.id, { leido: b.dataset.v === "1" });
      if (ver === "nuevos" && b.dataset.v === "1") {
        if (window.gsap) await gsap.to(art, { x: 60, opacity: 0, height: 0, marginBottom: 0, paddingTop: 0, paddingBottom: 0, duration: .35, ease: "power2.in" });
        art.remove();
      } else CR.navegar();
    } catch (e) { avisar(e.message, "⚠️"); }
  }));
  raiz.querySelector("[data-a=todo]")?.addEventListener("click", async () => {
    try { await api("admin/buzon-todo", {}); CR.navegar(); } catch (e) { avisar(e.message, "⚠️"); }
  });
  setTimeout(() => CR.anim.entrar($$(".admin-msj", raiz), .04), 0);
  return raiz;
};
})();
