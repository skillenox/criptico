"""Crucigramas (críptico y clásico) y los avatares exclusivos que se ganan jugando.

Las cuadrículas vienen de tools/crucigramas.py (api/datos/crucigramas.json). El navegador nunca
recibe las respuestas de un crucigrama sin terminar: comprueba y revela por aquí.

Recompensas al terminar uno (solo con cuenta, una vez por crucigrama):
  puntos (críptico 80, clásico 40, menos un 5 % por letra revelada), +1 comodín (máx. 5),
  +1 escudo de racha cada dos crucigramas (máx. 2), logros y avatares exclusivos.
"""
import json, os

from fastapi import HTTPException, Request
from pydantic import BaseModel, Field

from . import juego as J
from .db import conectar

RUTA = os.environ.get("CRIPTICO_CRUCIGRAMAS", os.path.join(os.path.dirname(J.DATOS), "crucigramas.json"))
try:
    with open(RUTA, encoding="utf-8") as f:
        CRUCI = {c["id"]: c for c in json.load(f)["crucigramas"]}
except FileNotFoundError:
    CRUCI = {}

BASE = {"criptico": 80, "dificil": 120, "experto": 180, "clasico": 40}
NOMBRE = {"criptico": "Crucigrama críptico", "dificil": "Críptico difícil", "experto": "Críptico experto", "clasico": "Crucigrama clásico"}


def lista_de(cr):
    """Pestaña a la que pertenece: los crípticos se separan por nivel (normal, difícil, experto)."""
    return cr.get("nivel") or cr["tipo"]

# Mismo orden que los sprites 24.. de web/avatares.png (tools/avatares.py): (clave, nombre, cómo se gana, modo, condición)
EXCLUSIVOS = [
    ("🐉", "Dragón", "Completa 10 crucigramas", "crucigramas", lambda s: s["total"] >= 10),
    ("🔮", "Bola de cristal", "Completa tu primer crucigrama críptico", "crucigramas", lambda s: s["criptico"] >= 1),
    ("👑", "Corona", "Completa 20 crucigramas", "crucigramas", lambda s: s["total"] >= 20),
    ("🧙", "Mago", "Completa 5 crucigramas crípticos", "crucigramas", lambda s: s["criptico"] >= 5),
    ("🐺", "Lobo", "Completa tu primer crucigrama clásico", "crucigramas", lambda s: s["clasico"] >= 1),
    ("🦅", "Fénix", "Llega a la pista 30 en el modo Infinito", "infinito", lambda s: s["infinito"] >= 30),
    ("🪽", "Grifo", "Completa un crucigrama críptico sin revelar nada", "crucigramas", lambda s: s["limpio"] >= 1),
    ("🦑", "Kraken", "Completa 5 crucigramas clásicos", "crucigramas", lambda s: s["clasico"] >= 5),
    # del sudoku (sprites 32..34)
    ("🧮", "Ábaco", "Completa tu primer sudoku", "sudoku", lambda s: s["sudoku"] >= 1),
    ("🎲", "Cubo", "Completa 5 sudokus medios o difíciles", "sudoku", lambda s: s["sudoku_medio"] >= 5),
    ("🗿", "Esfinge", "Un sudoku difícil sin errores ni pistas", "sudoku", lambda s: s["sudoku_limpio"] >= 1),
    # 21-nov: los de las pistas del día, Infinito, Panal y Cartamáticas (sprites 35..48)
    ("⏳", "Reloj de arena", "Llega a una racha de 7 días", "diario", lambda s: s["racha"] >= 7),
    ("🕯️", "Vela", "Llega a una racha de 30 días", "diario", lambda s: s["racha"] >= 30),
    ("🪶", "Pluma", "Resuelve 100 pistas del día", "diario", lambda s: s["pistas"] >= 100),
    ("🔍", "Lupa", "Consigue un día perfecto: el reto y las 10 sin ayudas", "diario", lambda s: s["perfectos"] >= 1),
    ("🏮", "Farol", "Llega a la pista 10 en el modo Infinito", "infinito", lambda s: s["infinito"] >= 10),
    ("☄️", "Cometa", "Llega a la pista 100 en el modo Infinito", "infinito", lambda s: s["infinito"] >= 100),
    ("🍯", "Tarro de miel", "Llega a Abeja de oro en un panal", "panal", lambda s: s["panal_oro"] >= 1),
    ("🛖", "Colmena", "Juega 7 panales distintos", "panal", lambda s: s["panal_dias"] >= 7),
    ("🫅", "Abeja reina", "Encuentra todas las palabras de un panal", "panal", lambda s: s["panal_reina"] >= 1),
    ("🃏", "Naipe de oro", "Llega al ante 4 en Cartamáticas", "cartas", lambda s: s["cm_ante"] >= 4),
    ("🎓", "Birrete", "Aprueba el examen final de Cartamáticas", "cartas", lambda s: s["cm_gano"] >= 1),
    ("🏆", "Copa", "Gana Cartamáticas con la Tiza roja o una más difícil", "cartas", lambda s: s["cm_tiza"] >= 1),
    ("🏅", "Medalla", "Gana un reto de Cartamáticas", "cartas", lambda s: s["cm_reto"] >= 1),
    ("🪧", "Pizarra", "Haz una mano de 100.000 puntos en Cartamáticas", "cartas", lambda s: s["cm_mano"] >= 100000),
]
CLAVES_EXCLUSIVAS = {e[0] for e in EXCLUSIVOS}

