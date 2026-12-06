"""Doblones: la moneda de Críptico (desde el 6-dic-2026).

Se ganan jugando (por ahora, la Quinta del día) y se acumulan para la tienda que viene. Libro mayor en la tabla
`monedas`: cada ingreso lleva motivo + ref y la pareja es única por cuenta, así un premio no se cobra dos veces.
El saldo es la suma del libro.
"""
from fastapi import Request

from . import juego as J
from .db import conectar

NOMBRE = "doblones"
MOTIVOS = {"quinta": "Quinta del día", "quinta_racha": "Racha de Quinta", "bienvenida": "Regalo de bienvenida"}


def crear_tabla():
    conectar().executescript("""
        CREATE TABLE IF NOT EXISTS monedas (
          id INTEGER PRIMARY KEY,
          usuario INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
          ts TEXT NOT NULL, cantidad INTEGER NOT NULL, motivo TEXT NOT NULL, ref TEXT NOT NULL DEFAULT '',
          UNIQUE (usuario, motivo, ref));
        CREATE INDEX IF NOT EXISTS monedas_usuario ON monedas (usuario, id);
    """)


def saldo(c, uid):
    return c.execute("SELECT COALESCE(SUM(cantidad), 0) FROM monedas WHERE usuario=?", (uid,)).fetchone()[0]


def ganar(c, uid, cantidad, motivo, ref=""):
    """Suma doblones dentro de la transacción `c`. Devuelve False si ese premio ya estaba cobrado."""
    if cantidad <= 0:
        return False
    return bool(c.execute("INSERT OR IGNORE INTO monedas (usuario, ts, cantidad, motivo, ref) VALUES (?,?,?,?,?)",
                          (uid, J.ahora().isoformat(), cantidad, motivo, ref)).rowcount)


def montar(app, usuario, exigir):
    crear_tabla()

    @app.get("/api/monedas")
    def ver(req: Request):
        u = exigir(req)
        c = conectar()
        movs = c.execute("SELECT ts, cantidad, motivo, ref FROM monedas WHERE usuario=? ORDER BY id DESC LIMIT 30",
                         (u["id"],)).fetchall()
        return {"saldo": saldo(c, u["id"]), "nombre": NOMBRE,
                "movimientos": [{"ts": m["ts"], "cantidad": m["cantidad"], "motivo": MOTIVOS.get(m["motivo"], m["motivo"]),
                                 "ref": m["ref"]} for m in movs]}
