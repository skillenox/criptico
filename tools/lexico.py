#!/usr/bin/env python3
"""Léxico del español para fabricar y verificar pistas crípticas.

Fuentes (descargadas en ~/criptico/lexico, se leen solo como datos):
  · rae_lemas.txt  — lemas del DRAE (github.com/JorgeDuenasLerin/diccionario-espanol-txt)
  · formas.json    — 636 k formas flexionadas (npm an-array-of-spanish-words)
  · es_50k.txt     — frecuencia de uso en subtítulos (github.com/hermitdave/FrequencyWords)

Uso como script:  python3 tools/lexico.py PALABRA [PALABRA...]
  → lista anagramas, reversos, sustracciones, charadas, contenedores y frases
    donde la palabra queda escondida, ordenados por lo comunes que son las piezas.
"""
import json, os, re, sys, unicodedata
from functools import lru_cache
from itertools import combinations

AQUI = os.path.dirname(os.path.abspath(__file__))
LEX = os.path.join(AQUI, "..", "lexico")


def norm(s):
    """minúsculas, sin tildes ni signos; la ñ se conserva."""
    s = s.lower().replace("ñ", "\x01")
    s = "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")
    return "".join(c for c in s if c.isalpha() or c == "\x01").replace("\x01", "ñ")


@lru_cache(None)
def _cargar():
    lemas = set()
    for linea in open(os.path.join(LEX, "rae_lemas.txt"), encoding="utf-8"):
        linea = linea.strip()
        if not linea or linea.startswith("-") or linea.endswith("-"):
            continue
        base, *resto = [x.strip() for x in linea.split(",")]
        base = re.sub(r"\d+$", "", base)
        if " " in base:
            continue
        lemas.add(norm(base))
        for fem in resto:                      # «bonito, ta» → bonita
            fem = re.sub(r"\d+$", "", fem)
            if fem and " " not in fem and len(fem) < len(base):
                lemas.add(norm(base[: len(base) - len(fem)] + fem))
    formas = {norm(w) for w in json.load(open(os.path.join(LEX, "formas.json"), encoding="utf-8"))}
    rango, bonita = {}, {}
    for k, linea in enumerate(open(os.path.join(LEX, "es_50k.txt"), encoding="utf-8")):
        w = linea.split()[0]
        n = norm(w)
        if n and n not in rango:
            rango[n] = k + 1
            bonita[n] = w
    palabras = lemas | formas
    return lemas, palabras, rango, bonita


def lemas():    return _cargar()[0]
def palabras(): return _cargar()[1]
def rango(w):   return _cargar()[2].get(norm(w), 10 ** 6)
def bonita(w):  return _cargar()[3].get(norm(w), norm(w))
def existe(w):  return norm(w) in palabras()
def es_lema(w): return norm(w) in lemas()


def comunes(n=15000, minlen=2):
    """palabras reales dentro de las n más usadas."""
    p = palabras()
    return [w for w, r in sorted(_cargar()[2].items(), key=lambda x: x[1]) if r <= n and len(w) >= minlen and w in p]


# piezas cortas habituales en charadas y contenedores
SIMBOLOS = {
    # química
    "h": "hidrógeno", "he": "helio", "li": "litio", "be": "berilio", "b": "boro", "c": "carbono", "n": "nitrógeno",
    "o": "oxígeno", "f": "flúor", "ne": "neón", "na": "sodio", "mg": "magnesio", "al": "aluminio", "si": "silicio",
    "p": "fósforo", "s": "azufre", "cl": "cloro", "ar": "argón", "k": "potasio", "ca": "calcio", "ti": "titanio",
    "fe": "hierro", "co": "cobalto", "ni": "níquel", "cu": "cobre", "zn": "cinc", "as": "arsénico", "se": "selenio",
    "br": "bromo", "ag": "plata", "sn": "estaño", "i": "yodo", "au": "oro", "hg": "mercurio", "pb": "plomo",
    "u": "uranio", "ra": "radio", "y": "itrio", "v": "vanadio", "w": "wolframio", "mo": "molibdeno", "pt": "platino",
    "ba": "bario", "la": "lantano", "ce": "cerio", "er": "erbio", "re": "renio", "os": "osmio", "ir": "iridio",
    # cardinales
    "e": "este", "ne_": "noreste", "so": "suroeste", "se_": "sureste",
    # romanos
    "l": "cincuenta", "d": "quinientos", "m": "mil", "x": "diez", "v_": "cinco", "c_": "cien", "i_": "uno",
    # notas
    "do": "nota", "re_": "nota", "mi": "nota", "fa": "nota", "sol": "nota", "la_": "nota", "si_": "nota",
}
PIEZAS = {k.rstrip("_") for k in SIMBOLOS} | {"a", "e", "i", "o", "u"}


