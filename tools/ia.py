"""Llamadas a la IA con razonamiento, y el filtro de español neutro.

La clave y la URL salen de ~/fenix/.env (DEEPSEEK_*: Deeprelay desde el 20-nov por la noche; antes Mistral).
Santi pidió usar solo deepseek-v4.1-flash por ahora: revisor y juez son el mismo modelo.
Modelos (piloto del 20-nov, 54 pistas con trampas): deepseek-v4-1-flash con razonamiento alto fue el mejor
revisor (12/12 trampas, 11/12 buenas, 13/14 españolismos) y el más barato; GLM 5.3 queda de segunda opinión.
"""
import json, os, re, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

ENV_IA = os.environ.get("CRIPTICO_ENV_IA", os.path.expanduser("~/fenix/.env"))   # el contenedor revisor lo monta aparte
REVISOR = "deeprelay/deepseek-v4.1-flash"
SEGUNDO = REVISOR
# USD por millón (entrada, salida) a precio de lista; en Deeprelay lo cubre el plan mensual hasta su cuota
PRECIO = {"deeprelay/deepseek-v4.1-flash": (0.0675, 0.27), "deeprelay/glm-5.3": (0.9, 2.83),
          "deepseek-v4-1-flash-1017": (0.3, 1.2), "zai-glm-5-3": (1.4, 4.4)}


def _env(nombre, defecto=None):
    for linea in open(ENV_IA, encoding="utf-8"):
        if linea.startswith(nombre + "="):
            return linea.split("=", 1)[1].strip().strip('"')
    if defecto is None:
        raise SystemExit(f"falta {nombre} en {ENV_IA}")
    return defecto


def clave():
    return _env("DEEPSEEK_API_KEY")


BASE = _env("DEEPSEEK_BASE_URL", "https://api.deeprelay.ai/v1").rstrip("/")


def _texto(msg):
    c = msg.get("content")
    if isinstance(c, str):
        return c
    return "".join(x.get("text", "") for x in (c or []) if isinstance(x, dict) and x.get("type") == "text")


class Gasto:
    def __init__(self, tope):
        self.tope, self.usd, self.ent, self.sal = tope, 0.0, 0, 0

    def suma(self, modelo, uso):
        pe, ps = PRECIO.get(modelo, (1.5, 5.0))
        self.ent += uso.get("prompt_tokens", 0)
        self.sal += uso.get("completion_tokens", 0)
        self.usd += uso.get("prompt_tokens", 0) * pe / 1e6 + uso.get("completion_tokens", 0) * ps / 1e6

    @property
    def agotado(self):
        return self.usd >= self.tope


def pedir_json(sistema, texto, modelo=REVISOR, razonamiento="high", max_tokens=32000, temperatura=None, intentos=3):
    """Devuelve (array JSON de la respuesta, uso). Reintenta si la respuesta no trae un array legible."""
    cuerpo = {"model": modelo, "max_tokens": max_tokens,
              "messages": [{"role": "system", "content": sistema}, {"role": "user", "content": texto}]}
    if razonamiento:
        cuerpo["reasoning_effort"] = razonamiento
    if temperatura is not None:
        cuerpo["temperature"] = temperatura
    uso_total = {}
    for n in range(intentos):
        try:
            req = urllib.request.Request(BASE + "/chat/completions", data=json.dumps(cuerpo).encode(),
                                         headers={"Authorization": "Bearer " + clave(), "Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=900) as r:
                j = json.load(r)
            for k, v in (j.get("usage") or {}).items():
                if isinstance(v, int):
                    uso_total[k] = uso_total.get(k, 0) + v
            m = re.search(r"\[.*\]", _texto(j["choices"][0]["message"]), re.S)
            if m:
                return json.loads(m.group(0)), uso_total
        except Exception as e:  # red, 429, JSON roto: espera y reintenta
            print("  ia:", repr(e)[:160], flush=True)
            time.sleep(4 * (n + 1))
    return [], uso_total


def en_paralelo(fn, lotes, hilos=6):
    with ThreadPoolExecutor(hilos) as ex:
        yield from ex.map(fn, lotes)


# ─────────────────────────────── español neutro (con sabor colombiano)
# palabras o giros de España que un latinoamericano no usaría en una pista
# (nevera, gafas, piso de edificio, tío/tía de familia, vale y molar también se dicen en Colombia: los juzga la IA)
ESPANA = re.compile(r"\b(coches?|ordenador(es)?|zumos?|m[oó]vil(es)?|patatas?|chaval\w*|guay|mola|molan|"
                    r"curr(o|ar|ando)|cog(er|e|es|en|i|ió|ido|ida|iendo|eré|ía)|chul[oa]s?|aparcar|melocot[oó]n\w*|judías|cacahuetes?|"
                    r"autob[uú]s(es)?|mechero|vosotr[oa]s|vuestr[oa]s?|os|pillar|flipar|majo|maja|pijo|gilipollas|tirita)\b", re.I)


def espanolismos(texto):
    return sorted({m.group(0).lower() for m in ESPANA.finditer(texto or "")})


GUIA_NEUTRO = """Español NEUTRO con sabor colombiano (público de Colombia y Latinoamérica):
- Usa carro (no coche), computador (no ordenador), celular (no móvil), jugo (no zumo), durazno (no melocotón),
  bus (no autobús), apartamento (no piso), papa (no patata), maní (no cacahuete), tomar o agarrar (nunca coger),
  parquear (no aparcar), encendedor (no mechero), llave del agua (no grifo), curita (no tirita), lentes o gafas.
- Nada de vosotros/os/vuestro, ni muletillas de España (vale, tío, chaval, mola, guay, chulo, pillar, currar).
- Se permite un guiño colombiano si es claro para cualquier latinoamericano (tinto, arepa, bacano, parce, chévere),
  pero sin groserías ni regionalismos oscuros."""
