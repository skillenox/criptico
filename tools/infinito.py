#!/usr/bin/env python3
"""Pistas del modo Infinito: la mecánica la arma y la verifica el código; DeepSeek solo escribe.

1. El léxico (tools/lexico.py) encuentra jugadas que funcionan de verdad para palabras comunes
   que están en el tesauro libre de LibreOffice (OpenThesaurus-es, LGPL, lexico/th_es_v2.dat):
   escondidas, anagramas, reversos, sustracciones, charadas, contenedores y dobles definiciones.
2. DeepSeek (por lotes, sin razonamiento, con el mismo prompt fijo para aprovechar la caché)
   pone la definición y la frase de superficie, o descarta la jugada si queda forzada.
3. El código comprueba la respuesta del modelo (el material está tal cual, la definición va en un
   extremo, no se regala la respuesta...) y arma la explicación.

Cada jugada se manda una sola vez: lo ya revisado queda en lexico/infinito_cache.jsonl.
Mientras alguien juega no se llama a ninguna IA.

v2 (20-nov): con --v2 el revisor con razonamiento (ia.REVISOR) escribe hasta 3 versiones por jugada en español
neutro con sabor colombiano (lexico/infinito_cache_v2.jsonl); armar() usa la primera que pasa la verificación y no
tiene españolismos, y si ninguna sirve, la de v1 (solo si también es neutra).

Uso:  python3 -I tools/infinito.py --respuestas 2500 --tope-usd 0.40
      python3 -I tools/infinito.py --v2 --tope-usd 40       (reescribe con razonamiento)
      python3 -I tools/infinito.py --solo-armar      (rehace api/datos/infinito.json con la caché)
"""
import argparse, hashlib, json, os, random, re, sys, time, urllib.request
from collections import Counter, defaultdict

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import lexico as L  # noqa: E402
import ia  # noqa: E402

LEX = os.path.join(AQUI, "..", "lexico")
TESAURO = os.path.join(LEX, "th_es_v2.dat")
CACHE = os.path.join(LEX, "infinito_cache.jsonl")
CACHE2 = os.path.join(LEX, "infinito_cache_v2.jsonl")
SALIDA = os.path.join(AQUI, "..", "api", "datos", "infinito.json")
ENV_IA = os.path.expanduser("~/fenix/.env")      # la misma clave de DeepSeek que Fénix y PakoCoin

VETADAS = set("""puta puto mierda coño culo polla verga joder marica maricon pene vagina teta tetas cojon cojones
follar ramera prostituta zorra perra cabron gilipollas idiota imbecil subnormal retrasado negro negra gitano
indio mongolico pajero pendejo chingar mamar orto ojete teton nazi judio moro sudaca puton putada violar
violacion suicidio suicida matar asesinar asesino droga cocaina heroina""".split())


def norm(s):
    return L.norm(s)


def raiz(a, b):
    a, b = norm(a), norm(b)
    return bool(a and b) and (a[:4] == b[:4] or a in b or b in a)


def leer_tesauro():
    sin = {}
    with open(TESAURO, encoding="latin-1") as f:
        f.readline()
        while True:
            cab = f.readline()
            if not cab:
                break
            pal, n = cab.rstrip("\n").rsplit("|", 1)
            for _ in range(int(n)):
                f.readline()
            if " " not in pal.strip():
                sin[norm(pal)] = True
    return sin


class Lex:
    def __init__(self):
        self.c8 = [w for w in L.comunes(8000, 2) if w not in VETADAS]
        self.s8 = set(self.c8)
        self.s15 = set(L.comunes(15000, 3)) - VETADAS
        self.ana = defaultdict(list)
        for w in L.comunes(20000, 3):
            if w not in VETADAS:
                self.ana["".join(sorted(w))].append(w)
        self.fin, self.ini = defaultdict(list), defaultdict(list)
        for w in self.c8:
            for k in range(1, min(len(w), 8) + 1):
                self.fin[w[-k:]].append(w)
                self.ini[w[:k]].append(w)


