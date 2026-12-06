#!/usr/bin/env python3
"""Crucigramas crípticos Difícil y Experto: cuadrículas, pistas escritas a mano y verificación de la jugada.

Las pistas no salen de una IA barata: se escriben a mano en tools/dificiles/pistas.json y este script comprueba
cada una letra por letra antes de publicarla. Cada pista lleva su jugada en una notación corta:

  CA+NA            charada (se concatenan trozos)
  IN(MAR,E)        contenedor: E dentro de MAR (en cualquier posición)
  ANA(TOMAN)       anagrama de las letras (solo como jugada entera)
  REV(ROMA)        al revés
  DEL(CAMINOS,S)   resta: quitar S (una vez, donde sea) de CAMINOS
  CAB(X) COL(X)    sin la primera / sin la última letra;  COR(X) sin las dos
  HID(texto)       escondida en ese tramo de la pista;  HIDR(texto) escondida y al revés
  INI(texto)       iniciales de las palabras;  ALT(texto,0|1) letras alternas (pares o impares)

y sus glosas: [texto que aparece en la pista, LETRAS que da]. Una glosa que es pieza (sodio → NA, cien → C…)
se comprueba con tools/piezas.py; el resto son sinónimos o la palabra tal cual.

Uso:
  python3 -P tools/dificiles.py rejillas          → tools/dificiles/rejillas.json (no pisa las ya hechas)
  python3 -P tools/dificiles.py pendientes [n]    → palabras sin pista, con jugadas posibles
  python3 -P tools/dificiles.py validar           → revisa todas las pistas escritas
  python3 -P tools/dificiles.py publicar          → añade los crucigramas completos a api/datos/crucigramas.json
  python3 -P tools/dificiles.py sincronizar       → lleva las pistas corregidas a los crucigramas ya publicados
  python3 -P tools/dificiles.py infinito          → mete las pistas en el banco del Infinito
"""
import json, os, random, re, sys, unicodedata

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import lexico as L  # noqa: E402
import piezas as PZ  # noqa: E402
from crucigramas import colocar, numerar, TAM  # noqa: E402

DIR = os.path.join(AQUI, "dificiles")
REJILLAS = os.path.join(DIR, "rejillas.json")
PISTAS = os.path.join(DIR, "pistas.json")
BANCO = os.path.join(AQUI, "..", "api", "datos", "infinito.json")
CRUCI = os.path.join(AQUI, "..", "api", "datos", "crucigramas.json")
VETADAS = {"CACA", "CAGAR", "CULO", "MEAR", "PEDO", "TETA", "NENE"}
NIVELES = {"dificil": ("cdf", 12), "experto": ("cxp", 12)}


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn" or c == "̃")
    return unicodedata.normalize("NFC", s)


def letras(s):
    return re.sub(r"[^a-zñ]", "", norm(s)).upper()


# ───────────────────────── evaluador de la jugada
def _args(s):
    """parte «a,b» en el nivel superior (respeta paréntesis)"""
    out, depth, cur = [], 0, ""
    for ch in s:
        if ch == "," and depth == 0:
            out.append(cur); cur = ""
            continue
        depth += ch == "("; depth -= ch == ")"; cur += ch
    out.append(cur)
    return [x.strip() for x in out]


def _split_plus(s):
    out, depth, cur = [], 0, ""
    for ch in s:
        if ch == "+" and depth == 0:
            out.append(cur); cur = ""
            continue
        depth += ch == "("; depth -= ch == ")"; cur += ch
    out.append(cur)
    return [x.strip() for x in out]


def evaluar(expr, hojas):
    """Conjunto de resultados posibles. `hojas` acumula los trozos en mayúsculas que necesitan glosa."""
    partes = _split_plus(expr)
    if len(partes) > 1:
        res = {""}
        for p in partes:
            res = {a + b for a in res for b in evaluar(p, hojas)}
        return res
    e = partes[0]
    m = re.fullmatch(r"([A-Z]+)\((.*)\)", e, re.S)
    if not m:
        if not re.fullmatch(r"[A-ZÑ]+", e):
            raise ValueError(f"trozo raro: {e!r}")
        hojas.append(e)
        return {e}
    f, arg = m.group(1), m.group(2)
    if f in ("HID", "HIDR", "INI", "ALT"):
        a = _args(arg)
        txt = a[0]
        if f == "HID" or f == "HIDR":
            run = letras(txt)
            run = run[::-1] if f == "HIDR" else run
            return {("HID", run)}   # marcador: la respuesta tiene que estar dentro
        if f == "INI":
            return {"".join(letras(w)[0] for w in txt.split() if letras(w))}
        k = int(a[1]) if len(a) > 1 else 0
        return {letras(txt)[k::2]}
    a = _args(arg)
    vals = [evaluar(x, hojas) for x in a]
    if f == "REV":
        return {x[::-1] for x in vals[0]}
    if f == "ANA":
        return {("ANA", "".join(sorted(x))) for x in vals[0]}
    if f == "CAB":
        return {x[1:] for x in vals[0]}
    if f == "COL":
        return {x[:-1] for x in vals[0]}
    if f == "COR":
        return {x[1:-1] for x in vals[0]}
    if f == "IN":
        return {o[:i] + d + o[i:] for o in vals[0] for d in vals[1] for i in range(1, len(o))}
    if f == "DEL":
        out = set()
        for o in vals[0]:
            for q in vals[1]:
                for i in range(len(o)):
                    if o.startswith(q, i):
                        out.add(o[:i] + o[i + len(q):])
        return out
    raise ValueError(f"función desconocida {f}")


