"""Quinta: adivina la palabra de cinco letras en seis intentos (banco: tools/quinta.py → datos/quinta.json).

Una palabra por día para todos desde INICIO; la del día nunca sale del servidor hasta que la partida termina.
Las tildes no cuentan y la Ñ es su propia letra. Colores por letra: 2 = en su sitio, 1 = está en otro sitio, 0 = no está
(con letras repetidas, cada letra de la respuesta se usa una sola vez: primero las que están en su sitio).

Con cuenta, el servidor guarda la partida y paga doblones SOLO por la del día: más cuantos menos intentos, un plus por
racha y ×1,5 en modo difícil (las pistas reveladas hay que usarlas). Sin cuenta se juega igual: el navegador guarda la
partida y el servidor solo colorea. Pasadas (archivo) y Libre no pagan.
"""
import json, os, secrets
from datetime import date, timedelta

from fastapi import HTTPException, Request
from pydantic import BaseModel, Field

from . import juego as J
from . import monedas as M
from .db import conectar

RUTA = os.environ.get("CRIPTICO_QUINTA", os.path.join(os.path.dirname(J.DATOS), "quinta.json"))
try:
    with open(RUTA, encoding="utf-8") as f:
        _d = json.load(f)
    RESPUESTAS, BONITAS, VALIDAS = _d["respuestas"], _d["bonitas"], frozenset(_d["validas"]) | frozenset(_d["respuestas"])
except FileNotFoundError:
    RESPUESTAS, BONITAS, VALIDAS = [], {}, frozenset()
INICIO = date(2026, 12, 6)
INTENTOS = 6
PREMIO = {1: 60, 2: 45, 3: 35, 4: 28, 5: 22, 6: 16}   # doblones por ganar en n intentos
CONSUELO = 5                                          # por jugarla hasta el final aunque no salga
RACHA_POR_DIA, RACHA_TOPE = 2, 20                     # +2 por cada día de racha, hasta +20
DIFICIL = 1.5


def colorear(intento, sol):
    out = [0] * 5
    quedan = {}
    for i in range(5):
        if intento[i] == sol[i]:
            out[i] = 2
        else:
            quedan[sol[i]] = quedan.get(sol[i], 0) + 1
    for i in range(5):
        if out[i] == 0 and quedan.get(intento[i], 0):
            out[i] = 1
            quedan[intento[i]] -= 1
    return out


def falta_dificil(w, previos):
    """Modo difícil: las verdes se quedan en su sitio y las amarillas hay que usarlas. Devuelve el motivo o None."""
    for p in previos:
        cols = p["colores"]
        for i, c in enumerate(cols):
            if c == 2 and w[i] != p["palabra"][i]:
                return f"Modo difícil: la {i + 1}.ª letra tiene que ser {p['palabra'][i].upper()}"
        need = {}
        for i, c in enumerate(cols):
            if c:
                need[p["palabra"][i]] = need.get(p["palabra"][i], 0) + 1
        for l, n in need.items():
            if w.count(l) < n:
                return f"Modo difícil: tienes que usar la {l.upper()}"
    return None


def limpiar(s):
    return J.norm(s or "")[:12]


def bonita(w):
    return BONITAS.get(w, w)


def del_dia(f):
    if not RESPUESTAS:
        raise HTTPException(404, "No hay palabras todavía")
    return RESPUESTAS[(f - INICIO).days % len(RESPUESTAS)]


def premio(intentos, gano, racha, dificil):
    """(total, detalle) de doblones de la Quinta del día."""
    if not gano:
        return CONSUELO, [["Por jugarla", CONSUELO]]
    det = [[f"Acierto en {intentos}", PREMIO[intentos]]]
    extra = min(RACHA_TOPE, RACHA_POR_DIA * max(0, racha - 1))
    if extra:
        det.append([f"Racha de {racha} días", extra])
    total = sum(x for _, x in det)
    if dificil:
        plus = int(total * (DIFICIL - 1) + 0.5)
        det.append(["Modo difícil ×1,5", plus])
        total += plus
    return total, det