B = L.bonita
U = lambda w: B(w).upper()  # noqa: E731


# ───────────────────────────────────────── jugadas (mecánica verificada)
def j_oculta(w, lx, rnd):
    ops = []
    for k in range(2, len(w) - 1):                 # al menos dos letras a cada lado: si no, se ve
        for x in lx.fin.get(w[:k], [])[:80]:
            if len(x) <= k or x == w:
                continue
            for y in lx.ini.get(w[k:], [])[:80]:
                if y != w and not raiz(y, w) and not raiz(x, w):
                    ops.append((L.rango(x) + L.rango(y), x, y, k))
    if not ops:
        return None
    ops.sort()
    _, x, y, k = rnd.choice(ops[:8])
    frase = f"{B(x)} {B(y)}"
    return {"t": "oculta", "l": 1, "mat": [frase], "pista": f"escondida en «{frase}»",
            "_marca": x[: len(x) - k] + w.upper() + y[len(w) - k:]}


def j_anagrama(w, lx, rnd):
    otros = [x for x in lx.ana.get("".join(sorted(w)), []) if x != w and not raiz(x, w)]
    if not otros:
        return None
    x = rnd.choice(sorted(otros, key=L.rango)[:3])
    return {"t": "anagrama", "l": 1, "mat": [B(x)], "pista": f"anagrama de «{B(x)}» (cítala tal cual)", "_x": x}


def j_reverso(w, lx, rnd):
    r = w[::-1]
    if r == w or r not in lx.s15 or raiz(r, w):
        return None
    return {"t": "reverso", "l": 2, "pista": f"{U(r)} al revés (cita «{B(r)}» o defínela)", "_x": r}


def j_sustraccion(w, lx, rnd):
    # solo palabras de diccionario (nada de «recordará» sin final) y sin plurales ni infinitivos obvios
    c = [("cabeza", ch + w) for ch in "abcdefghijlmnopqrstuvz" if ch + w in lx.s15 and L.es_lema(ch + w)]
    c += [("cola", w + ch) for ch in "abcdeilmnotuyz" if w + ch in lx.s15 and L.es_lema(w + ch)]
    if not c:
        return None
    k, x = rnd.choice(sorted(c, key=lambda t: L.rango(t[1]))[:3])
    quita = "sin la primera letra" if k == "cabeza" else "sin la última letra"
    return {"t": "sustraccion", "l": 2, "pista": f"{U(x)} {quita} (cita «{B(x)}» o defínela)", "_x": x, "_k": k}


def j_charada(w, lx, rnd):
    ps = [(w[:k], w[k:]) for k in range(2, len(w) - 1) if w[:k] in lx.s8 and w[k:] in lx.s8
          and min(len(w[:k]), len(w[k:])) >= 3]
    if not ps:
        return None
    a, b = rnd.choice(sorted(ps, key=lambda t: L.rango(t[0]) + L.rango(t[1]))[:3])
    return {"t": "charada", "l": 2, "pista": f"{U(a)} + {U(b)} (define cada trozo)", "_a": a, "_b": b}


def j_contenedor(w, lx, rnd):
    ops = []
    for i in range(1, len(w) - 1):
        for j in range(i + 1, len(w)):
            dentro, fuera = w[i:j], w[:i] + w[j:]
            if len(fuera) >= 3 and fuera in lx.s8 and (dentro in lx.s8 or len(dentro) == 1) and not raiz(fuera, w):
                ops.append((L.rango(fuera) + (50 if len(dentro) == 1 else L.rango(dentro)), fuera, dentro, i))
    if not ops:
        return None
    _, fuera, dentro, i = rnd.choice(sorted(ops)[:3])
    pieza = f"la {dentro}" if len(dentro) == 1 else U(dentro)
    return {"t": "contenedor", "l": 3, "pista": f"{U(fuera)} con {pieza} dentro: {fuera[:i].upper()}({dentro.upper()}){fuera[i:].upper()} (define o cita cada parte)",
            "_f": fuera, "_d": dentro, "_i": i}


