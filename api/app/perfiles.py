"""Perfiles públicos, amigos y el aviso de avatares exclusivos recién ganados.

GET  /api/jugador?nombre=      perfil de cualquiera (desde el ranking): nivel, logros, constancia, avances por modo y avatares
GET  /api/amigos               mis amigos y las solicitudes que recibí y envié
POST /api/amigos {nombre}      envía la solicitud (o la acepta, si esa persona ya me la había enviado)
POST /api/amigos/quitar {nombre}   cancela, rechaza o deja de ser amigos
GET  /api/avatares/nuevos      exclusivos ganados que todavía no se le anunciaron (y los marca como vistos)

La amistad es mutua: una fila (de, a) 'pendiente' hasta que `a` la acepta, y entonces 'amigos'.
"""
import json

from fastapi import HTTPException, Request
from pydantic import BaseModel, Field

from . import crucigramas
from . import juego as J
from .db import conectar
from .rankings import TIZAS

# avatares que existían antes del aviso: quien ya los tenía los vio en la pantalla de fin de su modo
VIEJOS = {e[0] for e in crucigramas.EXCLUSIVOS[:11]}


class Nombre(BaseModel):
    nombre: str = Field(min_length=1, max_length=20)


def montar(app, usuario, exigir, Tx, Limite, racha_vigente, datos_perfil):
    c0 = conectar()
    c0.executescript("""
        CREATE TABLE IF NOT EXISTS amistades (
          de INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
          a INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
          estado TEXT NOT NULL DEFAULT 'pendiente',        -- pendiente · amigos
          ts TEXT NOT NULL,
          PRIMARY KEY (de, a));
        CREATE INDEX IF NOT EXISTS amistades_a ON amistades(a, estado);
    """)
    if "avs_vistos" not in {r[1] for r in c0.execute("PRAGMA table_info(usuarios)")}:
        c0.execute("ALTER TABLE usuarios ADD COLUMN avs_vistos TEXT")
        c0.commit()
    lim = Limite(40, 60)

    def buscar(c, nombre):
        u = c.execute("SELECT * FROM usuarios WHERE nombre = ? COLLATE NOCASE", (nombre.strip(),)).fetchone()
        if not u: raise HTTPException(404, "No hay nadie con ese nombre")
        return u

    def relacion(c, yo, otro):
        """ninguna · enviada · recibida · amigos (vista desde `yo`)."""
        f = c.execute("SELECT de, estado FROM amistades WHERE (de=? AND a=?) OR (de=? AND a=?)", (yo, otro, otro, yo)).fetchone()
        if not f: return "ninguna"
        if f["estado"] == "amigos": return "amigos"
        return "enviada" if f["de"] == yo else "recibida"

    def avances(c, uid):
        """Lo mejor de cada modo, en pocas cifras."""
        uno = lambda sql: c.execute(sql, (uid,)).fetchone()
        m = {}
        d = uno("""SELECT SUM(estado='resuelta') res, SUM(estado='resuelta' AND ayudas-comodines=0) limpias
                   FROM progreso WHERE usuario=? AND pista NOT LIKE 'final-%'""")
        r = uno("SELECT SUM(superado) sup, SUM(perfecto) perf FROM retos WHERE usuario=?")
        m["diario"] = {"pistas": d["res"] or 0, "limpias": d["limpias"] or 0, "retos": r["sup"] or 0, "perfectos": r["perf"] or 0}
        try:
            k = uno("SELECT MAX(puntos) pts, MAX(prof) prof, COUNT(*) n FROM corridas WHERE usuario=?")
            m["infinito"] = {"record": k["pts"] or 0, "prof": k["prof"] or 0, "partidas": k["n"]}
        except Exception: pass
        try:
            k = uno("SELECT COUNT(*) n FROM cruci_progreso WHERE usuario=? AND terminado IS NOT NULL")
            p = uno("SELECT COALESCE(SUM(puntos),0) s FROM puntos WHERE usuario=? AND motivo='crucigrama'")
            m["crucigramas"] = {"terminados": k["n"], "puntos": p["s"]}
        except Exception: pass
        try:
            k = uno("SELECT COUNT(*) n, SUM(nivel='dificil') dif FROM sudokus WHERE usuario=? AND estado='ganada'")
            p = uno("SELECT COALESCE(SUM(puntos),0) s FROM puntos WHERE usuario=? AND motivo='sudoku'")
            m["sudoku"] = {"ganados": k["n"], "dificiles": k["dif"] or 0, "puntos": p["s"]}
        except Exception: pass
        try:
            k = uno("SELECT SUM(palabras != '[]') dias, SUM(premios LIKE '%Reina%') reinas FROM panal WHERE usuario=?")
            p = uno("SELECT COALESCE(SUM(puntos),0) s FROM puntos WHERE usuario=? AND motivo='panal'")
            m["panal"] = {"dias": k["dias"] or 0, "reinas": k["reinas"] or 0, "puntos": p["s"]}
        except Exception: pass
        try:
            k = uno("SELECT * FROM cm_partidas WHERE usuario=? ORDER BY ante DESC, ciega DESC, pozo DESC LIMIT 1")
            t = uno("SELECT MAX(mejor) mano, SUM(gano) ganadas, SUM(id != 'registro') n FROM cm_partidas WHERE usuario=?")
            m["cartas"] = {"ante": k["ante"] if k else 0, "gano": bool(k and k["gano"]), "tiza": TIZAS[k["pozo"] - 1] if k else None,
                           "mano": t["mano"] or 0, "ganadas": t["ganadas"] or 0, "partidas": t["n"] or 0}
        except Exception: pass
        return m

    def ficha(r):
        return {"nombre": r["nombre"], "avatar": r["avatar"], "nivel": J.nivel(r["puntos"])["nombre"], "racha": racha_vigente(r)[0]}

    @app.get("/api/jugador")
    def jugador(req: Request, nombre: str):
        yo = usuario(req)
        c = conectar()
        u = buscar(c, nombre)
        base = datos_perfil(c, u)
        r, _ = racha_vigente(u)
        nv = J.nivel(u["puntos"])
        amigos = c.execute("SELECT COUNT(*) FROM amistades WHERE estado='amigos' AND (de=? OR a=?)", (u["id"], u["id"])).fetchone()[0]
        return {"nombre": u["nombre"], "avatar": u["avatar"], "creado": u["creado"][:10], "puntos": u["puntos"],
                "nivel": nv, "racha": r, "racha_max": u["racha_max"], "combo_max": u["combo_max"],
                "stats": base["stats"], "tipos": base["tipos"], "historial": base["historial"],
                "logros": [l for l in base["logros"] if l["ts"]], "logros_total": len(base["logros"]),
                "avances": avances(c, u["id"]), "avatares": crucigramas.exclusivos(c, u["id"]), "amigos": amigos,
                "relacion": None if not yo else "yo" if yo["id"] == u["id"] else relacion(c, yo["id"], u["id"])}

    @app.get("/api/amigos")
    def amigos(req: Request):
        yo = exigir(req)
        c = conectar()
        filas = c.execute("""SELECT x.de, x.a, x.estado, x.ts, u.* FROM amistades x
                             JOIN usuarios u ON u.id = CASE WHEN x.de = ? THEN x.a ELSE x.de END
                             WHERE x.de = ? OR x.a = ? ORDER BY u.puntos DESC""", (yo["id"], yo["id"], yo["id"])).fetchall()
        out = {"amigos": [], "recibidas": [], "enviadas": []}
        for f in filas:
            lista = "amigos" if f["estado"] == "amigos" else "enviadas" if f["de"] == yo["id"] else "recibidas"
            out[lista].append(ficha(f))
        return out

    @app.post("/api/amigos")
    def pedir(b: Nombre, req: Request):
        yo = exigir(req)
        if not lim.ok(yo["id"]): raise HTTPException(429, "Más despacio")
        with Tx() as c:
            otro = buscar(c, b.nombre)
            if otro["id"] == yo["id"]: raise HTTPException(400, "No puedes ser tu propio amigo")
            rel = relacion(c, yo["id"], otro["id"])
            if rel == "recibida":
                c.execute("UPDATE amistades SET estado='amigos', ts=? WHERE de=? AND a=?", (J.ahora().isoformat(), otro["id"], yo["id"]))
                rel = "amigos"
            elif rel == "ninguna":
                c.execute("INSERT INTO amistades VALUES (?,?,?,?)", (yo["id"], otro["id"], "pendiente", J.ahora().isoformat()))
                rel = "enviada"
        return {"relacion": rel}

    @app.post("/api/amigos/quitar")
    def quitar(b: Nombre, req: Request):
        yo = exigir(req)
        with Tx() as c:
            otro = buscar(c, b.nombre)
            c.execute("DELETE FROM amistades WHERE (de=? AND a=?) OR (de=? AND a=?)", (yo["id"], otro["id"], otro["id"], yo["id"]))
        return {"relacion": "ninguna"}

    @app.get("/api/avatares/nuevos")
    def avatares_nuevos(req: Request):
        yo = usuario(req)
        if not yo: return {"nuevos": []}
        c = conectar()
        tiene = [x for x in crucigramas.exclusivos(c, yo["id"]) if x["tiene"]]
        guardado = yo["avs_vistos"] if "avs_vistos" in yo.keys() else None
        # primera vez: los de antes ya se anunciaron en su pantalla de fin; solo los nuevos cuentan
        vistos = set(json.loads(guardado)) if guardado else {x["e"] for x in tiene if x["e"] in VIEJOS}
        nuevos = [x for x in tiene if x["e"] not in vistos]
        if nuevos or not guardado:
            with Tx() as c2:
                c2.execute("UPDATE usuarios SET avs_vistos=? WHERE id=?",
                           (json.dumps(sorted(vistos | {x["e"] for x in tiene}), ensure_ascii=False), yo["id"]))
        return {"nuevos": nuevos}

    return avances