def montar(app, usuario, Tx, Limite, ip):
    conectar().executescript("""
        CREATE TABLE IF NOT EXISTS quinta (
          usuario INTEGER REFERENCES usuarios(id) ON DELETE CASCADE,
          fecha TEXT NOT NULL, intentos TEXT NOT NULL DEFAULT '[]', estado TEXT NOT NULL DEFAULT 'jugando',
          dificil INTEGER NOT NULL DEFAULT 0, monedas INTEGER NOT NULL DEFAULT 0, detalle TEXT NOT NULL DEFAULT '[]',
          PRIMARY KEY (usuario, fecha));
    """)
    lim = Limite(90, 60)

    def fecha_de(s):
        h = J.hoy()
        try:
            f = date.fromisoformat(s) if s else h
        except ValueError:
            raise HTTPException(400, "Fecha no válida")
        if f < INICIO or f > h:
            raise HTTPException(404, "Esa Quinta no existe")
        return f

    def racha_de(c, uid):
        """Días seguidos con la Quinta del día ganada, contando hasta hoy (o hasta ayer si hoy aún no gana)."""
        ganadas = {r[0] for r in c.execute("SELECT fecha FROM quinta WHERE usuario=? AND estado='ganada'", (uid,))}
        d = J.hoy()
        if d.isoformat() not in ganadas:
            d -= timedelta(days=1)
        n = 0
        while d.isoformat() in ganadas:
            n += 1
            d -= timedelta(days=1)
        return n

    def stats(c, uid):
        filas = c.execute("SELECT fecha, intentos, estado FROM quinta WHERE usuario=? AND estado!='jugando'", (uid,)).fetchall()
        dist = [0] * INTENTOS
        ganadas = 0
        for r in filas:
            if r["estado"] == "ganada":
                ganadas += 1
                dist[len(json.loads(r["intentos"])) - 1] += 1
        # racha máxima recorriendo las fechas ganadas en orden
        fechas = sorted(date.fromisoformat(r["fecha"]) for r in filas if r["estado"] == "ganada")
        mx = cur = 0
        prev = None
        for f in fechas:
            cur = cur + 1 if prev and (f - prev).days == 1 else 1
            mx = max(mx, cur)
            prev = f
        return {"jugadas": len(filas), "ganadas": ganadas, "racha": racha_de(c, uid), "racha_max": mx, "dist": dist}

    def publico(f, fila, c=None, uid=None):
        hoy = f == J.hoy()
        intentos = json.loads(fila["intentos"]) if fila else []
        estado = fila["estado"] if fila else "jugando"
        out = {"fecha": f.isoformat(), "numero": (f - INICIO).days + 1, "hoy": hoy, "max": INTENTOS,
               "intentos": intentos, "estado": estado, "dificil": bool(fila["dificil"]) if fila else False,
               "monedas": fila["monedas"] if fila else 0, "detalle": json.loads(fila["detalle"]) if fila else [],
               "premios": {"tabla": PREMIO, "consuelo": CONSUELO, "racha": [RACHA_POR_DIA, RACHA_TOPE], "dificil": DIFICIL} if hoy else None}
        if estado != "jugando":
            out["solucion"] = bonita(del_dia(f))
        if c is not None and uid:
            out["stats"] = stats(c, uid)
            out["saldo"] = M.saldo(c, uid)
        return out

    @app.get("/api/quinta")
    def ver(req: Request, fecha: str = ""):
        f = fecha_de(fecha)
        u = usuario(req)
        if not u:
            return publico(f, None)
        c = conectar()
        fila = c.execute("SELECT * FROM quinta WHERE usuario=? AND fecha=?", (u["id"], f.isoformat())).fetchone()
        return publico(f, fila, c, u["id"])

    @app.get("/api/quinta/archivo")
    def archivo(req: Request):
        u = usuario(req)
        mias = {}
        if u:
            mias = {r["fecha"]: r for r in conectar().execute(
                "SELECT fecha, intentos, estado FROM quinta WHERE usuario=?", (u["id"],))}
        h = J.hoy()
        out = []
        for n in range((h - INICIO).days, -1, -1):
            f = INICIO + timedelta(days=n)
            r = mias.get(f.isoformat())
            out.append({"fecha": f.isoformat(), "numero": n + 1, "estado": r["estado"] if r else None,
                        "intentos": len(json.loads(r["intentos"])) if r else 0})
        return {"dias": out}

    class Intento(BaseModel):
        palabra: str = Field(max_length=20)
        fecha: str = Field(default="", max_length=10)
        dificil: bool = False
        # sin cuenta, el navegador manda sus intentos anteriores (solo para el modo difícil y el número de intento)
        previos: list[str] = Field(default_factory=list, max_length=INTENTOS)

    def comprobar(w):
        if len(w) != 5:
            return "Tienen que ser cinco letras"
        if w not in VALIDAS:
            return "No está en el diccionario"
        return None

    @app.post("/api/quinta/intento")
    def intento(b: Intento, req: Request):
        if not lim.ok(ip(req)):
            raise HTTPException(429, "Vas muy rápido. Espera un momento.")
        f = fecha_de(b.fecha)
        sol = del_dia(f)
        w = limpiar(b.palabra)
        motivo = comprobar(w)
        if motivo:
            return {"ok": False, "motivo": motivo}
        u = usuario(req)
        if not u:
            previos = []
            for p in b.previos:
                p = limpiar(p)
                if len(p) == 5:
                    previos.append({"palabra": p, "colores": colorear(p, sol)})
            if b.dificil:
                m = falta_dificil(w, previos)
                if m:
                    return {"ok": False, "motivo": m}
            if len(previos) >= INTENTOS or any(p["palabra"] == sol for p in previos):
                raise HTTPException(409, "Esta partida ya terminó")
            cols = colorear(w, sol)
            n = len(previos) + 1
            estado = "ganada" if w == sol else "perdida" if n >= INTENTOS else "jugando"
            out = {"ok": True, "palabra": w, "colores": cols, "estado": estado}
            if estado != "jugando":
                out["solucion"] = bonita(sol)
            return out
        with Tx() as c:
            fila = c.execute("SELECT * FROM quinta WHERE usuario=? AND fecha=?", (u["id"], f.isoformat())).fetchone()
            previos = json.loads(fila["intentos"]) if fila else []
            if fila and fila["estado"] != "jugando":
                raise HTTPException(409, "Esta partida ya terminó")
            # el modo difícil se elige antes del primer intento; se puede apagar a mitad (y se pierde el plus)
            dificil = b.dificil if not previos else bool(fila["dificil"]) and b.dificil
            if dificil:
                m = falta_dificil(w, previos)
                if m:
                    return {"ok": False, "motivo": m}
            if any(p["palabra"] == w for p in previos):
                return {"ok": False, "motivo": "Ya probaste esa palabra"}
            cols = colorear(w, sol)
            previos.append({"palabra": w, "colores": cols})
            estado = "ganada" if w == sol else "perdida" if len(previos) >= INTENTOS else "jugando"
            ganados, detalle = 0, []
            if estado != "jugando" and f == J.hoy():
                # la racha cuenta la de hoy si se acaba de ganar
                racha = racha_de(c, u["id"]) + (1 if estado == "ganada" else 0)
                ganados, detalle = premio(len(previos), estado == "ganada", racha, dificil)
                if not M.ganar(c, u["id"], ganados, "quinta", f.isoformat()):
                    ganados, detalle = 0, []
            c.execute("INSERT INTO quinta (usuario, fecha, intentos, estado, dificil, monedas, detalle) VALUES (?,?,?,?,?,?,?) "
                      "ON CONFLICT(usuario, fecha) DO UPDATE SET intentos=excluded.intentos, estado=excluded.estado, "
                      "dificil=excluded.dificil, monedas=excluded.monedas, detalle=excluded.detalle",
                      (u["id"], f.isoformat(), json.dumps(previos), estado, int(dificil), ganados, json.dumps(detalle)))
        c = conectar()
        fila = c.execute("SELECT * FROM quinta WHERE usuario=? AND fecha=?", (u["id"], f.isoformat())).fetchone()
        return {"ok": True, "palabra": w, "colores": cols, **publico(f, fila, c, u["id"])}

    # ── Libre: palabras al azar sin fin, sin premio. El id es un índice del banco con una sal (no la palabra). ──
    SAL = secrets.token_hex(8)

    def libre_sol(pid):
        try:
            i, sal = pid.split(".", 1)
            i = int(i)
        except ValueError:
            raise HTTPException(400, "Partida no válida")
        if sal != SAL or not 0 <= i < len(RESPUESTAS):
            raise HTTPException(410, "Esa partida caducó. Empieza otra.")
        return RESPUESTAS[i]

    @app.post("/api/quinta/libre")
    def libre_nueva():
        if not RESPUESTAS:
            raise HTTPException(404, "No hay palabras todavía")
        # nunca la del día de hoy ni las de los próximos días
        prohibidas = {del_dia(J.hoy() + timedelta(days=k)) for k in range(0, 3)}
        while True:
            i = secrets.randbelow(len(RESPUESTAS))
            if RESPUESTAS[i] not in prohibidas:
                return {"id": f"{i}.{SAL}", "max": INTENTOS}

    class IntentoLibre(BaseModel):
        id: str = Field(max_length=40)
        palabra: str = Field(max_length=20)
        dificil: bool = False
        previos: list[str] = Field(default_factory=list, max_length=INTENTOS)

    @app.post("/api/quinta/libre/intento")
    def libre_intento(b: IntentoLibre, req: Request):
        if not lim.ok(ip(req)):
            raise HTTPException(429, "Vas muy rápido. Espera un momento.")
        sol = libre_sol(b.id)
        w = limpiar(b.palabra)
        motivo = comprobar(w)
        if motivo:
            return {"ok": False, "motivo": motivo}
        previos = [{"palabra": p, "colores": colorear(p, sol)} for p in map(limpiar, b.previos) if len(p) == 5]
        if b.dificil:
            m = falta_dificil(w, previos)
            if m:
                return {"ok": False, "motivo": m}
        if len(previos) >= INTENTOS:
            raise HTTPException(409, "Esta partida ya terminó")
        n = len(previos) + 1
        estado = "ganada" if w == sol else "perdida" if n >= INTENTOS else "jugando"
        out = {"ok": True, "palabra": w, "colores": colorear(w, sol), "estado": estado}
        if estado != "jugando":
            out["solucion"] = bonita(sol)
        return out