def j_doble(w, lx, rnd):
    return {"t": "doble", "l": 2, "pista": "doble definición: dos sentidos distintos de la palabra"}


JUGADAS = {"oculta": j_oculta, "anagrama": j_anagrama, "reverso": j_reverso, "sustraccion": j_sustraccion,
           "charada": j_charada, "contenedor": j_contenedor, "doble": j_doble}
PREFERENCIA = ["charada", "contenedor", "reverso", "sustraccion", "anagrama", "oculta", "doble"]


# palabras gramaticales: no dan buenas respuestas
FUNCION = set("""porque donde adonde fuera dentro despues antes menos aunque mientras cuando entonces tambien tampoco
todavia siempre nunca ademas quizas quiza acaso apenas luego ahora aqui alli ahi asi tanto cuanto como cual cuales
quien quienes cuyo nadie nada algo alguien alguno ninguno ninguna cualquier cualquiera mucho muchos poco pocos
demasiado bastante todo todos otro otros mismo misma este esta estos aquel aquella sobre hacia hasta desde segun
contra entre durante mediante excepto salvo incluso solamente""".split())


def respuestas(sin, n):
    cand = sorted((L.rango(w), w) for w in sin if 4 <= len(w) <= 10 and w.isalpha() and w not in VETADAS
                  and w not in FUNCION and not w.endswith("mente") and L.rango(w) <= 15000 and L.es_lema(w))
    return [w for _, w in cand[:n]]


def jugadas_de(w, lx, rnd, maximo=2):
    """Hasta 'maximo' jugadas de tipos distintos, las más vistosas primero (la doble siempre está)."""
    out = []
    rnd = random.Random(w)          # semilla por palabra: la misma jugada siempre (y la caché sirve)
    for t in PREFERENCIA:
        j = JUGADAS[t](w, lx, rnd)
        if j:
            j.update(a=w)
            j["k"] = hashlib.sha1(f"{w}|{t}|{j['pista']}".encode()).hexdigest()[:10]
            out.append(j)
        if len(out) >= maximo:
            break
    return out


# ───────────────────────────────────────── DeepSeek
SISTEMA = """Eres editor de pistas crípticas en castellano (estilo crucigrama críptico). Para cada línea
«k|RESPUESTA|tipo|jugada» escribe UNA pista corta (máx. 12 palabras) o descártala.

Reglas:
- La definición es un sinónimo o perífrasis breve y exacta de la RESPUESTA (1-4 palabras), y va al PRINCIPIO
  o al FINAL de la pista. No puede contener la respuesta ni palabras de su misma familia.
- La jugada se respeta exactamente. Si dice «cita» y das la palabra tal cual, ponla entre comillas «»; si la defines,
  usa una definición clara y corta de ESA palabra (no de la respuesta).
- Usa un indicador natural: anagrama (revuelto, en desorden, a la deriva…), escondida (en, dentro de, oculto en…),
  reverso (al revés, de vuelta, que regresa…), sustracción (sin cabeza, decapitado, sin final, sin cola…),
  charada (y, con, más, seguido de…), contenedor (dentro de, en, abraza, acoge, rodea…).
- Doble definición: dos definiciones de sentidos distintos unidas por «y» o «o», sin indicador.
- Que la frase suene lo más natural posible. Si la RESPUESTA es rara, ofensiva, un nombre propio, o la jugada no
  admite una pista decente, descártala con {"k":…,"ok":0}.

Devuelve SOLO un array JSON, un objeto por línea, con claves cortas:
{"k","ok":1,"c":pista,"d":[definición(es) tal cual aparecen en c],"i":indicador tal cual en c (o ""),
 "m":[material tal cual en c: la frase citada, o el texto que define cada trozo, en orden]}
Ejemplos:
x1|SOLDAR|charada|SOL + DAR (define cada trozo) → {"k":"x1","ok":1,"c":"Unir metales: astro y entregar","d":["Unir metales"],"i":"y","m":["astro","entregar"]}
x2|TARDE|oculta|escondida en «estar de moda» → {"k":"x2","ok":1,"c":"Parte del día presente en «estar de moda»","d":["Parte del día"],"i":"presente en","m":["estar de moda"]}
x3|ALMA|sustraccion|CALMA sin la primera letra → {"k":"x3","ok":1,"c":"Espíritu: calma decapitada","d":["Espíritu"],"i":"decapitada","m":["calma"]}
x4|SIERRA|doble|doble definición → {"k":"x4","ok":1,"c":"Herramienta de carpintero y cordillera","d":["Herramienta de carpintero","cordillera"],"i":"","m":[]}"""


