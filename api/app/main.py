"""API de criptico.pako.lol (v2): cuentas, progreso, puntos, ranking y entrenamiento."""
import base64, hashlib, hmac, json, os, re, secrets, threading, time, urllib.parse, urllib.request
from collections import defaultdict, deque
from datetime import date, timedelta

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from . import crucigramas
from . import juego as J
from .db import conectar, iniciar

app = FastAPI(title="Críptico", docs_url=None, redoc_url=None, openapi_url=None)
iniciar()
if "google_sub" not in {r[1] for r in conectar().execute("PRAGMA table_info(usuarios)")}:
    conectar().execute("ALTER TABLE usuarios ADD COLUMN google_sub TEXT")
conectar().execute("CREATE UNIQUE INDEX IF NOT EXISTS usuarios_google ON usuarios(google_sub) WHERE google_sub IS NOT NULL")
# cuenta única de pako.lol: el correo de Google y los pases que canjean las demás apps
if "email" not in {r[1] for r in conectar().execute("PRAGMA table_info(usuarios)")}:
    conectar().execute("ALTER TABLE usuarios ADD COLUMN email TEXT")
conectar().execute("CREATE TABLE IF NOT EXISTS pases_pako (pase TEXT PRIMARY KEY, usuario INTEGER NOT NULL, vence REAL NOT NULL)")
GOOGLE_ID = os.environ.get("GOOGLE_CLIENT_ID", "766430034831-8edhclkmha0kig4bdq30869gn4fitkn4.apps.googleusercontent.com")
SIN_CLAVE = "google$"               # hash de las cuentas creadas con Google: ninguna contraseña lo cumple
CANDADO = threading.Lock()          # una escritura a la vez (un solo proceso)
COOKIE = "cr_s"
DURACION = timedelta(days=90)
AVATARES = ["🦉", "🦊", "🐙", "🦁", "🐢", "🦄", "🐝", "🐧", "🐼", "🦜", "🐳", "🦔", "🐸", "🦩", "🐌", "🦋",
            "🌵", "🍄", "🌙", "⭐", "🔥", "🎩", "🧩", "🗝️"]
NOMBRE_OK = re.compile(r"^[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_.\-]{3,20}$")


# ───────────────────────────────────────── seguridad básica
class Limite:
    """Ventana deslizante en memoria por clave (IP, IP+usuario...)."""
    def __init__(self, n, segundos):
        self.n, self.s, self.h = n, segundos, defaultdict(deque)
    def ok(self, clave):
        t = time.monotonic(); q = self.h[clave]
        while q and t - q[0] > self.s: q.popleft()
        if len(q) >= self.n: return False
        q.append(t); return True

LIM_ENTRAR = Limite(10, 600)
LIM_REGISTRO = Limite(5, 3600)
LIM_JUEGO = Limite(240, 60)


def ip(req: Request):
    return req.headers.get("x-real-ip") or (req.client.host if req.client else "?")


@app.middleware("http")
async def guardias(req: Request, call_next):
    # CSRF: las escrituras deben llevar una cabecera propia (un formulario ajeno no puede ponerla)
    # el hub (pako.lol) es la cara de la cuenta única: puede usar toda la API con la sesión de aquí
    hub = req.headers.get("origin") == "https://pako.lol" and req.url.path.startswith("/api/")
    cors = {"Access-Control-Allow-Origin": "https://pako.lol", "Access-Control-Allow-Credentials": "true", "Vary": "Origin"}
    if hub and req.method == "OPTIONS":
        return Response(status_code=204, headers={**cors, "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE",
                                                  "Access-Control-Allow-Headers": "content-type, x-criptico", "Access-Control-Max-Age": "600"})
    if req.method in ("POST", "PUT", "DELETE") and req.headers.get("x-criptico") != "1":
        return JSONResponse({"detail": "Falta la cabecera de la aplicación"}, status_code=403, headers=cors if hub else None)
    if req.url.path.startswith("/api/") and req.method != "GET" and not LIM_JUEGO.ok(ip(req)):
        return JSONResponse({"detail": "Demasiadas peticiones, respira un momento"}, status_code=429, headers=cors if hub else None)
    r = await call_next(req)
    r.headers["Cache-Control"] = "no-store"
    if hub: r.headers.update(cors)
    return r


def hash_clave(clave):
    sal = secrets.token_bytes(16)
    h = hashlib.scrypt(clave.encode(), salt=sal, n=2 ** 14, r=8, p=1, dklen=32)
    return "scrypt$" + base64.b64encode(sal).decode() + "$" + base64.b64encode(h).decode()


def clave_ok(clave, guardado):
    try:
        _, sal, h = guardado.split("$")
        calc = hashlib.scrypt(clave.encode(), salt=base64.b64decode(sal), n=2 ** 14, r=8, p=1, dklen=32)
        return hmac.compare_digest(calc, base64.b64decode(h))
    except Exception:
        return False

_FALSO = hash_clave("x" * 12)       # para que entrar con un usuario inexistente tarde lo mismo


def sha(t):
    return hashlib.sha256(t.encode()).hexdigest()


def usuario(req: Request):
    t = req.cookies.get(COOKIE)
    if not t or len(t) > 100: return None
    c = conectar()
    r = c.execute("SELECT u.* FROM sesiones s JOIN usuarios u ON u.id = s.usuario WHERE s.token = ? AND s.expira > ?",
                  (sha(t), J.ahora().isoformat())).fetchone()
    return r


def exigir(req):
    u = usuario(req)
    if not u: raise HTTPException(401, "Tienes que entrar con tu cuenta")
    return u


def abrir_sesion(resp: Response, uid):
    t = secrets.token_urlsafe(32)
    c = conectar()
    c.execute("INSERT INTO sesiones VALUES (?,?,?,?)", (sha(t), uid, J.ahora().isoformat(), (J.ahora() + DURACION).isoformat()))
    c.execute("DELETE FROM sesiones WHERE expira < ?", (J.ahora().isoformat(),))
    resp.set_cookie(COOKIE, t, max_age=int(DURACION.total_seconds()), httponly=True, secure=True, samesite="lax", path="/")


# ───────────────────────────────────────── utilidades de juego
class Tx:
    """Transacción de escritura serializada."""
    def __enter__(self):
        CANDADO.acquire(); self.c = conectar(); self.c.execute("BEGIN IMMEDIATE"); return self.c
    def __exit__(self, et, ev, tb):
        try:
            self.c.execute("ROLLBACK" if et else "COMMIT")
        finally:
            CANDADO.release()


def racha_vigente(u):
    """La racha que se muestra: sigue viva si el último reto fue hoy/ayer o los escudos cubren el hueco."""
    if not u["ultimo_reto"]: return 0, False
    falta = (J.hoy() - date.fromisoformat(u["ultimo_reto"])).days - 1
    if falta <= 0: return u["racha"], False
    if falta <= u["escudos"]: return u["racha"], True
    return 0, False


