"""Modo Infinito: pistas sin fin (fabricadas por tools/infinito.py), corazones, tinta y reliquias.

- Empiezas con 3 corazones (máx. 5) y 3 de tinta. Rendirte o gastar todos los intentos de una pista cuesta un
  corazón; sin corazones, se acaba. Empiezas con 5.
- Cada pista tiene un número limitado de intentos (6, y menos cuanto más hondo llegas).
- Desde la pista 6, de vez en cuando aparece una pista de riesgo: vale 1,5 veces más, pero perderla cuesta 2 corazones.
- Las ayudas no son gratis: cada una cuesta tinta. La tinta se gana resolviendo sin ayudas y no pasa de TINTA_MAX.
- Las pistas vienen en tramos de 5 que se juegan en el orden que quieras (si te atascas, pasa a otra).
  Al cerrar el tramo llegas a una encrucijada y eliges 1 de 3 reliquias (estilo roguelike).
- Entre más lejos llegas, más vale cada pista. El récord de cada cuenta va a su propio ranking.
Todo vive en el servidor: el navegador solo conoce el id de su corrida.
"""
import json, os, random, secrets

from fastapi import HTTPException, Request
from pydantic import BaseModel, Field

from . import juego as J
from .db import conectar

RUTA = os.environ.get("CRIPTICO_INFINITO", os.path.join(os.path.dirname(J.DATOS), "infinito.json"))
try:
    with open(RUTA, encoding="utf-8") as f:
        P = json.load(f)["pistas"]
except FileNotFoundError:
    P = {}
ORDEN = sorted(P, key=lambda k: P[k].get("s", P[k]["l"]))     # de la más fácil a la más difícil


def agregar(p):
    """Una pista nueva en caliente (las de la comunidad, al aprobarlas): entra al banco sin reiniciar."""
    import bisect
    if p["id"] not in P:
        P[p["id"]] = p
        bisect.insort(ORDEN, p["id"], key=lambda k: P[k].get("s", P[k]["l"]))

VIDAS, VIDAS_MAX, TINTA, TINTA_MAX = 5, 5, 3, 10
CADA = 5                                   # una encrucijada cada tantas pistas

RELIQUIAS = {
    "corazon":  ("Corazón de papel", "Recupera un corazón (máximo 5).", "❤️", "uso"),
    "tintero":  ("Tintero", "Tres de tinta para pagar ayudas.", "🖋️", "uso"),
    "amuleto":  ("Amuleto", "La próxima vez que te rindas no pierdes corazón.", "🧿", "carga"),
    "lupa":     ("Lupa de bronce", "Ves gratis el tipo de cada pista.", "🔍", "pasiva"),
    "pluma":    ("Pluma de oro", "Cada pista vale un 25 % más.", "🪶", "pasiva"),
    "marcador": ("Marcapáginas", "Los intentos fallidos ya no restan puntos.", "🔖", "pasiva"),
    "reloj":    ("Reloj de arena", "La primera ayuda de cada pista no rompe el combo.", "⏳", "pasiva"),
    "cartero":  ("Sello del cartero", "Un punto más de tinta por cada pista sin ayudas.", "📮", "pasiva"),
}


def objetivo(prof):
    """La curva de dificultad (la de cada pista va de 1 a ~5,5): sube rápido al principio y luego sin parar."""
    # más empinada desde el 15-nov: hacia la 25 llegan las pistas difíciles escritas a mano y hacia la 33 las expertas
    return min(6.3, 1.2 + 0.14 * prof)


def intentos(prof):
    """Intentos por pista: 6 hasta la 10, 5 hasta la 20, 4 hasta la 35 y 3 después."""
    return 6 - sum(prof >= t for t in (10, 20, 35))