SISTEMA2 = """Eres el mejor autor de crucigramas crípticos en español. Para cada línea «k|RESPUESTA|tipo|jugada» escribe
HASTA TRES pistas distintas, de la más ingeniosa a la menos, o descarta la jugada.

""" + ia.GUIA_NEUTRO + """

Qué hace buena a una pista críptica:
- La superficie se lee como una frase con sentido propio (un titular, una escena, un consejo) que despista:
  el lector piensa en otra cosa y la solución le llega con un «¡ah!».
- La definición es exacta y breve (1-4 palabras), al PRINCIPIO o al FINAL, sin la respuesta ni palabras de su familia.
- La jugada se respeta exactamente, letra por letra. Si la jugada dice «cita» y das la palabra tal cual, va entre comillas «»;
  si la defines, con una definición clara y corta de ESA palabra (no de la respuesta).
- Indicador natural y que encaje en la frase: anagrama (revuelto, alborotado, a la deriva, hecho trizas, bailando…),
  escondida (en, dentro de, oculto en, guarda, esconde…), reverso (al revés, de vuelta, que regresa, en retroceso…),
  sustracción (sin cabeza, decapitado, sin final, sin cola…), charada (y, con, más, junto a, tras…),
  contenedor (dentro de, en, abraza, acoge, rodea, guarda…).
- Doble definición: dos sentidos DISTINTOS de la palabra (no dos sinónimos del mismo sentido), sin indicador.
- Máximo 12 palabras. Nada de temas ofensivos. Si la RESPUESTA es rara, ofensiva, un nombre propio, o la jugada
  no admite una pista decente, descártala con {"k":…,"ok":0}.
Antes de responder, COMPRUEBA letra por letra cada pista: en una escondida las letras deben ir seguidas; en un anagrama,
el material debe tener exactamente las mismas letras.

Devuelve SOLO un array JSON, un objeto por línea:
{"k","ok":1,"ops":[{"c":pista,"d":[definición(es) tal cual aparecen en c],"i":indicador tal cual en c (o ""),
 "m":[material tal cual en c: la frase citada, o el texto que define cada trozo, en orden]}, …]}
Ejemplos:
x1|SOLDAR|charada|SOL + DAR (define cada trozo) → {"k":"x1","ok":1,"ops":[{"c":"Astro y entregar: unir metales","d":["unir metales"],"i":"y","m":["Astro","entregar"]}]}
x2|TARDE|oculta|escondida en «estar de moda» → {"k":"x2","ok":1,"ops":[{"c":"Parte del día que pasa por estar de moda","d":["Parte del día"],"i":"que pasa por","m":["estar de moda"]}]}
x3|ALMA|sustraccion|CALMA sin la primera letra → {"k":"x3","ok":1,"ops":[{"c":"Espíritu: calma decapitada","d":["Espíritu"],"i":"decapitada","m":["calma"]}]}
x4|SIERRA|doble|doble definición → {"k":"x4","ok":1,"ops":[{"c":"Herramienta de carpintero y cordillera","d":["Herramienta de carpintero","cordillera"],"i":"","m":[]}]}"""


def leer_cache2():
    out = {}
    if os.path.exists(CACHE2):
        for linea in open(CACHE2, encoding="utf-8"):
            if linea.strip():
                r = json.loads(linea)
                out[r["k"]] = r
    return out


