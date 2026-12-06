function subconj(n) { const out = []; for (let m = 1; m < (1 << n); m++) { let c = 0; for (let i = 0; i < n; i++) if (m >> i & 1) c++; if (c <= 5) out.push(m); } return out; }
const SUB8 = subconj(8);
function mejorJugada(p) {
  const mano = p.ronda.mano; let mejor = null;
  const subs = mano.length === 8 ? SUB8 : subconj(mano.length);
  const base = JSON.stringify(p);
  for (const m of subs) {
    const ids = mano.filter((_, i) => m >> i & 1);
    if (p.ronda.forzada && !ids.includes(p.ronda.forzada)) continue;
    const q = JSON.parse(base);
    const r = CM.jugar(q, ids);
    if (r && (!mejor || r.total > mejor.total)) mejor = { ids, total: r.total, puntuan: r.ev.find(e => e.t === "base").puntuan };
  }
  return mejor;
}
function ronda(p) {
  let guard = 0;
  while (p.estado === "ronda" && guard++ < 40) {
    const r = p.ronda, b = mejorJugada(p);
    if (!b) return;
    const falta = r.meta - r.puntos;
    if (r.desc > 0 && b.total * r.manos < falta * 1.0 && b.total < falta) {
      const fuera = r.mano.filter((id) => !b.puntuan.includes(id)).filter(id => id !== r.forzada).slice(0, 5);
      if (fuera.length) { CM.descartar(p, fuera); continue; }
    }
    CM.jugar(p, b.ids);
  }
}
function tienda(p) {
  const md = () => CM.mods(p);
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    p.tienda.cartas.forEach((o, i) => {
      if (o.vendido) return;
      const c = CM.precio(p, o);
      if (o.tipo === "com" && p.comodines.length < md().ranuras && p.dinero - c >= 0) CM.comprar(p, "cartas", i);
      else if (o.tipo === "teo" && p.dinero - c >= 4) { const r = CM.comprar(p, "cartas", i); if (r.ok) CM.usar(p, r.nuevo.uid); }
    });
    if (p.mejoraAnte && p.dinero >= 22) CM.comprar(p, "mejora");
    p.tienda.sobres.forEach((o, i) => {
      if (o.vendido || p.estado !== "tienda") return;
      if (o.id === "s_com" && p.comodines.length < md().ranuras && p.dinero >= 8) { CM.comprar(p, "sobres", i); CM.elegirSobre(p, 0); }
      else if (o.id === "s_teo" && p.dinero >= 10) { CM.comprar(p, "sobres", i); const s = p.sobre; let k = 0; const mas = CM.ORDEN.slice().sort((a, b) => p.niveles[b].veces - p.niveles[a].veces)[0]; const j = s.opciones.findIndex(x => x.id === mas); CM.elegirSobre(p, j >= 0 ? j : 0); }
    });
    if (p.estado === "sobre") CM.cerrarSobre(p);
    // reemplazo: si está lleno y hay un raro, vende el más barato
    if (p.dinero >= 18 && vuelta < 2 && p.comodines.length < md().ranuras) CM.renovar(p); else break;
  }
  // consumibles: usa teoremas, vende operaciones
  p.consumibles.slice().forEach((c) => { if (c.tipo === "teo") CM.usar(p, c.uid); else CM.vender(p, c.uid); });
  CM.salirTienda(p);
}
function partida(semilla, pozo = 1, reto = null) {
  const p = CM.nueva({ semilla, pozo, reto });
  let guard = 0;
  while (guard++ < 200) {
    if (p.estado === "ciegas") CM.elegirCiega(p);
    else if (p.estado === "ronda") ronda(p);
    else if (p.estado === "cobro") CM.cobrar(p);
    else if (p.estado === "tienda") tienda(p);
    else break;
  }
  return { ante: p.ante, ciega: p.ciega, gano: p.estado === "victoria", mejor: p.stats.mejor, coms: p.comodines.map(j => j.id).join(",") };
}
