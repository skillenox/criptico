"""Panal: siete letras, la del centro en todas las palabras (banco: tools/panal.py → datos/panales.json).

Uno por día desde INICIO; los anteriores quedan en el archivo (valen la mitad). La lista de palabras nunca sale del
servidor mientras el panal es el de hoy. Sin cuenta se juega igual: el servidor valida y el navegador guarda.
Premios (solo con cuenta, una vez por panal): Abeja de oro (50 %) y Reina (todas).
"""
import json, os
from datetime import date

from fastapi import HTTPException, Request
from pydantic import BaseModel, Field

from . import juego as J
from .db import conectar

RUTA = os.environ.get("CRIPTICO_PANALES", os.path.join(os.path.dirname(J.DATOS), "panales.json"))
try:
    with open(RUTA, encoding="utf-8") as f:
        PANALES = json.load(f)["panales"]
except FileNotFoundError:
    PANALES = []
INICIO = date(2026, 11, 20)
RANGOS = [("Larva", 0), ("Obrera", .02), ("Recolectora", .06), ("Exploradora", .12), ("Constructora", .22),
          ("Guardiana", .35), ("Abeja de oro", .5), ("Reina", 1.0)]
PREMIO = {"Abeja de oro": 20, "Reina": 30}

J.LOGROS.setdefault("panal", ("Abeja de oro", "Llega a la mitad de los puntos de un panal.", "🐝"))
J.LOGROS.setdefault("panal_reina", ("Reina del panal", "Encuentra todas las palabras de un panal.", "👑"))


def del_dia(f):
    if not PANALES:
        raise HTTPException(404, "No hay panales todavía")
    return PANALES[(f - INICIO).days % len(PANALES)]


def puntos_de(w, p):
    letras = set(p["letras"]) | {p["centro"]}
    return (1 if len(w) == 4 else len(w)) + (7 if set(w) == letras else 0)


def rango(pts, maximo):
    nombre = RANGOS[0][0]
    for n, q in RANGOS:
        if pts >= round(q * maximo):
            nombre = n
    return nombre


def limpiar(s):
    return J.norm(s or "").replace(" ", "")[:20]