def elegir(j, cache, cache2):
    """La mejor versión verificada y neutra de la jugada: primero las de v2 (en su orden), luego la de v1."""
    r2 = (cache2.get(j["k"]) or {}).get("r") or {}
    for op in (r2.get("ops") or []) if r2.get("ok") else []:
        if isinstance(op, dict):
            i = op.get("i")
            if isinstance(i, list):                  # a veces el modelo manda el indicador como lista
                op = {**op, "i": i[0] if len(i) == 1 else ""}
            p = validar(j, {"ok": 1, **op})
            if p and not ia.espanolismos(p["c"]):
                return p
    p = validar(j, cache.get(j["k"], {}).get("r"))
    return p if p and not ia.espanolismos(p["c"]) else None


def reescribir(jugadas, a):
    """v2: el revisor con razonamiento reescribe todo (en paralelo, con tope de gasto)."""
    cache2 = leer_cache2()
    faltan = [j for j in jugadas if j["k"] not in cache2]
    print(len(faltan), "jugadas por reescribir con", ia.REVISOR, flush=True)
    gasto = ia.Gasto(a.tope_usd)
    lotes = [faltan[n:n + a.lote] for n in range(0, len(faltan), a.lote)][:a.max_lotes]

    def uno(lote):
        if gasto.agotado:
            return lote, [], {}
        texto = "\n".join(f"{j['k']}|{U(j['a'])}|{j['t']}|{j['pista']}" for j in lote)
        rs, uso = ia.pedir_json(SISTEMA2, texto, max_tokens=60000)
        return lote, rs, uso

    hechos = 0
    for lote, rs, uso in ia.en_paralelo(uno, lotes, hilos=a.hilos):
        gasto.suma(ia.REVISOR, uso)
        por_k = {r.get("k"): r for r in rs if isinstance(r, dict)}
        if not por_k:
            continue
        with open(CACHE2, "a", encoding="utf-8") as f:
            for j in lote:
                if j["k"] in por_k:
                    f.write(json.dumps({"k": j["k"], "r": por_k[j["k"]]}, ensure_ascii=False) + "\n")
        hechos += 1
        ok = sum(1 for j in lote if elegir(j, {}, {j["k"]: {"r": por_k.get(j["k"])}}))
        print(f"lote {hechos}/{len(lotes)}: {ok}/{len(lote)} válidas · ≈{gasto.usd:.2f} USD", flush=True)
    if gasto.agotado:
        print("tope de gasto alcanzado")


def env_ia():
    cfg = {}
    for linea in open(ENV_IA, encoding="utf-8"):
        if "=" in linea and not linea.startswith("#"):
            k, v = linea.strip().split("=", 1)
            cfg[k] = v.strip().strip('"')
    return cfg["DEEPSEEK_API_KEY"], cfg.get("DEEPSEEK_BASE_URL", "https://api.deepseek.com/v1").rstrip("/"), \
        cfg.get("DEEPSEEK_MODEL", "deepseek-flash")


def pedir(lote, cfg):
    clave, base, modelo = cfg
    texto = "\n".join(f"{j['k']}|{U(j['a'])}|{j['t']}|{j['pista']}" for j in lote)
    cuerpo = {"model": modelo, "temperature": 0.7, "max_tokens": 90 * len(lote) + 200,
              **({"thinking": {"type": "disabled"}} if re.search(r"opencode|deepseek\.com", base) else {}),
              "messages": [{"role": "system", "content": SISTEMA}, {"role": "user", "content": texto}]}
    req = urllib.request.Request(base + "/chat/completions", data=json.dumps(cuerpo).encode(), method="POST",
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer " + clave,
                                          "x-opencode-session": "criptico-infinito"})
    with urllib.request.urlopen(req, timeout=180) as r:
        j = json.load(r)
    txt = j["choices"][0]["message"]["content"]
    m = re.search(r"\[.*\]", txt, re.S)
    return (json.loads(m.group(0)) if m else []), j.get("usage", {})


# ───────────────────────────────────────── verificación y armado
def raiz_en(frase, w):
    """¿La frase usa la palabra o una de su familia?"""
    return any(raiz(x, w) for x in re.findall(r"[\wáéíóúüñ]+", frase.lower()) if len(x) >= 3)