J.LOGROS.setdefault("cruci", ("Cruciverbista", "Completa un crucigrama.", "✏️"))
J.LOGROS.setdefault("cruci_limpio", ("Sin chuleta", "Completa un crucigrama sin revelar ninguna letra.", "🖋️"))


def estadisticas(c, uid):
    s = {"total": 0, "criptico": 0, "clasico": 0, "limpio": 0, "infinito": 0, "sudoku": 0, "sudoku_medio": 0, "sudoku_limpio": 0,
         "racha": 0, "pistas": 0, "perfectos": 0, "panal_oro": 0, "panal_dias": 0, "panal_reina": 0,
         "cm_ante": 0, "cm_gano": 0, "cm_tiza": 0, "cm_reto": 0, "cm_mano": 0}
    for r in c.execute("SELECT cid, revelados FROM cruci_progreso WHERE usuario=? AND terminado IS NOT NULL", (uid,)):
        cr = CRUCI.get(r["cid"])
        if not cr: continue
        s["total"] += 1
        s[cr["tipo"]] += 1
        if cr["tipo"] == "criptico" and r["revelados"] == 0: s["limpio"] += 1
    # cada modo por separado: si a la base le falta una tabla (pruebas, cuenta vieja), ese modo queda en cero
    consultas = [
        (("infinito",), "SELECT COALESCE(MAX(prof),0) FROM corridas WHERE usuario=?"),
        (("sudoku", "sudoku_medio", "sudoku_limpio"),
         "SELECT COUNT(*), SUM(nivel IN ('medio','dificil')), SUM(nivel='dificil' AND errores=0 AND pistas=0) FROM sudokus WHERE usuario=? AND estado='ganada'"),
        (("racha",), "SELECT MAX(racha_max, racha) FROM usuarios WHERE id=?"),
        (("pistas",), "SELECT COUNT(*) FROM progreso WHERE usuario=? AND estado='resuelta' AND pista NOT LIKE 'final-%'"),
        (("perfectos",), "SELECT SUM(perfecto) FROM retos WHERE usuario=?"),
        (("panal_dias", "panal_oro", "panal_reina"),
         "SELECT SUM(palabras != '[]'), SUM(premios LIKE '%Abeja de oro%'), SUM(premios LIKE '%Reina%') FROM panal WHERE usuario=?"),
        (("cm_ante", "cm_gano", "cm_tiza", "cm_reto", "cm_mano"),
         "SELECT MAX(ante), MAX(gano), MAX(gano AND pozo >= 2), MAX(gano AND reto IS NOT NULL), MAX(mejor) FROM cm_partidas WHERE usuario=?"),
    ]
    for claves, sql in consultas:
        try:
            f = c.execute(sql, (uid,)).fetchone()
        except Exception:
            continue
        for k, v in zip(claves, f): s[k] = v or 0
    return s


def exclusivos(c, uid):
    """[{e, nombre, como, modo, tiene}] de una cuenta."""
    s = estadisticas(c, uid) if uid else None
    return [{"e": e, "nombre": n, "como": como, "modo": modo, "tiene": bool(s and cond(s))} for e, n, como, modo, cond in EXCLUSIVOS]


def puede_usar(c, uid, avatar):
    return any(x["e"] == avatar and x["tiene"] for x in exclusivos(c, uid))


