"""Pruebas de la API (se corren dentro de la imagen, con una base temporal):

  docker run --rm -e CRIPTICO_DB=/tmp/t.db -v ~/criptico/api:/srv/t:ro criptico-api \
      sh -c "pip install -q httpx && python /srv/t/pruebas.py"
"""
import os, sys
from datetime import date, timedelta
sys.path.insert(0, "/srv")
os.environ.setdefault("CRIPTICO_DB", "/tmp/t.db")
from fastapi.testclient import TestClient
from app import juego as J
from app import main as M

H = {"X-Criptico": "1"}
fallos = []
def ok(cond, msg):
    print(("  ✓ " if cond else "  ✗ ") + msg)
    if not cond: fallos.append(msg)

HOY = date(2026, 11, 9)
J.hoy = lambda: HOY                                  # reloj controlado
def ir_a(d):
    global HOY
    HOY = d

def cliente():
    return TestClient(M.app, base_url="https://testserver")

anon = cliente()
print("anónimo")
r = anon.get("/api/dia").json()
ok(len(r["pistas"]) == 10 and r["fecha"] == "2026-11-09", "el día de hoy trae 10 pistas")
ok(all("a" not in p and "x" not in p for p in r["pistas"]), "ninguna pista abierta trae la respuesta")
p0 = r["pistas"][0]
ok(anon.post("/api/intento", json={"id": p0["id"], "respuesta": "x" * p0["e"][0]}).status_code == 403, "sin cabecera X-Criptico → 403")
w = anon.post("/api/intento", headers=H, json={"id": p0["id"], "respuesta": "z" * p0["e"][0]}).json()
ok(w["ok"] is False and len(w["letras"]) == p0["e"][0], "intento anónimo fallido devuelve letras")
ok(anon.get("/api/dia", params={"fecha": "2026-11-10"}).status_code == 404, "un día futuro no se puede pedir")
fut = J.DIAS["2026-11-12"][0]
ok(anon.post("/api/ayuda", headers=H, json={"id": fut, "nivel": 4}).status_code == 403, "ni las ayudas de una pista futura")
a1 = anon.post("/api/ayuda", headers=H, json={"id": p0["id"], "nivel": 2}).json()
ok("tipo" in a1 and "def" in a1 and "letra" not in a1, "ayuda anónima nivel 2: tipo y definición")

print("cuentas")
c = cliente()
ok(c.post("/api/registro", headers=H, json={"nombre": "ab", "clave": "12345678x"}).status_code == 422, "nombre demasiado corto")
ok(c.post("/api/registro", headers=H, json={"nombre": "santi", "clave": "santi"}).status_code == 422, "contraseña corta")
r = c.post("/api/registro", headers=H, json={"nombre": "Santi", "clave": "pistas-secretas", "avatar": "🦊"})
ok(r.status_code == 200 and r.json()["usuario"]["nombre"] == "Santi", "registro")
ok("cr_s" in c.cookies, "cookie de sesión")
ok(cliente().post("/api/registro", headers=H, json={"nombre": "santi", "clave": "otra-clave-1"}).status_code == 409, "nombre repetido (sin importar mayúsculas)")
ok(cliente().post("/api/entrar", headers=H, json={"nombre": "Santi", "clave": "mala-clave-1"}).status_code == 401, "contraseña mala")
c2 = cliente()
ok(c2.post("/api/entrar", headers=H, json={"nombre": "santi", "clave": "pistas-secretas"}).status_code == 200, "entrar")