def cumple(expr, a):
    hojas = []
    res = evaluar(expr, hojas)
    A = letras(a)
    for r in res:
        if isinstance(r, tuple):
            if r[0] == "ANA" and r[1] == "".join(sorted(A)):
                return True, hojas
            if r[0] == "HID" and A in r[1]:
                return True, hojas
        elif r == A:
            return True, hojas
    return False, hojas


# ───────────────────────── comprobación de una pista escrita
def familia(a, b):
    a, b = letras(a), letras(b)
    n = min(len(a), len(b))
    return n >= 4 and a[: max(4, n - 2)] == b[: max(4, n - 2)]


def revisar(p, nivel="dificil"):
    """Lista de problemas (vacía = pista válida). Experto: nada literal fuera de un anagrama ni escondidas fáciles."""
    mal = []
    a, c, d, w = p.get("a", ""), p.get("c", ""), p.get("d", ""), p.get("w", "")
    g = p.get("g", [])
    if not (a and c and d and w):
        return ["faltan campos"]
    cn = norm(c)
    dn = norm(d)
    if not (cn.startswith(dn) or cn.rstrip(" .!?¿¡…").endswith(dn)):
        mal.append("la definición no está en un extremo")
    if familia(d, a) or any(familia(x, a) for x in re.findall(r"[\wáéíóúüñ]+", d)):
        mal.append("la definición usa la familia de la respuesta")
    for x in re.findall(r"[\wáéíóúüñ]+", c):
        if letras(x) == letras(a):
            mal.append("la respuesta aparece tal cual")
    if "«" in c or "»" in c or '"' in c:
        mal.append("sin comillas en los niveles difíciles")
    try:
        ok, hojas = cumple(w, a)
    except ValueError as e:
        return mal + [str(e)]
    if not ok:
        mal.append(f"la jugada {w} no da {letras(a)}")
    # cada trozo en mayúsculas tiene su glosa, y cada glosa está en la pista
    dadas = {}
    for t, l in g:
        if norm(t) not in cn:
            mal.append(f"la glosa «{t}» no está en la pista")
        dadas.setdefault(l, []).append(t)
        if PZ.PIEZAS.get(PZ._norm(t)) and not PZ.pieza_ok(t, l) and letras(t) != l:
            mal.append(f"«{t}» no da {l} como pieza")
    for h in hojas:
        if h not in dadas:
            mal.append(f"el trozo {h} no tiene glosa")
    # el material de HID/INI/ALT está literal en la pista
    sinp = lambda t: " ".join(re.sub(r"[^\wñ ]", " ", norm(t)).split())  # noqa: E731
    for txt in re.findall(r"(?:HID|HIDR|INI|ALT)\(([^,)]+)", w):
        if sinp(txt) not in sinp(c):
            mal.append(f"el texto «{txt}» no está en la pista")
    if len(c) > 110:
        mal.append("pista demasiado larga")
    literales = [t for t, l in g if letras(t) == l and not w.startswith("ANA(")]
    if nivel == "experto":
        if literales:
            mal.append(f"experto: trozos literales {literales}")
        if re.match(r"(HID|INI)\(", w):
            mal.append("experto: nada de escondidas o iniciales directas")
    elif len(literales) > 1:
        mal.append(f"difícil: demasiados trozos literales {literales}")
    return mal


# ───────────────────────── cuadrículas
def palabras_usadas():
    try:
        D = json.load(open(CRUCI, encoding="utf-8"))["crucigramas"]
    except FileNotFoundError:
        return set()
    return {e["a"] for c in D for e in c["entradas"]}