def resumen(u):
    if not u: return None
    c = conectar()
    r, protegida = racha_vigente(u)
    hoy_pts = c.execute("SELECT COALESCE(SUM(puntos),0) FROM puntos WHERE usuario=? AND fecha=?", (u["id"], J.iso(J.hoy()))).fetchone()[0]
    rep = c.execute("SELECT COUNT(*) FROM repaso WHERE usuario=? AND proxima<=?", (u["id"], J.iso(J.hoy()))).fetchone()[0]
    try:
        solicitudes = c.execute("SELECT COUNT(*) FROM amistades WHERE a=? AND estado='pendiente'", (u["id"],)).fetchone()[0]
    except Exception:
        solicitudes = 0
    return {"nombre": u["nombre"], "avatar": u["avatar"], "puntos": u["puntos"], "hoy": hoy_pts,
            "google": bool(u["google_sub"]), "sin_clave": u["hash"] == SIN_CLAVE,
            "admin": bool(u["admin"]) if "admin" in u.keys() else False,
            "nivel": J.nivel(u["puntos"]), "combo": u["combo"], "mult": J.multiplicador(u["combo"]),
            "combo_max": u["combo_max"], "comodines": u["comodines"], "escudos": u["escudos"],
            "racha": r, "racha_protegida": protegida, "racha_max": u["racha_max"],
            "reto_hoy": u["ultimo_reto"] == J.iso(J.hoy()), "repaso": rep, "solicitudes": solicitudes,
            "doblones": monedas_saldo(c, u["id"])}


def monedas_saldo(c, uid):
    try:
        return c.execute("SELECT COALESCE(SUM(cantidad), 0) FROM monedas WHERE usuario=?", (uid,)).fetchone()[0]
    except Exception:          # la tabla se crea al montar monedas.py
        return 0


def sumar(c, uid, pts, motivo, ref=None):
    if not pts: return
    c.execute("INSERT INTO puntos (usuario, ts, fecha, puntos, motivo, ref) VALUES (?,?,?,?,?,?)",
              (uid, J.ahora().isoformat(), J.iso(J.hoy()), pts, motivo, ref))
    c.execute("UPDATE usuarios SET puntos = puntos + ? WHERE id=?", (pts, uid))


def dar(c, uid, codigo, nuevos):
    if c.execute("INSERT OR IGNORE INTO logros VALUES (?,?,?)", (uid, codigo, J.ahora().isoformat())).rowcount:
        n, d, i = J.LOGROS[codigo]
        nuevos.append({"codigo": codigo, "nombre": n, "desc": d, "icono": i})


def prog(c, uid, pid):
    return c.execute("SELECT * FROM progreso WHERE usuario=? AND pista=?", (uid, pid)).fetchone()


def prog_o_crear(c, uid, pid):
    r = prog(c, uid, pid)
    if r: return r
    tipo, ref, _, _ = J.contexto(pid)
    c.execute("INSERT INTO progreso (usuario, pista, ctx, empezada) VALUES (?,?,?,?)", (uid, pid, f"{tipo}:{ref}", J.ahora().isoformat()))
    return prog(c, uid, pid)


def pista_valida(pid):
    if pid not in J.P or pid not in J.CTX: raise HTTPException(404, "Esa pista no existe")
    tipo, ref, disponible, actual = J.contexto(pid)
    if not disponible: raise HTTPException(403, "Esa pista aún no se ha publicado")
    return tipo, ref, actual


def actualizar_elo(c, uid, pid, s):
    p = J.P[pid]
    h = c.execute("SELECT * FROM habilidad WHERE usuario=? AND tipo=?", (uid, p["t"])).fetchone()
    ru = h["elo"] if h else 1000.0
    d = c.execute("SELECT * FROM dificultad WHERE pista=?", (pid,)).fetchone()
    rp = d["elo"] if d else float(J.elo_inicial_pista(pid))
    e = 1 / (1 + 10 ** ((rp - ru) / 400))
    ru2, rp2 = ru + 32 * (s - e), rp - 16 * (s - e)
    limpia = 1 if s == 1.0 else 0
    c.execute("""INSERT INTO habilidad VALUES (?,?,?,1,?) ON CONFLICT(usuario,tipo)
                 DO UPDATE SET elo=excluded.elo, n=n+1, limpias=limpias+excluded.limpias""", (uid, p["t"], ru2, limpia))
    c.execute("INSERT INTO dificultad VALUES (?,?,1) ON CONFLICT(pista) DO UPDATE SET elo=excluded.elo, n=n+1", (pid, rp2))


def a_repaso(c, uid, pid):
    c.execute("""INSERT INTO repaso (usuario, pista, caja, proxima) VALUES (?,?,1,?)
                 ON CONFLICT(usuario,pista) DO UPDATE SET caja=1, proxima=excluded.proxima""",
              (uid, pid, J.iso(J.hoy() + timedelta(days=1))))


def evaluar_reto(c, u, fecha, nuevos, extra):
    """Tras resolver una pista del día de hoy: reto superado (7/10), completo y perfecto."""
    uid = u["id"]
    ids = J.DIAS[fecha]
    filas = {r["pista"]: r for r in c.execute(
        f"SELECT * FROM progreso WHERE usuario=? AND pista IN ({','.join('?' * len(ids))})", (uid, *ids))}
    resueltas = sum(1 for k in ids if k in filas and filas[k]["estado"] == "resuelta")
    c.execute("INSERT OR IGNORE INTO retos (usuario, fecha) VALUES (?,?)", (uid, fecha))
    r = c.execute("SELECT * FROM retos WHERE usuario=? AND fecha=?", (uid, fecha)).fetchone()
    if resueltas >= 7 and not r["superado"]:
        c.execute("UPDATE retos SET superado=1 WHERE usuario=? AND fecha=?", (uid, fecha))
        u2 = c.execute("SELECT * FROM usuarios WHERE id=?", (uid,)).fetchone()
        racha, escudos, usado = u2["racha"], u2["escudos"], 0
        if u2["ultimo_reto"]:
            falta = (date.fromisoformat(fecha) - date.fromisoformat(u2["ultimo_reto"])).days - 1
            if falta == 0: racha += 1
            elif 0 < falta <= escudos: racha += 1; escudos -= falta; usado = falta
            else: racha = 1
        else:
            racha = 1
        premios = []
        comodines = u2["comodines"]
        if racha % 3 == 0 and comodines < 5: comodines += 1; premios.append("comodin")
        if racha % 7 == 0 and escudos < 2: escudos += 1; premios.append("escudo")
        c.execute("UPDATE usuarios SET racha=?, racha_max=MAX(racha_max,?), ultimo_reto=?, escudos=?, comodines=? WHERE id=?",
                  (racha, racha, fecha, escudos, comodines, uid))
        bono = 30 + 5 * min(racha, 10)
        sumar(c, uid, bono, "reto", fecha)
        extra["reto"] = {"bono": bono, "racha": racha, "premios": premios, "escudo_usado": usado}
        dar(c, uid, "reto", nuevos)
        for n in (3, 7, 14, 30):
            if racha >= n: dar(c, uid, f"racha{n}", nuevos)
    if resueltas == len(ids) and not r["completo"]:
        c.execute("UPDATE retos SET completo=1 WHERE usuario=? AND fecha=?", (uid, fecha))
        sumar(c, uid, 20, "completo", fecha)
        extra["completo"] = 20
        dar(c, uid, "completo", nuevos)
        if all(filas[k]["ayudas"] - filas[k]["comodines"] == 0 for k in ids):
            c.execute("UPDATE retos SET perfecto=1 WHERE usuario=? AND fecha=?", (uid, fecha))
            sumar(c, uid, 50, "perfecto", fecha)
            extra["perfecto"] = 50
            dar(c, uid, "perfecto", nuevos)