print("jugar")
dia = c.get("/api/dia").json()
ids = [p["id"] for p in dia["pistas"]]
resp = lambda pid: J.P[pid]["a"]
r = c.post("/api/intento", headers=H, json={"id": ids[0], "respuesta": resp(ids[0]), "segundos": 30}).json()
ok(r["ok"] and r["puntos"] == J.BASE[J.P[ids[0]]["l"]], f"primera limpia: {r['puntos']} pts (base, sin combo)")
ok(any(l["codigo"] == "primera" for l in r["logros"]), "logro primera")
r = c.post("/api/intento", headers=H, json={"id": ids[1], "respuesta": resp(ids[1])}).json()
ok(r["mult"] == 1.1 and r["usuario"]["combo"] == 2, "segunda limpia: ×1.1 y combo 2")
r = c.post("/api/intento", headers=H, json={"id": ids[1], "respuesta": resp(ids[1])}).json()
ok(r.get("ya") and r["ok"], "repetir una resuelta no suma")
f = c.post("/api/intento", headers=H, json={"id": ids[2], "respuesta": "q" * len(resp(ids[2]))}).json()
ok(f["ok"] is False and f["fallos"] == 1, "fallo registrado")
h = c.post("/api/ayuda", headers=H, json={"id": ids[2]}).json()
ok(h["ayudas"] == 1 and h["usuario"]["combo"] == 0, "pedir ayuda rompe el combo")
r = c.post("/api/intento", headers=H, json={"id": ids[2], "respuesta": resp(ids[2])}).json()
base = J.BASE[J.P[ids[2]]["l"]]
ok(r["puntos"] == round(base * 0.75 * 0.9), f"con 1 ayuda y 1 fallo: {r['puntos']} pts")
h = c.post("/api/ayuda", headers=H, json={"id": ids[3], "comodin": True}).json()
ok(h["usuario"]["comodines"] == 0, "comodín gastado")
r = c.post("/api/intento", headers=H, json={"id": ids[3], "respuesta": resp(ids[3])}).json()
ok(r["puntos"] == J.BASE[J.P[ids[3]]["l"]] and r["usuario"]["combo"] == 1, "el comodín no resta ni rompe el combo")
ok(c.post("/api/ayuda", headers=H, json={"id": ids[3], "comodin": True}).json().get("estado") == "resuelta", "ayuda sobre resuelta no gasta")
rv = c.post("/api/revelar", headers=H, json={"id": ids[4]}).json()
ok(rv["a"] == resp(ids[4]) and rv["usuario"]["combo"] == 0, "rendirse muestra la respuesta y rompe el combo")
ok(c.post("/api/intento", headers=H, json={"id": ids[4], "respuesta": resp(ids[4])}).json().get("ya"), "lo revelado ya no puntúa")
for k in ids[5:8]:
    r = c.post("/api/intento", headers=H, json={"id": k, "respuesta": resp(k)}).json()
ok(r.get("reto") and r["reto"]["racha"] == 1, f"7 resueltas → reto superado (+{r.get('reto', {}).get('bono')})")
for k in ids[8:]:
    r = c.post("/api/intento", headers=H, json={"id": k, "respuesta": resp(k)}).json()
ok(not r.get("completo"), "no hay 'completo' con una revelada")
d = c.get("/api/dia").json()
ok(all("a" in p for p in d["pistas"]), "al terminar, el día trae todas las soluciones")
ok(d["reto"]["superado"] == 1, "reto guardado")

print("rachas y recompensas")
def jugar_dia(cl, f, perfecto=True):
    ir_a(f)
    for k in J.DIAS[J.iso(f)]:
        cl.post("/api/intento", headers=H, json={"id": k, "respuesta": J.P[k]["a"]})
    return cl.get("/api/yo").json()["usuario"]
u = jugar_dia(c, HOY + timedelta(days=1))
ok(u["racha"] == 2, "día 2: racha 2")
u = jugar_dia(c, HOY + timedelta(days=1))
ok(u["racha"] == 3 and u["comodines"] == 1, "día 3: racha 3 y +1 comodín")
p = c.get("/api/perfil").json()
ok(any(l["codigo"] == "perfecto" and l["ts"] for l in p["logros"]), "logro mente limpia (día perfecto)")
for _ in range(4): u = jugar_dia(c, HOY + timedelta(days=1))
ok(u["racha"] == 7 and u["escudos"] == 1, "día 7: racha 7 y un escudo")
ir_a(HOY + timedelta(days=2))                              # se salta un día
ok(c.get("/api/yo").json()["usuario"]["racha_protegida"], "racha protegida por el escudo")
u = jugar_dia(c, HOY)
ok(u["racha"] == 8 and u["escudos"] == 0, "el escudo cubre el hueco: racha 8")
ir_a(HOY + timedelta(days=3))
ok(c.get("/api/yo").json()["usuario"]["racha"] == 0, "sin escudos, la racha se pierde")