def extremo(c, d):
    cn, dn = norm(c), norm(d)
    return cn.startswith(dn) or cn.endswith(dn)


def validar(j, r):
    """La pista del modelo, comprobada, en el formato de puzzles.json; o None."""
    if not r or not r.get("ok"):
        return None
    c, d, i, m = (r.get("c") or "").strip(), r.get("d") or [], (r.get("i") or "").strip(), r.get("m") or []
    if not c or len(c) > 95 or not isinstance(d, list) or not isinstance(m, list) or not d:
        return None
    w = j["a"]
    frags = d + m + ([i] if i else [])
    if any(not isinstance(x, str) or not x.strip() or x.lower() not in c.lower() for x in frags):
        return None
    if any(raiz(x, w) for x in d) or any(norm(x) == norm(w) for x in m):
        return None
    sin_mat = c
    for x in m:
        sin_mat = re.sub(re.escape(x), " ", sin_mat, flags=re.I)
    if norm(w) in norm(sin_mat):
        return None
    t = j["t"]
    if t == "doble":
        if len(d) != 2 or raiz(d[0], d[1]) or not (extremo(c, d[0]) and extremo(c, d[1])):
            return None
    else:
        if len(d) != 1 or not extremo(c, d[0]) or not i:
            return None
    if t in ("oculta", "anagrama") and (len(m) != 1 or norm(m[0]) != norm(j["mat"][0])):
        return None
    if t in ("charada", "contenedor") and len(m) != 2:
        return None
    if t in ("reverso", "sustraccion") and len(m) != 1:
        return None
    A = U(w)
    D = d[0]
    if t == "oculta":
        x = f"«{D}» es la definición. «{i}» avisa de que está escondida: {j['_marca']} → {A}."
    elif t == "anagrama":
        x = f"«{D}» es la definición. «{i}» avisa de un anagrama: las letras de {U(j['_x'])} reordenadas dan {A}."
    elif t == "reverso":
        x = f"«{D}» es la definición. {m[0]} = {U(j['_x'])}, que leído al revés («{i}») da {A}."
    elif t == "sustraccion":
        quita = "la primera letra" if j["_k"] == "cabeza" else "la última letra"
        x = f"«{D}» es la definición. {m[0]} = {U(j['_x'])}; le quitan {quita} («{i}») y queda {A}."
    elif t == "charada":
        x = f"«{D}» es la definición. {m[0]} = {U(j['_a'])}; {m[1]} = {U(j['_b'])}. {U(j['_a'])} + {U(j['_b'])} = {A}."
    elif t == "contenedor":
        f, dd, k = j["_f"], j["_d"], j["_i"]
        x = f"«{D}» es la definición. La parte de fuera es {f.upper()} y la de dentro {dd.upper()} («{i}»): " \
            f"{f[:k].upper()}({dd.upper()}){f[k:].upper()} → {A}."
    else:
        x = f"Dos definiciones de la misma palabra: «{d[0]}» y «{d[1]}» → {A}."
    s = dificultad(w, t, c, m)
    return {"id": f"inf-{j['k']}", "a": norm(w).upper(), "ab": A, "c": c, "t": t, "d": d, "i": [i] if i else [],
            "f": m, "x": x, "n": "", "l": estrellas(s), "s": s}


def estrellas(s):
    """De la dificultad interna (1 a ~6,3) a las 5 estrellas que ve el jugador."""
    return 1 if s < 2.2 else 2 if s < 3.4 else 3 if s < 4.4 else 4 if s < 5.4 else 5


S_DE_ESTRELLAS = {1: 1.6, 2: 2.8, 3: 3.9, 4: 4.9, 5: 5.8}   # pistas del taller (tools/autor.py): s según su nivel


BASE_TIPO = {"oculta": 1.0, "anagrama": 1.4, "doble": 2.0, "sustraccion": 1.9, "reverso": 1.9, "charada": 2.4,
             "contenedor": 2.8}


