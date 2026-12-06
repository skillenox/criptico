"""Ranking de cada modo: Cartamáticas, Infinito, Crucigramas, Sudoku y Panal (el general sigue en main.py).

Crucigramas, Sudoku y Panal suman puntos con su propio motivo en la tabla `puntos`: su ranking es esa suma en el periodo.
Infinito y Cartamáticas premian el récord: la mejor partida de cada cuenta en el periodo.
Cartamáticas se juega en el navegador (motor en JS); el navegador manda el avance de cada partida y aquí se guarda
el máximo, con límites de cordura. No es a prueba de trampas: es un ranking entre amigos en alfa.
"""
import math, re

from fastapi import HTTPException, Request
from pydantic import BaseModel, Field

from . import juego as J
from .db import conectar

TIZAS = ["Tiza blanca", "Tiza roja", "Tiza verde", "Tiza negra", "Tiza azul", "Tiza morada", "Tiza naranja", "Tiza dorada"]
RETOS = {"pares", "numeros", "sequia", "inflacion", "monocromo", "jefes", "manochica", "austeridad"}
MOTIVO = {"crucigramas": "crucigrama", "sudoku": "sudoku", "panal": "panal"}
MODOS = ("cartas", "infinito", "crucigramas", "sudoku", "panal")


class Partida(BaseModel):
    id: str = Field(min_length=4, max_length=40)
    ante: int = Field(ge=1, le=200)
    ciega: int = Field(ge=0, le=2)
    pozo: int = Field(ge=1, le=8)
    reto: str | None = Field(default=None, max_length=20)
    mejor: float = Field(ge=0)
    gano: bool = False


