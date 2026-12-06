"""Buzón: reportes de pistas y comentarios de los jugadores, desde cualquier modo.

POST /api/buzon {tipo: reporte|idea|error|otro, modo, ref, motivo, texto, ruta}
Los reportes del modo Infinito también cuentan para sacar la pista del banco (inf_reportes).
Se leen en el panel #/admin (cuentas con usuarios.admin = 1) o con tools/buzon.py.
"""
from fastapi import HTTPException, Request
from pydantic import BaseModel, Field

from . import crucigramas, infinito
from . import juego as J
from .db import conectar

TIPOS = {"reporte", "idea", "error", "otro"}
MODOS = {"dia", "archivo", "semana", "repaso", "infinito", "crucigrama", "sudoku", "general"}


def montar(app, usuario, Tx, ip, Limite):
    conectar().executescript("""
        CREATE TABLE IF NOT EXISTS buzon (
          id INTEGER PRIMARY KEY,
          ts TEXT NOT NULL,
          usuario INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
          tipo TEXT NOT NULL, modo TEXT NOT NULL,
          ref TEXT, motivo TEXT, texto TEXT, ruta TEXT, ua TEXT,
          leido INTEGER NOT NULL DEFAULT 0);
    """)
    if "admin" not in {r[1] for r in conectar().execute("PRAGMA table_info(usuarios)")}:
        conectar().execute("ALTER TABLE usuarios ADD COLUMN admin INTEGER NOT NULL DEFAULT 0")
    lim = Limite(12, 600)

    def admin(req):
        u = usuario(req)
        if not u or not u["admin"]:
            raise HTTPException(403, "Esto es solo para administradores")
        return u

    def contexto(modo, ref):
        """La pista reportada, con su respuesta, para leer el reporte sin buscarla."""
        if not ref: return None
        if modo == "infinito" and ref in infinito.P:
            p = infinito.P[ref]
            n = conectar().execute("SELECT COUNT(*) FROM inf_reportes WHERE pista=?", (ref,)).fetchone()[0]
            return {"pista": p["c"], "respuesta": p["ab"], "tipo": p["t"], "x": p["x"], "reportes": n, "fuera": n >= 2}
        if modo == "crucigrama" and ":" in ref:
            cid, i = ref.split(":", 1)
            cr = crucigramas.CRUCI.get(cid)
            if cr and i.isdigit() and int(i) < len(cr["entradas"]):
                e = cr["entradas"][int(i)]
                return {"pista": e["pista"], "respuesta": e["ab"], "tipo": e["t"], "x": e["x_exp"], "donde": f"{cid} · {e['n']}{e['dir'].upper()}"}
        if ref in J.P:
            p = J.P[ref]
            return {"pista": p["c"], "respuesta": p["ab"], "tipo": p["t"], "x": p["x"]}
        return None

    @app.get("/api/admin/buzon")
    def leer(req: Request, ver: str = "nuevos"):
        admin(req)
        filtro = {"nuevos": "WHERE b.leido=0", "todos": "", "reporte": "WHERE b.tipo='reporte'",
                  "idea": "WHERE b.tipo='idea'", "error": "WHERE b.tipo='error'"}.get(ver, "WHERE b.leido=0")
        c = conectar()
        filas = c.execute(f"""SELECT b.*, u.nombre, u.avatar FROM buzon b LEFT JOIN usuarios u ON u.id=b.usuario
                              {filtro} ORDER BY b.id DESC LIMIT 300""").fetchall()
        cuenta = dict(c.execute("SELECT 'nuevos', COUNT(*) FROM buzon WHERE leido=0").fetchall())
        cuenta.update(dict(c.execute("SELECT tipo, COUNT(*) FROM buzon GROUP BY tipo").fetchall()))
        cuenta["todos"] = c.execute("SELECT COUNT(*) FROM buzon").fetchone()[0]
        return {"cuenta": cuenta, "mensajes": [{
            "id": f["id"], "ts": f["ts"], "tipo": f["tipo"], "modo": f["modo"], "ref": f["ref"], "motivo": f["motivo"],
            "texto": f["texto"], "ruta": f["ruta"], "leido": bool(f["leido"]), "nombre": f["nombre"], "avatar": f["avatar"],
            "contexto": contexto(f["modo"], f["ref"])} for f in filas]}

    class Leido(BaseModel):
        leido: bool = True

    @app.post("/api/admin/buzon/{mid}")
    def marcar(mid: int, b: Leido, req: Request):
        admin(req)
        with Tx() as c:
            c.execute("UPDATE buzon SET leido=? WHERE id=?", (1 if b.leido else 0, mid))
        return {"ok": True}

    @app.post("/api/admin/buzon-todo")
    def marcar_todo(req: Request):
        admin(req)
        with Tx() as c:
            c.execute("UPDATE buzon SET leido=1 WHERE leido=0")
        return {"ok": True}

    class Mensaje(BaseModel):
        tipo: str = Field(max_length=10)
        modo: str = Field(default="general", max_length=12)
        ref: str = Field(default="", max_length=80)
        motivo: str = Field(default="", max_length=60)
        texto: str = Field(default="", max_length=1000)
        ruta: str = Field(default="", max_length=120)

    @app.post("/api/buzon")
    def enviar(b: Mensaje, req: Request):
        if b.tipo not in TIPOS or b.modo not in MODOS:
            raise HTTPException(400, "Tipo o modo no válido")
        if b.tipo != "reporte" and len(b.texto.strip()) < 3:
            raise HTTPException(400, "Cuéntanos un poco más (al menos unas palabras)")
        if b.tipo == "reporte" and not (b.motivo or b.texto.strip()):
            raise HTTPException(400, "Elige qué le pasa a la pista")
        if not lim.ok(ip(req)):
            raise HTTPException(429, "Ya enviaste varios hace poco. Gracias: espera unos minutos")
        u = usuario(req)
        with Tx() as c:
            c.execute("INSERT INTO buzon (ts, usuario, tipo, modo, ref, motivo, texto, ruta, ua) VALUES (?,?,?,?,?,?,?,?,?)",
                      (J.ahora().isoformat(timespec="seconds"), u["id"] if u else None, b.tipo, b.modo, b.ref, b.motivo,
                       b.texto.strip(), b.ruta, (req.headers.get("user-agent") or "")[:200]))
            # un reporte del Infinito también vale para sacar la pista del banco
            if b.tipo == "reporte" and b.modo == "infinito" and b.ref in infinito.P:
                c.execute("INSERT OR IGNORE INTO inf_reportes VALUES (?,?,?)",
                          (b.ref, str(u["id"]) if u else "ip:" + ip(req), J.ahora().isoformat()))
        return {"ok": True}
