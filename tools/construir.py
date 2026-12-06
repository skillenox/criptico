#!/usr/bin/env python3
"""Verifica todas las pistas y genera api/datos/puzzles.json (lo que sirve la API).

  python3 tools/construir.py          → verifica, programa los días y escribe el JSON
  python3 tools/construir.py --check  → solo verifica

Calendario:
  · temporada 1: los 15 paquetes originales desde el 18-oct-2026 (mismo reparto que v1);
  · temporada 2: desde el lunes 9-nov-2026, 10 pistas al día con curva de dificultad.
    Desde el 21-nov, sus pistas llevan los ajustes de tools/ajustes_t2.json (español neutro: tools/neutro_diario.py);
    la palabra, el tipo y la dificultad no cambian, así que el reparto de los días tampoco.
  · temporada 3: desde el 10-dic-2026, pistas del taller (tools/autor.py), 10 al día de 1★ a 5★.
  · escalera y meta cambian cada semana.
Las fechas ya publicadas nunca cambian: los paquetes nuevos se añaden al final.
"""
import json, os, random, sys
from collections import Counter
from datetime import date, timedelta

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from pistas import TYPES, norm, slug, mecanica, calidad
import lexico
import temporada1, temporada2

T1, T2 = temporada1.B, temporada2.B
INICIO_T1 = date(2026, 10, 18)
INICIO_T2 = date(2026, 11, 9)          # lunes
INICIO_T3 = date(2026, 12, 10)         # el día siguiente al último de la temporada 2
CORTE_AJUSTES = "2026-11-21"           # los días anteriores ya se jugaron: no se tocan
AJUSTES_T2 = os.path.join(AQUI, "ajustes_t2.json")
POR_DIA = 10
# cuántas pistas de cada nivel lleva un día de la temporada 3 (curva de 1★ a 5★)
CURVA_T3 = {1: 2, 2: 3, 3: 3, 4: 1, 5: 1}

# Tildes de las respuestas (el juego compara sin tildes; esto es solo para mostrarlas bien).
ACENTOS = {
    "ANGULO": "ÁNGULO", "ACIDO": "ÁCIDO", "BAHIA": "BAHÍA", "CAMION": "CAMIÓN", "CREACION": "CREACIÓN", "CREDITO": "CRÉDITO",
    "GALERIA": "GALERÍA", "LIDER": "LÍDER", "MASCARA": "MÁSCARA", "ORGANO": "ÓRGANO", "PASION": "PASIÓN", "RIO": "RÍO",
    "DIA": "DÍA", "SARTEN": "SARTÉN", "VESTIA": "VESTÍA", "SERVIA": "SERVÍA", "ARIA": "ARIA", "LECCION": "LECCIÓN",
    "AREA": "ÁREA", "MUSICA": "MÚSICA", "BATERIA": "BATERÍA", "BOTIN": "BOTÍN", "SANDIA": "SANDÍA", "HELECHO": "HELECHO",
    "BUHO": "BÚHO", "IMAN": "IMÁN", "IDOLO": "ÍDOLO", "EDEN": "EDÉN", "RUBI": "RUBÍ", "SALON": "SALÓN", "ROSARIO": "ROSARIO",
    "OIDO": "OÍDO", "RATON": "RATÓN", "CAFE": "CAFÉ", "BARON": "BARÓN", "LEON": "LEÓN", "LIMON": "LIMÓN", "CANTOR": "CANTOR",
    "NOTARIO": "NOTARIO", "HABER": "HABER", "HIEDRA": "HIEDRA", "PASEO": "PASEO", "PAZ": "PAZ", "ROBOT": "ROBOT",
    # sin tilde a propósito (la forma con tilde es otra palabra)
    "MATE": "MATE", "SERIA": "SERIA", "SACO": "SACO", "IRAS": "IRAS", "IRA": "IRA", "ENTRO": "ENTRO",
}


def bonita(a):
    return ACENTOS.get(a, a)