def logros_tras_resolver(c, u, pid, limpia, segundos, nuevos, archivo):
    uid = u["id"]
    dar(c, uid, "primera", nuevos)
    n = c.execute("SELECT COUNT(*) FROM progreso WHERE usuario=? AND estado='resuelta'", (uid,)).fetchone()[0]
    if n >= 100: dar(c, uid, "cien", nuevos)
    if n >= 500: dar(c, uid, "quinientas", nuevos)
    h = J.ahora().hour
    if h < 7: dar(c, uid, "madrugador", nuevos)
    if h >= 23: dar(c, uid, "nocturno", nuevos)
    if limpia and segundos is not None and segundos < 20: dar(c, uid, "relampago", nuevos)
    if limpia:
        tipos = c.execute("SELECT tipo, limpias FROM habilidad WHERE usuario=?", (uid,)).fetchall()
        if sum(1 for t in tipos if t["limpias"] > 0) >= len(J.TYPES): dar(c, uid, "tipos", nuevos)
        if any(t["limpias"] >= 15 for t in tipos): dar(c, uid, "especialista", nuevos)
    if archivo:
        na = c.execute("SELECT COUNT(*) FROM progreso WHERE usuario=? AND estado='resuelta' AND ctx LIKE 'dia:%' AND ctx < ?",
                       (uid, "dia:" + J.iso(J.hoy()))).fetchone()[0]
        if na >= 20: dar(c, uid, "archivista", nuevos)
    cm = c.execute("SELECT combo FROM usuarios WHERE id=?", (uid,)).fetchone()[0]
    for k in (5, 10, 20):
        if cm >= k: dar(c, uid, f"combo{k}", nuevos)


# ───────────────────────────────────────── modelos
class Cuenta(BaseModel):
    nombre: str = Field(min_length=3, max_length=20)
    clave: str = Field(min_length=8, max_length=128)
    avatar: str | None = Field(default=None, max_length=8)

class Intento(BaseModel):
    id: str = Field(max_length=40)
    respuesta: str = Field(max_length=40)
    segundos: int | None = Field(default=None, ge=0, le=86400)
    ayudas: int = Field(default=0, ge=0, le=4)        # solo para anónimos y repaso

class Ayuda(BaseModel):
    id: str = Field(max_length=40)
    comodin: bool = False
    nivel: int = Field(default=1, ge=1, le=4)         # solo para anónimos y repaso

class Ref(BaseModel):
    id: str = Field(max_length=40)

class Perfil(BaseModel):
    avatar: str = Field(max_length=8)

class CambioClave(BaseModel):
    actual: str = Field(max_length=128)
    nueva: str = Field(min_length=8, max_length=128)

class Borrar(BaseModel):
    clave: str = Field(max_length=128)

class Gimnasio(BaseModel):
    estado: dict


# ───────────────────────────────────────── cuentas
@app.post("/api/registro")
def registro(b: Cuenta, req: Request, resp: Response):
    if not LIM_REGISTRO.ok(ip(req)): raise HTTPException(429, "Demasiados registros desde aquí. Prueba más tarde.")
    nombre = b.nombre.strip()
    if not NOMBRE_OK.match(nombre): raise HTTPException(400, "El nombre solo puede llevar letras, números, punto, guion y guion bajo (3 a 20)")
    if b.clave.lower() in (nombre.lower(), "12345678", "contraseña", "password", "criptico1"):
        raise HTTPException(400, "Esa contraseña es demasiado fácil de adivinar")
    avatar = b.avatar if b.avatar in AVATARES else secrets.choice(AVATARES)
    with Tx() as c:
        if c.execute("SELECT 1 FROM usuarios WHERE nombre=?", (nombre,)).fetchone():
            raise HTTPException(409, "Ese nombre ya lo tiene alguien más")
        cur = c.execute("INSERT INTO usuarios (nombre, hash, creado, avatar) VALUES (?,?,?,?)",
                        (nombre, hash_clave(b.clave), J.ahora().isoformat(), avatar))
        abrir_sesion(resp, cur.lastrowid)
        u = c.execute("SELECT * FROM usuarios WHERE id=?", (cur.lastrowid,)).fetchone()
    return {"usuario": resumen(u)}


@app.post("/api/entrar")
def entrar(b: Cuenta, req: Request, resp: Response):
    if not LIM_ENTRAR.ok(ip(req)) or not LIM_ENTRAR.ok("u:" + b.nombre.lower()):
        raise HTTPException(429, "Demasiados intentos. Espera unos minutos.")
    c = conectar()
    u = c.execute("SELECT * FROM usuarios WHERE nombre=?", (b.nombre.strip(),)).fetchone()
    if not clave_ok(b.clave, u["hash"] if u else _FALSO) or not u:
        raise HTTPException(401, "Nombre o contraseña incorrectos")
    with Tx():
        abrir_sesion(resp, u["id"])
    return {"usuario": resumen(u)}


@app.post("/api/salir")
def salir(req: Request, resp: Response):
    t = req.cookies.get(COOKIE)
    if t:
        with Tx() as c: c.execute("DELETE FROM sesiones WHERE token=?", (sha(t),))
    resp.delete_cookie(COOKIE, path="/")
    return {"ok": True}


# ───────────────────────────────────────── Google (botón «Continuar con Google»)
class Google(BaseModel):
    credencial: str = Field(min_length=20, max_length=4096)
    nombre: str | None = Field(default=None, max_length=20)
    avatar: str | None = Field(default=None, max_length=8)

LIM_GOOGLE = Limite(20, 600)


def verificar_google(token):
    """Google valida la firma y la caducidad (tokeninfo); aquí se comprueba que sea para esta app."""
    try:
        url = "https://oauth2.googleapis.com/tokeninfo?" + urllib.parse.urlencode({"id_token": token})
        with urllib.request.urlopen(url, timeout=6) as r:
            d = json.load(r)
    except Exception:
        raise HTTPException(401, "Google no aceptó esa sesión. Inténtalo de nuevo")
    if d.get("aud") != GOOGLE_ID or d.get("iss") not in ("accounts.google.com", "https://accounts.google.com") \
            or str(d.get("email_verified")).lower() != "true" or int(d.get("exp", 0)) < time.time() or not d.get("sub"):
        raise HTTPException(401, "Esa sesión de Google no es válida")
    return d