def dificultad(w, t, c, m):
    """De 1 (muy fácil) a ~5.5: tipo + rareza de la respuesta + largo + material escondido tras definiciones."""
    r = L.rango(w)
    s = BASE_TIPO[t]
    s += 0 if r < 1500 else .5 if r < 4000 else 1.0 if r < 8000 else 1.6
    s += .5 if len(w) >= 8 else 0
    if t in ("reverso", "sustraccion", "charada", "contenedor"):
        citado = sum(1 for x in m if f"«{x}»".lower() in c.lower())
        s += .6 * (len(m) - citado)            # cada trozo que hay que adivinar por su definición
    return round(s, 2)


def leer_cache():
    out = {}
    if os.path.exists(CACHE):
        for linea in open(CACHE, encoding="utf-8"):
            if linea.strip():
                r = json.loads(linea)
                out[r["k"]] = r
    return out


TEMAS_VETADOS = re.compile(r"hach[ií]s|marihuana|coca[ií]na|hero[ií]na|droga|porro|cocaína|sexo|sexual|cad[aá]ver|suicid", re.I)


REVISION = os.path.join(LEX, "revision_cache.jsonl")
# una pista clásica no lleva juego de palabras (a veces la IA se contagia del críptico)
JUEGO_EN_CLASICA = re.compile(r"[«»'\"]|desorden|revuelt|al rev[eé]s|escondid|oculta? en|letra metida|anagrama|sin cabeza|sin final|dentro de", re.I)


def leer_revision():
    """{id: {n, c, p}} de tools/revisar.py (nota de la pista, qué tan conocida es la palabra, pista clásica)."""
    out = {}
    if os.path.exists(REVISION):
        for linea in open(REVISION, encoding="utf-8"):
            if linea.strip():
                r = json.loads(linea)
                out[r["k"]] = r
    return out


