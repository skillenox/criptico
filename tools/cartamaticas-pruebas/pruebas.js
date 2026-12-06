// escenas fijas: comodines, mano de 8 cartas, cartas jugadas (índices) → puntaje esperado
const R = { J: 11, Q: 12, K: 13, A: 14 };
const parse = (t) => ({ r: R[t.slice(0, -1)] || +t.slice(0, -1), p: t.slice(-1) });
function escena(coms, mano, juega, pre) {
  const p = CM.nueva({ semilla: 7 });
  p.comodines = coms.map((id) => ({ uid: ++p.sig, id, tipo: "com", st: JSON.parse(JSON.stringify(CM.COMODINES[id].st || {})) }));
  if (pre) pre(p);
  CM.elegirCiega(p);
  const r = p.ronda;
  mano.split(" ").forEach((t, i) => { const c = CM.carta(p, r.mano[i]); Object.assign(c, parse(t), { x: 0 }); });
  const ids = juega.map((i) => r.mano[i]);
  const res = CM.jugar(p, ids);
  return { p, res };
}
const H = "KP KC 2D 5T 9C QP 3D 7T";
const T = [
  // [nombre, comodines, mano, juega, esperado, comprobación extra]
  ["sin comodines", [], H, [0, 1], 60],
  ["basico", ["basico"], H, [0, 1], 180],
  ["cereza ♥", ["cereza"], H, [0, 1], 150],
  ["pala ♠", ["pala"], H, [0, 1], 150],
  ["trebol sin ♣", ["trebol"], H, [0, 1], 60],
  ["rubi sin ♦", ["rubi"], H, [0, 1], 60],
  ["duo pareja", ["duo"], H, [0, 1], 300],
  ["tridente sin trío", ["tridente"], H, [0, 1], 60],
  ["calcetines", ["calcetines"], H, [0, 1], 160],
  ["medio ≤3", ["medio"], H, [0, 1], 660],
  ["abstracto", ["abstracto"], H, [0, 1], 150],
  ["retrato", ["retrato"], H, [0, 1], 180],
  ["sonrisa", ["sonrisa"], H, [0, 1], 360],
  ["salpicon", ["salpicon"], H, [0, 1, 2], 64],
  ["bandera 3 desc", ["bandera"], H, [0, 1], 240],
  ["cumbre con desc", ["cumbre"], H, [0, 1], 60],
  ["helado", ["helado"], H, [0, 1], 260, (p) => p.comodines[0].st.f === 95],
  ["palomitas", ["palomitas"], H, [0, 1], 660],
  ["platano", ["platano"], H, [0, 1], 510],
  ["cavendish", ["cavendish"], H, [0, 1], 180],
  ["brote", ["brote"], H, [0, 1], 90, (p) => p.comodines[0].st.m === 1],
  ["bus con figuras", ["bus"], H, [0, 1], 60],
  ["bus sin figuras", ["bus"], "9P 9C 2D 5T KC QP 3D 7T", [0, 1], 2 * (10 + 18) + 28],
  ["criba K primo", ["criba"], H, [0, 1], 420],
  ["caracola", ["caracola"], "8P 8C 2D 5T 9C QP 3D 7T", [0, 1], 26 * 18],
  ["bota", ["bota"], H, [0, 1], 60, (p, res) => CM.carta(p, res.jugadas[0]).x === 5],
  ["toro $4", ["toro"], H, [0, 1], 76],
  ["pizarra no", ["pizarra"], H, [0, 1], 60],
  ["pizarra sí", ["pizarra"], "KC KD 2P 5T 9P QP 3T 7T", [0, 1], 180],
  ["puno 2", ["puno"], H, [0, 1], 180],
  ["reina Q", ["reina"], H, [0, 1], 450],
  ["baron K", ["baron"], "QP QC 2D 5T 9C KP 3D 7T", [0, 1], Math.floor(30 * 3)],
  ["plantilla ×5", ["plantilla"], H, [0, 1], 300],
  ["lealtad 1ª", ["lealtad"], H, [0, 1], 60],
  ["supernova", ["supernova"], H, [0, 1], 90],
  ["duox", ["duox"], H, [0, 1], 120],
  ["teatro", ["teatro"], H, [0, 1], 100],
  ["eco", ["eco"], "2P 2C KD 5T 9C QP 3D 7T", [0, 1], (10 + 8) * 2],
  ["espejo→duox", ["espejo", "duox"], H, [0, 1], 240],
  ["bombilla copia el 1º", ["duox", "lluvia"], H, [0, 1], 240],
  ["espejo→brote no duplica", ["espejo", "brote"], H, [0, 1], 120, (p) => p.comodines[1].st.m === 1],
  ["espejo→lealtad no duplica", ["espejo", "lealtad"], H, [0, 1], 60, (p) => p.comodines[1].st.n === 1],
  ["espejo→Jarra (no copiable)", ["espejo", "taza"], H, [0, 1], 60],
  ["ramen", ["ramen"], H, [0, 1], 120],
  ["obelisco", ["obelisco"], H, [0, 1], 60],
  ["pi", ["pi"], "3P AC 4D 5T 9C QP 3D 7T", [0, 1, 2], Math.floor((5 + 11) * 1 * 3.14)],
  ["dedos color 4", ["dedos"], "2C 6C 9C JC 5T QP 3D 7T", [0, 1, 2, 3], (35 + 2 + 6 + 9 + 10) * 4],
  ["salto escalera", ["salto"], "3P 5C 7D 8T 9C QP 3D 7T", [0, 1, 2, 3, 4], (30 + 32) * 4],
  ["daltonico color", ["daltonico", "tribu"], "2C 6D 9C JD KC QP 3P 7T", [0, 1, 2, 3, 4], (35 + 2 + 6 + 9 + 10 + 10) * 4 * 2],
  ["mascara+sonrisa", ["mascara", "sonrisa"], H, [2, 3], (5 + 5) * (1 + 5)],
  ["cuadperf A", ["cuadperf"], "AP AC 2D 5T 9C QP 3D 7T", [0, 1], Math.floor(32 * 2 * 1.25 * 1.25)],
  ["impar A", ["impar"], "AP AC 2D 5T 9C QP 3D 7T", [0, 1], (32 + 62) * 2],
  ["par 2", ["par"], "2P 2C KD 5T 9C QP 3D 7T", [0, 1], 14 * 10],
  ["erudito A", ["erudito"], "AP AC 2D 5T 9C QP 3D 7T", [0, 1], (32 + 40) * 10],
  ["walkie 10", ["walkie"], "10P 10C 2D 5T 9C QP 3D 7T", [0, 1], (30 + 20) * 10],
  ["alcancia $10", ["alcancia"], H, [0, 1], 60 * 3, null, (p) => { p.dinero = 10; }],
  ["pirata", ["pirata", "basico"], H, [0, 1], 30 * (2 + 1 + 4)],
  ["erosion 50", ["erosion"], H, [0, 1], 30 * 10, null, (p) => { p.baraja.splice(0, 2); }],
  ["tahur 2ª", ["tahur"], H, [0, 1], 60],
];
function correr() {
  const out = [];
  for (const [n, coms, mano, juega, esp, chk, pre, manos] of T) {
    try {
      const { p, res } = escena(coms, mano, juega, (q) => { if (pre) pre(q); });
      if (manos) {} 
      const ok = res && res.total === esp && (!chk || chk(p, res));
      out.push((ok ? "ok   " : "FALLA") + " " + n + " → " + (res ? res.total : "null") + " (esperado " + esp + ")");
    } catch (e) { out.push("ERROR " + n + " " + e.message); }
  }
  // ganchos fuera de la mano
  const chk = (n, f) => { try { out.push((f() ? "ok   " : "FALLA") + " " + n); } catch (e) { out.push("ERROR " + n + " " + e.message); } };
  const ganar = (coms, pre) => { const { p } = escena(coms, H, [0, 1], (q) => { if (pre) pre(q); }); p.ronda.puntos = 1e9; const r = {}; return p; };
  const cobroCon = (coms, pre) => { const p = CM.nueva({ semilla: 3 }); p.comodines = coms.map((id) => ({ uid: ++p.sig, id, tipo: "com", st: JSON.parse(JSON.stringify(CM.COMODINES[id].st || {})) })); if (pre) pre(p); CM.elegirCiega(p); p.ronda.meta = 1; CM.jugar(p, [p.ronda.mano[0]]); return p; };
  chk("lingote paga $4", () => cobroCon(["lingote"]).cobro.lineas.some((l) => l.txt === "Lingote" && l.d === 4));
  chk("huevo sube venta", () => { const p = cobroCon(["huevo"]); return CM.venta(p, p.comodines[0]) === 2 + 3; });
  chk("nube paga por 9", () => cobroCon(["nube"]).cobro.lineas.some((l) => l.txt === "Nube 9" && l.d === 4));
  chk("hucha duplica interés", () => cobroCon(["hucha"], (p) => { p.dinero = 20; }).cobro.lineas.filter((l) => l.k === "interes").length === 2);
  chk("cohete en todo jefes", () => { const p = cobroCon(["cohete"], (q) => { q.todoJefes = true; }); return p.comodines[0].st.d === 3; });
  chk("palomitas −4 por ronda", () => cobroCon(["palomitas"]).comodines[0].st.m === 16);
  chk("malabar +1 mano", () => { const p = CM.nueva({ semilla: 1 }); p.comodines = [{ uid: 9, id: "malabar", st: {} }]; return CM.mods(p).mano === 9; });
  chk("taza +1 desc", () => { const p = CM.nueva({ semilla: 1 }); p.comodines = [{ uid: 9, id: "taza", st: {} }]; return CM.mods(p).desc === 4; });
  chk("ladron", () => { const p = CM.nueva({ semilla: 1 }); p.comodines = [{ uid: 9, id: "ladron", st: {} }]; const m = CM.mods(p); return m.manos === 7 && m.desc === 0; });
  chk("trovador", () => { const p = CM.nueva({ semilla: 1 }); p.comodines = [{ uid: 9, id: "trovador", st: {} }]; const m = CM.mods(p); return m.manos === 3 && m.mano === 10; });
  chk("credito deja deber", () => { const p = CM.nueva({ semilla: 1 }); p.comodines = [{ uid: 9, id: "credito", st: {} }]; p.dinero = 0; return CM.alcanza(p, 15) && !CM.alcanza(p, 21); });
  chk("fosforo sube nivel", () => { const p = CM.nueva({ semilla: 1 }); p.comodines = [{ uid: 9, id: "fosforo", st: {} }]; CM.elegirCiega(p); const r = p.ronda; ["KP", "KC"].forEach((t, i) => Object.assign(CM.carta(p, r.mano[i]), parse(t))); CM.descartar(p, [r.mano[0], r.mano[1]]); return p.niveles.par.n === 2; });
  chk("ramen baja al descartar", () => { const p = CM.nueva({ semilla: 1 }); p.comodines = [{ uid: 9, id: "ramen", st: { x: 2 } }]; CM.elegirCiega(p); CM.descartar(p, p.ronda.mano.slice(0, 5)); return p.comodines[0].st.x === 1.95; });
  chk("brote baja al descartar", () => { const p = CM.nueva({ semilla: 1 }); p.comodines = [{ uid: 9, id: "brote", st: { m: 3 } }]; CM.elegirCiega(p); CM.descartar(p, p.ronda.mano.slice(0, 1)); return p.comodines[0].st.m === 2; });
  chk("fogata crece al vender", () => { const p = CM.nueva({ semilla: 1 }); p.comodines = [{ uid: 9, id: "fogata", st: { x: 1 } }, { uid: 10, id: "basico", st: {} }]; CM.vender(p, 10); return p.comodines[0].st.x === 1.25; });
  chk("telescopio con teorema", () => { const p = CM.nueva({ semilla: 1 }); p.comodines = [{ uid: 9, id: "telescopio", st: { x: 1 } }]; p.consumibles = [{ uid: 11, tipo: "teo", id: "par" }]; CM.usar(p, 11); return p.comodines[0].st.x === 1.1 && p.niveles.par.n === 2; });
  chk("bola con operación", () => { const p = CM.nueva({ semilla: 1 }); p.comodines = [{ uid: 9, id: "bola", st: { m: 0 } }]; p.consumibles = [{ uid: 11, tipo: "op", id: "factorial" }]; p.dinero = 7; CM.usar(p, 11); return p.comodines[0].st.m === 1 && p.dinero === 14; });
  chk("holograma con Producto", () => { const p = CM.nueva({ semilla: 1 }); p.comodines = [{ uid: 9, id: "holograma", st: { x: 1 } }]; CM.elegirCiega(p); p.consumibles = [{ uid: 11, tipo: "op", id: "multi" }]; CM.usar(p, 11, [p.ronda.mano[0]]); return p.comodines[0].st.x === 1.25 && p.baraja.length === 53; });
  chk("adn copia carta sola", () => { const { p } = escena(["adn"], H, [0]); return p.baraja.length === 53; });
  chk("límite no se pasa de espacios (sobre)", () => { const p = CM.nueva({ semilla: 1 }); p.consumibles = [{ uid: 1, tipo: "teo", id: "par" }, { uid: 2, tipo: "teo", id: "par" }]; p.ultimoCons = { tipo: "teo", id: "par" }; p.estado = "sobre"; p.sobre = { opciones: [{ tipo: "op", id: "limite" }], elegir: 1 }; CM.elegirSobre(p, 0); return p.consumibles.length === 2; });
  chk("estrella con 3 cartas restantes", () => { const p = CM.nueva({ semilla: 1 }); CM.elegirCiega(p); p.jefes[0] = "j_quintuple"; p.todoJefes = true; p.ronda.mano = p.ronda.mano.slice(0, 3); return !CM.previa(p, p.ronda.mano).prohibida && CM.previa(p, p.ronda.mano.slice(0, 2)).prohibida; });
  chk("suma: K→A, A→2", () => { const p = CM.nueva({ semilla: 1 }); CM.elegirCiega(p); const a = CM.carta(p, p.ronda.mano[0]), b = CM.carta(p, p.ronda.mano[1]); a.r = 13; b.r = 14; p.consumibles = [{ uid: 11, tipo: "op", id: "suma" }]; CM.usar(p, 11, [a.id, b.id]); return a.r === 14 && b.r === 2; });
  chk("igualdad izq←der", () => { const p = CM.nueva({ semilla: 1 }); CM.elegirCiega(p); const m = p.ronda.mano; const a = CM.carta(p, m[0]), b = CM.carta(p, m[1]); a.r = 2; a.p = "P"; b.r = 13; b.p = "C"; p.consumibles = [{ uid: 11, tipo: "op", id: "igualdad" }]; CM.usar(p, 11, [a.id, b.id]); return a.r === 13 && a.p === "C"; });
  chk("cero destruye 5 y +$20", () => { const p = CM.nueva({ semilla: 1 }); CM.elegirCiega(p); p.consumibles = [{ uid: 11, tipo: "op", id: "cero" }]; const d = p.dinero; CM.usar(p, 11); return p.baraja.length === 47 && p.dinero === d + 20; });
  chk("división en ronda", () => { const p = CM.nueva({ semilla: 1 }); CM.elegirCiega(p); p.consumibles = [{ uid: 11, tipo: "op", id: "division" }]; const r = CM.usar(p, 11, p.ronda.mano.slice(0, 2)); return r.ok && p.baraja.length === 50 && p.ronda.mano.length === 6; });
  chk("acróbata en la última mano", () => { const p = CM.nueva({ semilla: 1 }); p.comodines = [{ uid: 9, id: "acrobata", st: {} }]; CM.elegirCiega(p); p.ronda.manos = 1; p.ronda.meta = 1e9; const r = CM.jugar(p, [p.ronda.mano[0]]); return r.ev.some((e) => e.x === 3); });
  chk("info espejo", () => { const p = CM.nueva({ semilla: 1 }); p.comodines = [{ uid: 1, id: "espejo", st: {} }, { uid: 2, id: "taza", st: {} }]; return /no se puede copiar/.test(CM.COMODINES.espejo.info(p.comodines[0], p)); });
  return out;
}
