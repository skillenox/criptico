"""Reglas del juego: pistas, puntos, combos, rachas, recompensas, logros, Elo y repaso.

Todo se calcula en el servidor: el navegador nunca recibe la respuesta de una pista
que no esté resuelta o revelada.
"""
import json, os, re, unicodedata
from datetime import date, datetime, timedelta, timezone

BOGOTA = timezone(timedelta(hours=-5))          # Colombia no cambia de hora
DATOS = os.environ.get("CRIPTICO_DATOS", os.path.join(os.path.dirname(__file__), "..", "datos", "puzzles.json"))


def ahora():
    return datetime.now(BOGOTA)


def hoy():
    return ahora().date()


def iso(d):
    return d.isoformat()


def norm(s):
    s = (s or "").lower().replace("ñ", "\x01")
    s = "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")
    return "".join(c for c in s if c.isalpha() or c == "\x01").replace("\x01", "ñ")


# ───────────────────────────────────────── datos
with open(DATOS, encoding="utf-8") as f:
    D = json.load(f)
P = D["pistas"]
TYPES = D["types"]
ESC = {e["id"]: e for e in D["escaleras"]}
MET = {m["id"]: m for m in D["metas"]}
SEMANAS = sorted(D["semanas"], key=lambda s: s["inicio"])
DIAS = D["dias"]
FECHAS = sorted(DIAS)

# de qué contexto sale cada pista
CTX = {}
for f, ids in DIAS.items():
    for k in ids: CTX[k] = ("dia", f)
for e in D["escaleras"]:
    for k in e["pasos"]: CTX[k] = ("escalera", e["id"])
for m in D["metas"]:
    for k in m["items"]: CTX[k] = ("meta", m["id"])

PASOS = {"doble": ["tipo", "def", "letra"]}
PASOS_STD = ["tipo", "def", "ind", "letra"]
BASE = {1: 10, 2: 20, 3: 30, 4: 45, 5: 60}           # estrellas (4 y 5 desde el 20-nov)
F_AYUDA = [1, 0.75, 0.55, 0.4, 0.25]
ARCHIVO = 0.5                                    # lo viejo vale la mitad

NIVELES = [(0, "Aprendiz"), (150, "Curioso"), (400, "Descifrador"), (900, "Detective"), (1800, "Sabueso"),
           (3500, "Enigmista"), (6000, "Oráculo"), (10000, "Gran maestro")]

LOGROS = {
    "primera":    ("Primer descifrado", "Resuelve tu primera pista.", "🔓"),
    "reto":       ("Reto cumplido", "Supera un reto diario (7 de 10).", "🎯"),
    "completo":   ("Diez de diez", "Resuelve las 10 pistas de un día.", "💯"),
    "perfecto":   ("Mente limpia", "Las 10 de un día sin pedir ayuda.", "🧠"),
    "racha3":     ("En racha", "Tres días seguidos superando el reto.", "🔥"),
    "racha7":     ("Una semana", "Siete días seguidos.", "📅"),
    "racha14":    ("Quincena", "Catorce días seguidos.", "⚡"),
    "racha30":    ("Imparable", "Treinta días seguidos.", "🏔️"),
    "combo5":     ("Combo ×5", "Cinco pistas seguidas sin ayudas.", "✨"),
    "combo10":    ("Combo ×10", "Diez seguidas sin ayudas.", "💫"),
    "combo20":    ("Combo ×20", "Veinte seguidas sin ayudas.", "🌟"),
    "escalera":   ("Escalador", "Completa una escalera.", "🪜"),
    "meta":       ("Metamente", "Resuelve la respuesta final de una meta.", "🧩"),
    "tipos":      ("Políglota críptico", "Una pista sin ayudas de cada uno de los 10 tipos.", "🗝️"),
    "especialista": ("Especialista", "Quince pistas limpias del mismo tipo.", "🎓"),
    "cien":       ("Centenario", "Cien pistas resueltas.", "📜"),
    "quinientas": ("Biblioteca viva", "Quinientas pistas resueltas.", "🏛️"),
    "madrugador": ("Madrugador", "Resuelve una pista antes de las 7 de la mañana.", "🌅"),
    "nocturno":   ("Búho", "Resuelve una pista después de las 11 de la noche.", "🦉"),
    "relampago":  ("Relámpago", "Resuelve una pista en menos de 20 segundos sin ayudas.", "⚡"),
    "archivista": ("Archivista", "Resuelve 20 pistas del archivo.", "🗄️"),
    "repaso":     ("Memoria de elefante", "Acierta 10 pistas en el repaso.", "🐘"),
    "gimnasio":   ("Ojo de halcón", "Acierta 100 indicadores en el gimnasio.", "🦅"),
}


def nivel(puntos):
    actual, sig = NIVELES[0], None
    for i, (umbral, nombre) in enumerate(NIVELES):
        if puntos >= umbral:
            actual = (umbral, nombre)
            sig = NIVELES[i + 1] if i + 1 < len(NIVELES) else None
    return {"n": NIVELES.index(actual) + 1, "nombre": actual[1], "desde": actual[0],
            "hasta": sig[0] if sig else None, "siguiente": sig[1] if sig else None}