def todas(banco):
    """pistas sueltas + pasos de escaleras + ítems de metas, con su origen."""
    for p in banco.C: yield "pista", p
    for l in banco.L:
        for s in l["steps"]: yield f"escalera «{l['titulo']}»", s
    for m in banco.M:
        for s in m["items"]: yield f"meta «{m['titulo']}»", s


def verificar():
    errs, avisos = [], []
    vistos = {}
    for banco in (T1, T2):
        for donde, p in todas(banco):
            p.setdefault("l", 2); p.setdefault("n", "")
            for e in mecanica(p): errs.append(f"[{banco.nombre}] {donde} {p['a']}: {e}")
            if banco is T2:
                for e in calidad(p, lexico): errs.append(f"[t2] {donde} {p['a']}: {e}")
            k = slug(p["a"])
            if k in vistos and not (banco is T1 and vistos[k].startswith("t1")):   # la t1 ya se publicó así
                errs.append(f"respuesta repetida {p['a']} ({vistos[k]} y {banco.nombre} {donde})")
            vistos[k] = f"{banco.nombre} {donde}"
            if bonita(p["a"]) != p["a"] and norm(bonita(p["a"])) != norm(p["a"]):
                errs.append(f"ACENTOS mal para {p['a']}")
    for banco in (T1, T2):
        for l in banco.L:
            for a, b in zip(l["steps"], l["steps"][1:]):
                x, y = norm(a["a"]), norm(b["a"])
                if len(x) != len(y) or sum(u != w for u, w in zip(x, y)) != 1:
                    errs.append(f"escalera «{l['titulo']}»: {x}→{y} no cambia una letra")
        for m in banco.M:
            if "".join(norm(s["a"])[0] for s in m["items"]) != norm(m["a"]):
                errs.append(f"meta «{m['titulo']}»: las iniciales no forman {m['a']}")
            if slug(m["a"]) in vistos: errs.append(f"la respuesta de la meta {m['a']} también es pista")
    # tildes que quizá falten (aviso, no error)
    for banco in (T2,):
        for _, p in todas(banco):
            b = lexico.bonita(p["a"])
            if b != norm(p["a"]) and p["a"] not in ACENTOS:
                avisos.append(f"¿tilde? {p['a']} → {b.upper()}")
    return errs, avisos


# ─────────────────────────────────────────── paquetes
def paquetes_t1():
    """Mismo algoritmo y semilla que la v1: reproduce los 15 días publicados."""
    rnd = random.Random(2026)
    order = list(TYPES)
    queues = {t: sorted([p for p in T1.C if p["t"] == t], key=lambda p: (p["l"], rnd.random())) for t in order}
    packs = []
    while any(queues.values()):
        pk = []
        for t in order:
            if queues[t]: pk.append(queues[t].pop(0))
        while len(pk) < POR_DIA and any(queues.values()):
            t = max(queues, key=lambda k: len(queues[k]))
            pk.append(queues[t].pop(0))
        pk.sort(key=lambda p: (p["l"], order.index(p["t"])))
        packs.append(pk)
    if len(packs) > 1 and len(packs[-1]) < 6:
        tail = packs.pop()
        for k, p in enumerate(tail): packs[k % len(packs)].append(p)
    for pk in packs:
        pk.sort(key=lambda p: (p["l"], order.index(p["t"])))
    return packs


