"""Tipos de pista, ayudantes para definirlas y verificación.

Cada pista es un dict:
  a  respuesta (MAYÚSCULAS, sin tildes; la Ñ se respeta)
  c  la pista tal como se muestra
  t  tipo (clave de TYPES)
  d  definición(es): fragmentos literales de c
  i  indicador(es):  fragmentos literales de c
  f  material:       fragmentos literales de c
  x  explicación     n  nota del autor (opcional)
  l  dificultad 1-3  v  datos para verificar la mecánica
"""
import re, unicodedata

def norm(s):
    s = s.lower().replace("ñ", "\x01")
    s = "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")
    return "".join(c for c in s if c.isalpha() or c == "\x01").replace("\x01", "ñ")

def slug(a):
    return norm(a).replace("ñ", "nn")

TYPES = {
  "oculta":   {"n": "Palabra escondida", "h": "La respuesta está escrita tal cual, letra tras letra, dentro de la pista (a veces cruzando palabras).", "ind": "en, dentro de, oculto en, esconde, guarda, en parte"},
  "anagrama": {"n": "Anagrama", "h": "Hay que reordenar las letras de una palabra de la pista. Busca algo que suene a desorden, daño o movimiento.", "ind": "revuelto, loco, desordenado, alborotado, agitado, roto"},
  "reverso":  {"n": "Reverso", "h": "Una palabra se lee al revés. Busca un indicador de vuelta, retroceso o subida.", "ind": "al revés, regresa, vuelve, retrocede, da la vuelta"},
  "charada":  {"n": "Charada", "h": "La respuesta se construye pegando trozos: cada trozo es una palabra corta que la pista define.", "ind": "y, con, junto a, seguido de, más"},
  "contenedor": {"n": "Contenedor", "h": "Una cosa se mete dentro de otra. Busca un verbo de abrazar, guardar o rodear.", "ind": "abraza, acoge, alberga, rodea, contiene, dentro"},
  "selector": {"n": "Selector", "h": "Hay que quedarse con ciertas letras (las primeras, las últimas...) de varias palabras.", "ind": "al principio, de entrada, cabezas de, primeras de, al final"},
  "sustraccion": {"n": "Sustracción", "h": "A una palabra le quitan algo: la primera letra, la última, un trozo...", "ind": "sin cabeza, sin cola, decapitado, sin final, sin la primera"},
  "homofono": {"n": "Homófono", "h": "La respuesta suena igual que otra palabra de la pista, pero se escribe distinto.", "ind": "suena a, se oye, se oye como"},
  "doble":    {"n": "Doble definición", "h": "Sin trucos de letras: la pista son dos definiciones distintas de la misma palabra.", "ind": "(no suele haber; la pista parte en dos significados)"},
  "simbolos": {"n": "Símbolos y siglas", "h": "Los trozos son símbolos: elementos químicos, puntos cardinales, números romanos, notas musicales...", "ind": "químico, romano, punto cardinal, nota"},
}

def _hid(src, a, reves=False):
    letters = [ch for ch in src if ch.isalpha()]
    ns = "".join(norm(ch) or ch for ch in letters)
    obj = norm(a)[::-1] if reves else norm(a)
    k = ns.find(obj)
    return "".join(ch.upper() if k <= j < k + len(obj) else ch for j, ch in enumerate(letters))

def _up(a): return norm(a).upper()


class Banco:
    """Acumula pistas con los mismos ayudantes en cada temporada."""
    def __init__(self, nombre):
        self.nombre = nombre
        self.C, self.L, self.M = [], [], []

    def add(self, a, c, t, d, i, f, x, n, l, v=None):
        p = dict(a=a, c=c, t=t, d=d, i=i, f=f, x=x, n=n, l=l, v=v or {})
        self.C.append(p)
        return p

    # --- ayudantes por tipo (generan la explicación si no se da)
    def anag(self, a, c, d, i, f, src, l, n="", x=None):
        return self.add(a, c, "anagrama", d, i, f, x or f"«{d[0]}» es la definición. «{i[0]}» avisa de un anagrama: las letras de {src.upper()} reordenadas dan {_up(a)}.", n, l, {"src": src})
    def rev(self, a, c, d, i, f, src, l, n="", x=None, oculto=False):
        if x is None:
            if oculto:
                x = f"«{d[0]}» es la definición. La respuesta está escondida al revés: {_hid(src, a, True)} leído hacia atrás da {_up(a)}."
            else:
                x = f"«{d[0]}» es la definición. {src.upper()} leído al revés («{i[0]}») da {_up(a)}."
        return self.add(a, c, "reverso", d, i, f, x, n, l, {"src": src, "oculto": oculto})
    def hid(self, a, c, d, i, f, src, l, n="", x=None):
        return self.add(a, c, "oculta", d, i, f, x or f"«{d[0]}» es la definición. «{i[0]}» avisa de que está escondida: {_hid(src, a)} → {_up(a)}.", n, l, {"src": src})
    def cha(self, a, c, d, i, f, parts, l, n="", t="charada", x=None):
        if x is None:
            pr = "; ".join(f"{fr} = {p.upper()}" for fr, p in zip(f, parts))
            x = f"«{d[0]}» es la definición. {pr}. " + " + ".join(p.upper() for p in parts) + f" = {_up(a)}."
        return self.add(a, c, t, d, i, f, x, n, l, {"parts": parts})
    def con(self, a, c, d, i, f, outer, inner, at, l, n="", x=None):
        sh = outer[:at].upper() + "(" + inner.upper() + ")" + outer[at:].upper()
        return self.add(a, c, "contenedor", d, i, f, x or f"«{d[0]}» es la definición. {f[0]} = {outer.upper()}, y dentro va {inner.upper()} ({f[1]}): {sh} → {_up(a)}.", n, l, {"outer": outer, "inner": inner, "at": at})
    def sel(self, a, c, d, i, f, words, l, n="", pos="first", x=None):
        ini = "-".join(norm(w)[0 if pos == "first" else -1].upper() for w in words)
        cual = "la primera" if pos == "first" else "la última"
        return self.add(a, c, "selector", d, i, f, x or f"«{d[0]}» es la definición. «{i[0]}» pide {cual} letra de cada palabra: {', '.join(words)} → {ini}.", n, l, {"words": words, "pos": pos})
    def sus(self, a, c, d, i, f, src, cut, l, n="", x=None):
        q = "la primera letra" if cut == "first" else "la última letra"
        return self.add(a, c, "sustraccion", d, i, f, x or f"«{d[0]}» es la definición. A {src.upper()} le quitan {q} («{i[0]}»): queda {_up(a)}.", n, l, {"src": src, "cut": cut})
    def hom(self, a, c, d, i, f, like, l, n="", x=None):
        return self.add(a, c, "homofono", d, i, f, x or f"«{d[0]}» es la definición. «{f[0]}» es {like.upper()}, y {_up(a)} suena igual aunque se escribe distinto.", n, l, {"like": like})
    def dbl(self, a, c, d, l, n="", x=None):
        return self.add(a, c, "doble", d, [], [], x or f"Dos definiciones de la misma palabra: «{d[0]}» y «{d[1]}».", n, l)

    # --- escaleras y metas
    @staticmethod
    def st(a, c, t, d, i, f, x, v=None):
        return dict(a=a, c=c, t=t, d=d, i=i, f=f, x=x, v=v or {})
    def ladder(self, titulo, intro, steps):
        self.L.append(dict(titulo=titulo, intro=intro, steps=steps))
    def meta(self, titulo, intro, c, a, items):
        self.M.append(dict(titulo=titulo, intro=intro, c=c, a=a, items=items))


