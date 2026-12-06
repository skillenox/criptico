"""Sudoku (alfa): fácil, medio y difícil, sin fin, con puntos para la cuenta y recompensas propias.

Como en Sudoku.com: cada número se comprueba al ponerlo; uno equivocado gasta uno de 3 errores
y con el tercero se pierde. La solución nunca sale del servidor hasta que la partida termina.
Puntos al ganar (solo con cuenta): base por nivel, −15 % por pista y −10 % por error (mínimo 30 %),
+25 % si se termina antes del tiempo objetivo.
"""
import json, os, random, secrets, time

from fastapi import HTTPException, Request
from pydantic import BaseModel, Field

from . import juego as J
from .db import conectar

RUTA = os.environ.get("CRIPTICO_SUDOKUS", os.path.join(os.path.dirname(J.DATOS), "sudokus.json"))
try:
    with open(RUTA, encoding="utf-8") as f:
        BANCO = json.load(f)
except FileNotFoundError:
    BANCO = {"facil": [], "medio": [], "dificil": []}
POR_ID = {s["id"]: s for v in BANCO.values() for s in v}

NIVELES = {"facil": "Fácil", "medio": "Medio", "dificil": "Difícil"}
BASE = {"facil": 40, "medio": 80, "dificil": 140}
SIN_LATIDO = 45   # segundos sin latido = el jugador se fue
OBJETIVO = {"facil": 8 * 60, "medio": 15 * 60, "dificil": 25 * 60}   # segundos para el bono de rapidez
MAX_ERRORES = 3

J.LOGROS.setdefault("sudoku", ("Primer sudoku", "Completa tu primer sudoku.", "📓"))
J.LOGROS.setdefault("sudoku_limpio", ("Lógica pura", "Un sudoku difícil sin errores ni pistas.", "♞"))
J.LOGROS.setdefault("sudoku10", ("Sudokista", "Completa 10 sudokus.", "🏅"))


def puntos(nivel, pistas, errores, segundos):
    f = max(.3, 1 - .15 * pistas - .1 * errores)
    bono = 1.25 if segundos <= OBJETIVO[nivel] else 1
    return max(1, round(BASE[nivel] * f * bono))


