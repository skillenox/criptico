"""Envía tu pista: los jugadores con cuenta proponen pistas; la IA las analiza y un admin decide.

1. POST /api/propuestas — respuesta, pista y (opcional) cómo funciona. Queda «pendiente».
2. El revisor (tools/comunidad.py, contenedor criptico-revisor con salida a internet) la analiza con razonamiento:
   tipo, definición, jugada en notación, comprobación letra por letra, nota, dificultad, españolismos → «revisada».
3. El admin la aprueba (con el texto y la dificultad que quiera) o la rechaza con un motivo.
   Aprobada: entra al Infinito en caliente con el nombre de su autor, que gana puntos y un logro.
"""
import json

from fastapi import HTTPException, Request
from pydantic import BaseModel, Field

from . import infinito
from . import juego as J
from .db import conectar

PUNTOS_AUTOR = 25
S_DE_ESTRELLAS = {1: 1.6, 2: 2.8, 3: 3.9, 4: 4.9, 5: 5.8}
POR_DIA = 15

J.LOGROS.setdefault("autor", ("Autor publicado", "Una pista tuya entró al juego.", "✒️"))
J.LOGROS.setdefault("autor5", ("Pluma de la casa", "Cinco pistas tuyas entraron al juego.", "📜"))


def a_pista(f, nombre):
    """La propuesta aprobada en el formato del banco del Infinito."""
    j = json.loads(f["juicio"] or "{}")
    l = f["l"] or j.get("dif") or 3
    t = j.get("t") or "charada"
    return {"id": f"com-{f['id']}", "a": J.norm(f["a"]).upper(), "ab": f["a"].upper(), "c": f["c"], "t": t,
            "d": j.get("d") or [], "i": j.get("i") or [], "f": j.get("f") or [],
            "x": f["x"] or j.get("x") or "", "n": "", "l": int(l), "s": S_DE_ESTRELLAS.get(int(l), 3.9),
            "autor": nombre, **({"nivel": "dificil" if int(l) == 4 else "experto"} if int(l) >= 4 else {})}