def mecanica(p):
    """Devuelve una lista de problemas de la mecánica (vacía si cuadra)."""
    a = norm(p["a"]); t = p["t"]; v = p["v"]; c = p["c"]
    out = []
    if t == "oculta":
        s = norm(v["src"])
        if a not in s: out.append("no está escondida")
        elif s == a: out.append("es la palabra entera")
    elif t == "anagrama":
        s = norm(v["src"])
        if sorted(s) != sorted(a) or s == a: out.append("anagrama no cuadra")
    elif t == "reverso":
        s = norm(v["src"])
        if v.get("oculto"):
            if a[::-1] not in s: out.append("reverso escondido no cuadra")
        elif s[::-1] != a: out.append("reverso no cuadra")
    elif t in ("charada", "simbolos"):
        if "".join(norm(x) for x in v["parts"]) != a: out.append("charada no cuadra")
    elif t == "contenedor":
        o, i, k = norm(v["outer"]), norm(v["inner"]), v["at"]
        if o[:k] + i + o[k:] != a: out.append("contenedor no cuadra")
    elif t == "selector":
        pick = (lambda w: norm(w)[-1]) if v.get("pos") == "last" else (lambda w: norm(w)[0])
        if "".join(pick(w) for w in v["words"]) != a: out.append("selector no cuadra")
        # las palabras elegidas tienen que estar en la pista, en orden
        pos = 0
        for w in v["words"]:
            m = re.search(r"(?<![\wÀ-ÿ])" + re.escape(w) + r"(?![\wÀ-ÿ])", c[pos:], re.I)
            if not m: out.append(f"selector: «{w}» no está en orden en la pista"); break
            pos += m.end()
    elif t == "sustraccion":
        s = norm(v["src"]); r = s[1:] if v["cut"] == "first" else s[:-1]
        if r != a: out.append("sustracción no cuadra")
    elif t == "homofono":
        if norm(v["like"]) == a: out.append("homófono igual a la respuesta")
    elif t == "doble":
        if len(p["d"]) != 2: out.append("doble necesita 2 definiciones")
    else:
        out.append("tipo desconocido")
    for k in ("d", "i", "f"):
        for frag in p[k]:
            if not re.search(r"(?<![A-Za-zÀ-ÿñÑ])" + re.escape(frag) + r"(?![A-Za-zÀ-ÿñÑ])", c, re.I):
                out.append(f"«{frag}» ({k}) no aparece como palabra en la pista")
    return out


def _borde(c, frag):
    """¿frag está al principio o al final de c (sin contar signos)?"""
    limpio = re.sub(r"^[\s¡¿«»\"'(]+|[\s.,;:!?«»\"')]+$", "", c)
    return limpio.lower().startswith(frag.lower()) or limpio.lower().endswith(frag.lower())


def calidad(p, lexico=None):
    """Reglas de estilo de la temporada 2 (las clásicas de los crípticos)."""
    out = []
    c, a = p["c"], norm(p["a"])
    if p["t"] == "doble":
        if not (_borde(c, p["d"][0]) and _borde(c, p["d"][1])):
            out.append("en una doble, las dos definiciones van en los extremos")
    elif not any(_borde(c, d) for d in p["d"]):
        out.append("la definición debe ir al principio o al final")
    # la respuesta no puede verse entera como palabra suelta
    if any(norm(w) == a for w in re.findall(r"[\wÀ-ÿñÑ]+", c)):
        out.append("la respuesta aparece tal cual en la pista")
    if len(c) > 95:
        out.append(f"pista demasiado larga ({len(c)} caracteres)")
    if p["l"] not in (1, 2, 3, 4, 5):
        out.append("dificultad fuera de 1-5")
    if lexico and not lexico.existe(p["a"]):
        out.append("la respuesta no está en el diccionario")
    return out