def paquetes_t2():
    """10 por día: tipos variados (máx. 2 iguales), curva fácil → difícil."""
    rnd = random.Random(1109)
    order = list(TYPES)
    pool = list(T2.C)
    rnd.shuffle(pool)
    n_dias = len(pool) // POR_DIA
    por_dif = Counter(p["l"] for p in pool)
    # cuántas de cada dificultad tocan por día: repartidas parejo y siempre sumando 10
    def reparto(total, d): return round((d + 1) * total / n_dias) - round(d * total / n_dias)
    cuota = {3: [reparto(por_dif[3], d) for d in range(n_dias)], 1: [reparto(por_dif[1], d) for d in range(n_dias)]}
    cuota[2] = [POR_DIA - cuota[1][d] - cuota[3][d] for d in range(n_dias)]
    packs = []
    for d in range(n_dias):
        pk = []
        quiero = [1] * cuota[1][d] + [2] * cuota[2][d] + [3] * cuota[3][d]
        for l in quiero:
            usados = Counter(p["t"] for p in pk)
            cand = [p for p in pool if p["l"] == l and usados[p["t"]] < 2] or [p for p in pool if usados[p["t"]] < 2] or pool
            # prioriza los tipos con más pistas pendientes y los que aún no salieron hoy
            resto = Counter(p["t"] for p in pool)
            cand.sort(key=lambda p: (usados[p["t"]], -resto[p["t"]], rnd.random()))
            p = cand[0]
            pool.remove(p); pk.append(p)
        pk.sort(key=lambda p: (p["l"], order.index(p["t"])))
        packs.append(pk)
    if pool:                              # sobrantes: al último día (que tenga 10+)
        packs[-1].extend(pool); packs[-1].sort(key=lambda p: (p["l"], order.index(p["t"])))
    return packs


def ajustes_t2():
    return json.load(open(AJUSTES_T2, encoding="utf-8")) if os.path.exists(AJUSTES_T2) else {}


def con_ajuste(p, aj):
    a = aj.get(norm(p["a"]).upper())
    return {**p, **{k: a[k] for k in ("c", "d", "i", "f", "v", "x")}} if a else p


def paquetes_t3(usadas):
    """Días de la temporada 3 con las pistas aprobadas del taller: cada día sigue CURVA_T3 (si falta un nivel,
    se completa con el vecino más cercano) y sin repetir tipo más de 3 veces."""
    import autor
    rnd = random.Random(1210)
    pool = [p for p in autor.aprobadas() if norm(p["a"]).upper() not in usadas]
    # una pista por palabra (la más alta)
    mejor = {}
    for p in pool:
        k = norm(p["a"]).upper()
        if k not in mejor or p["l"] > mejor[k]["l"]:
            mejor[k] = p
    pool = list(mejor.values())
    rnd.shuffle(pool)
    por = {l: [p for p in pool if p["l"] == l] for l in range(1, 6)}
    packs = []
    while True:
        pk = []
        for l, n in CURVA_T3.items():
            for _ in range(n):
                orden = sorted(range(1, 6), key=lambda x: (abs(x - l), -x))
                usados = Counter(p["t"] for p in pk)
                p = None
                for x in orden:
                    cand = [q for q in por[x] if usados[q["t"]] < 3]
                    if cand:
                        p = cand[0]; por[x].remove(p)
                        break
                if p: pk.append(p)
        if len(pk) < POR_DIA or not any(p["l"] >= 4 for p in pk):
            break                       # ya no alcanza para un día completo con su parte difícil
        packs.append(sorted(pk, key=lambda p: p["l"]))
    return packs