def ya_vistos(c, uid, claves):
    """Los avatares que se anunciaron en la pantalla de fin del modo no se vuelven a anunciar (perfiles.py)."""
    if not claves: return
    try:
        f = c.execute("SELECT avs_vistos FROM usuarios WHERE id=?", (uid,)).fetchone()
        vistos = set(json.loads(f[0])) if f and f[0] else set()
        c.execute("UPDATE usuarios SET avs_vistos=? WHERE id=?", (json.dumps(sorted(vistos | set(claves)), ensure_ascii=False), uid))
    except Exception:
        pass


def celdas(e):
    dx, dy = (1, 0) if e["dir"] == "h" else (0, 1)
    return [(e["x"] + dx * i, e["y"] + dy * i) for i in range(len(e["a"]))]


def montar(app, usuario, Tx, sumar, dar):
    conectar().executescript("""
        CREATE TABLE IF NOT EXISTS cruci_progreso (
          usuario INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
          cid TEXT NOT NULL,
          letras TEXT NOT NULL DEFAULT '',
          revelados INTEGER NOT NULL DEFAULT 0,
          terminado TEXT, puntos INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (usuario, cid));
    """)

    def publico(cr, terminado=False):
        out = {"id": cr["id"], "tipo": cr["tipo"], "nombre": NOMBRE[lista_de(cr)], "lista": lista_de(cr), "numero": cr["numero"], "tam": cr["tam"],
               "entradas": [{"i": i, "n": e["n"], "dir": e["dir"], "x": e["x"], "y": e["y"], "len": len(e["a"]), "pista": e["pista"]}
                            for i, e in enumerate(cr["entradas"])]}
        if terminado:
            out["soluciones"] = soluciones(cr)
        return out

    def soluciones(cr):
        return [{"i": i, "a": e["a"], "ab": e["ab"], "x": e["x_exp"]} for i, e in enumerate(cr["entradas"])]

    def cargar(cid):
        cr = CRUCI.get(cid)
        if not cr: raise HTTPException(404, "Ese crucigrama no existe")
        return cr

    def leer(letras, tam):
        letras = (letras or "")[: tam * tam].ljust(tam * tam)
        return {(k % tam, k // tam): ch for k, ch in enumerate(letras.upper())}

    class Letras(BaseModel):
        letras: str = Field(max_length=400)

    class Revelar(BaseModel):
        i: int
        x: int | None = None
        y: int | None = None
        letras: str = Field(default="", max_length=400)

    @app.get("/api/crucigramas")
    def lista(req: Request):
        u = usuario(req)
        estado, avance = {}, {}
        if u:
            for r in conectar().execute("SELECT cid, terminado, letras FROM cruci_progreso WHERE usuario=?", (u["id"],)):
                estado[r["cid"]] = "terminado" if r["terminado"] else "empezado" if r["letras"].strip() else "nuevo"
                cr = CRUCI.get(r["cid"])
                if cr and not r["terminado"] and r["letras"].strip():
                    # cuánto lleva: casillas con letra sobre casillas del crucigrama
                    casillas = {xy for e in cr["entradas"] for xy in celdas(e)}
                    t = cr["tam"]
                    llenas = sum(1 for x, y in casillas if y * t + x < len(r["letras"]) and r["letras"][y * t + x].strip())
                    avance[r["cid"]] = round(100 * llenas / max(1, len(casillas)))
        tipos = {k: [] for k in BASE}
        for cr in CRUCI.values():
            tipos[lista_de(cr)].append({"id": cr["id"], "numero": cr["numero"], "palabras": len(cr["entradas"]),
                                      "estado": estado.get(cr["id"], "nuevo"), "avance": avance.get(cr["id"], 0)})
        for v in tipos.values():
            v.sort(key=lambda x: x["numero"])
        return {"tipos": tipos, "exclusivos": exclusivos(conectar(), u["id"] if u else None), "base": BASE}

    @app.get("/api/crucigramas/{cid}")
    def ver(cid: str, req: Request):
        cr = cargar(cid)
        u = usuario(req)
        r = conectar().execute("SELECT * FROM cruci_progreso WHERE usuario=? AND cid=?", (u["id"], cid)).fetchone() if u else None
        out = publico(cr, terminado=bool(r and r["terminado"]))
        out.update(base=BASE[lista_de(cr)], letras=r["letras"] if r else "", revelados=r["revelados"] if r else 0, terminado=bool(r and r["terminado"]),
                   puntos=r["puntos"] if r else 0)
        return out

    @app.put("/api/crucigramas/{cid}/letras")
    def guardar(cid: str, b: Letras, req: Request):
        cargar(cid)
        u = usuario(req)
        if not u: return {"ok": True}          # sin cuenta el progreso vive en el navegador
        with Tx() as c:
            c.execute("INSERT INTO cruci_progreso (usuario, cid, letras) VALUES (?,?,?) "
                      "ON CONFLICT(usuario, cid) DO UPDATE SET letras=excluded.letras WHERE terminado IS NULL", (u["id"], cid, b.letras))
        return {"ok": True}

    @app.post("/api/crucigramas/{cid}/revelar")
    def revelar(cid: str, b: Revelar, req: Request):
        cr = cargar(cid)
        if not 0 <= b.i < len(cr["entradas"]): raise HTTPException(400, "Esa palabra no está en el crucigrama")
        e = cr["entradas"][b.i]
        cs = celdas(e)
        if b.x is not None and b.y is not None:
            if (b.x, b.y) not in cs: raise HTTPException(400, "Esa casilla no es de la palabra")
            dar_l = {(b.x, b.y): e["a"][cs.index((b.x, b.y))]}
        else:
            dar_l = {xy: e["a"][k] for k, xy in enumerate(cs)}
        # solo cuentan las letras que estaban mal o vacías
        tenia = leer(b.letras, cr["tam"])
        nuevas = sum(1 for xy, ch in dar_l.items() if tenia.get(xy, " ") != ch)
        u = usuario(req)
        if u and nuevas:
            with Tx() as c:
                c.execute("INSERT INTO cruci_progreso (usuario, cid, revelados) VALUES (?,?,?) "
                          "ON CONFLICT(usuario, cid) DO UPDATE SET revelados=revelados+excluded.revelados WHERE terminado IS NULL",
                          (u["id"], cid, nuevas))
        return {"letras": [{"x": x, "y": y, "l": ch} for (x, y), ch in dar_l.items()], "nuevas": nuevas}

    @app.post("/api/crucigramas/{cid}/comprobar")
    def comprobar(cid: str, b: Letras, req: Request):
        cr = cargar(cid)
        g = leer(b.letras, cr["tam"])
        bien, mal, vacias = [], [], []
        for i, e in enumerate(cr["entradas"]):
            escrito = "".join(g.get(xy, " ") for xy in celdas(e))
            if escrito == e["a"]: bien.append(i)
            elif escrito.strip() and " " not in escrito: mal.append(i)
            else: vacias.append(i)
        completo = not mal and not vacias
        out = {"bien": bien, "mal": mal, "vacias": vacias, "completo": completo}
        if not completo:
            return out
        out["soluciones"] = soluciones(cr)
        u = usuario(req)
        if not u:
            return out
        with Tx() as c:
            c.execute("INSERT OR IGNORE INTO cruci_progreso (usuario, cid) VALUES (?,?)", (u["id"], cid))
            r = c.execute("SELECT * FROM cruci_progreso WHERE usuario=? AND cid=?", (u["id"], cid)).fetchone()
            if r["terminado"]:
                out["puntos"] = r["puntos"]
                return out
            antes = {x["e"] for x in exclusivos(c, u["id"]) if x["tiene"]}
            pts = max(1, round(BASE[lista_de(cr)] * max(0.3, 1 - 0.05 * r["revelados"])))
            c.execute("UPDATE cruci_progreso SET terminado=?, puntos=?, letras=? WHERE usuario=? AND cid=?",
                      (J.ahora().isoformat(), pts, b.letras, u["id"], cid))
            sumar(c, u["id"], pts, "crucigrama", cid)
            uu = c.execute("SELECT comodines, escudos FROM usuarios WHERE id=?", (u["id"],)).fetchone()
            s = estadisticas(c, u["id"])
            premios = []
            if uu["comodines"] < 5:
                c.execute("UPDATE usuarios SET comodines=comodines+1 WHERE id=?", (u["id"],)); premios.append("comodin")
            if s["total"] % 2 == 0 and uu["escudos"] < 2:
                c.execute("UPDATE usuarios SET escudos=escudos+1 WHERE id=?", (u["id"],)); premios.append("escudo")
            nuevos = []
            dar(c, u["id"], "cruci", nuevos)
            if r["revelados"] == 0: dar(c, u["id"], "cruci_limpio", nuevos)
            ahora = exclusivos(c, u["id"])
            ya_vistos(c, u["id"], [x["e"] for x in ahora if x["tiene"] and x["e"] not in antes])
            out.update(puntos=pts, premios=premios, logros=nuevos, revelados=r["revelados"],
                       avatares=[x for x in ahora if x["tiene"] and x["e"] not in antes],
                       siguiente_escudo=2 - s["total"] % 2)
        return out