def nombre_libre(c, d):
    base = re.sub(r"[^A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_.\-]", "", (d.get("given_name") or d.get("name") or "jugador").split(" ")[0])[:16] or "jugador"
    if len(base) < 3: base += "123"
    n = base
    while c.execute("SELECT 1 FROM usuarios WHERE nombre=?", (n,)).fetchone():
        n = base[:16] + str(secrets.randbelow(900) + 100)
    return n


# el hub (pako.lol) también entra con Google: mismo endpoint, con CORS para su origen
@app.options("/api/google/entrar")
def google_entrar_cors(req: Request):
    r = Response(status_code=204)
    if req.headers.get("origin") == HUB:
        r.headers.update({"Access-Control-Allow-Origin": HUB, "Access-Control-Allow-Credentials": "true",
                          "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "content-type, x-criptico", "Vary": "Origin"})
    return r


@app.post("/api/google/entrar")
def google_entrar(b: Google, req: Request, resp: Response):
    cors_pako(req, resp)
    if not LIM_GOOGLE.ok(ip(req)): raise HTTPException(429, "Demasiados intentos. Espera unos minutos.")
    d = verificar_google(b.credencial)
    with Tx() as c:
        u = c.execute("SELECT * FROM usuarios WHERE google_sub=?", (d["sub"],)).fetchone()
        if u:
            c.execute("UPDATE usuarios SET email=? WHERE id=?", (d.get("email"), u["id"]))
            abrir_sesion(resp, u["id"])
            return {"usuario": resumen(u)}
        if not b.nombre:    # cuenta nueva: falta que elija nombre y avatar
            return {"nuevo": True, "sugerido": nombre_libre(c, d)}
        nombre = b.nombre.strip()
        if not NOMBRE_OK.match(nombre): raise HTTPException(400, "El nombre solo puede llevar letras, números, punto, guion y guion bajo (3 a 20)")
        if c.execute("SELECT 1 FROM usuarios WHERE nombre=?", (nombre,)).fetchone():
            raise HTTPException(409, "Ese nombre ya lo tiene alguien más")
        avatar = b.avatar if b.avatar in AVATARES else secrets.choice(AVATARES)
        cur = c.execute("INSERT INTO usuarios (nombre, hash, creado, avatar, google_sub, email) VALUES (?,?,?,?,?,?)",
                        (nombre, SIN_CLAVE, J.ahora().isoformat(), avatar, d["sub"], d.get("email")))
        abrir_sesion(resp, cur.lastrowid)
        u = c.execute("SELECT * FROM usuarios WHERE id=?", (cur.lastrowid,)).fetchone()
    return {"usuario": resumen(u), "creada": True}


@app.post("/api/google/vincular")
def google_vincular(b: Google, req: Request):
    u = exigir(req)
    if not LIM_GOOGLE.ok(ip(req)): raise HTTPException(429, "Demasiados intentos. Espera unos minutos.")
    d = verificar_google(b.credencial)
    with Tx() as c:
        otro = c.execute("SELECT id FROM usuarios WHERE google_sub=?", (d["sub"],)).fetchone()
        if otro and otro["id"] != u["id"]: raise HTTPException(409, "Esa cuenta de Google ya está vinculada a otro jugador")
        c.execute("UPDATE usuarios SET google_sub=?, email=? WHERE id=?", (d["sub"], d.get("email"), u["id"]))
        u = c.execute("SELECT * FROM usuarios WHERE id=?", (u["id"],)).fetchone()
    return {"usuario": resumen(u)}


@app.post("/api/google/desvincular")
def google_desvincular(req: Request):
    u = exigir(req)
    if u["hash"] == SIN_CLAVE: raise HTTPException(400, "Esta cuenta solo entra con Google. Crea antes una contraseña en Ajustes")
    with Tx() as c: c.execute("UPDATE usuarios SET google_sub=NULL WHERE id=?", (u["id"],))
    return {"ok": True}


@app.get("/api/yo")
def yo(req: Request):
    u = usuario(req)
    return {"usuario": resumen(u), "hoy": J.iso(J.hoy()), "avatares": AVATARES,
            "exclusivos": crucigramas.exclusivos(conectar(), u["id"]) if u else []}


# Línea en vivo para el hub de pako.lol: las partes impares van en negrita. Solo lectura, solo para pako.lol.


@app.get("/api/resumen-pako")
def resumen_pako(req: Request, resp: Response):
    if req.headers.get("origin") == HUB:
        resp.headers["Access-Control-Allow-Origin"] = HUB
        resp.headers["Access-Control-Allow-Credentials"] = "true"
        resp.headers["Vary"] = "Origin"
    u = usuario(req)
    if not u: return {"partes": None}
    fecha, _ = J.dia_de_hoy()
    ids = J.DIAS[fecha]
    hechas = conectar().execute(
        f"SELECT COUNT(*) FROM progreso WHERE usuario=? AND estado='resuelta' AND pista IN ({','.join('?' * len(ids))})", (u["id"], *ids)).fetchone()[0]
    r, _ = racha_vigente(u)
    return {"partes": ["Racha ", str(r), " · hoy ", f"{hechas} de {len(ids)}"]}


# ── cuenta única de pako.lol ──
# Críptico es la cuenta principal (entra con Google). Las demás apps piden aquí un pase de un solo uso
# desde el navegador y lo canjean en su propio backend con /api/pase-pako/canjear.
HUB = "https://pako.lol"
PAKO_ORIGEN = re.compile(r"^https://([a-z0-9-]+\.)?pako\.lol$")


def cors_pako(req: Request, resp: Response):
    o = req.headers.get("origin") or ""
    if PAKO_ORIGEN.match(o):
        resp.headers["Access-Control-Allow-Origin"] = o
        resp.headers["Access-Control-Allow-Credentials"] = "true"
        resp.headers["Vary"] = "Origin"


@app.get("/api/pase-pako")
def pase_pako(req: Request, resp: Response):
    cors_pako(req, resp)
    u = usuario(req)
    if not u: return {"pase": None, "sesion": False}
    if not u["google_sub"]: return {"pase": None, "sesion": True, "google": False, "nombre": u["nombre"], "avatar": u["avatar"]}
    p = secrets.token_urlsafe(24)
    with Tx() as c:
        c.execute("DELETE FROM pases_pako WHERE vence < ?", (time.time(),))
        c.execute("INSERT INTO pases_pako VALUES (?,?,?)", (sha(p), u["id"], time.time() + 120))
    # ref: huella de la cuenta (no revela el sub de Google); cada app la compara con la de su sesión local
    return {"pase": p, "sesion": True, "google": True, "nombre": u["nombre"], "avatar": u["avatar"], "email": u["email"],
            "ref": sha("pako:" + u["google_sub"])[:16]}


class Pase(BaseModel):
    pase: str = Field(max_length=100)


@app.post("/api/pase-pako/canjear")
def canjear_pase(b: Pase):
    with Tx() as c:
        f = c.execute("SELECT u.* FROM pases_pako p JOIN usuarios u ON u.id = p.usuario WHERE p.pase=? AND p.vence > ?",
                      (sha(b.pase), time.time())).fetchone()
        c.execute("DELETE FROM pases_pako WHERE pase=?", (sha(b.pase),))
    if not f or not f["google_sub"]: raise HTTPException(401, "Pase vencido o inválido")
    return {"sub": f["google_sub"], "nombre": f["nombre"], "email": f["email"], "avatar": f["avatar"]}


@app.put("/api/yo")
def cambiar_perfil(b: Perfil, req: Request):
    u = exigir(req)
    if b.avatar not in AVATARES and not crucigramas.puede_usar(conectar(), u["id"], b.avatar):
        raise HTTPException(400, "Ese avatar todavía no lo has desbloqueado")
    with Tx() as c: c.execute("UPDATE usuarios SET avatar=? WHERE id=?", (b.avatar, u["id"]))
    return {"ok": True}


class Nombre(BaseModel):
    nombre: str = Field(max_length=20)


# el nombre es el de toda la cuenta de pako.lol (lo cambia el perfil del hub)
@app.put("/api/nombre")
def cambiar_nombre(b: Nombre, req: Request):
    u = exigir(req)
    nombre = b.nombre.strip()
    if not NOMBRE_OK.match(nombre): raise HTTPException(400, "El nombre solo puede llevar letras, números, punto, guion y guion bajo (3 a 20)")
    with Tx() as c:
        if c.execute("SELECT 1 FROM usuarios WHERE lower(nombre)=lower(?) AND id<>?", (nombre, u["id"])).fetchone():
            raise HTTPException(409, "Ese nombre ya lo tiene alguien más")
        c.execute("UPDATE usuarios SET nombre=? WHERE id=?", (nombre, u["id"]))
    return {"ok": True, "nombre": nombre}


@app.post("/api/clave")
def cambiar_clave(b: CambioClave, req: Request):
    u = exigir(req)
    if u["hash"] != SIN_CLAVE and not clave_ok(b.actual, u["hash"]): raise HTTPException(401, "La contraseña actual no es correcta")
    with Tx() as c: c.execute("UPDATE usuarios SET hash=? WHERE id=?", (hash_clave(b.nueva), u["id"]))
    return {"ok": True}


@app.post("/api/borrar")
def borrar_cuenta(b: Borrar, req: Request, resp: Response):
    u = exigir(req)
    if u["hash"] == SIN_CLAVE:
        if b.clave.strip().upper() != "BORRAR": raise HTTPException(401, "Escribe BORRAR para confirmar")
    elif not clave_ok(b.clave, u["hash"]): raise HTTPException(401, "La contraseña no es correcta")
    with Tx() as c: c.execute("DELETE FROM usuarios WHERE id=?", (u["id"],))
    resp.delete_cookie(COOKIE, path="/")
    return {"ok": True}


# ───────────────────────────────────────── juego
@app.get("/api/dia")
def dia(req: Request, fecha: str | None = None):
    u = usuario(req)
    repetido = False
    if not fecha:
        fecha, repetido = J.dia_de_hoy()
    elif not J.dia_disponible(fecha):
        raise HTTPException(404, "No hay pistas para ese día")
    ids = J.DIAS[fecha]
    filas = {}
    if u:
        c = conectar()
        filas = {r["pista"]: r for r in c.execute(
            f"SELECT * FROM progreso WHERE usuario=? AND pista IN ({','.join('?' * len(ids))})", (u["id"], *ids))}
    pistas = [J.publica(k, filas.get(k)) for k in ids]
    reto = None
    if u:
        r = conectar().execute("SELECT * FROM retos WHERE usuario=? AND fecha=?", (u["id"], fecha)).fetchone()
        reto = dict(r) if r else {"superado": 0, "completo": 0, "perfecto": 0}
    n = J.FECHAS.index(fecha) + 1
    return {"fecha": fecha, "hoy": J.iso(J.hoy()), "es_hoy": fecha == J.iso(J.hoy()) or repetido, "repetido": repetido,
            "numero": n, "temporada": J.P[ids[0]]["temp"], "pistas": pistas, "reto": reto, "usuario": resumen(u)}


@app.get("/api/semana")
def semana(req: Request, fecha: str | None = None):
    u = usuario(req)
    f = date.fromisoformat(fecha) if fecha else J.hoy()
    if f > J.hoy(): raise HTTPException(404, "Aún no")
    s = J.semana_de(f)
    if not s: raise HTTPException(404, "No hay semana para esa fecha")
    e, m = J.ESC[s["escalera"]], J.MET[s["meta"]]
    ids = e["pasos"] + m["items"]
    filas = {}
    meta_ok = False
    if u:
        c = conectar()
        filas = {r["pista"]: r for r in c.execute(
            f"SELECT * FROM progreso WHERE usuario=? AND pista IN ({','.join('?' * len(ids))})", (u["id"], *ids))}
        meta_ok = bool(c.execute("SELECT 1 FROM progreso WHERE usuario=? AND pista=?", (u["id"], "final-" + m["id"])).fetchone())
    fin = (date.fromisoformat(s["inicio"]) + timedelta(days=6))
    actual = J.semana_de(J.hoy()) == s
    return {"inicio": s["inicio"], "fin": J.iso(fin), "actual": actual,
            "escalera": {"id": e["id"], "titulo": e["titulo"], "intro": e["intro"], "pasos": [J.publica(k, filas.get(k)) for k in e["pasos"]]},
            "meta": {"id": m["id"], "titulo": m["titulo"], "intro": m["intro"], "c": m["c"], "e": [len(J.norm(m["a"]))],
                     "items": [J.publica(k, filas.get(k)) for k in m["items"]],
                     "resuelta": meta_ok, **({"a": m["a"], "ab": m["ab"]} if meta_ok else {})},
            "usuario": resumen(u)}


@app.get("/api/archivo")
def archivo(req: Request):
    u = usuario(req)
    h = J.iso(J.hoy())
    fechas = [f for f in J.FECHAS if f <= h]
    resumen_dias = {}
    if u:
        c = conectar()
        for r in c.execute("""SELECT substr(ctx,5) f, SUM(estado='resuelta') res, SUM(estado='revelada') rev
                              FROM progreso WHERE usuario=? AND ctx LIKE 'dia:%' GROUP BY f""", (u["id"],)):
            resumen_dias[r["f"]] = {"resueltas": r["res"], "reveladas": r["rev"]}
        for r in c.execute("SELECT * FROM retos WHERE usuario=?", (u["id"],)):
            resumen_dias.setdefault(r["fecha"], {}).update({"superado": r["superado"], "completo": r["completo"], "perfecto": r["perfecto"]})
    semanas = [s for s in J.SEMANAS if s["inicio"] <= h]
    return {"hoy": h, "dias": [{"fecha": f, "n": len(J.DIAS[f]), "temporada": J.P[J.DIAS[f][0]]["temp"], **resumen_dias.get(f, {})} for f in reversed(fechas)],
            "semanas": [{"inicio": s["inicio"], "escalera": J.ESC[s["escalera"]]["titulo"], "meta": J.MET[s["meta"]]["titulo"]} for s in reversed(semanas)]}


@app.post("/api/ayuda")
def ayuda(b: Ayuda, req: Request):
    tipo, ref, actual = pista_valida(b.id)
    u = usuario(req)
    p = J.P[b.id]
    if not u:
        return {"ayudas": b.nivel, **J.revelar_hasta(b.id, b.nivel)}
    with Tx() as c:
        r = prog_o_crear(c, u["id"], b.id)
        if r["estado"] != "abierta":
            return J.publica(b.id, r)
        if r["ayudas"] >= len(J.pasos(p)):
            return {"ayudas": r["ayudas"], **J.revelar_hasta(b.id, r["ayudas"])}
        comodin = 0
        if b.comodin:
            uu = c.execute("SELECT comodines FROM usuarios WHERE id=?", (u["id"],)).fetchone()
            if uu["comodines"] <= 0: raise HTTPException(400, "No te quedan comodines")
            c.execute("UPDATE usuarios SET comodines=comodines-1 WHERE id=?", (u["id"],))
            comodin = 1
        elif actual:
            c.execute("UPDATE usuarios SET combo=0 WHERE id=?", (u["id"],))      # pedir ayuda rompe el combo
        c.execute("UPDATE progreso SET ayudas=ayudas+1, comodines=comodines+? WHERE usuario=? AND pista=?", (comodin, u["id"], b.id))
        n = r["ayudas"] + 1
        u2 = c.execute("SELECT * FROM usuarios WHERE id=?", (u["id"],)).fetchone()
    return {"ayudas": n, **J.revelar_hasta(b.id, n), "usuario": resumen(u2)}


@app.post("/api/intento")
def intento(b: Intento, req: Request):
    tipo, ref, actual = pista_valida(b.id)
    u = usuario(req)
    p = J.P[b.id]
    ok = J.correcta(b.id, b.respuesta)
    if len(J.norm(b.respuesta)) != len(J.norm(p["a"])):
        raise HTTPException(400, "Faltan letras")
    if not u:
        return {"ok": True, **J.solucion(b.id)} if ok else {"ok": False, "letras": J.letras_bien(b.id, b.respuesta)}
    nuevos, extra = [], {}
    with Tx() as c:
        r = prog_o_crear(c, u["id"], b.id)
        if r["estado"] != "abierta":
            return {"ok": r["estado"] == "resuelta", "ya": True, **J.publica(b.id, r)}
        if not ok:
            c.execute("UPDATE progreso SET fallos=fallos+1 WHERE usuario=? AND pista=?", (u["id"], b.id))
            return {"ok": False, "letras": J.letras_bien(b.id, b.respuesta), "fallos": r["fallos"] + 1}
        uu = c.execute("SELECT * FROM usuarios WHERE id=?", (u["id"],)).fetchone()
        pagas = r["ayudas"] - r["comodines"]
        combo_prev = uu["combo"]
        pts = J.puntos_pista(p, pagas, r["fallos"], combo_prev, actual)
        c.execute("UPDATE progreso SET estado='resuelta', puntos=?, terminada=? WHERE usuario=? AND pista=?",
                  (pts, J.ahora().isoformat(), u["id"], b.id))
        sumar(c, u["id"], pts, "pista", b.id)
        limpia = pagas == 0
        if actual:
            if limpia:
                c.execute("UPDATE usuarios SET combo=combo+1, combo_max=MAX(combo_max, combo+1) WHERE id=?", (u["id"],))
            else:
                c.execute("UPDATE usuarios SET combo=0 WHERE id=?", (u["id"],))
        actualizar_elo(c, u["id"], b.id, J.resultado_elo("resuelta", pagas, r["fallos"]))
        if not limpia or r["fallos"] >= 2:
            a_repaso(c, u["id"], b.id)
        if tipo == "dia" and actual:
            evaluar_reto(c, u, ref, nuevos, extra)
        if tipo == "escalera":
            pasos = J.ESC[ref]["pasos"]
            hechas = c.execute(f"SELECT COUNT(*) FROM progreso WHERE usuario=? AND estado='resuelta' AND pista IN ({','.join('?' * len(pasos))})",
                               (u["id"], *pasos)).fetchone()[0]
            if hechas == len(pasos) and not c.execute("SELECT 1 FROM puntos WHERE usuario=? AND motivo='escalera' AND ref=?", (u["id"], ref)).fetchone():
                bono = 25 if actual else 12
                sumar(c, u["id"], bono, "escalera", ref); extra["escalera"] = bono
                dar(c, u["id"], "escalera", nuevos)
        logros_tras_resolver(c, u, b.id, limpia, b.segundos, nuevos, tipo == "dia" and not actual)
        u2 = c.execute("SELECT * FROM usuarios WHERE id=?", (u["id"],)).fetchone()
    return {"ok": True, "puntos": pts, "combo_previo": combo_prev, "mult": J.multiplicador(combo_prev) if actual else None,
            "archivo": not actual, "logros": nuevos, **extra, **J.solucion(b.id), "usuario": resumen(u2)}


@app.post("/api/revelar")
def revelar(b: Ref, req: Request):
    tipo, ref, actual = pista_valida(b.id)
    u = usuario(req)
    if not u:
        return J.solucion(b.id)
    with Tx() as c:
        r = prog_o_crear(c, u["id"], b.id)
        if r["estado"] == "abierta":
            c.execute("UPDATE progreso SET estado='revelada', terminada=? WHERE usuario=? AND pista=?", (J.ahora().isoformat(), u["id"], b.id))
            if actual: c.execute("UPDATE usuarios SET combo=0 WHERE id=?", (u["id"],))
            actualizar_elo(c, u["id"], b.id, 0.0)
            a_repaso(c, u["id"], b.id)
        u2 = c.execute("SELECT * FROM usuarios WHERE id=?", (u["id"],)).fetchone()
    return {**J.solucion(b.id), "usuario": resumen(u2)}


class MetaFinal(BaseModel):
    id: str = Field(max_length=20)
    respuesta: str = Field(max_length=40)


@app.post("/api/meta")
def meta_final(b: MetaFinal, req: Request):
    m = J.MET.get(b.id)
    if not m: raise HTTPException(404, "Esa meta no existe")
    h = J.iso(J.hoy())
    if not any(s["meta"] == b.id and s["inicio"] <= h for s in J.SEMANAS): raise HTTPException(403, "Aún no")
    ok = J.norm(b.respuesta) == J.norm(m["a"])
    u = usuario(req)
    if not ok:
        a = J.norm(m["a"]); g = J.norm(b.respuesta)
        return {"ok": False, "letras": [i < len(g) and g[i] == ch for i, ch in enumerate(a)]}
    if not u:
        return {"ok": True, "a": m["a"], "ab": m["ab"]}
    nuevos, bono = [], 0
    with Tx() as c:
        pid = "final-" + b.id
        if not c.execute("SELECT 1 FROM progreso WHERE usuario=? AND pista=?", (u["id"], pid)).fetchone():
            c.execute("INSERT INTO progreso (usuario, pista, ctx, estado, empezada, terminada) VALUES (?,?,?,?,?,?)",
                      (u["id"], pid, "meta:" + b.id, "resuelta", J.ahora().isoformat(), J.ahora().isoformat()))
            actual = (J.semana_de(J.hoy()) or {}).get("meta") == b.id
            bono = 40 if actual else 20
            sumar(c, u["id"], bono, "meta", b.id)
            dar(c, u["id"], "meta", nuevos)
        u2 = c.execute("SELECT * FROM usuarios WHERE id=?", (u["id"],)).fetchone()
    return {"ok": True, "a": m["a"], "ab": m["ab"], "puntos": bono, "logros": nuevos, "usuario": resumen(u2)}


# ───────────────────────────────────────── entrenamiento
@app.get("/api/repaso")
def repaso(req: Request):
    u = exigir(req)
    c = conectar()
    filas = c.execute("SELECT * FROM repaso WHERE usuario=? AND proxima<=? ORDER BY caja, proxima LIMIT 10", (u["id"], J.iso(J.hoy()))).fetchall()
    total = c.execute("SELECT caja, COUNT(*) n FROM repaso WHERE usuario=? GROUP BY caja", (u["id"],)).fetchall()
    proxima = c.execute("SELECT MIN(proxima) FROM repaso WHERE usuario=? AND proxima>?", (u["id"], J.iso(J.hoy()))).fetchone()[0]
    return {"pistas": [{**J.publica(r["pista"]), "caja": r["caja"]} for r in filas if r["pista"] in J.P],
            "cajas": {r["caja"]: r["n"] for r in total}, "proxima": proxima, "intervalos": J.INTERVALOS}


@app.post("/api/repaso/intento")
def repaso_intento(b: Intento, req: Request):
    u = exigir(req)
    if b.id not in J.P: raise HTTPException(404, "Esa pista no existe")
    if len(J.norm(b.respuesta)) != len(J.norm(J.P[b.id]["a"])): raise HTTPException(400, "Faltan letras")
    if not J.correcta(b.id, b.respuesta):
        return {"ok": False, "letras": J.letras_bien(b.id, b.respuesta)}
    nuevos, pts = [], 0
    with Tx() as c:
        r = c.execute("SELECT * FROM repaso WHERE usuario=? AND pista=?", (u["id"], b.id)).fetchone()
        if not r or r["proxima"] > J.iso(J.hoy()):
            return {"ok": True, "ya": True, **J.solucion(b.id)}
        caja = r["caja"] + 1 if b.ayudas == 0 else r["caja"]
        if caja > len(J.INTERVALOS):
            c.execute("DELETE FROM repaso WHERE usuario=? AND pista=?", (u["id"], b.id))
        else:
            c.execute("UPDATE repaso SET caja=?, proxima=?, aciertos=aciertos+1 WHERE usuario=? AND pista=?",
                      (caja, J.iso(J.hoy() + timedelta(days=J.INTERVALOS[caja - 1])), u["id"], b.id))
        hoy_rep = c.execute("SELECT COALESCE(SUM(puntos),0) FROM puntos WHERE usuario=? AND fecha=? AND motivo='repaso'",
                            (u["id"], J.iso(J.hoy()))).fetchone()[0]
        if b.ayudas == 0 and hoy_rep < 30:
            pts = 5; sumar(c, u["id"], pts, "repaso", b.id)
        n = c.execute("SELECT COUNT(*) FROM puntos WHERE usuario=? AND motivo='repaso'", (u["id"],)).fetchone()[0]
        if n >= 10: dar(c, u["id"], "repaso", nuevos)
        u2 = c.execute("SELECT * FROM usuarios WHERE id=?", (u["id"],)).fetchone()
    return {"ok": True, "puntos": pts, "caja": min(caja, len(J.INTERVALOS)), "dominada": caja > len(J.INTERVALOS),
            "logros": nuevos, **J.solucion(b.id), "usuario": resumen(u2)}


@app.post("/api/repaso/revelar")
def repaso_revelar(b: Ref, req: Request):
    u = exigir(req)
    if b.id not in J.P: raise HTTPException(404, "Esa pista no existe")
    with Tx() as c:
        c.execute("UPDATE repaso SET caja=1, proxima=? WHERE usuario=? AND pista=?", (J.iso(J.hoy() + timedelta(days=1)), u["id"], b.id))
    return J.solucion(b.id)


@app.post("/api/repaso/ayuda")
def repaso_ayuda(b: Ayuda, req: Request):
    exigir(req)
    if b.id not in J.P: raise HTTPException(404, "Esa pista no existe")
    return {"ayudas": b.nivel, **J.revelar_hasta(b.id, b.nivel)}


@app.get("/api/indicadores")
def indicadores():
    return {"tipos": {k: {"n": v["n"], "h": v["h"]} for k, v in J.TYPES.items()}, "indicadores": J.D["indicadores"]}


@app.get("/api/aprender")
def aprender():
    """Ficha de cada tipo con dos ejemplos resueltos de la temporada 1 (ya publicada entera)."""
    out = {k: {"n": t["n"], "h": t["h"], "ind": t["ind"], "ejemplos": []} for k, t in J.TYPES.items()}
    for pid in sorted(J.P, key=lambda k: (J.P[k]["l"], k)):
        p = J.P[pid]
        if p["temp"] == 1 and J.CTX.get(pid, ("",))[0] == "dia" and len(out[p["t"]]["ejemplos"]) < 2:
            out[p["t"]]["ejemplos"].append({"id": pid, "c": p["c"], "e": J.enumeracion(p), **J.solucion(pid)})
    return {"tipos": out}


@app.get("/api/gimnasio")
def gimnasio_leer(req: Request):
    u = exigir(req)
    return {"estado": json.loads(u["gimnasio"] or "{}")}


@app.put("/api/gimnasio")
def gimnasio_guardar(b: Gimnasio, req: Request):
    u = exigir(req)
    texto = json.dumps(b.estado, ensure_ascii=False, separators=(",", ":"))
    if len(texto) > 40000: raise HTTPException(413, "Demasiado grande")
    nuevos = []
    with Tx() as c:
        c.execute("UPDATE usuarios SET gimnasio=? WHERE id=?", (texto, u["id"]))
        if int(b.estado.get("aciertos", 0) or 0) >= 100: dar(c, u["id"], "gimnasio", nuevos)
    return {"ok": True, "logros": nuevos}


# ───────────────────────────────────────── ranking y perfil
def rango_periodo(periodo):
    h = J.hoy()
    if periodo == "hoy": return h, h
    if periodo == "semana": return h - timedelta(days=h.weekday()), h
    if periodo == "mes": return h.replace(day=1), h
    return None


@app.get("/api/ranking")
def ranking(req: Request, periodo: str = "semana"):
    if periodo not in ("hoy", "semana", "mes", "total"): raise HTTPException(400, "Periodo no válido")
    u = usuario(req)
    c = conectar()
    rg = rango_periodo(periodo)
    if rg:
        filas = c.execute("""SELECT u.id, u.nombre, u.avatar, u.puntos total, u.racha, u.ultimo_reto, u.escudos, SUM(p.puntos) pts, MAX(p.ts) ult
                             FROM puntos p JOIN usuarios u ON u.id = p.usuario WHERE p.fecha BETWEEN ? AND ?
                             GROUP BY u.id HAVING pts > 0 ORDER BY pts DESC, ult ASC""", (J.iso(rg[0]), J.iso(rg[1]))).fetchall()
    else:
        filas = c.execute("""SELECT id, nombre, avatar, puntos total, racha, ultimo_reto, escudos, puntos pts FROM usuarios
                             WHERE puntos > 0 ORDER BY puntos DESC, id ASC""").fetchall()
    tabla, mio = [], None
    for i, r in enumerate(filas, 1):
        fila = {"pos": i, "nombre": r["nombre"], "avatar": r["avatar"], "puntos": r["pts"], "nivel": J.nivel(r["total"])["nombre"],
                "racha": racha_vigente(r)[0], "yo": bool(u and r["id"] == u["id"])}
        if fila["yo"]: mio = fila
        if i <= 50: tabla.append(fila)
    return {"periodo": periodo, "desde": J.iso(rg[0]) if rg else None, "filas": tabla, "yo": mio, "jugadores": len(filas)}


def datos_perfil(c, u):
    """Lo que se ve de una cuenta en su perfil (el propio y el público de perfiles.py)."""
    uid = u["id"]
    est = c.execute("""SELECT SUM(estado='resuelta') res, SUM(estado='revelada') rev,
                              SUM(estado='resuelta' AND ayudas-comodines=0) limpias, COUNT(*) total
                       FROM progreso WHERE usuario=? AND pista NOT LIKE 'final-%'""", (uid,)).fetchone()
    hab = {r["tipo"]: r for r in c.execute("SELECT * FROM habilidad WHERE usuario=?", (uid,))}
    tipos = []
    for k, t in J.TYPES.items():
        h = hab.get(k)
        tipos.append({"id": k, "n": t["n"], "dominio": J.dominio(h["elo"]) if h else None, "jugadas": h["n"] if h else 0,
                      "limpias": h["limpias"] if h else 0})
    jugados = [t for t in tipos if t["jugadas"] >= 3]
    debil = min(jugados, key=lambda t: t["dominio"]) if jugados else None
    nunca = [t for t in tipos if t["jugadas"] == 0]
    obtenidos = {r["codigo"]: r["ts"] for r in c.execute("SELECT * FROM logros WHERE usuario=?", (uid,))}
    logros = [{"codigo": k, "nombre": n, "desc": d, "icono": i, "ts": obtenidos.get(k)} for k, (n, d, i) in J.LOGROS.items()]
    desde = J.iso(J.hoy() - timedelta(days=111))
    dias = {r["fecha"]: r["pts"] for r in c.execute("SELECT fecha, SUM(puntos) pts FROM puntos WHERE usuario=? AND fecha>=? GROUP BY fecha", (uid, desde))}
    retos = {r["fecha"]: dict(r) for r in c.execute("SELECT * FROM retos WHERE usuario=? AND fecha>=?", (uid, desde))}
    historial = [{"fecha": f, "puntos": dias.get(f, 0), "superado": bool(retos.get(f, {}).get("superado")),
                  "perfecto": bool(retos.get(f, {}).get("perfecto"))}
                 for f in (J.iso(J.hoy() - timedelta(days=k)) for k in range(111, -1, -1))]
    motivos = {r["motivo"]: r["s"] for r in c.execute("SELECT motivo, SUM(puntos) s FROM puntos WHERE usuario=? GROUP BY motivo", (uid,))}
    if debil and debil["dominio"] is not None and debil["dominio"] < 60:
        consejo = {"tipo": debil["id"], "texto": f"Tu punto débil ahora mismo son las pistas de tipo {debil['n'].lower()}. Repasa cómo funcionan y practica sus indicadores en el gimnasio."}
    elif nunca:
        consejo = {"tipo": nunca[0]["id"], "texto": f"Todavía no has resuelto ninguna pista de tipo {nunca[0]['n'].lower()}. Échale un ojo en Aprender."}
    else:
        consejo = {"tipo": None, "texto": "Vas equilibrado en todos los tipos. Prueba el archivo para subir de nivel más rápido."}
    return {"creado": u["creado"][:10], "stats": dict(est) if est else {}, "tipos": tipos,
            "logros": logros, "historial": historial, "motivos": motivos, "consejo": consejo}


@app.get("/api/perfil")
def perfil(req: Request):
    u = exigir(req)
    c = conectar()
    return {"usuario": resumen(u), **datos_perfil(c, u), "avances": perfiles_avances(c, u["id"])}


from . import infinito  # noqa: E402  (necesita usuario y Tx de arriba)
infinito.montar(app, usuario, Tx)
crucigramas.montar(app, usuario, Tx, sumar, dar)
from . import sudoku  # noqa: E402
sudoku.montar(app, usuario, Tx, sumar, dar)
from . import buzon  # noqa: E402
buzon.montar(app, usuario, Tx, ip, Limite)
from . import panal  # noqa: E402
panal.montar(app, usuario, Tx, sumar, dar)
from . import comunidad  # noqa: E402
comunidad.montar(app, usuario, Tx, sumar, dar)
from . import rankings  # noqa: E402
rankings.montar(app, usuario, exigir, Tx, rango_periodo, Limite)
from . import perfiles  # noqa: E402
perfiles_avances = perfiles.montar(app, usuario, exigir, Tx, Limite, racha_vigente, datos_perfil)
from . import monedas  # noqa: E402
monedas.montar(app, usuario, exigir)
from . import quinta  # noqa: E402
quinta.montar(app, usuario, Tx, Limite, ip)


@app.get("/api/salud")
def salud():
    c = conectar()
    return {"ok": True, "usuarios": c.execute("SELECT COUNT(*) FROM usuarios").fetchone()[0],
            "ultimo_dia": J.FECHAS[-1], "dias_restantes": J.dias_restantes(), "hoy": J.iso(J.hoy())}