def salida():
    pistas, dias, escaleras, metas, semanas = {}, {}, [], [], []

    def registrar(p, temporada):
        k = slug(p["a"])
        if k in pistas and pistas[k]["c"] != p["c"]:
            k += "-" + str(temporada) + "b"          # la t1 repite MESA en la escalera
        pistas[k] = {
            "id": k, "a": norm(p["a"]).upper(), "ab": bonita(p["a"]) if temporada < 3 else lexico.bonita(p["a"].lower()).upper(),
            "c": p["c"], "t": p["t"], "d": p["d"], "i": p["i"], "f": p["f"], "x": p["x"], "n": p.get("n", ""),
            "l": p.get("l", 2), "temp": temporada,
        }
        return k

    for n, pk in enumerate(paquetes_t1()):
        dias[(INICIO_T1 + timedelta(n)).isoformat()] = [registrar(p, 1) for p in pk]
    aj = ajustes_t2()
    for n, pk in enumerate(paquetes_t2()):
        dia = (INICIO_T2 + timedelta(n)).isoformat()
        dias[dia] = [registrar(con_ajuste(p, aj) if dia >= CORTE_AJUSTES else p, 2) for p in pk]
    usadas = {norm(p["a"]).upper() for banco in (T1, T2) for _, p in todas(banco)}
    for n, pk in enumerate(paquetes_t3(usadas)):
        dias[(INICIO_T3 + timedelta(n)).isoformat()] = [registrar(p, 3) for p in pk]

    for temporada, banco in ((1, T1), (2, T2)):
        for j, l in enumerate(banco.L):
            escaleras.append({"id": f"e{temporada}-{j + 1}", "titulo": l["titulo"], "intro": l["intro"],
                              "pasos": [registrar(s, temporada) for s in l["steps"]]})
        for j, m in enumerate(banco.M):
            metas.append({"id": f"m{temporada}-{j + 1}", "titulo": m["titulo"], "intro": m["intro"], "c": m["c"],
                          "a": norm(m["a"]).upper(), "ab": bonita(m["a"]), "items": [registrar(s, temporada) for s in m["items"]]})

    # semanas: temporada 1 (domingos, como en la v1; la 3.ª repitió la 1.ª) y temporada 2 (lunes)
    t1e = [e for e in escaleras if e["id"].startswith("e1")]; t1m = [m for m in metas if m["id"].startswith("m1")]
    for k in range(3):
        semanas.append({"inicio": (INICIO_T1 + timedelta(7 * k)).isoformat(), "escalera": t1e[k % 2]["id"], "meta": t1m[k % 2]["id"]})
    t2e = [e for e in escaleras if e["id"].startswith("e2")]; t2m = [m for m in metas if m["id"].startswith("m2")]
    for k in range(max(len(t2e), len(t2m))):
        semanas.append({"inicio": (INICIO_T2 + timedelta(7 * k)).isoformat(),
                        "escalera": t2e[k % len(t2e)]["id"], "meta": t2m[k % len(t2m)]["id"]})

    # indicadores para el gimnasio: cada fragmento indicador con su tipo
    indicadores = {}
    for p in pistas.values():
        if p["t"] in ("doble",): continue
        for i in p["i"]:
            k = norm(i)
            if len(k) < 2 or k in ("y", "e", "con", "en", "mas", "junto", "juntoal"): continue
            indicadores.setdefault(i.lower(), set()).add(p["t"])
    ind = [{"txt": k, "tipos": sorted(v)} for k, v in sorted(indicadores.items()) if len(v) == 1]

    return {"version": 2, "types": TYPES, "pistas": pistas, "dias": dias, "escaleras": escaleras,
            "metas": metas, "semanas": semanas, "indicadores": ind}


if __name__ == "__main__":
    errs, avisos = verificar()
    if errs:
        print("\n".join("ERROR: " + e for e in errs)); print(f"\n{len(errs)} errores"); sys.exit(1)
    for a in avisos: print("aviso:", a)
    if "--check" in sys.argv:
        print("OK"); sys.exit(0)
    data = salida()
    out = os.path.join(AQUI, "..", "api", "datos", "puzzles.json")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    t2_dias = [d for d in data["dias"] if INICIO_T2.isoformat() <= d < INICIO_T3.isoformat()]
    t3_dias = [d for d in data["dias"] if d >= INICIO_T3.isoformat()]
    print(f"OK · {len(data['pistas'])} pistas · {len(data['dias'])} días ({len(t2_dias)} de la temporada 2, hasta {max(t2_dias)};"
          f" {len(t3_dias)} de la temporada 3{', hasta ' + max(t3_dias) if t3_dias else ''})")
    print(f"     {len(ajustes_t2())} pistas de la temporada 2 con ajuste desde el {CORTE_AJUSTES}")
    print(f"     {len(data['escaleras'])} escaleras · {len(data['metas'])} metas · {len(data['indicadores'])} indicadores")
    print("tipos t2:", dict(Counter(p['t'] for p in T2.C)))
    print("dificultad t2:", dict(Counter(p['l'] for p in T2.C)))