def montar(app, usuario, Tx, sumar, dar):
    conectar().executescript("""
        CREATE TABLE IF NOT EXISTS panal (
          usuario INTEGER REFERENCES usuarios(id) ON DELETE CASCADE,
          fecha TEXT NOT NULL, palabras TEXT NOT NULL DEFAULT '[]', puntos INTEGER NOT NULL DEFAULT 0,
          premios TEXT NOT NULL DEFAULT '[]',
          PRIMARY KEY (usuario, fecha));
    """)

    def fecha_de(s):
        h = J.hoy()
        try:
            f = date.fromisoformat(s) if s else h
        except ValueError:
            raise HTTPException(400, "Fecha no válida")
        if f < INICIO or f > h:
            raise HTTPException(404, "Ese panal no existe")
        return f

    def publico(f, p, fila):
        hoy = f == J.hoy()
        encontradas = json.loads(fila["palabras"]) if fila else []
        pts = sum(puntos_de(w, p) for w in encontradas)
        out = {"fecha": f.isoformat(), "numero": (f - INICIO).days + 1, "hoy": hoy, "centro": p["centro"],
               "letras": p["letras"], "total": len(p["palabras"]), "max": p["max"], "maestras": len(p["maestras"]),
               "rangos": [{"nombre": n, "min": round(q * p["max"])} for n, q in RANGOS],
               "encontradas": encontradas, "puntos": pts, "rango": rango(pts, p["max"]),
               "premios": json.loads(fila["premios"]) if fila else [], "valor": PREMIO if hoy else {k: v // 2 for k, v in PREMIO.items()}}
        if not hoy:
            out["solucion"] = p["palabras"]
        return out

    @app.get("/api/panal")
    def ver(req: Request, fecha: str = ""):
        f = fecha_de(fecha)
        u = usuario(req)
        fila = conectar().execute("SELECT * FROM panal WHERE usuario=? AND fecha=?", (u["id"], f.isoformat())).fetchone() if u else None
        return publico(f, del_dia(f), fila)

    @app.get("/api/panal/archivo")
    def archivo(req: Request):
        u = usuario(req)
        h = J.hoy()
        mias = {}
        if u:
            mias = {r["fecha"]: r for r in conectar().execute("SELECT fecha, puntos FROM panal WHERE usuario=?", (u["id"],))}
        out = []
        for n in range((h - INICIO).days, -1, -1):
            f = date.fromordinal(INICIO.toordinal() + n)
            p = del_dia(f)
            pts = mias.get(f.isoformat(), {"puntos": 0})["puntos"] if u else 0
            out.append({"fecha": f.isoformat(), "numero": n + 1, "centro": p["centro"], "letras": p["letras"],
                        "puntos": pts, "max": p["max"], "rango": rango(pts, p["max"])})
        return {"panales": out}

    class Palabra(BaseModel):
        palabra: str = Field(max_length=30)
        fecha: str = Field(default="", max_length=10)
        # sin cuenta, el navegador manda lo que ya encontró para saber si la palabra es repetida
        ya: list[str] = Field(default_factory=list, max_length=80)

    @app.post("/api/panal/palabra")
    def palabra(b: Palabra, req: Request):
        f = fecha_de(b.fecha)
        p = del_dia(f)
        w = limpiar(b.palabra)
        letras = set(p["letras"]) | {p["centro"]}
        if len(w) < 4:
            return {"ok": False, "motivo": "Muy corta: mínimo 4 letras"}
        if p["centro"] not in w:
            return {"ok": False, "motivo": f"Falta la letra del centro ({p['centro'].upper()})"}
        if not set(w) <= letras:
            fuera = "".join(sorted(set(w) - letras)).upper()
            return {"ok": False, "motivo": f"La {fuera[0]} no está en el panal"}
        if w not in p["palabras"]:
            return {"ok": False, "motivo": "No está en la lista"}
        u = usuario(req)
        if not u:
            if w in {limpiar(x) for x in b.ya}:
                return {"ok": False, "motivo": "Ya la tienes"}
            pts = puntos_de(w, p)
            return {"ok": True, "palabra": w, "puntos": pts, "maestra": w in p["maestras"]}
        with Tx() as c:
            fila = c.execute("SELECT * FROM panal WHERE usuario=? AND fecha=?", (u["id"], f.isoformat())).fetchone()
            enc = json.loads(fila["palabras"]) if fila else []
            if w in enc:
                return {"ok": False, "motivo": "Ya la tienes"}
            enc.append(w)
            total = sum(puntos_de(x, p) for x in enc)
            premios = json.loads(fila["premios"]) if fila else []
            nuevos, ganados, logros = [], 0, []
            for nombre, valor in PREMIO.items():
                minimo = round(dict(RANGOS)[nombre] * p["max"])
                if total >= minimo and nombre not in premios:
                    premios.append(nombre)
                    v = valor if f == J.hoy() else valor // 2
                    ganados += v
                    nuevos.append(nombre)
            c.execute("INSERT INTO panal (usuario, fecha, palabras, puntos, premios) VALUES (?,?,?,?,?) "
                      "ON CONFLICT(usuario, fecha) DO UPDATE SET palabras=excluded.palabras, puntos=excluded.puntos, premios=excluded.premios",
                      (u["id"], f.isoformat(), json.dumps(enc), total, json.dumps(premios)))
            if ganados:
                sumar(c, u["id"], ganados, "panal", f.isoformat())
            if "Abeja de oro" in nuevos:
                dar(c, u["id"], "panal", logros)
            if "Reina" in nuevos:
                dar(c, u["id"], "panal_reina", logros)
        return {"ok": True, "palabra": w, "puntos": puntos_de(w, p), "maestra": w in p["maestras"], "total": total,
                "rango": rango(total, p["max"]), "premios": nuevos, "ganados": ganados, "logros": logros}
