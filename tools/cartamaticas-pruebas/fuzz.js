function usarAlAzar(p, rnd) {
  for (const c of p.consumibles.slice()) {
    if (rnd() < 0.5) continue;
    const mano = p.estado === "ronda" ? p.ronda.mano : p.sobre && p.sobre.mano ? p.sobre.mano : [];
    const d = c.tipo === "op" ? CM.OPERACIONES[c.id] : null;
    const n = d && d.sel ? d.sel[0] + Math.floor(rnd() * (d.sel[1] - d.sel[0] + 1)) : 0;
    const sel = mano.slice().sort(() => rnd() - 0.5).slice(0, n);
    CM.usar(p, c.uid, sel);
  }
}
function revisar(p, donde) {
  if (!isFinite(p.dinero)) throw new Error("dinero no finito en " + donde);
  if (p.ronda && !isFinite(p.ronda.puntos)) throw new Error("puntos no finitos");
  if (p.comodines.length > CM.mods(p).ranuras + 1) throw new Error("demasiados comodines");
  if (p.consumibles.length > CM.mods(p).consumibles) throw new Error("demasiados consumibles " + p.consumibles.map(c=>c.id));
  if (p.ronda) for (const id of p.ronda.mano) if (!CM.carta(p, id)) throw new Error("carta fantasma en mano");
  JSON.stringify(p);
}
function fuzz(id, semilla) {
  let s = semilla; const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
  const p = CM.nueva({ semilla, pozo: 1 + (semilla % 8) });
  p.comodines.push({ uid: ++p.sig, id, tipo: "com", st: JSON.parse(JSON.stringify(CM.COMODINES[id].st || {})) });
  p.dinero = 30;
  let guard = 0;
  while (guard++ < 120) {
    if (p.estado === "ciegas") CM.elegirCiega(p);
    else if (p.estado === "ronda") {
      usarAlAzar(p, rnd);
      if (p.estado !== "ronda") continue;
      const b = mejorJugada(p);
      if (!b) break;
      if (p.ronda.desc > 0 && rnd() < 0.3) { const f = p.ronda.mano.filter((x) => x !== p.ronda.forzada).slice(0, 3); if (f.length) CM.descartar(p, f); }
      else { const r = CM.jugar(p, b.ids); r && r.ev.forEach((e) => { if (!isFinite(e.F) || !isFinite(e.M)) throw new Error("F/M no finito"); }); }
    }
    else if (p.estado === "cobro") CM.cobrar(p);
    else if (p.estado === "tienda") {
      p.dinero += 10;
      p.tienda.cartas.forEach((o, i) => { if (rnd() < 0.6) CM.comprar(p, "cartas", i); });
      if (rnd() < 0.7) CM.comprar(p, "sobres", Math.floor(rnd() * 2));
      if (p.estado === "sobre") { usarAlAzar(p, rnd); const o = p.sobre.opciones; const d = CM.OPERACIONES[o[0].id]; const sel = p.sobre.mano ? p.sobre.mano.slice(0, d && d.sel ? d.sel[1] : 0) : []; CM.elegirSobre(p, Math.floor(rnd() * o.length), sel); if (p.estado === "sobre") CM.cerrarSobre(p); }
      usarAlAzar(p, rnd);
      if (rnd() < 0.2 && p.comodines.length > 1) CM.vender(p, p.comodines[p.comodines.length - 1].uid);
      if (rnd() < 0.3 && p.comodines.length > 1) CM.mover(p, p.comodines[0].uid, 1);
      if (rnd() < 0.2) CM.renovar(p);
      CM.salirTienda(p);
    }
    else if (p.estado === "victoria") CM.seguirSinFin(p);
    else break;
    revisar(p, p.estado);
  }
  return p.ante;
}
function todo(n) {
  const errs = [];
  let antes = 0, k = 0;
  for (const id of Object.keys(CM.COMODINES)) for (let i = 0; i < n; i++) {
    try { antes += fuzz(id, 500 + i * 7919 + id.length); k++; } catch (e) { errs.push(id + ": " + e.message + " " + String(e.stack).split("\n")[1]); }
  }
  return { partidas: k, anteMedio: antes / k, errs: errs.slice(0, 15), nErr: errs.length };
}