def costo_ayuda(prof):
    """Más hondo, más cara la tinta: 1 hasta la pista 15, 2 hasta la 30, 3 después."""
    return 1 + min(2, prof // 15)


def valor(p, prof, rel, riesgo=0):
    v = (10 + 3 * prof) * (0.6 + 0.3 * p.get("s", p["l"] + 1))
    return round(v * (1.25 if rel.get("pluma") else 1) * (1.5 if riesgo else 1))


def pasos(p):
    return J.PASOS.get(p["t"], J.PASOS_STD)


# las pistas escritas a mano (difíciles y expertas) usan piezas que la ayuda general del tipo no menciona
NOTA_PIEZAS = (" En las pistas difíciles, un trozo también puede ser un símbolo químico (sodio = NA), un número romano"
               " (cien = C), un código de país (Suiza = CH), una sigla o una palabra recortada («sin final», «sin cabeza»).")


def tipo_de(p):
    h = J.TYPES[p["t"]]["h"]
    if p.get("nivel") and p["t"] in ("charada", "contenedor", "sustraccion", "anagrama"):
        h += NOTA_PIEZAS
    return {"id": p["t"], "n": J.TYPES[p["t"]]["n"], "h": h}


def revelar(p, n):
    out = {}
    for k in pasos(p)[:n]:
        if k == "tipo": out["tipo"] = tipo_de(p)
        elif k == "def": out["def"] = p["d"]
        elif k == "ind": out["ind"] = p["i"]; out["fod"] = p["f"]
        elif k == "letra": out["letra"] = p["a"][0]
    return out


def solucion(p):
    return {"a": p["a"], "ab": p["ab"], "x": p["x"], "n": "", "def": p["d"], "ind": p["i"], "fod": p["f"],
            "tipo": tipo_de(p)}


def montar(app, usuario, Tx):
    c0 = conectar()
    c0.executescript("""
        CREATE TABLE IF NOT EXISTS corridas (
          id TEXT PRIMARY KEY,
          usuario INTEGER REFERENCES usuarios(id) ON DELETE CASCADE,
          creada TEXT NOT NULL, terminada TEXT,
          estado TEXT NOT NULL DEFAULT 'viva',           -- viva · fin
          vidas INTEGER NOT NULL, tinta INTEGER NOT NULL,
          puntos INTEGER NOT NULL DEFAULT 0,
          prof INTEGER NOT NULL DEFAULT 0,               -- pistas superadas (resueltas o rendidas)
          resueltas INTEGER NOT NULL DEFAULT 0,
          combo INTEGER NOT NULL DEFAULT 0, combo_max INTEGER NOT NULL DEFAULT 0,
          reliquias TEXT NOT NULL DEFAULT '{}',          -- {codigo: cantidad}
          oferta TEXT,                                   -- reliquias a elegir en la encrucijada
          pista TEXT, ayudas INTEGER NOT NULL DEFAULT 0, gratis INTEGER NOT NULL DEFAULT 0,
          fallos INTEGER NOT NULL DEFAULT 0, rompio INTEGER NOT NULL DEFAULT 0,
          ultima TEXT,
          vistas TEXT NOT NULL DEFAULT '[]');
        CREATE INDEX IF NOT EXISTS corridas_usuario ON corridas(usuario, puntos);
        CREATE TABLE IF NOT EXISTS inf_vistas (
          usuario INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
          pista TEXT NOT NULL, PRIMARY KEY (usuario, pista));
        CREATE TABLE IF NOT EXISTS inf_reportes (
          pista TEXT NOT NULL, quien TEXT NOT NULL, ts TEXT NOT NULL, PRIMARY KEY (pista, quien));
    """)
    # El tramo: las pistas entre dos encrucijadas, que se pueden jugar en cualquier orden.
    # [{p: id, n: nº de pista en la partida, e: abierta|resuelta|revelada, ay, gr, fa, ro, pts}]
    if "bloque" not in {r[1] for r in c0.execute("PRAGMA table_info(corridas)")}:
        c0.execute("ALTER TABLE corridas ADD COLUMN bloque TEXT")
    reportadas = {r[0] for r in c0.execute("SELECT pista FROM inf_reportes GROUP BY pista HAVING COUNT(*) >= 2")}

    def elegir_pista(c, r, u, prof, excluir):
        """Una pista libre cerca de la dificultad que toca en esa profundidad (sin repetir por cuenta o partida)."""
        rnd = random.Random()
        vistas = set(json.loads(r["vistas"])) | excluir
        if u:
            vistas |= {x[0] for x in c.execute("SELECT pista FROM inf_vistas WHERE usuario=?", (u["id"],))}
        meta = objetivo(prof) + rnd.uniform(-.35, .35)
        libres = [k for k in ORDEN if k not in vistas and k not in reportadas]
        if not libres:
            return rnd.choice(ORDEN)      # ya vio todo el banco: vuelve a empezar
        # en lo hondo mandan las pistas escritas a mano (tools/dificiles): difíciles desde ~4,4 y expertas desde ~5,4.
        # Las automáticas de esa dificultad solo lo son por usar palabras raras; quedan de reserva si ya se vieron todas.
        if meta >= 4.4:
            nivel = "experto" if meta >= 5.4 else "dificil"
            amano = [k for k in libres if P[k].get("nivel") == nivel] or [k for k in libres if P[k].get("nivel")]
            if amano and rnd.random() < 0.85:
                libres = amano
        cerca = sorted(libres, key=lambda k: abs(P[k].get("s", P[k]["l"]) - meta))[:12]
        tipos = {P[k]["t"] for k in excluir if k in P}
        return rnd.choice([k for k in cerca if P[k]["t"] not in tipos] or cerca)

    def item(r, pid, n):
        rel = json.loads(r["reliquias"])
        lupa = 1 if rel.get("lupa") else 0
        return {"p": pid, "n": n, "e": "abierta", "ay": lupa, "gr": lupa, "fa": 0, "ro": 0, "pts": 0}

    def nuevo_bloque(c, r, u):
        cuantas = CADA - r["prof"] % CADA
        bloque, usadas = [], set()
        for i in range(cuantas):
            pid = elegir_pista(c, r, u, r["prof"] + i, usadas)
            usadas.add(pid)
            bloque.append(item(r, pid, r["prof"] + i + 1))
        cand = [b for b in bloque if b["n"] > 5]
        if cand and random.random() < 0.4:
            random.choice(cand)["g"] = 1            # una pista de riesgo: vale más, perderla cuesta 2 corazones
        vistas = json.loads(r["vistas"]) + [b["p"] for b in bloque]
        r["vistas"] = json.dumps(vistas[-400:])
        if u:
            c.executemany("INSERT OR IGNORE INTO inf_vistas VALUES (?,?)", [(u["id"], b["p"]) for b in bloque])
        r["bloque"] = json.dumps(bloque)

    def cargar(c, cid, u):
        r = c.execute("SELECT * FROM corridas WHERE id=?", (cid,)).fetchone()
        if not r: raise HTTPException(404, "Esa partida ya no existe")
        if r["usuario"] is not None and (not u or u["id"] != r["usuario"]):
            raise HTTPException(403, "Esa partida es de otra cuenta")
        r = dict(r)
        if r["estado"] == "viva" and not r["bloque"] and not r["oferta"]:
            # partida de antes de los tramos: la pista abierta pasa a ser la primera del tramo
            if r["pista"] in P:
                b = item(r, r["pista"], r["prof"] + 1)
                b.update(ay=r["ayudas"], gr=r["gratis"], fa=r["fallos"], ro=r["rompio"])
                r["bloque"] = json.dumps([b])
                resto = CADA - r["prof"] % CADA - 1
                if resto > 0:
                    extra, usadas = [], {r["pista"]}
                    for i in range(resto):
                        pid = elegir_pista(c, r, u, r["prof"] + 1 + i, usadas)
                        usadas.add(pid)
                        extra.append(item(r, pid, r["prof"] + 2 + i))
                    r["bloque"] = json.dumps([b] + extra)
            else:
                nuevo_bloque(c, r, u)
            r["pista"] = None
        if r["estado"] == "viva" and r["bloque"] and not r["oferta"]:
            # una pista que salió del banco (revisión de calidad) no puede dejar el tramo sin cerrar
            bloque = [x for x in json.loads(r["bloque"]) if x["p"] in P]
            if not bloque:
                nuevo_bloque(c, r, u)
            elif all(x["e"] != "abierta" for x in bloque):
                r["bloque"] = json.dumps(bloque)
                cerrar(c, r, u, bloque)
            else:
                r["bloque"] = json.dumps(bloque)
        return r

    def guardar(c, r):
        cols = ["estado", "terminada", "vidas", "tinta", "puntos", "prof", "resueltas", "combo", "combo_max", "reliquias",
                "oferta", "pista", "ultima", "vistas", "bloque"]
        c.execute(f"UPDATE corridas SET {', '.join(k + '=?' for k in cols)} WHERE id=?", (*[r[k] for k in cols], r["id"]))

    def abierta(r, pid):
        bloque = json.loads(r["bloque"] or "[]")
        b = next((x for x in bloque if x["p"] == pid), None)
        if r["estado"] != "viva" or not b or b["e"] != "abierta":
            raise HTTPException(400, "Esa pista no está abierta")
        return bloque, b

    def cerrar(c, r, u, bloque):
        """Tras resolver o rendirse: fin, o encrucijada si ya no quedan pistas abiertas en el tramo."""
        r["bloque"] = json.dumps(bloque)
        if r["vidas"] <= 0:
            r.update(estado="fin", terminada=J.ahora().isoformat())
            return
        if all(x["e"] != "abierta" for x in bloque):
            rel = json.loads(r["reliquias"])
            pool = [k for k, v in RELIQUIAS.items() if not (v[3] == "pasiva" and rel.get(k))
                    and not (k == "corazon" and r["vidas"] >= VIDAS_MAX) and not (k == "amuleto" and rel.get(k, 0) >= 3)]
            r["oferta"] = json.dumps(random.sample(pool, min(3, len(pool))))

    def publico(c, r, u):
        rel = json.loads(r["reliquias"])
        bloque = json.loads(r["bloque"] or "[]") if not r["oferta"] else []
        pistas = []
        for b in bloque:
            p = P.get(b["p"])
            if not p: continue
            o = {"id": p["id"], "c": p["c"], "e": [len(J.norm(p["a"]))], "l": p["l"], "valor": valor(p, b["n"] - 1, rel, b.get("g")), "riesgo": 2 if b.get("g") else 0,
                 "estado": b["e"], "ayudas": b["ay"], "pasos": len(pasos(p)), "fallos": b["fa"], "intentos": intentos(b["n"] - 1), "puntos": b["pts"], "numero": b["n"],
                 **({"autor": p["autor"]} if p.get("autor") else {})}
            o.update(revelar(p, b["ay"] if b["e"] == "abierta" else 99))
            if b["e"] != "abierta": o.update(solucion(p))
            pistas.append(o)
        out = {"id": r["id"], "estado": r["estado"], "vidas": max(0, r["vidas"]), "vidas_max": VIDAS_MAX, "tinta": r["tinta"], "tinta_max": TINTA_MAX,
               "puntos": r["puntos"], "prof": r["prof"], "resueltas": r["resueltas"], "combo": r["combo"],
               "mult": J.multiplicador(r["combo"]), "combo_max": r["combo_max"], "cada": CADA,
               "costo": costo_ayuda(r["prof"]), "dificultad": round(objetivo(r["prof"]), 1),
               "reliquias": [{"id": k, "n": v, "nombre": RELIQUIAS[k][0], "desc": RELIQUIAS[k][1], "ico": RELIQUIAS[k][2], "clase": RELIQUIAS[k][3]}
                             for k, v in rel.items() if v and k in RELIQUIAS],
               "oferta": [{"id": k, "nombre": RELIQUIAS[k][0], "desc": RELIQUIAS[k][1], "ico": RELIQUIAS[k][2],
                           "clase": RELIQUIAS[k][3]} for k in json.loads(r["oferta"])] if r["oferta"] else None,
               "bloque": pistas, "pista": next((x for x in pistas if x["estado"] == "abierta"), None), "record": None}
        if u:
            out["record"] = c.execute("SELECT COALESCE(MAX(puntos),0) FROM corridas WHERE usuario=?", (u["id"],)).fetchone()[0]
        return out

    class Pista(BaseModel):
        pista: str = Field(max_length=40)

    class Intento(BaseModel):
        pista: str = Field(max_length=40)
        respuesta: str = Field(max_length=40)

    class Elegir(BaseModel):
        reliquia: str = Field(max_length=20)

    @app.post("/api/infinito/nueva")
    def nueva(req: Request):
        if not P: raise HTTPException(503, "El modo infinito se está preparando")
        u = usuario(req)
        with Tx() as c:
            if u:   # una partida viva por cuenta: empezar otra cierra la anterior
                c.execute("UPDATE corridas SET estado='fin', terminada=? WHERE usuario=? AND estado='viva'",
                          (J.ahora().isoformat(), u["id"]))
            cid = secrets.token_urlsafe(18)
            c.execute("INSERT INTO corridas (id, usuario, creada, vidas, tinta) VALUES (?,?,?,?,?)",
                      (cid, u["id"] if u else None, J.ahora().isoformat(), VIDAS, TINTA))
            r = dict(c.execute("SELECT * FROM corridas WHERE id=?", (cid,)).fetchone())
            nuevo_bloque(c, r, u)
            guardar(c, r)
            return publico(c, r, u)

    @app.get("/api/infinito/actual")
    def actual(req: Request):
        u = usuario(req)
        rec, viva = None, None
        if u:
            with Tx() as c:
                f = c.execute("SELECT id FROM corridas WHERE usuario=? AND estado='viva' ORDER BY creada DESC LIMIT 1", (u["id"],)).fetchone()
                rec = c.execute("SELECT COALESCE(MAX(puntos),0) FROM corridas WHERE usuario=?", (u["id"],)).fetchone()[0]
                if f:
                    r = cargar(c, f["id"], u); guardar(c, r); viva = publico(c, r, u)
        return {"corrida": viva, "record": rec, "banco": len(P)}

    @app.get("/api/infinito/{cid}")
    def ver(cid: str, req: Request):
        u = usuario(req)
        with Tx() as c:
            r = cargar(c, cid, u)
            guardar(c, r)
            return publico(c, r, u)

    @app.post("/api/infinito/{cid}/ayuda")
    def ayuda(cid: str, b: Pista, req: Request):
        u = usuario(req)
        with Tx() as c:
            r = cargar(c, cid, u)
            bloque, x = abierta(r, b.pista)
            p = P[x["p"]]
            if x["ay"] >= len(pasos(p)):
                return {**revelar(p, x["ay"]), "ayudas": x["ay"], "corrida": publico(c, r, u)}
            costo = costo_ayuda(r["prof"])
            if r["tinta"] < costo:
                raise HTTPException(400, f"Esta ayuda cuesta {costo} de tinta y no te alcanza. Resuelve una sin ayudas para ganar más")
            rel = json.loads(r["reliquias"])
            pagas = x["ay"] - x["gr"]
            r["tinta"] -= costo
            x["ay"] += 1
            if not (rel.get("reloj") and pagas == 0):
                r["combo"], x["ro"] = 0, 1
            r["bloque"] = json.dumps(bloque)
            guardar(c, r)
            return {**revelar(p, x["ay"]), "ayudas": x["ay"], "corrida": publico(c, r, u)}

    @app.post("/api/infinito/{cid}/intento")
    def intento(cid: str, b: Intento, req: Request):
        u = usuario(req)
        with Tx() as c:
            r = cargar(c, cid, u)
            bloque, x = abierta(r, b.pista)
            p = P[x["p"]]
            rel = json.loads(r["reliquias"])
            if J.norm(b.respuesta) != J.norm(p["a"]):
                x["fa"] += 1
                a, g = J.norm(p["a"]), J.norm(b.respuesta)
                if x["fa"] >= intentos(x["n"] - 1):
                    # sin intentos: la pista se pierde igual que al rendirse
                    salvado = rel.get("amuleto", 0) > 0
                    if salvado:
                        rel["amuleto"] -= 1
                        r["reliquias"] = json.dumps(rel)
                    else:
                        r["vidas"] -= 2 if x.get("g") else 1
                    x["e"] = "revelada"
                    r.update(combo=0, prof=r["prof"] + 1)
                    cerrar(c, r, u, bloque)
                    guardar(c, r)
                    return {"ok": False, "agotada": True, "amuleto": salvado, "fallos": x["fa"], **solucion(p),
                            "corrida": publico(c, r, u)}
                r["bloque"] = json.dumps(bloque)
                guardar(c, r)
                return {"ok": False, "fallos": x["fa"], "letras": [i < len(g) and g[i] == ch for i, ch in enumerate(a)],
                        "corrida": publico(c, r, u)}
            pagas = x["ay"] - x["gr"]
            limpia = pagas == 0
            if limpia or not x["ro"]:
                r["combo"] += 1
            f = J.F_AYUDA[min(pagas, 4)] * (1 if rel.get("marcador") else max(0.7, 1 - 0.1 * x["fa"]))
            mult = J.multiplicador(max(0, r["combo"] - 1))
            pts = max(1, round(valor(p, x["n"] - 1, rel, x.get("g")) * f * mult))
            tinta = (1 + (1 if rel.get("cartero") else 0)) if limpia else 0
            x.update(e="resuelta", pts=pts)
            r.update(puntos=r["puntos"] + pts, prof=r["prof"] + 1, resueltas=r["resueltas"] + 1, tinta=min(TINTA_MAX, r["tinta"] + tinta),
                     combo_max=max(r["combo_max"], r["combo"]))
            cerrar(c, r, u, bloque)
            guardar(c, r)
            return {"ok": True, "puntos": pts, "mult": mult, "tinta_ganada": tinta, **solucion(p), "corrida": publico(c, r, u)}

    @app.post("/api/infinito/{cid}/rendirse")
    def rendirse(cid: str, b: Pista, req: Request):
        u = usuario(req)
        with Tx() as c:
            r = cargar(c, cid, u)
            bloque, x = abierta(r, b.pista)
            p = P[x["p"]]
            rel = json.loads(r["reliquias"])
            salvado = rel.get("amuleto", 0) > 0
            if salvado:
                rel["amuleto"] -= 1
                r["reliquias"] = json.dumps(rel)
            else:
                r["vidas"] -= 2 if x.get("g") else 1
            x["e"] = "revelada"
            r.update(combo=0, prof=r["prof"] + 1)
            cerrar(c, r, u, bloque)
            guardar(c, r)
            return {**solucion(p), "amuleto": salvado, "corrida": publico(c, r, u)}

    @app.post("/api/infinito/{cid}/elegir")
    def elegir(cid: str, b: Elegir, req: Request):
        u = usuario(req)
        with Tx() as c:
            r = cargar(c, cid, u)
            oferta = json.loads(r["oferta"]) if r["oferta"] else []
            if r["estado"] != "viva" or b.reliquia not in oferta: raise HTTPException(400, "Esa reliquia no está en la mesa")
            rel = json.loads(r["reliquias"])
            if b.reliquia == "corazon": r["vidas"] = min(VIDAS_MAX, r["vidas"] + 1)
            elif b.reliquia == "tintero": r["tinta"] = min(TINTA_MAX, r["tinta"] + 3)
            else: rel[b.reliquia] = rel.get(b.reliquia, 0) + 1
            r.update(reliquias=json.dumps(rel), oferta=None)
            nuevo_bloque(c, r, u)
            guardar(c, r)
            return publico(c, r, u)

    @app.post("/api/infinito/{cid}/reporte")
    def reporte(cid: str, b: Pista, req: Request):
        u = usuario(req)
        if b.pista not in P: raise HTTPException(404, "No conozco esa pista")
        with Tx() as c:
            cargar(c, cid, u)
            c.execute("INSERT OR IGNORE INTO inf_reportes VALUES (?,?,?)", (b.pista, str(u["id"]) if u else "anon:" + cid, J.ahora().isoformat()))
        return {"ok": True}

    @app.get("/api/infinito-ranking")
    def ranking(req: Request):
        u = usuario(req)
        c = conectar()
        filas = c.execute("""SELECT u.nombre, u.avatar, MAX(k.puntos) pts, MAX(k.prof) prof FROM corridas k
                             JOIN usuarios u ON u.id = k.usuario GROUP BY k.usuario HAVING pts > 0
                             ORDER BY pts DESC LIMIT 20""").fetchall()
        return {"filas": [{"pos": i + 1, "nombre": f["nombre"], "avatar": f["avatar"], "puntos": f["pts"], "prof": f["prof"],
                           "yo": bool(u and f["nombre"] == u["nombre"])} for i, f in enumerate(filas)]}