print("archivo, escalera y meta")
pa = J.DIAS["2026-11-01"][0]
r = c.post("/api/intento", headers=H, json={"id": pa, "respuesta": J.P[pa]["a"]}).json()
ok(r["archivo"] and r["puntos"] == round(J.BASE[J.P[pa]["l"]] * 0.5), "el archivo vale la mitad")
s = c.get("/api/semana").json()
for k in [x["id"] for x in s["escalera"]["pasos"]]:
    r = c.post("/api/intento", headers=H, json={"id": k, "respuesta": J.P[k]["a"]}).json()
ok(r.get("escalera") in (25, 12), f"escalera completa: +{r.get('escalera')}")
m = s["meta"]
ok(c.post("/api/meta", headers=H, json={"id": m["id"], "respuesta": "x" * m["e"][0]}).json()["ok"] is False, "meta mal")
r = c.post("/api/meta", headers=H, json={"id": m["id"], "respuesta": J.MET[m["id"]]["a"]}).json()
ok(r["ok"] and r["puntos"] in (40, 20), "meta bien")
ok(c.post("/api/meta", headers=H, json={"id": m["id"], "respuesta": J.MET[m["id"]]["a"]}).json()["puntos"] == 0, "la meta no puntúa dos veces")

print("repaso")
ir_a(HOY + timedelta(days=1))
rp = c.get("/api/repaso").json()
ok(any(x["id"] == ids[4] for x in rp["pistas"]), "la pista revelada vuelve en el repaso")
r = c.post("/api/repaso/intento", headers=H, json={"id": ids[4], "respuesta": J.P[ids[4]]["a"]}).json()
ok(r["ok"] and r["caja"] == 2 and r["puntos"] == 5, "acierto en repaso: caja 2, +5")
ok(not any(x["id"] == ids[4] for x in c.get("/api/repaso").json()["pistas"]), "y desaparece hasta su próxima fecha")

print("ranking y perfil")
o = cliente()
o.post("/api/registro", headers=H, json={"nombre": "Laura", "clave": "otra-clave-larga"})
k = J.DIAS[J.iso(HOY)][0] if J.iso(HOY) in J.DIAS else ids[0]
o.post("/api/intento", headers=H, json={"id": k, "respuesta": J.P[k]["a"]})
rk = c.get("/api/ranking", params={"periodo": "total"}).json()
ok(rk["filas"][0]["nombre"] == "Santi" and rk["yo"]["pos"] == 1 and rk["jugadores"] == 2, "ranking total")
ok(c.get("/api/ranking", params={"periodo": "hoy"}).status_code == 200, "ranking de hoy")
ok(c.get("/api/ranking", params={"periodo": "x"}).status_code == 400, "periodo inválido")
p = c.get("/api/perfil").json()
ok(len(p["tipos"]) == 10 and len(p["historial"]) == 112 and p["consejo"]["texto"], "perfil completo")
ok(anon.get("/api/perfil").status_code == 401, "perfil exige sesión")
g = c.put("/api/gimnasio", headers=H, json={"estado": {"aciertos": 120, "cajas": {}}}).json()
ok(any(l["codigo"] == "gimnasio" for l in g["logros"]), "gimnasio guarda y da su logro")
ok(c.get("/api/gimnasio").json()["estado"]["aciertos"] == 120, "gimnasio se lee")

print("salir y borrar")
ok(c.post("/api/salir", headers=H).status_code == 200 and c.get("/api/yo").json()["usuario"] is None, "salir")
ok(o.post("/api/borrar", headers=H, json={"clave": "mala"}).status_code == 401, "borrar exige la contraseña")
ok(o.post("/api/borrar", headers=H, json={"clave": "otra-clave-larga"}).status_code == 200, "borrar cuenta")
ok(c2.get("/api/salud").json()["usuarios"] == 1, "queda un usuario")

print(f"\n{'TODO BIEN' if not fallos else f'{len(fallos)} FALLOS'}")
sys.exit(1 if fallos else 0)