def candidatos(nivel):
    P = json.load(open(BANCO, encoding="utf-8"))["pistas"]
    ya = palabras_usadas()
    out = set()
    for p in P.values():
        a = p["a"]
        if not (4 <= len(a) <= 9 and a.isalpha()) or a in ya or a in VETADAS:
            continue
        c, r = p.get("c_rev", 0), L.rango(a.lower())
        if nivel == "dificil" and c >= 4:
            out.add(a)
        if nivel == "experto" and c >= 3 and r > 1500:
            out.add(a)
    return sorted(out)


def rejillas():
    os.makedirs(DIR, exist_ok=True)
    R = json.load(open(REJILLAS, encoding="utf-8")) if os.path.exists(REJILLAS) else {}
    rnd = random.Random(20261116)
    usadas = {e["a"] for r in R.values() for e in r["entradas"]}
    for nivel, (pref, n) in NIVELES.items():
        cands = [a for a in candidatos(nivel) if a not in usadas]
        for k in range(1, n + 1):
            cid = f"{pref}-{k}"
            if cid in R:
                continue
            mejor = None
            for _ in range(30):
                libres = [a for a in cands if a not in usadas]
                rnd.shuffle(libres)
                pal = sorted(libres[:300], key=len, reverse=True)
                puestas = colocar(pal, rnd, objetivo=12)
                if not mejor or len(puestas) > len(mejor):
                    mejor = puestas
            num = numerar(mejor)
            ents = sorted([{"n": num[(x, y)], "dir": d, "x": x, "y": y, "a": w} for w, x, y, d in mejor], key=lambda e: (e["dir"], e["n"]))
            R[cid] = {"id": cid, "nivel": nivel, "numero": k, "entradas": ents}
            usadas |= {e["a"] for e in ents}
            print(cid, len(ents), " ".join(e["a"] for e in ents))
    json.dump(R, open(REJILLAS, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


def cargar_pistas():
    return json.load(open(PISTAS, encoding="utf-8")) if os.path.exists(PISTAS) else {}


def pendientes(maximo=40):
    R = json.load(open(REJILLAS, encoding="utf-8"))
    P = cargar_pistas()
    n = 0
    for r in R.values():
        for e in r["entradas"]:
            if e["a"] in P and not revisar({**P[e["a"]], "a": e["a"]}, r["nivel"]):
                continue
            n += 1
            if n > maximo:
                continue
            print(f"{r['id']} {r['nivel']:8} {e['a']}")
            for _, d in PZ.opciones(e["a"].lower(), 5):
                print("      ", d)
    print("pendientes:", n)


def nivel_de():
    R = json.load(open(REJILLAS, encoding="utf-8"))
    return {e["a"]: r["nivel"] for r in R.values() for e in r["entradas"]}


def validar():
    P = cargar_pistas()
    N = nivel_de()
    malas = 0
    for a, p in P.items():
        p.setdefault("a", a)
        m = revisar(p, N.get(a, "dificil"))
        if m:
            malas += 1
            print(f"✗ {a}: {p.get('c')}\n    " + "\n    ".join(m))
    print(f"{len(P) - malas} buenas, {malas} con problemas")
    return malas == 0


def publicar():
    R = json.load(open(REJILLAS, encoding="utf-8"))
    P = cargar_pistas()
    D = json.load(open(CRUCI, encoding="utf-8"))
    hay = {c["id"] for c in D["crucigramas"]}
    nuevos = 0
    for r in R.values():
        if r["id"] in hay:
            continue
        ps = [P.get(e["a"]) for e in r["entradas"]]
        if any(p is None or revisar({**p, "a": e["a"]}, r["nivel"]) for p, e in zip(ps, r["entradas"])):
            continue                     # solo se publican crucigramas con todas sus pistas buenas
        entradas = [{"n": e["n"], "dir": e["dir"], "x": e["x"], "y": e["y"], "a": e["a"], "ab": L.bonita(e["a"].lower()).upper(),
                     "pista": p["c"], "x_exp": p["x"], "t": p.get("t", "")} for e, p in zip(r["entradas"], ps)]
        D["crucigramas"].append({"id": r["id"], "tipo": "criptico", "nivel": r["nivel"], "numero": r["numero"], "tam": TAM, "entradas": entradas})
        nuevos += 1
        print("publicado", r["id"])
    json.dump(D, open(CRUCI, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(nuevos, "crucigramas nuevos")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "validar"
    if cmd == "rejillas":
        rejillas()
    elif cmd == "pendientes":
        pendientes(int(sys.argv[2]) if len(sys.argv) > 2 else 40)
    elif cmd == "validar":
        sys.exit(0 if validar() else 1)
    elif cmd == "publicar":
        publicar()


# ───────────────────────── al modo Infinito
TIPO_INF = {"resta": "sustraccion", "iniciales": "selector", "oculta al revés": "oculta"}


def para_infinito():
    """Las pistas difíciles y expertas en el formato de api/datos/infinito.json (dificultad alta: salen en lo hondo)."""
    import hashlib
    P = cargar_pistas()
    N = nivel_de()
    out = {}
    for a, p in P.items():
        nivel = N.get(a)
        if not nivel or revisar({**p, "a": a}, nivel):
            continue
        c, d, w = p["c"], p["d"], p["w"]
        glosas = [t for t, _ in p.get("g", [])]
        mat = glosas + [x.strip() for x in re.findall(r"(?:HID|HIDR|INI|ALT)\(([^,)]+)", w)]
        # el indicador: lo que sobra de la pista quitando definición, material y enlaces de puntuación
        resto = c
        for x in sorted([d] + mat, key=len, reverse=True):
            resto = re.sub(re.escape(x), " ", resto, flags=re.I)
        # trozos seguidos que aparecen tal cual en la pista, sin artículos sueltos
        ind, cur, cn = [], "", norm(c)
        for tok in re.sub(r"[:,¡!¿?.]", " ", resto).split():
            prueba = (cur + " " + tok).strip()
            if cur and norm(prueba) in cn:
                cur = prueba
            else:
                if cur: ind.append(cur)
                cur = tok
        if cur: ind.append(cur)
        ind = [x for x in ind if norm(x) not in ("un", "una", "el", "la", "los", "las", "de", "del", "al", "a", "lo")][:3]
        t = TIPO_INF.get(p.get("t", ""), p.get("t", "charada"))
        if t not in ("oculta", "anagrama", "reverso", "charada", "contenedor", "selector", "sustraccion", "doble"):
            t = "charada"
        n_ops = len(re.findall(r"[A-Z]+\(", w)) + w.count("+")
        s = (4.6 if nivel == "dificil" else 5.5) + 0.15 * min(3, n_ops) + (0.2 if len(a) >= 8 else 0)
        k = "inf-x" + hashlib.sha1(f"{a}|{c}".encode()).hexdigest()[:9]
        out[k] = {"id": k, "a": letras(a), "ab": L.bonita(a.lower()).upper(), "c": c, "t": t,
                  "d": [d] if t != "doble" else [d] + [x for x in glosas[:1]], "i": ind, "f": mat if t != "doble" else [],
                  "x": p["x"], "n": "", "l": 4 if nivel == "dificil" else 5, "s": round(s, 2), "n_rev": 5, "c_rev": 4, "cl": "", "nivel": nivel}
    return out


def sincronizar():
    """Pistas corregidas → crucigramas ya publicados (solo el texto y la explicación: la cuadrícula no cambia)."""
    P = cargar_pistas()
    D = json.load(open(CRUCI, encoding="utf-8"))
    n = 0
    for c in D["crucigramas"]:
        if not c.get("nivel"):
            continue
        for e in c["entradas"]:
            p = P.get(e["a"])
            if p and not revisar({**p, "a": e["a"]}, c["nivel"]) and (e["pista"] != p["c"] or e["x_exp"] != p["x"]):
                e["pista"], e["x_exp"], e["t"] = p["c"], p["x"], p.get("t", "")
                n += 1
    json.dump(D, open(CRUCI, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(n, "pistas actualizadas en los crucigramas")


if __name__ == "__main__" and len(sys.argv) > 1 and sys.argv[1] == "sincronizar":
    sincronizar()

if __name__ == "__main__" and len(sys.argv) > 1 and sys.argv[1] == "infinito":
    I = json.load(open(os.path.join(AQUI, "..", "api", "datos", "infinito.json"), encoding="utf-8"))
    # ids estables: una pista corregida conserva el id que ya tenía (las partidas en curso la siguen encontrando)
    viejos = {v["a"]: k for k, v in I["pistas"].items() if k.startswith("inf-x")}
    I["pistas"] = {k: v for k, v in I["pistas"].items() if not k.startswith("inf-x")}
    nuevas = {}
    for k, v in para_infinito().items():
        k = viejos.get(v["a"], k)
        nuevas[k] = {**v, "id": k}
    I["pistas"].update(nuevas)
    json.dump(I, open(os.path.join(AQUI, "..", "api", "datos", "infinito.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(nuevas), "pistas difíciles en el Infinito;", len(I["pistas"]), "en total")