def montar(app, usuario, exigir, Tx, rango_periodo, Limite):
    conectar().executescript("""
        CREATE TABLE IF NOT EXISTS cm_partidas (
          id TEXT NOT NULL,
          usuario INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
          ts TEXT NOT NULL, fecha TEXT NOT NULL,           -- última vez que avanzó (día de Bogotá)
          ante INTEGER NOT NULL, ciega INTEGER NOT NULL,   -- hasta dónde llegó
          pozo INTEGER NOT NULL, reto TEXT,
          mejor REAL NOT NULL DEFAULT 0,                   -- su mejor mano
          gano INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (usuario, id));
        CREATE INDEX IF NOT EXISTS cm_partidas_fecha ON cm_partidas(fecha);
    """)
    lim = Limite(60, 60)

    @app.post("/api/cartas/partida")
    def guardar_partida(b: Partida, req: Request):
        u = exigir(req)
        if not lim.ok(u["id"]): raise HTTPException(429, "Más despacio")
        if not re.fullmatch(r"[A-Za-z0-9_-]+", b.id): raise HTTPException(400, "Partida no válida")
        if b.reto is not None and b.reto not in RETOS: raise HTTPException(400, "Reto no válido")
        if not math.isfinite(b.mejor): raise HTTPException(400, "Puntaje no válido")
        ahora = J.ahora().isoformat()
        with Tx() as c:
            # cada partida solo avanza: se guarda el máximo de lo que se ha visto
            c.execute("""INSERT INTO cm_partidas VALUES (?,?,?,?,?,?,?,?,?,?)
                         ON CONFLICT(usuario, id) DO UPDATE SET
                           ts = excluded.ts, fecha = excluded.fecha,
                           ciega = CASE WHEN excluded.ante > ante OR (excluded.ante = ante AND excluded.ciega > ciega) THEN excluded.ciega ELSE ciega END,
                           ante = MAX(ante, excluded.ante), mejor = MAX(mejor, excluded.mejor), gano = MAX(gano, excluded.gano)""",
                      (b.id, u["id"], ahora, J.iso(J.hoy()), b.ante, b.ciega, b.pozo, b.reto, b.mejor, int(b.gano)))
        return {"ok": True}

    def filtro(periodo, col):
        rg = rango_periodo(periodo)
        return (f" AND {col} BETWEEN ? AND ?", (J.iso(rg[0]), J.iso(rg[1]))) if rg else ("", ())

    @app.get("/api/ranking-modo")
    def ranking_modo(req: Request, modo: str, periodo: str = "total", orden: str = "lejos"):
        if modo not in MODOS: raise HTTPException(400, "Modo no válido")
        if periodo not in ("hoy", "semana", "mes", "total"): raise HTTPException(400, "Periodo no válido")
        if orden not in ("lejos", "mano"): raise HTTPException(400, "Orden no válido")
        u = usuario(req)
        c = conectar()
        if modo in MOTIVO:
            w, args = filtro(periodo, "p.fecha")
            filas = c.execute(f"""SELECT u.id uid, u.nombre, u.avatar, SUM(p.puntos) valor, COUNT(*) n, MAX(p.ts) ult
                                 FROM puntos p JOIN usuarios u ON u.id = p.usuario WHERE p.motivo = ?{w}
                                 GROUP BY uid HAVING valor > 0 ORDER BY valor DESC, ult ASC""", (MOTIVO[modo], *args)).fetchall()
            cosa = {"crucigramas": ("crucigrama", "crucigramas"), "sudoku": ("sudoku", "sudokus"), "panal": ("día", "días")}[modo]
            detalle = lambda r: f"{r['n']} {cosa[0] if r['n'] == 1 else cosa[1]}"
            unidad = "pts"
        elif modo == "infinito":
            w, args = filtro(periodo, "substr(k.creada, 1, 10)")
            filas = c.execute(f"""SELECT u.id uid, u.nombre, u.avatar, MAX(k.puntos) valor, MAX(k.prof) prof FROM corridas k
                                 JOIN usuarios u ON u.id = k.usuario WHERE 1=1{w}
                                 GROUP BY uid HAVING valor > 0 ORDER BY valor DESC""", args).fetchall()
            detalle = lambda r: f"{r['prof']} pistas"
            unidad = "pts"
        else:
            # la mejor partida de cada cuenta: la que llegó más lejos (o, con orden=mano, su mejor mano)
            w, args = filtro(periodo, "fecha")
            clave = "mejor DESC, ante DESC" if orden == "mano" else "ante DESC, ciega DESC, pozo DESC, mejor DESC"
            filas = c.execute(f"""SELECT u.id uid, u.nombre, u.avatar, k.* FROM (
                                    SELECT *, ROW_NUMBER() OVER (PARTITION BY usuario ORDER BY {clave}) n FROM cm_partidas WHERE 1=1{w}
                                 ) k JOIN usuarios u ON u.id = k.usuario WHERE k.n = 1 ORDER BY {clave}""", args).fetchall()
            etapa = ["ejercicio", "problema", "examen"]
            def detalle(r):
                base = "Reto" if r["reto"] else TIZAS[r["pozo"] - 1]
                hito = "ganó" if r["gano"] and r["ante"] <= 8 else ("sin fin, " if r["ante"] > 8 else "") + etapa[r["ciega"]]
                return f"{base} · {hito}" if orden != "mano" else f"{base} · ante {r['ante']}"
            unidad = "mano" if orden == "mano" else "ante"
        tabla, mio = [], None
        for i, r in enumerate(filas, 1):
            valor = r["valor"] if modo != "cartas" else (r["mejor"] if orden == "mano" else r["ante"])
            fila = {"pos": i, "nombre": r["nombre"], "avatar": r["avatar"], "valor": valor, "detalle": detalle(r),
                    "yo": bool(u and r["uid"] == u["id"])}
            if fila["yo"]: mio = fila
            if i <= 50: tabla.append(fila)
        return {"modo": modo, "periodo": periodo, "orden": orden, "unidad": unidad, "filas": tabla, "yo": mio, "jugadores": len(filas)}