# ───────────────────────────────────────── calendario
def semana_de(f):
    """La entrada de semanas vigente en la fecha f (o None)."""
    s = None
    for x in SEMANAS:
        if x["inicio"] <= iso(f): s = x
    return s


def dia_disponible(fecha_iso):
    return fecha_iso in DIAS and fecha_iso <= iso(hoy())


def contexto(pid):
    """('dia', fecha) / ('escalera', id) / ('meta', id) y si está disponible y si es 'de hoy'."""
    tipo, ref = CTX[pid]
    h = iso(hoy())
    if tipo == "dia":
        return tipo, ref, ref <= h, ref == h
    s = semana_de(hoy())
    activa = bool(s and s["escalera" if tipo == "escalera" else "meta"] == ref)
    publicada = any(x["escalera" if tipo == "escalera" else "meta"] == ref and x["inicio"] <= h for x in SEMANAS)
    return tipo, ref, publicada, activa


def dia_de_hoy():
    """Si se acabó el banco, se repiten días de la temporada 2 (y la API lo avisa en /salud)."""
    h = iso(hoy())
    if h in DIAS: return h, False
    t2 = [f for f in FECHAS if f >= "2026-11-09"]
    k = (date.fromisoformat(h) - date.fromisoformat(t2[-1])).days - 1
    return t2[k % len(t2)], True


def dias_restantes():
    return max(0, (date.fromisoformat(FECHAS[-1]) - hoy()).days)


# ───────────────────────────────────────── qué ve el navegador de una pista
def pasos(p):
    return PASOS.get(p["t"], PASOS_STD)


def enumeracion(p):
    return [len(norm(p["a"]))]


def publica(pid, prog=None, ayudas_anon=0):
    """La pista sin respuesta, más lo que ya se ha ganado ver."""
    p = P[pid]
    st = dict(prog) if prog else None
    estado = st["estado"] if st else "abierta"
    vistos = st["ayudas"] if st else ayudas_anon
    o = {"id": pid, "c": p["c"], "e": enumeracion(p), "l": p["l"], "valor": BASE[p["l"]],
         "estado": estado, "ayudas": vistos, "pasos": len(pasos(p)),
         "fallos": st["fallos"] if st else 0, "puntos": st["puntos"] if st else 0}
    o.update(revelar_hasta(pid, vistos if estado == "abierta" else 99))
    if estado != "abierta":
        o.update(solucion(pid))
    return o


def revelar_hasta(pid, n):
    """Contenido de las ayudas 1..n."""
    p = P[pid]; out = {}
    for k in pasos(p)[:n]:
        if k == "tipo":
            out["tipo"] = {"id": p["t"], "n": TYPES[p["t"]]["n"], "h": TYPES[p["t"]]["h"]}
        elif k == "def":
            out["def"] = p["d"]
        elif k == "ind":
            out["ind"] = p["i"]; out["fod"] = p["f"]
        elif k == "letra":
            out["letra"] = p["a"][0]
    return out


def solucion(pid):
    p = P[pid]
    return {"a": p["a"], "ab": p["ab"], "x": p["x"], "n": p["n"], "def": p["d"], "ind": p["i"], "fod": p["f"],
            "tipo": {"id": p["t"], "n": TYPES[p["t"]]["n"], "h": TYPES[p["t"]]["h"]}}


def letras_bien(pid, intento):
    a, g = norm(P[pid]["a"]), norm(intento)
    return [i < len(g) and g[i] == ch for i, ch in enumerate(a)]


def correcta(pid, intento):
    return norm(intento) == norm(P[pid]["a"])


# ───────────────────────────────────────── puntos
def puntos_pista(p, ayudas_pagas, fallos, combo_previo, es_actual):
    base = BASE[p["l"]]
    f = F_AYUDA[min(ayudas_pagas, 4)] * max(0.7, 1 - 0.1 * fallos)
    if es_actual:
        f *= 1 + 0.1 * min(combo_previo, 10)
    else:
        f *= ARCHIVO
    return max(1, round(base * f))


def multiplicador(combo):
    return round(1 + 0.1 * min(combo, 10), 1)


# ───────────────────────────────────────── Elo
def elo_inicial_pista(pid):
    return {1: 900, 2: 1000, 3: 1100, 4: 1200, 5: 1300}[P[pid]["l"]]


def resultado_elo(estado, ayudas_pagas, fallos):
    if estado == "revelada": return 0.0
    if ayudas_pagas == 0 and fallos <= 1: return 1.0
    if ayudas_pagas <= 2: return 0.5
    return 0.2


def dominio(elo):
    """Elo → 0..100 para mostrar."""
    return max(0, min(100, round((elo - 700) / 6)))


# ───────────────────────────────────────── repaso espaciado (Leitner)
INTERVALOS = [1, 3, 7, 16, 35]      # días según la caja 1..5