def montar(app, usuario, Tx, sumar, dar):
    conectar().executescript("""
        CREATE TABLE IF NOT EXISTS propuestas (
          id INTEGER PRIMARY KEY,
          usuario INTEGER REFERENCES usuarios(id) ON DELETE CASCADE,
          ts TEXT NOT NULL,
          a TEXT NOT NULL, c TEXT NOT NULL, x TEXT NOT NULL DEFAULT '',
          estado TEXT NOT NULL DEFAULT 'pendiente',   -- pendiente · revisada · aprobada · rechazada
          juicio TEXT, l INTEGER, motivo TEXT);
        CREATE INDEX IF NOT EXISTS propuestas_estado ON propuestas(estado);
    """)
    # las aprobadas viven en la base: entran al Infinito al arrancar
    for f in conectar().execute("""SELECT p.*, u.nombre FROM propuestas p JOIN usuarios u ON u.id=p.usuario
                                   WHERE p.estado='aprobada'"""):
        infinito.agregar(a_pista(f, f["nombre"]))

    def admin(req):
        u = usuario(req)
        if not u or not u["admin"]:
            raise HTTPException(403, "Esto es solo para administradores")
        return u

    def fila_publica(f, con_juicio=False):
        o = {"id": f["id"], "ts": f["ts"], "a": f["a"], "c": f["c"], "x": f["x"], "estado": f["estado"],
             "l": f["l"], "motivo": f["motivo"]}
        if con_juicio:
            o["juicio"] = json.loads(f["juicio"] or "null")
            o["nombre"], o["avatar"] = f["nombre"], f["avatar"]
        return o

    class Propuesta(BaseModel):
        respuesta: str = Field(min_length=3, max_length=20)
        pista: str = Field(min_length=8, max_length=120)
        explicacion: str = Field(default="", max_length=300)

    @app.post("/api/propuestas")
    def enviar(b: Propuesta, req: Request):
        u = usuario(req)
        if not u:
            raise HTTPException(401, "Crea una cuenta para enviar pistas: así llevan tu nombre")
        a = " ".join(b.respuesta.split()).strip()
        c = " ".join(b.pista.split()).strip()
        if not J.norm(a).replace(" ", "").isalpha():
            raise HTTPException(400, "La respuesta solo puede tener letras")
        if any(J.norm(w) == J.norm(a) for w in c.split()):
            raise HTTPException(400, "La respuesta no puede aparecer tal cual en la pista")
        with Tx() as cx:
            hoy = J.iso(J.hoy())
            if cx.execute("SELECT COUNT(*) FROM propuestas WHERE usuario=? AND ts>=?", (u["id"], hoy)).fetchone()[0] >= POR_DIA:
                raise HTTPException(429, f"Hoy ya enviaste {POR_DIA}: mañana más")
            if cx.execute("SELECT 1 FROM propuestas WHERE usuario=? AND a=? AND c=?", (u["id"], a.upper(), c)).fetchone():
                raise HTTPException(400, "Esa pista ya la enviaste")
            cx.execute("INSERT INTO propuestas (usuario, ts, a, c, x) VALUES (?,?,?,?,?)",
                       (u["id"], J.ahora().isoformat(), a.upper(), c, " ".join(b.explicacion.split())))
        return {"ok": True}

    @app.get("/api/propuestas")
    def mias(req: Request):
        u = usuario(req)
        if not u:
            return {"propuestas": []}
        filas = conectar().execute("SELECT * FROM propuestas WHERE usuario=? ORDER BY id DESC LIMIT 100", (u["id"],))
        return {"propuestas": [fila_publica(f) for f in filas]}

    @app.get("/api/admin/propuestas")
    def lista(req: Request, ver: str = "revisada"):
        admin(req)
        c = conectar()
        estado = ver if ver in ("pendiente", "revisada", "aprobada", "rechazada") else "revisada"
        filas = c.execute("""SELECT p.*, u.nombre, u.avatar FROM propuestas p JOIN usuarios u ON u.id=p.usuario
                             WHERE p.estado=? ORDER BY p.id DESC LIMIT 200""", (estado,)).fetchall()
        cuenta = dict(c.execute("SELECT estado, COUNT(*) FROM propuestas GROUP BY estado").fetchall())
        return {"cuenta": cuenta, "propuestas": [fila_publica(f, True) for f in filas]}

    class Decision(BaseModel):
        accion: str = Field(pattern="^(aprobar|rechazar)$")
        l: int = Field(default=0, ge=0, le=5)
        pista: str = Field(default="", max_length=120)
        motivo: str = Field(default="", max_length=200)

    @app.post("/api/admin/propuestas/{pid}")
    def decidir(pid: int, b: Decision, req: Request):
        admin(req)
        with Tx() as c:
            f = c.execute("SELECT p.*, u.nombre FROM propuestas p JOIN usuarios u ON u.id=p.usuario WHERE p.id=?", (pid,)).fetchone()
            if not f:
                raise HTTPException(404, "No existe")
            if f["estado"] == "aprobada":
                raise HTTPException(400, "Ya está aprobada")
            if b.accion == "rechazar":
                c.execute("UPDATE propuestas SET estado='rechazada', motivo=? WHERE id=?", (b.motivo or None, pid))
                return {"ok": True}
            j = json.loads(f["juicio"] or "{}")
            l = b.l or j.get("dif") or 3
            c.execute("UPDATE propuestas SET estado='aprobada', l=?, c=?, motivo=NULL WHERE id=?",
                      (int(l), " ".join(b.pista.split()) or f["c"], pid))
            f = c.execute("SELECT p.*, u.nombre FROM propuestas p JOIN usuarios u ON u.id=p.usuario WHERE p.id=?", (pid,)).fetchone()
            sumar(c, f["usuario"], PUNTOS_AUTOR, "propuesta", str(pid))
            nuevos = []
            dar(c, f["usuario"], "autor", nuevos)
            if c.execute("SELECT COUNT(*) FROM propuestas WHERE usuario=? AND estado='aprobada'", (f["usuario"],)).fetchone()[0] >= 5:
                dar(c, f["usuario"], "autor5", nuevos)
        infinito.agregar(a_pista(f, f["nombre"]))
        return {"ok": True, "id": f"com-{pid}"}