def montar(app, usuario, Tx, sumar, dar):
    conectar().executescript("""
        CREATE TABLE IF NOT EXISTS sudokus (
          id TEXT PRIMARY KEY,
          usuario INTEGER REFERENCES usuarios(id) ON DELETE CASCADE,
          nivel TEXT NOT NULL, sid TEXT NOT NULL,
          tablero TEXT NOT NULL,                 -- 81 cifras, 0 = vacía (solo lo correcto)
          errores INTEGER NOT NULL DEFAULT 0, pistas INTEGER NOT NULL DEFAULT 0,
          estado TEXT NOT NULL DEFAULT 'viva',   -- viva · ganada · perdida
          inicio REAL NOT NULL, fin REAL, puntos INTEGER NOT NULL DEFAULT 0);
        CREATE INDEX IF NOT EXISTS sudokus_usuario ON sudokus(usuario, nivel, estado);
    """)
    # la pausa: el reloj del bono no corre mientras el tablero está tapado
    for col in ("pausa REAL", "pausado REAL NOT NULL DEFAULT 0", "latido REAL"):
        try: conectar().execute(f"ALTER TABLE sudokus ADD COLUMN {col}")
        except Exception: pass

    def transcurrido(r):
        """Segundos de juego: del inicio al fin (o a ahora), sin contar las pausas."""
        ahora = r["fin"] or time.time()
        en_pausa = (ahora - r["pausa"]) if r.get("pausa") else 0
        return max(0, int(ahora - r["inicio"] - (r.get("pausado") or 0) - en_pausa))

    def reanudar(r):
        if r.get("pausa"):
            r["pausado"] = (r.get("pausado") or 0) + time.time() - r["pausa"]
            r["pausa"] = None
        r["latido"] = time.time()

    def cargar(c, sid, u, caducar=True):
        r = c.execute("SELECT * FROM sudokus WHERE id=?", (sid,)).fetchone()
        if not r: raise HTTPException(404, "Ese sudoku ya no existe")
        if r["usuario"] is not None and (not u or u["id"] != r["usuario"]):
            raise HTTPException(403, "Ese sudoku es de otra cuenta")
        r = dict(r)
        # el cliente manda un latido cada pocos segundos mientras juega: si dejó de llegar (pestaña cerrada,
        # celular bloqueado, red caída), el reloj quedó parado en el último latido
        if caducar and r["estado"] == "viva" and not r.get("pausa") and r.get("latido") and time.time() - r["latido"] > SIN_LATIDO:
            r["pausa"] = r["latido"]
        return r

    def publico(r):
        s = POR_ID[r["sid"]]
        out = {"id": r["id"], "nivel": r["nivel"], "nombre": NIVELES[r["nivel"]], "numero": int(r["sid"].split("-")[1]),
               "dadas": s["p"], "tablero": r["tablero"], "errores": r["errores"], "max_errores": MAX_ERRORES,
               "pistas": r["pistas"], "estado": r["estado"], "segundos": transcurrido(r), "pausa": bool(r.get("pausa")),
               "base": BASE[r["nivel"]], "objetivo": OBJETIVO[r["nivel"]], "puntos": r["puntos"]}
        if r["estado"] != "viva":
            out["solucion"] = s["s"]
        return out

    def guardar(c, r):
        c.execute("UPDATE sudokus SET tablero=?, errores=?, pistas=?, estado=?, fin=?, puntos=?, pausa=?, pausado=?, latido=? WHERE id=?",
                  (r["tablero"], r["errores"], r["pistas"], r["estado"], r["fin"], r["puntos"], r.get("pausa"), r.get("pausado") or 0, r.get("latido"), r["id"]))

    def ganar(c, r, u, out):
        """Tablero completo: puntos, logros y avatares (una sola vez, solo con cuenta)."""
        reanudar(r)
        r["estado"], r["fin"] = "ganada", time.time()
        seg = transcurrido(r)
        pts = puntos(r["nivel"], r["pistas"], r["errores"], seg)
        out.update(rapido=seg <= OBJETIVO[r["nivel"]], segundos=seg)
        if not u:
            out["puntos_sin_cuenta"] = pts
            return
        from . import crucigramas
        antes = {x["e"] for x in crucigramas.exclusivos(c, u["id"]) if x["tiene"]}
        r["puntos"] = pts
        guardar(c, r)
        sumar(c, u["id"], pts, "sudoku", r["id"])
        nuevos = []
        dar(c, u["id"], "sudoku", nuevos)
        if r["nivel"] == "dificil" and not r["errores"] and not r["pistas"]:
            dar(c, u["id"], "sudoku_limpio", nuevos)
        if c.execute("SELECT COUNT(*) FROM sudokus WHERE usuario=? AND estado='ganada'", (u["id"],)).fetchone()[0] >= 10:
            dar(c, u["id"], "sudoku10", nuevos)
        avs = [x for x in crucigramas.exclusivos(c, u["id"]) if x["tiene"] and x["e"] not in antes]
        crucigramas.ya_vistos(c, u["id"], [x["e"] for x in avs])
        out.update(puntos=pts, logros=nuevos, avatares=avs)

    class Nueva(BaseModel):
        nivel: str = Field(max_length=10)

    class Poner(BaseModel):
        i: int
        v: int

    class Pista(BaseModel):
        i: int = -1

    class Pausa(BaseModel):
        pausar: bool

    @app.get("/api/sudoku")
    def estado(req: Request):
        u = usuario(req)
        c = conectar()
        vivas, ganadas = {}, {k: 0 for k in NIVELES}
        if u:
            for r in c.execute("SELECT * FROM sudokus WHERE usuario=? AND estado='viva'", (u["id"],)):
                vivas[r["nivel"]] = {"id": r["id"], "llenas": sum(1 for ch in r["tablero"] if ch != "0"), "errores": r["errores"]}
            for r in c.execute("SELECT nivel, COUNT(*) n FROM sudokus WHERE usuario=? AND estado='ganada' GROUP BY nivel", (u["id"],)):
                ganadas[r["nivel"]] = r["n"]
        return {"vivas": vivas, "ganadas": ganadas, "base": BASE, "objetivo": OBJETIVO,
                "banco": {k: len(v) for k, v in BANCO.items()}}

    @app.post("/api/sudoku/nueva")
    def nueva(b: Nueva, req: Request):
        if b.nivel not in NIVELES or not BANCO.get(b.nivel): raise HTTPException(400, "Nivel no válido")
        u = usuario(req)
        with Tx() as c:
            jugados = set()
            if u:
                c.execute("UPDATE sudokus SET estado='perdida', fin=? WHERE usuario=? AND nivel=? AND estado='viva'",
                          (time.time(), u["id"], b.nivel))
                jugados = {r[0] for r in c.execute("SELECT sid FROM sudokus WHERE usuario=? AND nivel=?", (u["id"], b.nivel))}
            libres = [s for s in BANCO[b.nivel] if s["id"] not in jugados] or BANCO[b.nivel]
            s = random.choice(libres)
            r = {"id": secrets.token_urlsafe(16), "usuario": u["id"] if u else None, "nivel": b.nivel, "sid": s["id"],
                 "tablero": s["p"], "errores": 0, "pistas": 0, "estado": "viva", "inicio": time.time(), "fin": None, "puntos": 0}
            c.execute("INSERT INTO sudokus (id, usuario, nivel, sid, tablero, inicio, latido) VALUES (?,?,?,?,?,?,?)",
                      (r["id"], r["usuario"], r["nivel"], r["sid"], r["tablero"], r["inicio"], r["inicio"]))
            return publico(r)

    @app.get("/api/sudoku/{sid}")
    def ver(sid: str, req: Request):
        c = conectar()
        return publico(cargar(c, sid, usuario(req)))

    @app.post("/api/sudoku/{sid}/poner")
    def poner(sid: str, b: Poner, req: Request):
        if not (0 <= b.i < 81 and 1 <= b.v <= 9): raise HTTPException(400, "Casilla o número no válido")
        u = usuario(req)
        with Tx() as c:
            r = cargar(c, sid, u)
            if r["estado"] != "viva": raise HTTPException(400, "Este sudoku ya terminó")
            reanudar(r)
            s = POR_ID[r["sid"]]
            if r["tablero"][b.i] != "0": raise HTTPException(400, "Esa casilla ya está resuelta")
            out = {"i": b.i, "v": b.v}
            if str(b.v) == s["s"][b.i]:
                t = list(r["tablero"]); t[b.i] = str(b.v); r["tablero"] = "".join(t)
                out["ok"] = True
                if "0" not in r["tablero"]:
                    ganar(c, r, u, out)
            else:
                r["errores"] += 1
                out["ok"] = False
                if r["errores"] >= MAX_ERRORES:
                    r["estado"], r["fin"] = "perdida", time.time()
            guardar(c, r)
            out["sudoku"] = publico(r)
            return out

    @app.post("/api/sudoku/{sid}/pista")
    def pista(sid: str, b: Pista, req: Request):
        u = usuario(req)
        with Tx() as c:
            r = cargar(c, sid, u)
            if r["estado"] != "viva": raise HTTPException(400, "Este sudoku ya terminó")
            reanudar(r)
            s = POR_ID[r["sid"]]
            vacias = [i for i, ch in enumerate(r["tablero"]) if ch == "0"]
            i = b.i if b.i in vacias else random.choice(vacias)
            t = list(r["tablero"]); t[i] = s["s"][i]; r["tablero"] = "".join(t)
            r["pistas"] += 1
            out = {"i": i, "v": int(s["s"][i])}
            if "0" not in r["tablero"]:
                ganar(c, r, u, out)
            guardar(c, r)
            out["sudoku"] = publico(r)
            return out

    @app.post("/api/sudoku/{sid}/rendir")
    def rendir(sid: str, req: Request):
        with Tx() as c:
            r = cargar(c, sid, usuario(req))
            if r["estado"] == "viva":
                reanudar(r)
                r["estado"], r["fin"] = "perdida", time.time()
                guardar(c, r)
            return publico(r)

    @app.post("/api/sudoku/{sid}/latido")
    def latido(sid: str, req: Request):
        with Tx() as c:
            r = cargar(c, sid, usuario(req), caducar=False)
            if r["estado"] == "viva" and not r.get("pausa"):
                ahora = time.time()
                previo = r.get("latido")
                # un hueco largo (equipo dormido, red caída) no cuenta como tiempo de juego
                if previo and ahora - previo > SIN_LATIDO:
                    r["pausado"] = (r.get("pausado") or 0) + ahora - previo
                r["latido"] = ahora
                guardar(c, r)
            return {"pausa": bool(r.get("pausa")), "segundos": transcurrido(r)}

    @app.post("/api/sudoku/{sid}/pausa")
    def pausa(sid: str, b: Pausa, req: Request):
        with Tx() as c:
            r = cargar(c, sid, usuario(req))
            if r["estado"] == "viva":
                if b.pausar and not r.get("pausa"): r["pausa"] = time.time()
                elif not b.pausar: reanudar(r)
                guardar(c, r)
            return publico(r)