def anagramas(palabra, n=30000):
    clave = sorted(norm(palabra))
    w0 = norm(palabra)
    return sorted({w for w in comunes(n, len(w0)) if len(w) == len(w0) and w != w0 and sorted(w) == clave}, key=rango)


def reverso(palabra):
    r = norm(palabra)[::-1]
    return r if r in palabras() and r != norm(palabra) else None


def sustracciones(palabra, n=30000):
    w = norm(palabra)
    out = []
    for x in comunes(n, len(w) + 1):
        if len(x) == len(w) + 1:
            if x[1:] == w: out.append(("cabeza", x))
            if x[:-1] == w: out.append(("cola", x))
    return sorted(out, key=lambda t: rango(t[1]))


def charadas(palabra, n=20000):
    w = norm(palabra)
    com = set(comunes(n, 2)) | PIEZAS
    out = []
    for k in range(1, len(w)):
        a, b = w[:k], w[k:]
        if a in com and b in com and (len(a) > 1 or len(b) > 1):
            out.append((a, b))
    for i, j in combinations(range(1, len(w)), 2):     # tres piezas
        a, b, c = w[:i], w[i:j], w[j:]
        if all(x in com for x in (a, b, c)) and sum(len(x) > 1 for x in (a, b, c)) >= 2:
            out.append((a, b, c))
    return sorted(out, key=lambda t: max(rango(x) if len(x) > 2 else 1 for x in t))


def contenedores(palabra, n=20000):
    w = norm(palabra)
    com = set(comunes(n, 3))
    out = []
    for i in range(1, len(w) - 1):
        for j in range(i + 1, len(w)):
            dentro, fuera = w[i:j], w[:i] + w[j:]
            if fuera in com and (dentro in com or dentro in PIEZAS):
                out.append((fuera, dentro, i))
    return sorted(out, key=lambda t: rango(t[0]) + (0 if t[1] in PIEZAS else rango(t[1])))


def escondidas(palabra, n=12000, maximo=25):
    """frases de dos palabras comunes donde la respuesta cruza la frontera."""
    w = norm(palabra)
    com = comunes(n, 2)
    finales, inicios = {}, {}
    for x in com:
        for k in range(1, len(w)):
            if x.endswith(w[:k]) and len(x) > k: finales.setdefault(k, []).append(x)
            if x.startswith(w[k:]) and len(x) > len(w) - k: inicios.setdefault(k, []).append(x)
    out = []
    for k in finales:
        for a in finales[k][:200]:
            for b in inicios.get(k, [])[:200]:
                out.append((rango(a) + rango(b), f"{bonita(a)} {bonita(b)}"))
    # también dentro de una sola palabra
    for x in com:
        if w in x and x != w and not x.startswith(w):
            out.append((rango(x) * 2, bonita(x)))
    return [f for _, f in sorted(out)[:maximo]]


HOMOFONOS = [("b", "v"), ("v", "b"), ("ll", "y"), ("y", "ll")]


def homofonos(palabra):
    w = norm(palabra)
    cand = set()
    for a, b in HOMOFONOS:
        for m in re.finditer(a, w):
            cand.add(w[: m.start()] + b + w[m.end():])
    cand.add("h" + w)
    if w.startswith("h"): cand.add(w[1:])
    return sorted((c for c in cand if c in palabras() and c != w), key=rango)


def informe(p):
    print(f"\n━━ {p.upper()}  (rango {rango(p)}, {'lema' if es_lema(p) else 'forma' if existe(p) else '¡NO EXISTE!'})")
    print("  anagramas   :", ", ".join(anagramas(p)[:10]) or "—")
    print("  reverso     :", reverso(p) or "—")
    print("  sustracción :", ", ".join(f"{x} sin {c}" for c, x in sustracciones(p)[:8]) or "—")
    print("  charadas    :", " · ".join("+".join(t) for t in charadas(p)[:10]) or "—")
    print("  contenedor  :", " · ".join(f"{f[:k]}({d}){f[k:]}" for f, d, k in contenedores(p)[:8]) or "—")
    print("  homófonos   :", ", ".join(homofonos(p)) or "—")
    print("  escondida en:", " | ".join(escondidas(p)[:12]) or "—")


if __name__ == "__main__":
    for p in sys.argv[1:]:
        informe(p)
