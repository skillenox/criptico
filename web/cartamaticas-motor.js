/* críptico · Cartamáticas: el motor (reglas, puntuación, tienda). Sin DOM: la interfaz (cartamaticas.js) lo dibuja.
   La matemática sigue la del género (manos de póker, fichas × multiplicador, ciegas por ante, interés de $1 por cada $5).
   Todo lo aleatorio sale de un generador con semilla guardado en la partida: recargar la página no cambia la suerte. */
"use strict";
(() => {
// orden de los sprites de cartamaticas.png (tools/cartamaticas.py, 16 por fila)
const SPR = ["basico", "rubi", "cereza", "pala", "duo", "tridente", "gemelos", "escalon", "paleta", "gafas", "brujula", "pinceles", "abstracto", "impar", "retrato", "sonrisa", "erudito", "walkie", "salpicon", "errata", "bandera", "helado", "palomitas", "platano", "cavendish", "trebol", "calcetines", "tripode", "medio", "par", "lingote", "huevo", "taza", "tarjeta", "gema", "cuadrado", "corredor", "brote", "bus", "criba", "pi", "bota", "ocho", "cohete", "fosforo", "telescopio", "bola", "fogata", "toro", "cumbre", "malabar", "credito", "caracola", "cuadperf", "dado", "alcancia", "pizarra", "tahur", "dedos", "salto", "mascara", "daltonico", "eco", "crepusculo", "acrobata", "puno", "baron", "reina", "plantilla", "lealtad", "supernova", "erosion", "holograma", "adn", "obelisco", "ramen", "pirata", "nube", "ladron", "trovador", "vagabundo", "superpos", "alucinacion", "onix", "flecha", "sangre", "triox", "familia", "orden", "tribu", "espejo", "lluvia", "teatro", "j_muralla", "j_garfio", "j_mascara", "j_aguja", "j_sequia", "j_grillete", "j_ojo", "j_boca", "j_diente", "j_columna", "j_buey", "j_serpiente", "j_niebla", "j_velo", "j_infinito", "j_paradoja", "j_campana", "j_palo", "duox", "hucha", "j_quintuple", "j_pedernal", "j_herida", "m_ranura", "m_escaparate", "m_rebaja", "m_reciclaje", "m_telescopio", "m_tarot", "m_desperdicio", "m_semilla", "m_pincel", "s_op", "s_teo", "s_com", "modo", "j_brazo", "j_grieta", "j_maleza", "m_mano", "m_antimateria"];

/* ───────── azar con semilla (mulberry32; el estado vive en p.rng) ───────── */
function azar(p) {
  let t = (p.rng = (p.rng + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const entero = (p, n) => Math.floor(azar(p) * n);
const elegir = (p, a) => a[entero(p, a.length)];
function barajar(p, a) { for (let i = a.length - 1; i > 0; i--) { const j = entero(p, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// «1 de n», con el Dado trucado las probabilidades se duplican
const suerte = (p, n) => azar(p) < (tiene(p, "dado") ? 2 : 1) / n;
function ponderado(p, pares) {
  const tot = pares.reduce((s, [, w]) => s + w, 0);
  let x = azar(p) * tot;
  for (const [v, w] of pares) { if ((x -= w) < 0) return v; }
  return pares[pares.length - 1][0];
}

/* ───────── cartas ───────── */
const PALOS = ["P", "C", "D", "T"];                       // picas, corazones, diamantes, tréboles
const PALO_N = { P: "picas", C: "corazones", D: "diamantes", T: "tréboles" };
const RANGO_N = { 11: "J", 12: "Q", 13: "K", 14: "A" };
const rango = (r) => RANGO_N[r] || String(r);
const fichasDe = (r) => (r === 14 ? 11 : r > 10 ? 10 : r);
const rojo = (palo) => palo === "C" || palo === "D";
const PARES = [2, 4, 6, 8, 10], IMPARES = [14, 3, 5, 7, 9], FIBO = [14, 2, 3, 5, 8], PRIMOS = [2, 3, 5, 7, 11, 13], CUADRADOS = [14, 4, 9];

/* ───────── manos ─────────  f/m = fichas y mult a nivel 1; df/dm = lo que suma cada nivel */
const MANOS = {
  alta: { n: "Carta alta", f: 5, m: 1, df: 10, dm: 1 },
  par: { n: "Pareja", f: 10, m: 2, df: 15, dm: 1 },
  dpar: { n: "Doble pareja", f: 20, m: 2, df: 20, dm: 1 },
  trio: { n: "Trío", f: 30, m: 3, df: 20, dm: 2 },
  esc: { n: "Escalera", f: 30, m: 4, df: 30, dm: 3 },
  color: { n: "Color", f: 35, m: 4, df: 15, dm: 2 },
  full: { n: "Full", f: 40, m: 4, df: 25, dm: 2 },
  poker: { n: "Póker", f: 60, m: 7, df: 30, dm: 3 },
  escol: { n: "Escalera de color", f: 100, m: 8, df: 40, dm: 4 },
  repoker: { n: "Repóker", f: 120, m: 12, df: 35, dm: 3, secreta: true },
  fullcol: { n: "Full de color", f: 140, m: 14, df: 40, dm: 4, secreta: true },
  repcol: { n: "Repóker de color", f: 160, m: 16, df: 50, dm: 3, secreta: true },
};
const ORDEN = ["repcol", "fullcol", "repoker", "escol", "poker", "full", "color", "esc", "trio", "dpar", "par", "alta"];
const baseDe = (p, tipo) => { const b = MANOS[tipo], n = p.niveles[tipo].n; return { f: b.f + b.df * (n - 1), m: Math.max(1, b.m + b.dm * (n - 1)) }; };

/* qué mano forman unas cartas (hasta 5) y cuáles puntúan. md: cuatroDedos, salto, daltonico, salpicon */
function evaluar(cs, md = {}) {
  if (!cs.length) return null;
  const palo = (c) => (md.daltonico ? (rojo(c.p) ? "R" : "N") : c.p);
  const g = {};
  cs.forEach((c) => (g[c.r] = g[c.r] || []).push(c));
  const grupos = Object.values(g).sort((a, b) => b.length - a.length || b[0].r - a[0].r);
  const hace = md.cuatroDedos ? 4 : 5;
  let colorCs = null;
  const porPalo = {};
  cs.forEach((c) => (porPalo[palo(c)] = porPalo[palo(c)] || []).push(c));
  Object.values(porPalo).forEach((l) => { if (l.length >= hace) colorCs = l; });
  // escalera: la cadena más larga de rangos distintos (el as vale 1 y 14); con el Saltamontes se admite un hueco
  let escCs = null;
  const rs = new Set(cs.map((c) => c.r));
  if (rs.has(14)) rs.add(1);
  let mejor = [], cur = [];
  [...rs].sort((a, b) => a - b).forEach((r) => {
    const d = cur.length ? r - cur[cur.length - 1] : 0;
    if (cur.length && (d === 1 || (md.salto && d === 2))) cur.push(r); else cur = [r];
    if (cur.length > mejor.length) mejor = cur.slice();
  });
  if (mejor.length >= hace) { const en = new Set(mejor.map((r) => (r === 1 ? 14 : r))); escCs = cs.filter((c) => en.has(c.r)); }
  const c0 = grupos[0].length, c1 = grupos[1] ? grupos[1].length : 0;
  const con = new Set(["alta"]);
  if (c0 >= 2) con.add("par");
  if (c0 >= 3) con.add("trio");
  if (c0 >= 4) con.add("poker");
  if (c0 >= 5) con.add("repoker");
  if (c0 >= 2 && c1 >= 2) con.add("dpar");
  if (c0 >= 3 && c1 >= 2) con.add("full");
  if (colorCs) con.add("color");
  if (escCs) con.add("esc");
  if (colorCs && escCs) con.add("escol");
  if (colorCs && colorCs.length >= 5 && con.has("full")) con.add("fullcol");
  if (colorCs && colorCs.length >= 5 && c0 >= 5) con.add("repcol");
  const tipo = ORDEN.find((t) => con.has(t));
  let pts;
  switch (tipo) {
    case "repcol": case "fullcol": case "repoker": pts = cs; break;
    case "escol": pts = [...new Set([...escCs, ...colorCs])]; break;
    case "poker": case "trio": case "par": pts = grupos[0]; break;
    case "full": case "dpar": pts = [...grupos[0], ...grupos[1]]; break;
    case "color": pts = colorCs; break;
    case "esc": pts = escCs; break;
    default: pts = [grupos[0][0]];
  }
  if (md.salpicon) pts = cs;
  const set = new Set(pts);
  return { tipo, contiene: con, puntuan: cs.filter((c) => set.has(c)) };
}

/* ───────── comodines ─────────
   r: rareza (1 común, 2 poco común, 3 rara) · c: precio · d: descripción con fichas {f:…}, mult {m:…}, ×mult {x:…}, dinero {d:…}, clave {k:…}
   Ganchos (todos opcionales):
     carta(S, j, c) → efecto al puntuar una carta · repite(S, j, c) → nº de repeticiones · mano(S, j, c) → efecto por carta que se queda en la mano
     final(S, j) → efecto independiente · antes(S, j) / despues(S, j) → antes y después de puntuar (crecen, se gastan)
     descarte(p, j, cartas, primero) · ronda(p, j) → $ al cobrar · jefe(p, j) · usado(p, j, tipo) · vendido(p, j, otro) · sobre(p, j) · agregada(p, j)
     mod(md) → reglas pasivas · info(j) → estado visible · st → estado inicial
   Un efecto es { f, m, x, d } (fichas, mult, ×mult, dinero). «cp» = el Espejo y la Bombilla lo pueden copiar. */
const esFigura = (S, c) => S.md.mascara || (c.r >= 11 && c.r <= 13);
const esPalo = (S, c, palo) => c.p === palo || (S.md.daltonico && rojo(c.p) === rojo(palo));
const enRangos = (lista) => (S, j, c) => lista.includes(c.r);
const siPalo = (palo, ef) => ({ cp: 1, carta: (S, j, c) => (esPalo(S, c, palo) ? ef : null) });
const siMano = (tipo, ef) => ({ cp: 1, final: (S) => (S.contiene.has(tipo) ? ef : null) });

const COMODINES = {
  basico: { n: "Comodín", r: 1, c: 2, d: "Siempre da {m:+4 Mult}", cp: 1, final: () => ({ m: 4 }) },
  rubi: { n: "Rubí", r: 1, c: 5, d: "Cada {k:♦} que puntúa da {m:+3 Mult}", ...siPalo("D", { m: 3 }) },
  cereza: { n: "Cereza", r: 1, c: 5, d: "Cada {k:♥} que puntúa da {m:+3 Mult}", ...siPalo("C", { m: 3 }) },
  pala: { n: "Pala", r: 1, c: 5, d: "Cada {k:♠} que puntúa da {m:+3 Mult}", ...siPalo("P", { m: 3 }) },
  trebol: { n: "Trébol", r: 1, c: 5, d: "Cada {k:♣} que puntúa da {m:+3 Mult}", ...siPalo("T", { m: 3 }) },
  duo: { n: "Dados", r: 1, c: 3, d: "{m:+8 Mult} si juegas una {k:Pareja} (también vale dentro de una Doble pareja, Trío, Full o Póker)", ...siMano("par", { m: 8 }) },
  tridente: { n: "Tridente", r: 1, c: 4, d: "{m:+12 Mult} si juegas un {k:Trío} (también vale dentro de un Full o un Póker)", ...siMano("trio", { m: 12 }) },
  gemelos: { n: "Binoculares", r: 1, c: 4, d: "{m:+10 Mult} si juegas una {k:Doble pareja} (también vale dentro de un Full)", ...siMano("dpar", { m: 10 }) },
  escalon: { n: "Escalerilla", r: 1, c: 4, d: "{m:+12 Mult} si juegas una {k:Escalera} (también vale la Escalera de color)", ...siMano("esc", { m: 12 }) },
  paleta: { n: "Paleta", r: 1, c: 4, d: "{m:+10 Mult} si juegas un {k:Color} (también vale la Escalera de color)", ...siMano("color", { m: 10 }) },
  calcetines: { n: "Calcetines", r: 1, c: 3, d: "{f:+50 Fichas} si juegas una {k:Pareja} (también vale dentro de una Doble pareja, Trío, Full o Póker)", ...siMano("par", { f: 50 }) },
  tripode: { n: "Caldero", r: 1, c: 4, d: "{f:+100 Fichas} si juegas un {k:Trío} (también vale dentro de un Full o un Póker)", ...siMano("trio", { f: 100 }) },
  gafas: { n: "Gafas", r: 1, c: 4, d: "{f:+80 Fichas} si juegas una {k:Doble pareja} (también vale dentro de un Full)", ...siMano("dpar", { f: 80 }) },
  brujula: { n: "Brújula", r: 1, c: 4, d: "{f:+100 Fichas} si juegas una {k:Escalera} (también vale la Escalera de color)", ...siMano("esc", { f: 100 }) },
  pinceles: { n: "Pincel", r: 1, c: 4, d: "{f:+80 Fichas} si juegas un {k:Color} (también vale la Escalera de color)", ...siMano("color", { f: 80 }) },
  medio: { n: "Media luna", r: 1, c: 5, d: "{m:+20 Mult} si juegas {k:3 cartas o menos}", cp: 1, final: (S) => (S.jugadas.length <= 3 ? { m: 20 } : null) },
  abstracto: { n: "Prisma", r: 1, c: 4, d: "{m:+3 Mult} por cada comodín que tengas, contando este", cp: 1, final: (S) => ({ m: 3 * S.p.comodines.length }),
    info: (j, p) => `Ahora {m:+${3 * p.comodines.length} Mult}` },
  par: { n: "Balanza", r: 1, c: 4, d: "Cada carta {k:par} que puntúa (2, 4, 6, 8 o 10) da {m:+4 Mult}", cp: 1, carta: (S, j, c) => (PARES.includes(c.r) ? { m: 4 } : null) },
  impar: { n: "Creciente", r: 1, c: 4, d: "Cada carta {k:impar} que puntúa (A, 3, 5, 7 o 9) da {f:+31 Fichas}", cp: 1, carta: (S, j, c) => (IMPARES.includes(c.r) ? { f: 31 } : null) },
  retrato: { n: "Retrato", r: 1, c: 4, d: "Cada {k:figura} (J, Q o K) que puntúa da {f:+30 Fichas}", cp: 1, carta: (S, j, c) => (esFigura(S, c) ? { f: 30 } : null) },
  sonrisa: { n: "Sonrisa", r: 1, c: 4, d: "Cada {k:figura} (J, Q o K) que puntúa da {m:+5 Mult}", cp: 1, carta: (S, j, c) => (esFigura(S, c) ? { m: 5 } : null) },
  erudito: { n: "Búho", r: 1, c: 4, d: "Cada {k:As} que puntúa da {f:+20 Fichas} y {m:+4 Mult}", cp: 1, carta: (S, j, c) => (c.r === 14 ? { f: 20, m: 4 } : null) },
  walkie: { n: "Radio", r: 1, c: 4, d: "Cada {k:10} o {k:4} que puntúa da {f:+10 Fichas} y {m:+4 Mult}", cp: 1, carta: (S, j, c) => (c.r === 10 || c.r === 4 ? { f: 10, m: 4 } : null) },
  salpicon: { n: "Gota", r: 1, c: 3, d: "{k:Todas} las cartas que juegas puntúan, aunque no formen parte de la mano", mod: (md) => { md.salpicon = true; } },
  errata: { n: "Errata", r: 1, c: 4, d: "Da entre {m:+0} y {m:+23 Mult}: cambia al azar en cada mano", cp: 1, final: (S) => ({ m: entero(S.p, 24) }) },
  bandera: { n: "Banderín", r: 1, c: 5, d: "{f:+30 Fichas} por cada descarte que todavía no hayas usado en la ronda", cp: 1, final: (S) => (S.r.desc ? { f: 30 * S.r.desc } : null) },
  cumbre: { n: "Alpinista", r: 2, c: 5, d: "{m:+15 Mult} si ya usaste {k:todos} tus descartes de la ronda", cp: 1, final: (S) => (S.r.desc === 0 ? { m: 15 } : null) },
  helado: { n: "Helado", r: 1, c: 5, d: "Da {f:+100 Fichas}, pero pierde {f:5} cada vez que juegas una mano. En 0 se derrite", st: { f: 100 }, sinEterno: 1, cp: 1,
    final: (S, j) => ({ f: j.st.f }), despues: (S, j) => { j.st.f -= 5; if (j.st.f <= 0) return destruir(S.p, j, "¡Se derritió!"); return { aviso: "−5", j }; },
    info: (j) => `Ahora {f:+${j.st.f} Fichas}` },
  palomitas: { n: "Palomitas", r: 1, c: 5, d: "Da {m:+20 Mult}, pero pierde {m:4} al terminar cada ronda. En 0 se acaban", st: { m: 20 }, sinEterno: 1, cp: 1,
    final: (S, j) => ({ m: j.st.m }), ronda: (p, j) => { j.st.m -= 4; if (j.st.m <= 0) destruir(p, j, "¡Se acabaron!"); }, info: (j) => `Ahora {m:+${j.st.m} Mult}` },
  platano: { n: "Plátano", r: 1, c: 5, d: "Da {m:+15 Mult}. Al terminar cada ronda tiene 1 de 6 de pudrirse y desaparecer", sinEterno: 1, cp: 1, final: () => ({ m: 15 }),
    ronda: (p, j) => { if (suerte(p, 6)) { p.platanoPodrido = true; destruir(p, j, "¡Se pudrió!"); } } },
  cavendish: { n: "Plátano maduro", r: 1, c: 4, d: "Da {x:×3 Mult}. Al terminar cada ronda tiene 1 de 1000 de pudrirse", sinEterno: 1, cp: 1, final: () => ({ x: 3 }),
    ronda: (p, j) => { if (suerte(p, 1000)) destruir(p, j, "¡Se pudrió!"); } },
  lingote: { n: "Lingote", r: 1, c: 6, d: "Ganas {d:$4} al terminar cada ronda", ronda: () => 4 },
  huevo: { n: "Huevo", r: 1, c: 4, d: "No puntúa, pero cada ronda se vende {d:$3} más caro", st: { v: 0 }, ronda: (p, j) => { j.st.v += 3; }, info: (j, p) => `Se vende por {d:$${venta(p, j)}}` },
  malabar: { n: "Malabarista", r: 1, c: 4, d: "Tu mano tiene {k:1 carta más}", mod: (md) => { md.mano += 1; } },
  taza: { n: "Jarra", r: 1, c: 4, d: "{k:+1} descarte en cada ronda", mod: (md) => { md.desc += 1; } },
  tarjeta: { n: "Tarjeta de visita", r: 1, c: 4, d: "Cada {k:figura} que puntúa tiene 1 de 2 de darte {d:$2}", cp: 1, carta: (S, j, c) => (esFigura(S, c) && suerte(S.p, 2) ? { d: 2 } : null) },
  gema: { n: "Cristal en bruto", r: 2, c: 7, d: "Cada {k:♦} que puntúa te da {d:$1}", ...siPalo("D", { d: 1 }) },
  credito: { n: "Billetera", r: 1, c: 1, d: "Puedes comprar sin dinero hasta deber {d:$20}", mod: (md) => { md.deuda = 20; } },
  cuadrado: { n: "Caja", r: 1, c: 4, d: "Cada vez que juegas {k:exactamente 4 cartas} gana {f:+4 Fichas} para siempre", st: { f: 0 }, cp: 1,
    antes: (S, j) => { if (S.jugadas.length === 4) { j.st.f += 4; return { aviso: "+4", j }; } }, final: (S, j) => (j.st.f ? { f: j.st.f } : null), info: (j) => `Ahora {f:+${j.st.f} Fichas}` },
  corredor: { n: "Zapatilla", r: 1, c: 5, d: "Cada vez que juegas una {k:Escalera} gana {f:+15 Fichas} para siempre", st: { f: 0 }, cp: 1,
    antes: (S, j) => { if (S.contiene.has("esc")) { j.st.f += 15; return { aviso: "+15", j }; } }, final: (S, j) => (j.st.f ? { f: j.st.f } : null), info: (j) => `Ahora {f:+${j.st.f} Fichas}` },
  brote: { n: "Brote", r: 1, c: 4, d: "Gana {m:+1 Mult} con cada mano que juegas y pierde {m:1} con cada descarte", st: { m: 0 }, cp: 1,
    antes: (S, j) => { j.st.m += 1; return { aviso: "+1", j }; }, descarte: (p, j) => { j.st.m = Math.max(0, j.st.m - 1); },
    final: (S, j) => (j.st.m ? { m: j.st.m } : null), info: (j) => `Ahora {m:+${j.st.m} Mult}` },
  bus: { n: "Autobús", r: 1, c: 6, d: "Gana {m:+1 Mult} por cada mano seguida en la que no puntúa ninguna {k:figura}. Si puntúa una, vuelve a 0", st: { m: 0 }, cp: 1,
    antes: (S, j) => { if (S.puntuan.some((c) => esFigura(S, c))) { const habia = j.st.m; j.st.m = 0; if (habia) return { aviso: "¡Reinicio!", j }; } else { j.st.m += 1; return { aviso: "+1", j }; } },
    final: (S, j) => (j.st.m ? { m: j.st.m } : null), info: (j) => `Ahora {m:+${j.st.m} Mult}` },
  caracola: { n: "Caracola", r: 2, c: 8, d: "Cada {k:A, 2, 3, 5 u 8} que puntúa da {m:+8 Mult} (son números de Fibonacci)", cp: 1, carta: (S, j, c) => (FIBO.includes(c.r) ? { m: 8 } : null) },
  criba: { n: "Criba", r: 2, c: 7, d: "Cada carta {k:prima} que puntúa da {m:+6 Mult}: 2, 3, 5, 7, J (vale 11) y K (vale 13)", cp: 1, carta: (S, j, c) => (PRIMOS.includes(c.r) ? { m: 6 } : null) },
  cuadperf: { n: "Cuadrado perfecto", r: 2, c: 7, d: "Cada {k:A, 4 o 9} que puntúa da {x:×1,25 Mult} (son cuadrados: 1, 4 y 9)", cp: 1, carta: (S, j, c) => (CUADRADOS.includes(c.r) ? { x: 1.25 } : null) },
  pi: { n: "Número π", r: 3, c: 8, d: "{x:×3,14 Mult} si entre las cartas que juegas hay un {k:3}, un {k:As} y un {k:4}", cp: 1,
    final: (S) => ([3, 14, 4].every((r) => S.jugadas.some((c) => c.r === r)) ? { x: 3.14 } : null) },
  bota: { n: "Bota", r: 2, c: 5, d: "Cada carta que puntúa gana {f:+5 Fichas} para siempre", cp: 1, carta: (S, j, c) => { c.x = (c.x || 0) + 5; return { aviso: "+5", carta: c }; } },
  dado: { n: "Dado trucado", r: 2, c: 8, d: "Duplica todas las {k:probabilidades}: «1 de 6» pasa a ser «2 de 6»" },
  ocho: { n: "Bola 8", r: 1, c: 5, d: "Cada {k:8} que puntúa tiene 1 de 4 de crear una {k:Operación} (si tienes espacio)", cp: 1,
    carta: (S, j, c) => (c.r === 8 && suerte(S.p, 4) && crearConsumible(S.p, "op") ? { aviso: "+1 Operación", j } : null) },
  cohete: { n: "Cohete", r: 2, c: 6, d: "Ganas {d:$1} al terminar cada ronda, y {d:$2} más cada vez que apruebas un examen", st: { d: 1 },
    ronda: (p, j) => j.st.d, jefe: (p, j) => { j.st.d += 2; }, info: (j) => `Ahora {d:$${j.st.d}} por ronda` },
  fosforo: { n: "Fósforo", r: 3, c: 8, d: "Tu {k:primer descarte} de cada ronda sube un nivel la mano que formaban esas cartas",
    descarte: (p, j, cs, primero) => { if (primero) { const e = evaluar(cs, mods(p)); subirNivel(p, e.tipo, 1); return { nivel: e.tipo }; } } },
  telescopio: { n: "Telescopio", r: 2, c: 6, d: "Empieza en {x:×1 Mult} y gana {x:×0,1} cada vez que usas un {k:Teorema}", st: { x: 1 }, cp: 1,
    usado: (p, j, tipo) => { if (tipo === "teo") j.st.x = +(j.st.x + 0.1).toFixed(2); }, final: (S, j) => (j.st.x > 1 ? { x: j.st.x } : null), info: (j) => `Ahora {x:×${coma(j.st.x)} Mult}` },
  bola: { n: "Bola de cristal", r: 1, c: 6, d: "Gana {m:+1 Mult} cada vez que usas una {k:Operación}", st: { m: 0 }, cp: 1,
    usado: (p, j, tipo) => { if (tipo === "op") j.st.m += 1; }, final: (S, j) => (j.st.m ? { m: j.st.m } : null), info: (j) => `Ahora {m:+${j.st.m} Mult}` },
  fogata: { n: "Fogata", r: 3, c: 9, d: "Gana {x:×0,25 Mult} cada vez que vendes algo. Vuelve a ×1 al aprobar un examen", st: { x: 1 }, cp: 1,
    vendido: (p, j) => { j.st.x += 0.25; }, jefe: (p, j) => { j.st.x = 1; }, final: (S, j) => (j.st.x > 1 ? { x: j.st.x } : null), info: (j) => `Ahora {x:×${coma(j.st.x)} Mult}` },
  toro: { n: "Toro", r: 2, c: 6, d: "{f:+2 Fichas} por cada {d:$1} que tengas", cp: 1, final: (S) => (S.p.dinero > 0 ? { f: 2 * S.p.dinero } : null), info: (j, p) => `Ahora {f:+${2 * Math.max(0, p.dinero)} Fichas}` },
  alcancia: { n: "Alcancía", r: 2, c: 7, d: "{m:+2 Mult} por cada {d:$5} que tengas", cp: 1, final: (S) => (S.p.dinero >= 5 ? { m: 2 * Math.floor(S.p.dinero / 5) } : null),
    info: (j, p) => `Ahora {m:+${2 * Math.floor(Math.max(0, p.dinero) / 5)} Mult}` },
  pizarra: { n: "Pizarra", r: 2, c: 8, d: "{x:×3 Mult} si todas las cartas que {k:no jugaste} son {k:♠} o {k:♣}", cp: 1,
    final: (S) => (S.enMano.every((c) => esPalo(S, c, "P") || esPalo(S, c, "T")) ? { x: 3 } : null) },
  tahur: { n: "Tahúr", r: 2, c: 6, d: "{x:×3 Mult} si ya jugaste ese mismo tipo de mano {k:en esta ronda}", cp: 1, final: (S) => (S.r.tipos[S.tipo] ? { x: 3 } : null) },
  dedos: { n: "Guante", r: 2, c: 7, d: "Puedes hacer {k:Color} y {k:Escalera} con solo {k:4 cartas}", mod: (md) => { md.cuatroDedos = true; } },
  salto: { n: "Saltamontes", r: 2, c: 7, d: "Las {k:Escaleras} pueden tener huecos de un número, por ejemplo 3 5 7 8 9", mod: (md) => { md.salto = true; } },
  mascara: { n: "Antifaz", r: 2, c: 5, d: "Todas las cartas cuentan como {k:figuras} para tus comodines", mod: (md) => { md.mascara = true; } },
  daltonico: { n: "Lentes rojos", r: 2, c: 7, d: "{k:♥} y {k:♦} cuentan como el mismo palo, y {k:♠} y {k:♣} también", mod: (md) => { md.daltonico = true; } },
  eco: { n: "Campanilla", r: 2, c: 6, d: "Cada {k:2, 3, 4 o 5} que puntúa cuenta {k:dos veces}", cp: 1, repite: (S, j, c) => (c.r >= 2 && c.r <= 5 ? 1 : 0) },
  crepusculo: { n: "Reloj de arena", r: 2, c: 5, d: "En la {k:última mano} de la ronda, cada carta que puntúa cuenta {k:dos veces}", cp: 1, repite: (S) => (S.ultima ? 1 : 0) },
  acrobata: { n: "Acróbata", r: 2, c: 6, d: "{x:×3 Mult} en la {k:última mano} de la ronda", cp: 1, final: (S) => (S.ultima ? { x: 3 } : null) },
  puno: { n: "Puño", r: 1, c: 5, d: "Tu carta más baja entre las que {k:no jugaste} suma al Mult el doble de su valor", cp: 1,
    mano: (S, j, c) => { const baja = S.enMano.reduce((a, b) => (b.r < a.r ? b : a), S.enMano[0]); return c === baja ? { m: 2 * fichasDe(c.r) } : null; } },
  baron: { n: "Barón", r: 3, c: 8, d: "Cada {k:K} que no jugaste (sigue en tu mano) da {x:×1,5 Mult}", cp: 1, mano: (S, j, c) => (c.r === 13 ? { x: 1.5 } : null) },
  reina: { n: "Reina de la noche", r: 1, c: 5, d: "Cada {k:Q} que no jugaste (sigue en tu mano) da {m:+13 Mult}", cp: 1, mano: (S, j, c) => (c.r === 12 ? { m: 13 } : null) },
  plantilla: { n: "Naipe en blanco", r: 2, c: 8, d: "{x:×1 Mult} por cada espacio de comodín vacío, contando el suyo", cp: 1,
    final: (S) => (S.md.ranuras - S.p.comodines.length > 0 ? { x: 1 + S.md.ranuras - S.p.comodines.length } : null), info: (j, p) => `Ahora {x:×${1 + mods(p).ranuras - p.comodines.length} Mult}` },
  lealtad: { n: "Boleto de lealtad", r: 2, c: 5, d: "{x:×4 Mult} una vez cada {k:6} manos jugadas", st: { n: 0 }, cp: 1,
    antes: (S, j) => { j.st.n += 1; }, final: (S, j) => (j.st.n % 6 === 0 ? { x: 4 } : null),
    info: (j) => (j.st.n % 6 === 5 ? "{k:¡La próxima!}" : `Faltan {k:${6 - (j.st.n % 6)}} manos`) },
  supernova: { n: "Supernova", r: 1, c: 5, d: "Suma al Mult las veces que has jugado ese tipo de mano en la partida", cp: 1, final: (S) => ({ m: S.p.niveles[S.tipo].veces }) },
  erosion: { n: "Roca erosionada", r: 2, c: 6, d: "{m:+4 Mult} por cada carta que le falte a tu baraja para tener 52", cp: 1,
    final: (S) => (S.p.baraja.length < 52 ? { m: 4 * (52 - S.p.baraja.length) } : null), info: (j, p) => `Ahora {m:+${4 * Math.max(0, 52 - p.baraja.length)} Mult}` },
  holograma: { n: "Holograma", r: 2, c: 7, d: "Gana {x:×0,25 Mult} cada vez que se agrega una carta a tu baraja", st: { x: 1 }, cp: 1,
    agregada: (p, j) => { j.st.x += 0.25; }, final: (S, j) => (j.st.x > 1 ? { x: j.st.x } : null), info: (j) => `Ahora {x:×${coma(j.st.x)} Mult}` },
  adn: { n: "ADN", r: 3, c: 8, d: "Si tu {k:primera mano} de la ronda es de una sola carta, ganas una copia de esa carta",
    antes: (S, j) => { if (S.r.jugadasN === 0 && S.jugadas.length === 1) { const c = copiarCarta(S.p, S.jugadas[0], true); return { aviso: "¡Copiada!", j, nueva: c.id }; } } },
  obelisco: { n: "Obelisco", r: 3, c: 8, d: "Gana {x:×0,2 Mult} por cada mano seguida que no sea tu tipo de mano más jugado. Si juegas ese, vuelve a ×1", st: { x: 1 }, cp: 1,
    antes: (S, j) => { const max = Math.max(...ORDEN.map((t) => S.p.niveles[t].veces)); if (S.p.niveles[S.tipo].veces >= max && max > 0) { j.st.x = 1; } else { j.st.x = +(j.st.x + 0.2).toFixed(2); } },
    final: (S, j) => (j.st.x > 1 ? { x: j.st.x } : null), info: (j) => `Ahora {x:×${coma(j.st.x)} Mult}` },
  ramen: { n: "Ramen", r: 2, c: 6, d: "Da {x:×2 Mult}, pero pierde {x:×0,01} por cada carta que descartas", st: { x: 2 }, sinEterno: 1, cp: 1,
    descarte: (p, j, cs) => { j.st.x = +(j.st.x - 0.01 * cs.length).toFixed(2); if (j.st.x <= 1) destruir(p, j, "¡Se acabó!"); },
    final: (S, j) => ({ x: j.st.x }), info: (j) => `Ahora {x:×${coma(j.st.x)} Mult}` },
  pirata: { n: "Doblón", r: 1, c: 4, d: "Suma al Mult lo que valen al venderse tus otros comodines", cp: 1,
    final: (S, j) => { const v = S.p.comodines.filter((o) => o !== j).reduce((s, o) => s + venta(S.p, o), 0); return v ? { m: v } : null; },
    info: (j, p) => `Ahora {m:+${p.comodines.filter((o) => o !== j).reduce((s, o) => s + venta(p, o), 0)} Mult}` },
  nube: { n: "Nube 9", r: 2, c: 7, d: "Al terminar la ronda ganas {d:$1} por cada {k:9} que tenga tu baraja", ronda: (p) => p.baraja.filter((c) => c.r === 9).length,
    info: (j, p) => `Ahora {d:$${p.baraja.filter((c) => c.r === 9).length}} por ronda` },
  ladron: { n: "Ladrón", r: 2, c: 6, d: "{k:+3} manos por ronda, pero te quedas {k:sin} descartes", mod: (md) => { md.manos += 3; md.sinDescartes = true; } },
  trovador: { n: "Trovador", r: 2, c: 6, d: "{k:+2} cartas en la mano, pero {k:−1} mano por ronda", mod: (md) => { md.mano += 2; md.manos -= 1; } },
  vagabundo: { n: "Mochilero", r: 3, c: 8, d: "Si juegas una mano teniendo {d:$4} o menos, crea una {k:Operación}",
    antes: (S, j) => (S.p.dinero <= 4 && crearConsumible(S.p, "op") ? { aviso: "+1 Operación", j } : null) },
  superpos: { n: "Cerebro", r: 1, c: 4, d: "Crea una {k:Operación} si juegas una {k:Escalera} que tenga un {k:As}",
    antes: (S, j) => (S.contiene.has("esc") && S.jugadas.some((c) => c.r === 14) && crearConsumible(S.p, "op") ? { aviso: "+1 Operación", j } : null) },
  alucinacion: { n: "Hongo", r: 1, c: 4, d: "Cada vez que abres un sobre, 1 de 2 de crear una {k:Operación}", sobre: (p) => { if (suerte(p, 2)) crearConsumible(p, "op"); } },
  onix: { n: "Ónix", r: 2, c: 7, d: "Cada {k:♣} que puntúa da {m:+7 Mult}", ...siPalo("T", { m: 7 }) },
  flecha: { n: "Punta de flecha", r: 2, c: 7, d: "Cada {k:♠} que puntúa da {f:+50 Fichas}", ...siPalo("P", { f: 50 }) },
  sangre: { n: "Elixir", r: 2, c: 7, d: "Cada {k:♥} que puntúa tiene 1 de 2 de dar {x:×1,5 Mult}", cp: 1, carta: (S, j, c) => (esPalo(S, c, "C") && suerte(S.p, 2) ? { x: 1.5 } : null) },
  hucha: { n: "Montón de oro", r: 2, c: 5, d: "Duplica tu {k:interés}: ganas {d:$1} extra por cada {d:$5} que tengas", mod: (md) => { md.interesExtra = true; } },
  duox: { n: "Par de dados", r: 3, c: 8, d: "{x:×2 Mult} si juegas una {k:Pareja} (también vale dentro de una Doble pareja, Trío, Full o Póker)", ...siMano("par", { x: 2 }) },
  triox: { n: "Laurel", r: 3, c: 8, d: "{x:×3 Mult} si juegas un {k:Trío} (también vale dentro de un Full o un Póker)", ...siMano("trio", { x: 3 }) },
  familia: { n: "Casa", r: 3, c: 8, d: "{x:×4 Mult} si juegas un {k:Póker}", ...siMano("poker", { x: 4 }) },
  orden: { n: "Rey de ajedrez", r: 3, c: 8, d: "{x:×3 Mult} si juegas una {k:Escalera} (también vale la Escalera de color)", ...siMano("esc", { x: 3 }) },
  tribu: { n: "Tótem", r: 3, c: 8, d: "{x:×2 Mult} si juegas un {k:Color} (también vale la Escalera de color)", ...siMano("color", { x: 2 }) },
  teatro: { n: "Máscaras", r: 3, c: 6, d: "Cada {k:figura} que puntúa cuenta {k:dos veces}", cp: 1, repite: (S, j, c) => (esFigura(S, c) ? 1 : 0) },
  espejo: { n: "Espejo", r: 3, c: 10, d: "Copia lo que hace el comodín {k:a su derecha}", copia: "der", info: (j, p) => infoCopia(j, p) },
  lluvia: { n: "Bombilla", r: 3, c: 10, d: "Copia lo que hace el comodín {k:de más a la izquierda}", copia: "izq", info: (j, p) => infoCopia(j, p) },
};
const coma = (x) => String(+(+x).toFixed(2)).replace(".", ",");

/* ───────── consumibles ───────── */
const TEOREMAS = {
  alta: { n: "Euclides", g: "∠" }, par: { n: "Pitágoras", g: "a²" }, dpar: { n: "Tales", g: "∥" }, trio: { n: "Arquímedes", g: "π" },
  esc: { n: "Fibonacci", g: "φ" }, color: { n: "Euler", g: "e" }, full: { n: "Gauss", g: "Σ" }, poker: { n: "Riemann", g: "ζ" },
  escol: { n: "Noether", g: "∮" }, repoker: { n: "Ramanujan", g: "∞" }, fullcol: { n: "Hipatia", g: "⊙" }, repcol: { n: "Gödel", g: "⊢" },
};
// sel: [mín, máx] cartas de la mano que hay que elegir; w: peso en la tienda
const OPERACIONES = {
  suma: { n: "Suma", g: "+", d: "Sube {k:1} número a hasta {k:2} cartas (la K pasa a As y el As a 2)", sel: [1, 2], w: 1,
    fn: (p, cs) => cs.forEach((c) => { c.r = c.r === 14 ? 2 : c.r + 1; }) },
  resta: { n: "Resta", g: "−", d: "Baja {k:1} número a hasta {k:2} cartas (el 2 pasa a As)", sel: [1, 2], w: 1,
    fn: (p, cs) => cs.forEach((c) => { c.r = c.r === 2 ? 14 : c.r - 1; }) },
  division: { n: "División", g: "÷", d: "{k:Destruye} hasta 2 cartas: salen de tu baraja para siempre", sel: [1, 2], w: 1, fn: (p, cs) => cs.forEach((c) => quitarCarta(p, c)) },
  igualdad: { n: "Igualdad", g: "=", d: "Elige 2 cartas: la de la {k:izquierda} se convierte en una copia de la de la {k:derecha}", sel: [2, 2], w: 1,
    fn: (p, cs) => { cs[0].r = cs[1].r; cs[0].p = cs[1].p; cs[0].x = cs[1].x || 0; } },
  rot_P: { n: "Rotación", palo: "P", d: "Cambia hasta {k:3} cartas al palo {k:♠}", sel: [1, 3], w: 1, fn: (p, cs) => cs.forEach((c) => { c.p = "P"; }) },
  rot_C: { n: "Reflexión", palo: "C", d: "Cambia hasta {k:3} cartas al palo {k:♥}", sel: [1, 3], w: 1, fn: (p, cs) => cs.forEach((c) => { c.p = "C"; }) },
  rot_D: { n: "Traslación", palo: "D", d: "Cambia hasta {k:3} cartas al palo {k:♦}", sel: [1, 3], w: 1, fn: (p, cs) => cs.forEach((c) => { c.p = "D"; }) },
  rot_T: { n: "Homotecia", palo: "T", d: "Cambia hasta {k:3} cartas al palo {k:♣}", sel: [1, 3], w: 1, fn: (p, cs) => cs.forEach((c) => { c.p = "T"; }) },
  factorial: { n: "Factorial", g: "n!", d: "{k:Duplica} tu dinero (ganas {d:$20} como máximo)", w: 1, fn: (p) => { p.dinero += Math.max(0, Math.min(20, p.dinero)); } },
  media: { n: "Media", g: "x̄", d: "Ganas lo que valen al venderse tus comodines, sin perderlos (máximo {d:$50})", w: 1,
    fn: (p) => { p.dinero += Math.min(50, p.comodines.reduce((s, j) => s + venta(p, j), 0)); } },
  azar: { n: "Azar", g: "?", d: "1 de 3 de crear un comodín {k:poco común}. Necesitas un espacio libre", w: 0.8, puede: (p) => p.comodines.length < mods(p).ranuras,
    fn: (p) => { if (suerte(p, 3)) { crearComodin(p, 2); return "¡Salió!"; } return "Nada esta vez"; } },
  integral: { n: "Integral", g: "∫", d: "Crea un {k:comodín} al azar. Necesitas un espacio libre", w: 1, puede: (p) => p.comodines.length < mods(p).ranuras, fn: (p) => { crearComodin(p); } },
  potencia: { n: "Potencia", g: "xⁿ", d: "Crea {k:2 Teoremas} al azar (los que quepan)", w: 1, fn: (p) => { crearConsumible(p, "teo"); crearConsumible(p, "teo"); } },
  raiz: { n: "Raíz", g: "√", d: "Crea {k:2 Operaciones} al azar (las que quepan)", w: 1, fn: (p) => { crearConsumible(p, "op"); crearConsumible(p, "op"); } },
  limite: { n: "Límite", g: "lim", d: "Crea una copia de la última {k:Operación} o {k:Teorema} que usaste", w: 1,
    puede: (p) => p.ultimoCons && p.ultimoCons.id !== "limite", fn: (p) => { if (p.consumibles.length >= mods(p).consumibles) return "No te queda espacio"; p.consumibles.push({ uid: uid(p), ...p.ultimoCons }); } },
  cero: { n: "Cero", g: "0", d: "{k:Destruye} 5 cartas al azar de tu mano para siempre y ganas {d:$20}", w: 0.5, mano: true,
    fn: (p, cs, mano) => { barajar(p, mano.slice()).slice(0, 5).forEach((c) => quitarCarta(p, c)); p.dinero += 20; } },
  multi: { n: "Producto", g: "×", d: "Elige 1 carta: ganas una {k:copia} en tu baraja y en tu mano", sel: [1, 1], w: 0.6, fn: (p, cs) => { copiarCarta(p, cs[0], true); } },
};

/* ───────── jefes ───────── */
const JEFES = {
  j_muralla: { n: "La Muralla", d: "La meta es el {k:doble} de la de un examen normal", x: 4, desde: 2 },
  j_garfio: { n: "El Garfio", d: "Después de cada mano te quita {k:2 cartas} al azar de la mano", desde: 1 },
  j_palo: { n: "La Sombra", d: "Las {k:♠} no puntúan", palo: "P", desde: 1 },
  j_herida: { n: "La Herida", d: "Las {k:♥} no puntúan", palo: "C", desde: 1 },
  j_grieta: { n: "La Grieta", d: "Los {k:♦} no puntúan", palo: "D", desde: 1 },
  j_maleza: { n: "La Maleza", d: "Los {k:♣} no puntúan", palo: "T", desde: 1 },
  j_mascara: { n: "El Lobo", d: "Las {k:figuras} (J, Q, K) no puntúan", desde: 4 },
  j_quintuple: { n: "La Estrella", d: "Tienes que jugar {k:5 cartas}", desde: 1 },
  j_aguja: { n: "La Aguja", d: "Solo tienes {k:1 mano}, pero la meta es la mitad", x: 1, desde: 2 },
  j_sequia: { n: "La Sequía", d: "Empiezas {k:sin descartes}", desde: 2 },
  j_grillete: { n: "El Grillete", d: "{k:−1} carta en la mano", desde: 1 },
  j_ojo: { n: "El Ojo", d: "No puedes jugar {k:dos veces} el mismo tipo de mano en esta ronda", desde: 3 },
  j_boca: { n: "La Boca", d: "Solo puedes jugar {k:un tipo de mano}: el de tu primera jugada", desde: 2 },
  j_brazo: { n: "El Brazo", d: "Cada mano que juegas {k:baja un nivel} (si está por encima del 1)", desde: 2 },
  j_pedernal: { n: "El Pedernal", d: "Las fichas y el Mult de la mano {k:empiezan a la mitad}", desde: 2 },
  j_diente: { n: "El Diente", d: "Pierdes {d:$1} por cada carta que juegues", desde: 3 },
  j_columna: { n: "La Columna", d: "No puntúan las cartas que ya jugaste {k:antes en este ante}", desde: 1 },
  j_buey: { n: "El Buey", d: "Si juegas tu {k:tipo de mano más jugado}, pierdes todo tu dinero", desde: 6 },
  j_serpiente: { n: "La Serpiente", d: "Después de jugar o descartar solo robas {k:3} cartas", desde: 5 },
  j_niebla: { n: "La Niebla", d: "1 de cada 7 cartas sale {k:boca abajo}", desde: 2 },
  j_velo: { n: "El Velo", d: "Las {k:figuras} (J, Q, K) salen boca abajo", desde: 2 },
};
const FINALES = {
  j_infinito: { n: "El Infinito", d: "La meta es el {k:triple} de la de un examen normal", x: 6, final: true },
  j_paradoja: { n: "La Paradoja", d: "En cada mano, un comodín al azar {k:deja de funcionar}", final: true },
  j_campana: { n: "La Campana", d: "Siempre hay una carta marcada que {k:tienes que jugar}", final: true },
};
const jefeDe = (id) => JEFES[id] || FINALES[id];

/* ───────── mejoras (una por ante en la tienda) ───────── */
const MEJORAS = {
  m_ranura: { n: "Bolsillo", d: "{k:+1} espacio para Operaciones y Teoremas", mod: (md) => { md.consumibles += 1; } },
  m_escaparate: { n: "Vitrina", d: "La tienda ofrece {k:1 carta más}" },
  m_rebaja: { n: "Rebaja", d: "Todo en la tienda cuesta {k:25 %} menos" },
  m_reciclaje: { n: "Reciclaje", d: "Renovar la tienda cuesta {d:$2} menos" },
  m_telescopio: { n: "Globo", d: "Aparecen el {k:doble} de Teoremas en la tienda" },
  m_tarot: { n: "Biblioteca", d: "Aparecen el {k:doble} de Operaciones en la tienda" },
  m_mano: { n: "Imán", d: "{k:+1} mano por ronda", mod: (md) => { md.manos += 1; } },
  m_desperdicio: { n: "Papelera", d: "{k:+1} descarte por ronda", mod: (md) => { md.desc += 1; } },
  m_semilla: { n: "Semillas", d: "Tu interés puede llegar a {d:$10} por ronda (con {d:$50} guardados)", mod: (md) => { md.topeInteres = 10; } },
  m_pincel: { n: "Pincel grueso", d: "{k:+1} carta en la mano", desde: 3, mod: (md) => { md.mano += 1; } },
  m_antimateria: { n: "Portal", d: "{k:+1} espacio de comodín", desde: 4, mod: (md) => { md.ranuras += 1; } },
};

/* ───────── sobres ───────── */
const SOBRES = {
  s_com: { n: "Cofre de comodines", tipo: "com", opciones: 2, grande: 4 },
  s_op: { n: "Pergamino de operaciones", tipo: "op", opciones: 3, grande: 5 },
  s_teo: { n: "Libro de teoremas", tipo: "teo", opciones: 3, grande: 5 },
};

/* ───────── handicaps (se acumulan) y retos ───────── */
const POZOS = [
  { n: "Tiza blanca", d: "Las reglas de siempre." },
  { n: "Tiza roja", d: "El ejercicio no da dinero." },
  { n: "Tiza verde", d: "Las metas crecen más rápido." },
  { n: "Tiza negra", d: "Algunos comodines de la tienda son {k:eternos}: no se pueden vender ni destruir." },
  { n: "Tiza azul", d: "{k:−1} descarte por ronda." },
  { n: "Tiza morada", d: "Las metas crecen todavía más rápido." },
  { n: "Tiza naranja", d: "Algunos comodines de la tienda son {k:perecederos}: dejan de funcionar tras 5 rondas." },
  { n: "Tiza dorada", d: "Algunos comodines de la tienda son {k:de alquiler}: cuestan {d:$1}, pero te cobran {d:$3} por ronda." },
];
const METAS = [
  [300, 800, 2000, 5000, 11000, 20000, 35000, 50000],
  [300, 900, 2600, 8000, 20000, 36000, 60000, 100000],
  [300, 1000, 3200, 9000, 25000, 60000, 110000, 200000],
];
const RETOS = [
  { id: "pares", n: "Solo pares", d: "La baraja solo tiene 2, 4, 6, 8 y 10, dos de cada uno por palo. Empiezas con la Balanza, eterna.",
    rangos: [2, 4, 6, 8, 10], copias: 2, comodines: [["par", true]] },
  { id: "numeros", n: "Teoría de números", d: "Sin figuras ni ases: solo del 2 al 10. Empiezas con la Caracola y la Criba.",
    rangos: [2, 3, 4, 5, 6, 7, 8, 9, 10], comodines: [["caracola"], ["criba"]] },
  { id: "sequia", n: "Sequía", d: "Nunca tienes descartes, pero juegas 5 manos por ronda. Empiezas con el Alpinista, eterno.",
    base: { desc: 0, manos: 5 }, sinDescartes: true, comodines: [["cumbre", true]] },
  { id: "inflacion", n: "Inflación", d: "Cada compra sube todos los precios $1 para el resto de la partida. Empiezas con $10.", inflacion: true, dinero: 10 },
  { id: "monocromo", n: "Monocromo", d: "Solo picas y corazones, dos de cada carta. Empiezas con la Pala.", palos: ["P", "C"], copias: 2, comodines: [["pala"]] },
  { id: "jefes", n: "Todo exámenes", d: "Cada ronda es un examen. Cada uno aprobado paga $5.", todoJefes: true },
  { id: "manochica", n: "Mano chica", d: "Solo 5 cartas en la mano, pero 5 manos por ronda. Empiezas con la Media luna.", base: { mano: 5, manos: 5 }, comodines: [["medio"]] },
  { id: "austeridad", n: "Austeridad", d: "Sin intereses y solo 3 ranuras de comodín. Empiezas con el Doblón y el Huevo.", sinInteres: true, ranuras: 3, comodines: [["pirata"], ["huevo"]] },
];

/* ───────── utilidades de la partida ───────── */
const uid = (p) => ++p.sig;
const tiene = (p, id) => p.comodines.some((j) => j.id === id && !apagado(p, j));
const apagado = (p, j) => j.perecido || (p.ronda && p.ronda.apagado === j.uid);
const carta = (p, id) => p.baraja.find((c) => c.id === id) || (p.temp || []).find((c) => c.id === id);
const precioBase = (item) => (item.tipo === "com" ? COMODINES[item.id].c : item.tipo === "sobre" ? (item.grande ? 6 : 4) : item.tipo === "mejora" ? 10 : 3);
function precio(p, item) {
  if (item.renta) return 1;
  let c = precioBase(item);
  if (p.mejoras.includes("m_rebaja")) c = Math.floor(c * 0.75 + 0.5);
  return Math.max(1, c + (p.inflacion || 0));
}
function venta(p, j) {
  if (j.renta) return 1;
  const base = j.tipo === "op" || j.tipo === "teo" ? 3 : COMODINES[j.id].c;
  return Math.max(1, Math.floor(base / 2)) + ((j.st && j.st.v) || 0);
}

/* reglas vigentes: base + reto + handicap + mejoras + comodines */
function mods(p) {
  const md = { manos: 4, desc: 3, mano: 8, ranuras: 5, consumibles: 2, topeInteres: 5, deuda: 0 };
  const reto = p.reto && RETOS.find((r) => r.id === p.reto);
  if (reto) { Object.assign(md, reto.base || {}); if (reto.ranuras) md.ranuras = reto.ranuras; if (reto.sinInteres) md.sinInteres = true; if (reto.sinDescartes) md.sinDescartes = true; }
  if (p.pozo >= 5) md.desc -= 1;
  p.mejoras.forEach((m) => MEJORAS[m].mod && MEJORAS[m].mod(md));
  p.comodines.forEach((j) => { if (!j.perecido && COMODINES[j.id].mod) COMODINES[j.id].mod(md); });
  if (md.sinDescartes) md.desc = 0;
  md.desc = Math.max(0, md.desc); md.manos = Math.max(1, md.manos);
  return md;
}

function metaDe(p, ante, ciega) {
  const tabla = METAS[p.pozo >= 6 ? 2 : p.pozo >= 3 ? 1 : 0];
  let base;
  if (ante < 1) base = 100;
  else if (ante <= 8) base = tabla[ante - 1];
  else {
    // sin fin: crece más que exponencial (la misma curva del género)
    const a = tabla[7], c = ante - 8, d = 1 + 0.2 * c;
    base = Math.floor(a * Math.pow(1.6 + Math.pow(0.75 * c, d), c));
    const q = Math.pow(10, Math.floor(Math.log10(base) - 1));
    base -= base % q;
  }
  const jefe = ciega === 2 || (p.todoJefes && p.jefes) ? jefeDe(p.jefes[ciega] || p.jefe) : null;
  let x = [1, 1.5, 2][ciega];
  if (jefe && jefe.x !== undefined) x = ciega === 2 ? jefe.x : x * jefe.x / 2;
  return Math.floor(base * x);
}
const premioDe = (p, ciega) => (p.todoJefes ? 5 : ciega === 0 ? (p.pozo >= 2 ? 0 : 3) : ciega === 1 ? 4 : p.ante % 8 === 0 ? 8 : 5);
const jefeActivo = (p) => (p.estado === "ronda" && (p.ciega === 2 || p.todoJefes) ? jefeDe(p.jefes[p.ciega]) : null);
const idJefeActivo = (p) => (jefeActivo(p) ? p.jefes[p.ciega] : null);

function elegirJefe(p) {
  const final = p.ante % 8 === 0;
  const pool = final ? Object.keys(FINALES) : Object.keys(JEFES).filter((k) => JEFES[k].desde <= p.ante);
  let libres = pool.filter((k) => !p.jefesVistos.includes(k));
  if (!libres.length) { p.jefesVistos = p.jefesVistos.filter((k) => !pool.includes(k)); libres = pool; }
  const k = elegir(p, libres);
  p.jefesVistos.push(k);
  return k;
}
function prepararAnte(p) {
  if (p.todoJefes) { p.jefes = [elegirJefe(p), elegirJefe(p), elegirJefe(p)]; }
  else p.jefes = [null, null, elegirJefe(p)];
  p.jefe = p.jefes[2];
  p.anteJugadas = [];
  const libres = Object.keys(MEJORAS).filter((m) => !p.mejoras.includes(m) && (MEJORAS[m].desde || 1) <= p.ante);
  p.mejoraAnte = libres.length ? elegir(p, libres) : null;
}

/* ───────── creación ───────── */
function nueva({ pozo = 1, reto = null, semilla } = {}) {
  const sem = semilla != null ? semilla : Math.floor(Math.random() * 2 ** 31);
  const r = reto ? RETOS.find((x) => x.id === reto) : null;
  const p = {
    v: 1, semilla: sem, rng: sem, sig: 0, pozo: reto ? 1 : pozo, reto: r ? r.id : null,
    ante: 1, ciega: 0, dinero: r && r.dinero ? r.dinero : 4, estado: "ciegas",
    baraja: [], comodines: [], consumibles: [], mejoras: [], jefesVistos: [], niveles: {},
    todoJefes: !!(r && r.todoJefes), inflacion: 0, inflacionReto: !!(r && r.inflacion),
    stats: { manos: 0, mejor: 0, mejorTipo: null, rondas: 0, compras: 0 }, primeraTienda: true,
  };
  ORDEN.forEach((t) => { p.niveles[t] = { n: 1, veces: 0 }; });
  const rangos = r && r.rangos ? r.rangos : [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
  const palos = r && r.palos ? r.palos : PALOS;
  for (let k = 0; k < ((r && r.copias) || 1); k++) palos.forEach((pa) => rangos.forEach((ra) => p.baraja.push({ id: uid(p), r: ra, p: pa, x: 0 })));
  if (r && r.comodines) r.comodines.forEach(([id, eterno]) => p.comodines.push(nuevoComodin(p, id, { eterno: !!eterno })));
  prepararAnte(p);
  return p;
}
function nuevoComodin(p, id, extra = {}) {
  const d = COMODINES[id];
  return Object.assign({ uid: uid(p), id, tipo: "com", st: JSON.parse(JSON.stringify(d.st || {})) }, extra);
}
// un comodín al azar por rareza (70/25/5), sin repetir los que ya tienes
function sortearComodin(p, rareza) {
  const r = rareza || ponderado(p, [[1, 70], [2, 25], [3, 5]]);
  const tengo = new Set(p.comodines.map((j) => j.id));
  let pool = Object.keys(COMODINES).filter((k) => COMODINES[k].r === r && !tengo.has(k)
    && (k !== "cavendish" || p.platanoPodrido) && (k !== "platano" || !p.platanoPodrido));
  if (!pool.length) pool = Object.keys(COMODINES).filter((k) => COMODINES[k].r === r);
  return elegir(p, pool);
}
function crearComodin(p, rareza) {
  if (p.comodines.length >= mods(p).ranuras) return null;
  const j = nuevoComodin(p, sortearComodin(p, rareza));
  p.comodines.push(j);
  return j;
}
function sortearConsumible(p, tipo) {
  if (tipo === "teo") {
    const pool = ORDEN.filter((t) => !MANOS[t].secreta || p.niveles[t].veces > 0);
    return elegir(p, pool);
  }
  return ponderado(p, Object.keys(OPERACIONES).map((k) => [k, OPERACIONES[k].w]));
}
function crearConsumible(p, tipo) {
  if (p.consumibles.length >= mods(p).consumibles) return null;
  const c = { uid: uid(p), tipo, id: sortearConsumible(p, tipo) };
  p.consumibles.push(c);
  return c;
}
function copiarCarta(p, c, aMano) {
  const n = { id: uid(p), r: c.r, p: c.p, x: c.x || 0 };
  p.baraja.push(n);
  if (aMano && p.ronda) p.ronda.mano.push(n.id);
  else if (aMano && p.sobre && p.sobre.mano) { p.sobre.mano.push(n.id); }
  p.comodines.forEach((j) => !apagado(p, j) && COMODINES[j.id].agregada && COMODINES[j.id].agregada(p, j));
  return n;
}
function quitarCarta(p, c) {
  p.baraja = p.baraja.filter((x) => x.id !== c.id);
  const r = p.ronda;
  if (r) ["mano", "mazo", "descartadas", "ocultas"].forEach((k) => { r[k] = r[k].filter((id) => id !== c.id); });
  if (r && r.forzada === c.id) r.forzada = null;
  if (p.sobre && p.sobre.mano) p.sobre.mano = p.sobre.mano.filter((id) => id !== c.id);
}
function destruir(p, j, motivo) {
  if (j.eterno) return null;
  p.comodines = p.comodines.filter((o) => o !== j);
  (p.avisos = p.avisos || []).push({ t: "destruido", id: j.id, motivo });
  return { aviso: motivo, j, destruido: true };
}
function subirNivel(p, tipo, n) { p.niveles[tipo].n = Math.max(1, p.niveles[tipo].n + n); }

/* ───────── la ronda ───────── */
function elegirCiega(p) {
  if (p.estado !== "ciegas") return;
  const md = mods(p);
  p.estado = "ronda";
  const jid = p.jefes[p.ciega];
  const activo = p.ciega === 2 || p.todoJefes ? jid : null;
  const r = p.ronda = {
    meta: metaDe(p, p.ante, p.ciega), puntos: 0, manos: md.manos, desc: md.desc, tam: md.mano,
    mazo: barajar(p, p.baraja.map((c) => c.id)), mano: [], descartadas: [], desc_: 0, jugadasN: 0, descN: 0,
    tipos: {}, ocultas: [], apagado: null, forzada: null, tipoUnico: null, ultima: null,
  };
  r.desc_ = 0;
  if (activo === "j_aguja") r.manos = 1;
  if (activo === "j_sequia") r.desc = 0;
  if (activo === "j_grillete") r.tam = Math.max(1, r.tam - 1);
  r.descartadas = [];
  robar(p);
  if (activo === "j_paradoja") nuevoApagado(p);
}
function nuevoApagado(p) {
  const r = p.ronda;
  r.apagado = p.comodines.length ? elegir(p, p.comodines).uid : null;
}
function robar(p, cuantas) {
  const r = p.ronda, jid = idJefeActivo(p);
  const n = cuantas != null ? cuantas : Math.max(0, r.tam - r.mano.length);
  for (let i = 0; i < n && r.mazo.length; i++) {
    const id = r.mazo.pop();
    r.mano.push(id);
    const c = carta(p, id);
    if ((jid === "j_niebla" && azar(p) < 1 / 7) || (jid === "j_velo" && c.r >= 11 && c.r <= 13)) r.ocultas.push(id);
  }
  if (jid === "j_campana" && r.mano.length) r.forzada = elegir(p, r.mano);
}
const robarTras = (p) => (idJefeActivo(p) === "j_serpiente" ? robar(p, 3) : robar(p));

/* ordenar la mano: por rango (de mayor a menor) o por palo */
function ordenar(p, modo, ids) {
  const lista = ids || (p.ronda ? p.ronda.mano : p.sobre.mano);
  const orden = { P: 0, C: 1, T: 2, D: 3 };
  lista.sort((a, b) => {
    const x = carta(p, a), y = carta(p, b);
    return modo === "palo" ? orden[x.p] - orden[y.p] || y.r - x.r : y.r - x.r || orden[x.p] - orden[y.p];
  });
  p.ordenMano = modo;
}

/* qué pasaría con estas cartas (para la vista previa): mano, nivel, base y si se permite */
function previa(p, ids) {
  if (!ids.length) return null;
  const md = mods(p);
  const cs = ids.map((id) => carta(p, id));
  const e = evaluar(cs, md);
  const b = baseDe(p, e.tipo);
  return { tipo: e.tipo, nombre: MANOS[e.tipo].n, nivel: p.niveles[e.tipo].n, f: b.f, m: b.m, puntuan: e.puntuan.map((c) => c.id), prohibida: prohibida(p, e.tipo, cs) };
}
function prohibida(p, tipo, cs) {
  const r = p.ronda, jid = idJefeActivo(p);
  if (jid === "j_quintuple" && cs.length < Math.min(5, new Set([...r.mano, ...cs.map((c) => c.id)]).size)) return "Tienes que jugar 5 cartas";
  if (jid === "j_ojo" && r.tipos[tipo]) return "Ya jugaste esa mano";
  if (jid === "j_boca" && r.tipoUnico && r.tipoUnico !== tipo) return "Solo vale " + MANOS[r.tipoUnico].n;
  return null;
}
// carta anulada por el jefe (no puntúa ni activa nada, aunque sí forma la mano)
function anulada(p, c) {
  const jid = idJefeActivo(p);
  if (!jid) return false;
  const j = jefeDe(jid);
  if (j.palo) return c.p === j.palo;
  if (jid === "j_mascara") return c.r >= 11 && c.r <= 13;
  if (jid === "j_columna") return p.anteJugadas.includes(c.id);
  return false;
}

// a quién copia un Espejo o una Bombilla (sigue la cadena espejo → bombilla → … sin bucles)
function copiado(p, j) {
  let k = COMODINES[j.id].copia === "der" ? p.comodines.indexOf(j) + 1 : 0, vistos = 0;
  let o = p.comodines[k];
  while (o && COMODINES[o.id].copia && vistos++ < 6) { k = COMODINES[o.id].copia === "der" ? k + 1 : 0; o = p.comodines[k]; }
  return o && o !== j ? o : null;
}
function infoCopia(j, p) {
  if (!p.comodines.includes(j)) return null;   // en la tienda o en un sobre todavía no copia a nadie
  const o = copiado(p, j);
  if (!o) return "Ahora no copia nada";
  return COMODINES[o.id].cp ? `Ahora copia: {k:${COMODINES[o.id].n}}` : `{k:${COMODINES[o.id].n}} no se puede copiar`;
}
/* los comodines que actúan, en orden, resolviendo copias (el Espejo copia al de su derecha; la Bombilla, al primero) */
function actores(p, gancho) {
  const out = [];
  p.comodines.forEach((j, i) => {
    if (apagado(p, j)) return;
    const d = COMODINES[j.id];
    if (d.copia) {
      const o = copiado(p, j);
      if (o && !apagado(p, o) && COMODINES[o.id].cp && COMODINES[o.id][gancho]) out.push({ j, def: COMODINES[o.id], estado: o });
    } else if (d[gancho]) out.push({ j, def: d, estado: j });
  });
  return out;
}

function etiqueta(e) {
  if (e.x) return "×" + coma(e.x) + " Mult";
  if (e.m) return (e.m > 0 ? "+" : "") + e.m + " Mult";
  if (e.f) return "+" + e.f;
  if (e.d) return "+$" + e.d;
  return "";
}

/* juega las cartas elegidas. Devuelve los eventos para que la interfaz los anime en orden. */
function jugar(p, ids) {
  const r = p.ronda;
  if (p.estado !== "ronda" || !ids.length || ids.length > 5 || r.manos < 1) return null;
  if (r.forzada && r.mano.includes(r.forzada) && !ids.includes(r.forzada)) return null;
  const md = mods(p);
  // en el orden de la mano (izquierda a derecha)
  ids = r.mano.filter((id) => ids.includes(id));
  const jug = ids.map((id) => carta(p, id));
  r.mano = r.mano.filter((id) => !ids.includes(id));
  r.ocultas = r.ocultas.filter((id) => !ids.includes(id));
  const e = evaluar(jug, md);
  const tipo = e.tipo, jid = idJefeActivo(p);
  const S = { p, r, md, tipo, contiene: e.contiene, jugadas: jug, puntuan: e.puntuan, enMano: r.mano.map((id) => carta(p, id)),
    ultima: r.manos === 1, F: 0, M: 0, ev: [] };
  const push = (o) => S.ev.push(Object.assign(o, { F: S.F, M: S.M, dinero: p.dinero }));
  const aplicar = (base, ef) => {
    if (!ef) return;
    if (ef.aviso !== undefined && !ef.f && !ef.m && !ef.x && !ef.d) {
      push(Object.assign(base, { txt: ef.aviso }, ef.carta ? { carta: ef.carta.id } : {}, ef.j ? { com: ef.j.uid } : {}, ef.destruido ? { destruido: true } : {}, ef.nueva ? { nueva: ef.nueva } : {}));
      return;
    }
    if (ef.f) S.F += ef.f;
    if (ef.m) S.M += ef.m;
    if (ef.x) S.M = S.M * ef.x;
    if (ef.d) p.dinero += ef.d;
    push(Object.assign(base, { f: ef.f, m: ef.m, x: ef.x, d: ef.d, txt: etiqueta(ef) }));
  };
  const prohib = prohibida(p, tipo, jug);
  r.manos -= 1;
  S.ultima = r.manos === 0;
  if (jid === "j_boca" && !r.tipoUnico) r.tipoUnico = tipo;
  if (jid === "j_diente") { p.dinero -= jug.length; push({ t: "jefe", txt: "−$" + jug.length }); }
  if (jid === "j_buey") {
    const max = Math.max(...ORDEN.map((t) => p.niveles[t].veces));
    if (max > 0 && p.niveles[tipo].veces === max) { p.dinero = 0; push({ t: "jefe", txt: "¡$0!" }); }
  }
  p.niveles[tipo].veces += 1;
  p.stats.manos += 1;
  // antes de puntuar: lo que crece o se crea
  actores(p, "antes").filter((a) => a.estado === a.j).forEach(({ j, def, estado }) => aplicar({ t: "com", com: j.uid }, def.antes(S, estado)));
  if (jid === "j_brazo" && p.niveles[tipo].n > 1) { subirNivel(p, tipo, -1); push({ t: "jefe", txt: "−1 nivel" }); }
  const b = baseDe(p, tipo);
  S.F = b.f; S.M = b.m;
  if (jid === "j_pedernal") { S.F = Math.max(0, Math.round(S.F / 2)); S.M = Math.max(1, Math.round(S.M / 2)); }
  push({ t: "base", tipo, nivel: p.niveles[tipo].n, puntuan: e.puntuan.map((c) => c.id) });
  let total = 0;
  if (prohib) {
    push({ t: "nula", txt: prohib });
  } else {
    // 1. cada carta que puntúa, de izquierda a derecha (con sus repeticiones)
    e.puntuan.forEach((c) => {
      if (anulada(p, c)) { push({ t: "carta", carta: c.id, txt: "Anulada", nula: true }); return; }
      const veces = 1 + actores(p, "repite").reduce((s, { def, estado }) => s + (def.repite(S, estado, c) || 0), 0);
      for (let k = 0; k < veces; k++) {
        if (k > 0) push({ t: "carta", carta: c.id, txt: "¡Otra vez!", otra: true });
        aplicar({ t: "carta", carta: c.id }, { f: fichasDe(c.r) + (c.x || 0) });
        actores(p, "carta").forEach(({ j, def, estado }) => aplicar({ t: "carta", carta: c.id, com: j.uid }, def.carta(S, estado, c)));
      }
    });
    // 2. lo que se queda en la mano
    S.enMano.forEach((c) => {
      if (anulada(p, c)) return;
      actores(p, "mano").forEach(({ j, def, estado }) => aplicar({ t: "mano", carta: c.id, com: j.uid }, def.mano(S, estado, c)));
    });
    // 3. los comodines, de izquierda a derecha
    actores(p, "final").forEach(({ j, def, estado }) => aplicar({ t: "com", com: j.uid }, def.final(S, estado)));
    total = Math.floor(S.F * S.M);
  }
  r.puntos += total;
  r.tipos[tipo] = (r.tipos[tipo] || 0) + 1;
  r.jugadasN += 1;
  if (total > p.stats.mejor) { p.stats.mejor = total; p.stats.mejorTipo = tipo; }
  // después: lo que se gasta
  actores(p, "despues").filter((a) => a.estado === a.j).forEach(({ j, def, estado }) => aplicar({ t: "com", com: j.uid }, def.despues(S, estado)));
  p.anteJugadas.push(...ids);
  r.descartadas.push(...ids);
  const res = { ev: S.ev, total, tipo, jugadas: ids, F: S.F, M: S.M };
  if (r.puntos >= r.meta) ganarRonda(p, res);
  else if (r.manos === 0) { p.estado = "fin"; p.fin = { gano: false, ante: p.ante, ciega: p.ciega, puntos: r.puntos, meta: r.meta }; res.fin = "perdio"; }
  else {
    if (jid === "j_garfio" && r.mano.length) {
      const fuera = barajar(p, r.mano.slice()).slice(0, 2);
      r.mano = r.mano.filter((id) => !fuera.includes(id));
      r.descartadas.push(...fuera);
      res.garfio = fuera;
    }
    robarTras(p);
    if (jid === "j_paradoja") nuevoApagado(p);
    if (!r.mano.length) { p.estado = "fin"; p.fin = { gano: false, ante: p.ante, ciega: p.ciega, puntos: r.puntos, meta: r.meta }; res.fin = "perdio"; }
  }
  return res;
}

function descartar(p, ids) {
  const r = p.ronda;
  if (p.estado !== "ronda" || !ids.length || ids.length > 5 || r.desc < 1) return null;
  if (r.forzada && ids.includes(r.forzada)) return null;
  ids = r.mano.filter((id) => ids.includes(id));
  const cs = ids.map((id) => carta(p, id));
  r.mano = r.mano.filter((id) => !ids.includes(id));
  r.ocultas = r.ocultas.filter((id) => !ids.includes(id));
  r.desc -= 1;
  const primero = r.descN === 0;
  r.descN += 1;
  const efectos = [];
  p.comodines.slice().forEach((j) => {
    if (apagado(p, j)) return;
    const d = COMODINES[j.id];
    if (d.descarte) { const x = d.descarte(p, j, cs, primero); if (x) efectos.push(Object.assign({ com: j.uid }, x)); }
  });
  r.descartadas.push(...ids);
  robarTras(p);
  return { descartadas: ids, efectos };
}

function ganarRonda(p, res) {
  const r = p.ronda, md = mods(p);
  res.gano = true;
  p.stats.rondas += 1;
  const lineas = [];
  const premio = premioDe(p, p.ciega);
  lineas.push({ k: "ciega", txt: p.ciega === 2 || p.todoJefes ? "Examen aprobado" : p.ciega === 1 ? "Problema resuelto" : "Ejercicio resuelto", d: premio });
  if (r.manos) lineas.push({ k: "manos", txt: `${r.manos} ${r.manos === 1 ? "mano sobrante" : "manos sobrantes"}`, d: r.manos });
  // al final de la ronda: comodines que pagan, se gastan o crecen
  p.comodines.slice().forEach((j) => {
    if (apagado(p, j)) return;
    const d = COMODINES[j.id];
    if (d.ronda) { const v = d.ronda(p, j); if (typeof v === "number" && v > 0) lineas.push({ k: "com", com: j.id, txt: d.n, d: v }); }
  });
  if (p.ciega === 2 || p.todoJefes) p.comodines.forEach((j) => { if (!apagado(p, j) && COMODINES[j.id].jefe) COMODINES[j.id].jefe(p, j); });
  // perecederos y alquileres
  p.comodines.forEach((j) => {
    if (j.perece != null && !j.perecido) { j.perece -= 1; if (j.perece <= 0) j.perecido = true; }
    if (j.renta) lineas.push({ k: "renta", com: j.id, txt: `Alquiler: ${COMODINES[j.id].n}`, d: -3 });
  });
  if (!md.sinInteres) {
    const base = Math.min(Math.floor(Math.max(0, p.dinero) / 5), md.topeInteres);
    if (base) lineas.push({ k: "interes", txt: `Interés (tienes $${Math.max(0, p.dinero)})`, d: base });
    if (md.interesExtra && base) lineas.push({ k: "interes", txt: "Montón de oro", d: base });
  }
  p.cobro = { lineas, total: lineas.reduce((s, l) => s + l.d, 0), puntos: r.puntos, meta: r.meta };
  p.estado = "cobro";
  res.fin = "gano";
}

function cobrar(p) {
  if (p.estado !== "cobro") return;
  p.dinero += p.cobro.total;
  const finalVencido = p.ciega === 2 && p.ante === 8 && !p.sinFin;
  p.ronda = null;
  p.cobro = null;
  if (finalVencido) { p.estado = "victoria"; p.fin = { gano: true, ante: p.ante }; return; }
  abrirTienda(p);
}

/* ───────── tienda ───────── */
function itemTienda(p) {
  const pe = (m) => (p.mejoras.includes(m) ? 2 : 1);
  const tipo = ponderado(p, [["com", 20], ["op", 4 * pe("m_tarot")], ["teo", 4 * pe("m_telescopio")]]);
  if (tipo === "com") {
    const it = { tipo, id: sortearComodin(p) };
    // handicaps: eterno (negra), perecedero (naranja), alquiler (dorada)
    if (p.pozo >= 4 && !COMODINES[it.id].sinEterno && azar(p) < 0.3) it.eterno = true;
    else if (p.pozo >= 7 && azar(p) < 0.3) it.perece = 5;
    if (p.pozo >= 8 && azar(p) < 0.3) it.renta = true;
    return it;
  }
  return { tipo, id: sortearConsumible(p, tipo) };
}
function sobreTienda(p, forzar) {
  const id = forzar || ponderado(p, [["s_op", 4], ["s_teo", 4], ["s_com", 1.2]]);
  return { tipo: "sobre", id, grande: !forzar && azar(p) < 0.25 };
}
function abrirTienda(p) {
  p.estado = "tienda";
  const n = 2 + (p.mejoras.includes("m_escaparate") ? 1 : 0);
  p.tienda = {
    cartas: Array.from({ length: n }, () => itemTienda(p)),
    sobres: [sobreTienda(p, p.primeraTienda ? "s_com" : null), sobreTienda(p)],
    renovar: 5 - (p.mejoras.includes("m_reciclaje") ? 2 : 0),
  };
  p.primeraTienda = false;
}
function renovar(p) {
  const t = p.tienda;
  if (p.estado !== "tienda" || p.dinero - t.renovar < -mods(p).deuda) return false;
  p.dinero -= t.renovar;
  t.renovar += 1;
  const n = 2 + (p.mejoras.includes("m_escaparate") ? 1 : 0);
  t.cartas = Array.from({ length: n }, () => itemTienda(p));
  return true;
}
const alcanza = (p, c) => p.dinero - c >= -mods(p).deuda;
// compra: donde = "cartas" | "sobres" | "mejora"
function comprar(p, donde, i) {
  if (p.estado !== "tienda") return { error: "La tienda está cerrada" };
  const t = p.tienda, md = mods(p);
  const item = donde === "mejora" ? { tipo: "mejora", id: p.mejoraAnte } : t[donde][i];
  if (!item || item.vendido) return { error: "Ya no está" };
  const c = precio(p, item);
  if (!alcanza(p, c)) return { error: "No te alcanza" };
  if (item.tipo === "com" && p.comodines.length >= md.ranuras) return { error: "No te quedan ranuras de comodín" };
  if ((item.tipo === "op" || item.tipo === "teo") && p.consumibles.length >= md.consumibles) return { error: "No te quedan ranuras de consumibles" };
  p.dinero -= c;
  p.stats.compras += 1;
  if (p.inflacionReto) p.inflacion += 1;
  let nuevo;
  if (item.tipo === "com") { nuevo = nuevoComodin(p, item.id, { eterno: item.eterno, perece: item.perece, renta: item.renta }); p.comodines.push(nuevo); }
  else if (item.tipo === "op" || item.tipo === "teo") { nuevo = { uid: uid(p), tipo: item.tipo, id: item.id }; p.consumibles.push(nuevo); }
  else if (item.tipo === "mejora") { p.mejoras.push(item.id); p.mejoraAnte = null; return { ok: true, mejora: item.id }; }
  else if (item.tipo === "sobre") { item.vendido = true; abrirSobre(p, item); return { ok: true, sobre: true }; }
  item.vendido = true;
  return { ok: true, nuevo };
}
function abrirSobre(p, item) {
  const s = SOBRES[item.id];
  const n = item.grande ? s.grande : s.opciones;
  const opciones = [];
  const vistos = new Set();
  for (let k = 0; k < n; k++) {
    let o, intentos = 0;
    do {
      o = s.tipo === "com" ? { tipo: "com", id: sortearComodin(p) } : { tipo: s.tipo, id: sortearConsumible(p, s.tipo) };
    } while (vistos.has(o.id) && intentos++ < 12);
    vistos.add(o.id);
    opciones.push(o);
  }
  p.sobre = { id: item.id, tipo: s.tipo, grande: !!item.grande, opciones, elegir: 1 };
  // las operaciones se usan sobre cartas: se reparte una mano de la baraja para eso
  if (s.tipo === "op") {
    const md = mods(p);
    p.sobre.mano = barajar(p, p.baraja.map((c) => c.id)).slice(0, md.mano);
    ordenar(p, p.ordenMano || "rango", p.sobre.mano);
  }
  p.estado = "sobre";
  p.comodines.forEach((j) => { if (!apagado(p, j) && COMODINES[j.id].sobre) COMODINES[j.id].sobre(p, j); });
}
// elegir una opción del sobre; sel = cartas para las operaciones que las piden
function elegirSobre(p, i, sel = []) {
  const s = p.sobre;
  if (p.estado !== "sobre" || !s || !s.opciones[i] || s.opciones[i].usado) return { error: "Ya no está" };
  const o = s.opciones[i];
  if (o.tipo === "com") {
    if (p.comodines.length >= mods(p).ranuras) return { error: "No te quedan ranuras de comodín" };
    const j = nuevoComodin(p, o.id);
    p.comodines.push(j);
    o.usado = true;
  } else {
    const r = aplicarConsumible(p, { tipo: o.tipo, id: o.id }, sel, s.mano || []);
    if (r.error) return r;
    o.usado = true;
    s.ultimo = r;
  }
  s.elegir -= 1;
  if (s.elegir <= 0) cerrarSobre(p);
  return { ok: true };
}
function cerrarSobre(p) { p.sobre = null; p.estado = "tienda"; }

function vender(p, juid) {
  const j = p.comodines.find((x) => x.uid === juid) || p.consumibles.find((x) => x.uid === juid);
  if (!j) return { error: "No está" };
  if (j.eterno) return { error: "Es eterno: no se puede vender" };
  const v = venta(p, j);
  p.dinero += v;
  if (j.tipo === "com") p.comodines = p.comodines.filter((x) => x !== j);
  else p.consumibles = p.consumibles.filter((x) => x !== j);
  p.comodines.forEach((o) => { if (!apagado(p, o) && COMODINES[o.id].vendido) COMODINES[o.id].vendido(p, o, j); });
  if (p.ronda && p.ronda.apagado === juid) p.ronda.apagado = null;
  return { ok: true, dinero: v };
}
function mover(p, juid, dir) {
  const a = p.comodines, i = a.findIndex((x) => x.uid === juid), k = i + dir;
  if (i < 0 || k < 0 || k >= a.length) return false;
  [a[i], a[k]] = [a[k], a[i]];
  return true;
}

/* ───────── usar consumibles ───────── */
// mano: las cartas disponibles para elegir (la mano de la ronda o la del sobre)
function puedeUsar(p, cons, sel = []) {
  const d = cons.tipo === "teo" ? null : OPERACIONES[cons.id];
  if (cons.tipo === "teo") return { ok: true };
  if (d.sel) {
    const hayMano = (p.estado === "ronda" && p.ronda) || (p.estado === "sobre" && p.sobre && p.sobre.mano);
    if (!hayMano) return { error: "Se usa con cartas en la mano" };
    if (sel.length < d.sel[0] || sel.length > d.sel[1]) return { error: d.sel[0] === d.sel[1] ? `Elige ${d.sel[0]} ${d.sel[0] === 1 ? "carta" : "cartas"}` : `Elige de ${d.sel[0]} a ${d.sel[1]} cartas` };
  }
  if (d.mano && !((p.estado === "ronda" && p.ronda) || (p.estado === "sobre" && p.sobre && p.sobre.mano))) return { error: "Se usa con cartas en la mano" };
  if (d.puede && !d.puede(p)) return { error: cons.id === "limite" ? "Todavía no has usado nada que copiar" : "No te quedan ranuras de comodín" };
  return { ok: true };
}
function aplicarConsumible(p, cons, sel, manoIds) {
  const ok = puedeUsar(p, cons, sel);
  if (ok.error) return ok;
  let msg = null;
  if (cons.tipo === "teo") {
    subirNivel(p, cons.id, 1);
    msg = `${MANOS[cons.id].n} sube a nivel ${p.niveles[cons.id].n}`;
  } else {
    const d = OPERACIONES[cons.id];
    const ids = manoIds.filter((id) => sel.includes(id));
    const cs = ids.map((id) => carta(p, id));
    msg = d.fn(p, cs, manoIds.map((id) => carta(p, id))) || null;
  }
  if (cons.id !== "limite") p.ultimoCons = { tipo: cons.tipo, id: cons.id };
  p.comodines.forEach((j) => { if (!apagado(p, j) && COMODINES[j.id].usado) COMODINES[j.id].usado(p, j, cons.tipo); });
  return { ok: true, msg, tipo: cons.tipo, id: cons.id };
}
function usar(p, cuid, sel = []) {
  const cons = p.consumibles.find((c) => c.uid === cuid);
  if (!cons) return { error: "No está" };
  const mano = p.estado === "ronda" && p.ronda ? p.ronda.mano : p.estado === "sobre" && p.sobre && p.sobre.mano ? p.sobre.mano : [];
  // el propio consumible deja libre su ranura antes de crear otros (Potencia, Raíz)
  p.consumibles = p.consumibles.filter((c) => c !== cons);
  const r = aplicarConsumible(p, cons, sel, mano);
  if (r.error) { p.consumibles.push(cons); p.consumibles.sort((a, b) => a.uid - b.uid); return r; }
  if (p.ronda && p.estado === "ronda") robarSiFalta(p);
  return r;
}
// tras destruir cartas en plena ronda no se roba (así funciona el género), salvo que la mano quede vacía
function robarSiFalta(p) { if (!p.ronda.mano.length) robar(p); }

/* ───────── avanzar ───────── */
function salirTienda(p) {
  if (p.estado !== "tienda") return;
  p.tienda = null;
  p.ciega += 1;
  if (p.ciega > 2) { p.ciega = 0; p.ante += 1; prepararAnte(p); }
  p.estado = "ciegas";
}
function seguirSinFin(p) {
  if (p.estado !== "victoria") return;
  p.sinFin = true;
  abrirTienda(p);
}

window.CM = {
  SPR, MANOS, ORDEN, COMODINES, TEOREMAS, OPERACIONES, JEFES, FINALES, MEJORAS, SOBRES, POZOS, RETOS, PALO_N,
  rango, fichasDe, rojo, evaluar, mods, metaDe, premioDe, jefeDe, baseDe, precio, venta, carta, coma, apagado, anulada, idJefeActivo,
  nueva, elegirCiega, jugar, descartar, ordenar, previa, cobrar, comprar, renovar, vender, mover, usar, puedeUsar, elegirSobre, cerrarSobre, salirTienda, seguirSinFin, alcanza,
};
})();