def armar(jugadas, cache, salida=None):
    pistas, vistas = {}, set()
    rev = leer_revision()
    cache2 = leer_cache2()
    validas = []
    for p in (elegir(j, cache, cache2) for j in jugadas):
        if not p or TEMAS_VETADOS.search(p["c"]):
            continue
        r = rev.get(p["id"])
        if r:
            if r["n"] <= 2 or r["c"] <= 2:          # la revisión la tumbó: definición mala o palabra rara
                continue
            p["n_rev"], p["c_rev"] = r["n"], r["c"]
            p["s"] = round(p["s"] + (5 - r["c"]) * .45 + (4 - r["n"]) * .25, 2)   # palabra menos conocida = más difícil
            p["l"] = estrellas(p["s"])
            clasica = (r.get("p") or "").strip().rstrip(".")
            if clasica and len(clasica) <= 95 and not raiz_en(clasica, p["a"]) and not JUEGO_EN_CLASICA.search(clasica):
                p["cl"] = clasica[:1].upper() + clasica[1:]
        validas.append(p)
    con_otra = {p["a"] for p in validas if p["t"] != "doble"}
    for p in validas:
        # la doble definición es la jugada más floja: solo si la palabra no tiene otra
        if p["t"] == "doble" and p["a"] in con_otra:
            continue
        if (p["a"], p["t"]) not in vistas:             # nunca dos iguales
            vistas.add((p["a"], p["t"]))
            pistas[p["id"]] = p
    # las pistas difíciles y expertas escritas a mano (tools/dificiles) también viven aquí: salen en lo hondo
    import dificiles
    pistas.update(dificiles.para_infinito())
    # y las del taller (tools/autor.py): ingeniosas, verificadas y juzgadas; las de 4-5★ cuentan como «a mano»
    import autor
    ya = {(p["a"], p["c"]) for p in pistas.values()}
    try:   # las que salen en la temporada 3 del reto diario no se repiten aquí
        diario = {p["a"] for p in json.load(open(os.path.join(AQUI, "..", "api", "datos", "puzzles.json"), encoding="utf-8"))["pistas"].values()
                  if p.get("temp") == 3}
    except FileNotFoundError:
        diario = set()
    for p in autor.aprobadas():
        if (letra := autor.letras(p["a"])) and (letra, p["c"]) not in ya and letra not in diario:
            l = p["l"]
            pistas[p["id"]] = {"id": p["id"], "a": letra, "ab": L.bonita(p["a"].lower()).upper(), "c": p["c"], "t": p["t"],
                               "d": p["d"], "i": p["i"], "f": p["f"], "x": p["x"], "n": "", "l": l,
                               "s": S_DE_ESTRELLAS[l], "n_rev": p.get("nota") or 4, "c_rev": 4, "cl": "",
                               **({"nivel": "dificil" if l == 4 else "experto"} if l >= 4 else {})}
    # sin comillas: el material no se señala (Santi, 15-nov); la explicación sí las conserva
    for q in pistas.values():
        q["c"] = re.sub(r"\s+", " ", q["c"].replace("«", "").replace("»", "")).strip()
    with open(salida or SALIDA, "w", encoding="utf-8") as f:
        json.dump({"version": 1, "pistas": pistas}, f, ensure_ascii=False, separators=(",", ":"))
    print(len(pistas), "pistas válidas →", salida or SALIDA)
    print("  por tipo:", dict(Counter(p["t"] for p in pistas.values())))
    print("  por nivel:", dict(Counter(p["l"] for p in pistas.values())))
    print("  dificultad:", dict(sorted(Counter(int(p["s"]) for p in pistas.values()).items())))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--respuestas", type=int, default=2500)
    ap.add_argument("--lote", type=int, default=30)
    ap.add_argument("--tope-usd", type=float, default=0.40)
    ap.add_argument("--solo-armar", action="store_true")
    ap.add_argument("--max-lotes", type=int, default=10 ** 6)
    ap.add_argument("--v2", action="store_true", help="reescribir con el revisor con razonamiento")
    ap.add_argument("--hilos", type=int, default=6)
    ap.add_argument("--salida", default=None, help="escribir el banco en otro archivo (para probar)")
    a = ap.parse_args()

    rnd = random.Random(20261115)
    sin, lx = leer_tesauro(), Lex()
    jugadas = [j for w in respuestas(sin, a.respuestas) for j in jugadas_de(w, lx, rnd)]
    print(len(jugadas), "jugadas verificadas para", a.respuestas, "respuestas")
    cache = leer_cache()
    if a.v2:
        reescribir(jugadas, a)
        return                      # el banco se rehace aparte con --solo-armar, tras revisar la caché
    elif not a.solo_armar:
        cfg = env_ia()
        faltan = [j for j in jugadas if j["k"] not in cache]
        rnd.shuffle(faltan)
        # precio de lista de un modelo flash (USD por millón): caro a propósito para no pasarse
        gasto, ent, sal = 0.0, 0, 0
        for n in range(0, min(len(faltan), a.max_lotes * a.lote), a.lote):
            lote = faltan[n:n + a.lote]
            try:
                rs, uso = pedir(lote, cfg)
            except Exception as e:
                print("lote falló:", repr(e)[:200]); time.sleep(5); continue
            ent += uso.get("prompt_tokens", 0); sal += uso.get("completion_tokens", 0)
            gasto = ent * 0.30 / 1e6 + sal * 1.20 / 1e6
            por_k = {r.get("k"): r for r in rs if isinstance(r, dict)}
            with open(CACHE, "a", encoding="utf-8") as f:
                for j in lote:
                    f.write(json.dumps({"k": j["k"], "r": por_k.get(j["k"])}, ensure_ascii=False) + "\n")
                    cache[j["k"]] = {"r": por_k.get(j["k"])}
            ok = sum(1 for j in lote if validar(j, por_k.get(j["k"])))
            print(f"lote {n // a.lote + 1}: {ok}/{len(lote)} válidas · tokens {ent}+{sal} · ≈{gasto:.3f} USD", flush=True)
            if gasto >= a.tope_usd:
                print("tope de gasto alcanzado"); break
    armar(jugadas, cache, a.salida)


if __name__ == "__main__":
    main()
