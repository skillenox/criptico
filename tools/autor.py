#!/usr/bin/env python3
"""Taller de pistas: la IA con razonamiento inventa pistas ingeniosas de 1 a 5 estrellas, el código comprueba la
jugada letra por letra (notación de tools/dificiles.py) y otro modelo hace de juez.

  1. Autor (ia.REVISOR, razonamiento alto): hasta 3 pistas por palabra, en el nivel pedido, en español neutro.
  2. Validador (dificiles.revisar): definición en un extremo, jugada que da la respuesta, glosas y material en la pista,
     piezas correctas; en 4★ como mucho un trozo literal y en 5★ ninguno (ni escondidas ni iniciales).
  3. Juez (ia.SEGUNDO, otro modelo): ¿los sinónimos y la definición son correctos? nota, dificultad, españolismos.
Entra la primera versión que pasa las tres cosas, con nota ≥ 4 y dificultad cercana a la pedida.

Todo queda en tools/autor/banco.jsonl (lo hecho no se vuelve a pagar). La salida la usan construir.py (temporada 3
del reto diario) e infinito.py (banco del Infinito).

Uso:  python3 -P tools/autor.py generar --cuantas 1500 --tope-usd 40
      python3 -P tools/autor.py resumen
"""
import argparse, hashlib, json, os, random, re, sys
from collections import Counter

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import ia  # noqa: E402
import lexico as L  # noqa: E402
import piezas as PZ  # noqa: E402
from dificiles import revisar, letras, familia  # noqa: E402

DIR = os.path.join(AQUI, "autor")
BANCO = os.path.join(DIR, "banco.jsonl")
REVISION = os.path.join(AQUI, "..", "lexico", "revision_cache.jsonl")
INFINITO = os.path.join(AQUI, "..", "api", "datos", "infinito.json")
PUZZLES = os.path.join(AQUI, "..", "api", "datos", "puzzles.json")
# cuántas palabras de cada nivel pedir (proporción)
REPARTO = {1: .15, 2: .2, 3: .25, 4: .23, 5: .17}
VETADAS = {"CACA", "CAGAR", "CULO", "MEAR", "PEDO", "TETA", "NENE", "PUTA", "COGER"}

NIVELES = """Niveles (estrellas):
1★ Escondida (HID) o anagrama (ANA) de material corto y evidente; superficie clara.
2★ Reverso (REV), resta de una letra (CAB/COL/DEL), charada de dos trozos (A+B) o doble definición bien diferenciada.
3★ Contenedor (IN), charada de tres trozos, anagrama de varias palabras, iniciales (INI) o letras alternas (ALT);
   definición algo engañosa.
4★ DIFÍCIL: dos operaciones combinadas (p. ej. IN(REV(X),Y), CAB(X)+Y, DEL(X,Y)+Z) o piezas clásicas
   (símbolos químicos, números romanos, notas musicales, puntos cardinales); como mucho UN trozo literal.
   Definición engañosa pero exacta; la superficie debe despistar de verdad.
5★ EXPERTO: ningún trozo literal (todo se define o es pieza), nada de HID ni INI, dos o tres operaciones,
   superficie que cuenta otra historia por completo. Debe ser justa: se resuelve con conocimiento general."""

NOTACION = """Notación de la jugada («w») — en MAYÚSCULAS, sin tildes salvo la Ñ:
  CA+NA charada · IN(MAR,E) E dentro de MAR · ANA(TOMAN) anagrama (jugada entera) · REV(ROMA) al revés ·
  DEL(CAMINOS,S) quitar S · CAB(X) sin la primera · COL(X) sin la última · COR(X) sin las dos ·
  HID(texto de la pista) escondida · HIDR(texto) escondida al revés · INI(texto) iniciales · ALT(texto,0|1) alternas.
Glosas («g»): [texto tal cual en la pista, LETRAS que aporta] por CADA trozo en mayúsculas de «w» (sinónimo, pieza
o la palabra tal cual). Piezas válidas: sodio→NA, cien→C, cincuenta→L, norte→N, nota→DO/RE/MI/FA/SOL/LA/SI, etc."""

SISTEMA = f"""Eres el mejor autor de crucigramas crípticos en español. Te doy palabras con el nivel que debe tener su pista.
Para cada línea «k|RESPUESTA|nivel|ideas» escribe HASTA TRES pistas distintas para esa RESPUESTA, en ese nivel,
de la más ingeniosa a la menos (las «ideas» son jugadas posibles con piezas; úsalas solo si sirven).

{ia.GUIA_NEUTRO}

Qué hace grande a una pista críptica:
- La superficie se lee como una frase con sentido propio (un titular, una escena, un consejo, un chisme) que despista:
  el lector piensa en otra cosa y la solución llega con un «¡ah!». Nada de listas de palabras sueltas.
- La definición es exacta (1-4 palabras), va al PRINCIPIO o al FINAL y no lleva la respuesta ni palabras de su familia.
- La jugada da la RESPUESTA letra por letra. Indicador natural que encaje en la frase.
- Máximo 14 palabras. Sin comillas. Nada ofensivo, nada de política, religión ni sexo.

{NIVELES}

{NOTACION}

ANTES DE RESPONDER comprueba cada pista letra por letra: escribe la jugada, sustituye cada glosa por sus letras y
verifica que da exactamente la RESPUESTA. Si no cuadra, corrígela o descártala.

Devuelve SOLO un array JSON, un objeto por línea: {{"k","ops":[{{"c":pista,"t":tipo (anagrama, oculta, reverso,
sustraccion, charada, contenedor, selector, doble),"d":definición tal cual en c,"d2":segunda definición si es doble,
"w":jugada,"g":[[texto,LETRAS],…],"i":[indicador(es) tal cual en c],"x":explicación para el jugador (1-2 frases,
como la daría un buen profesor: qué es la definición y cómo se arma la palabra)}}, …]}}
Ejemplos de nivel (pistas reales del juego):
3★ FURIA | Cólera de una fría que guarda uranio | IN(FRIA,U)
3★ RIESGO | Peligro de que Sergio pierda los papeles | ANA(SERGIO)
4★ CELESTE | Cerio, cincuenta y oriente: como el cielo | CE+L+ESTE
4★ VENTA | Transacción: ventana que pierde el sodio | DEL(VENTANA,NA)
4★ VARIAR | Cinco y pieza de ópera con rey: cambiar | V+ARIA+R
5★ LATIDO | Pulsación: flanco que encierra titanio | IN(LADO,TI)
5★ VENUS | Lucero del alba: contemplas con letra griega dentro | IN(VES,NU)
5★ MONITOR | Instructor de esquí: máquina que acoge níquel | IN(MOTOR,NI)
5★ ABORTAR | Cancelar la misión: robar tantalio, chapuceramente | ANA(ROBAR+TA)
Nada de quitarle la S a un plural (ALMUERZOS sin S): es un truco pobre.
Piezas que NO valen: santo≠S, Italia≠I, vocal sola ≠ una letra concreta. Usa piezas que un jugador pueda verificar.
Ejemplo de formato (4★):
k1|DOMINIO|4|… → {{"k":"k1","ops":[{{"c":"Nota, prenda corta y nada: territorio bajo control","t":"charada",
"d":"territorio bajo control","w":"DO+MINI+O","g":[["Nota","DO"],["prenda corta","MINI"],["nada","O"]],"i":[],
"x":"«territorio bajo control» es la definición. Nota = DO, prenda corta = MINI, nada = O (cero): DO + MINI + O."}}]}}"""

JUEZ = f"""Eres el juez de un concurso de pistas crípticas en español neutro (Colombia y Latinoamérica).
Cada línea es «k|RESPUESTA|nivel pedido|pista|jugada|glosas». La jugada ya se comprobó letra por letra con código;
TU trabajo es lo que el código no puede ver:
1. ¿La definición define la RESPUESTA con exactitud, en su sentido común (no un sentido forzado, ni «nombre propio»,
   ni una categoría vaga como «cosa» o «algo»)? ¿Cada glosa es un sinónimo o pieza correcta de sus letras
   (p. ej. «prenda corta» = MINI sí; «árbol» = OLMO sí; «enfado» = IRA sí; «casa» = HOGAR no si se usa por CASA)?
2. ¿La superficie se lee natural e ingeniosa?
3. ¿Hay palabras o giros de España (coche, ordenador, móvil, zumo, vale, tío, chaval, coger…)?
Devuelve SOLO un array JSON: {{"k","ok": true si definición y glosas son correctas, "n": calidad 1-5 (5 = brillante,
4 = muy buena, 3 = correcta pero sosa, 1-2 = floja o injusta), "dif": dificultad real 1-5 para un jugador medio,
"esp": [españolismos o vacío], "por": motivo en máx. 12 palabras}}"""


# ─────────────────────────────── qué palabras pedir
def usadas():
    out = set()
    try:
        out |= {p["a"] for p in json.load(open(PUZZLES, encoding="utf-8"))["pistas"].values()}
    except FileNotFoundError:
        pass
    return out


def conocidas():
    """Palabras con nota de «conocida» ≥ 4 en la revisión del Infinito (las que todo el mundo sabe)."""
    I = json.load(open(INFINITO, encoding="utf-8"))["pistas"]
    rev = {}
    if os.path.exists(REVISION):
        for linea in open(REVISION, encoding="utf-8"):
            if linea.strip():
                r = json.loads(linea)
                rev[r["k"]] = r
    out = {}
    for k, p in I.items():
        c = (rev.get(k) or {}).get("c") or p.get("c_rev") or 0
        if c >= 4 and 4 <= len(p["a"]) <= 10 and p["a"].isalpha():
            out[p["a"]] = max(out.get(p["a"], 0), c)
    return out


def leer_banco(ruta=None):
    ruta = ruta or BANCO
    out = {}
    if os.path.exists(ruta):
        for linea in open(ruta, encoding="utf-8"):
            if linea.strip():
                r = json.loads(linea)
                out[r["a"]] = r
    return out


def ideas(a, nivel):
    if nivel < 4:
        return ""
    return " ; ".join(d for _, d in PZ.opciones(a.lower(), 4))[:300]


# ─────────────────────────────── comprobación
def comprobar(a, op, nivel):
    """(pista en formato del banco, problemas)."""
    if not isinstance(op, dict):
        return None, ["no es un objeto"]
    c, d, w = (op.get("c") or "").strip(), (op.get("d") or "").strip(), (op.get("w") or "").strip()
    g = [x for x in (op.get("g") or []) if isinstance(x, list) and len(x) == 2]
    t = op.get("t") or "charada"
    p = {"a": a, "c": c, "d": d, "w": w, "g": g, "t": t}
    if t == "doble":
        d2 = (op.get("d2") or "").strip()
        mal = []
        cn = letras(c)
        extremo = lambda x: bool(letras(x)) and (cn.startswith(letras(x)) or cn.endswith(letras(x)))  # noqa: E731
        if not d2 or not extremo(d) or not extremo(d2):
            mal.append("doble: las dos definiciones van en los extremos")
        if familia(d, a) or familia(d2, a) or any(letras(x) == letras(a) for x in re.findall(r"[\wáéíóúüñ]+", c)):
            mal.append("doble: regala la respuesta")
    else:
        try:
            mal = revisar(p, "experto" if nivel == 5 else "dificil")
        except (TypeError, ValueError) as e:     # p. ej. una escondida dentro de una charada: no se puede comprobar
            return None, [f"jugada no evaluable ({e})"[:80]]
        if nivel <= 3:
            mal = [m for m in mal if not m.startswith("difícil:")]
    # truco pobre: quitar la S o ES del plural (ALMUERZOS sin S), o la última letra de un plural
    m = re.fullmatch(r"(?:DEL\((\w+),(?:S|ES)\)|COL\((\w+)\))", w)
    if m and letras(m.group(1) or m.group(2)) in (letras(a) + "S", letras(a) + "ES"):
        mal.append("truco del plural")
    if ia.espanolismos(c):
        mal.append("españolismos: " + ", ".join(ia.espanolismos(c)))
    ind = [x for x in (op.get("i") or []) if isinstance(x, str) and x.strip()]
    for x in ind:
        if x.lower() not in c.lower():
            mal.append(f"el indicador «{x}» no está en la pista")
    if len(c.split()) > 16:
        mal.append("más de 16 palabras")
    x = (op.get("x") or "").strip()
    if not x:
        mal.append("sin explicación")
    if mal:
        return None, mal
    mat = [t_ for t_, _ in g]
    hid = re.findall(r"(?:HID|HIDR|INI|ALT)\(([^,)]+)", w)
    return {"a": a, "c": c, "t": t, "d": [d] + ([op["d2"].strip()] if t == "doble" else []), "i": ind,
            "f": hid or mat, "w": w, "g": g, "x": x}, []


# ─────────────────────────────── generar
def generar(a):
    os.makedirs(DIR, exist_ok=True)
    hechas = leer_banco(a.banco)
    ya = usadas()
    # orden fijo (no depende de lo ya hecho): corridas en paralelo toman porciones distintas con --desde
    cand = sorted(conocidas())
    random.Random(20261120).shuffle(cand)
    cand = [w for w in cand[a.desde:a.desde + a.cuantas] if w not in hechas and w not in ya and w not in VETADAS]
    if a.nivel:
        pedidos = [(w, a.nivel) for w in cand]
        cand = []
    # nivel por palabra según el reparto; las largas o raras van a los niveles altos
    cand.sort(key=lambda w: (len(w), L.rango(w.lower())))
    pedidos, i = (pedidos if a.nivel else []), 0
    for nivel, q in (REPARTO.items() if cand else []):
        n = round(q * len(cand))
        pedidos += [(w, nivel) for w in cand[i:i + n]]
        i += n
    pedidos += [(w, 5) for w in cand[i:] if cand]
    print(len(pedidos), "palabras por escribir:", dict(Counter(n for _, n in pedidos)), flush=True)
    gasto = ia.Gasto(a.tope_usd)
    lotes = [pedidos[k:k + a.lote] for k in range(0, len(pedidos), a.lote)]

    def uno(lote):
        if gasto.agotado:
            return lote, [], {}, [], {}
        txt = "\n".join(f"{w}|{w}|{n}|{ideas(w, n)}" for w, n in lote)
        rs, uso = ia.pedir_json(SISTEMA, txt, modelo=a.autor, max_tokens=64000)
        por = {r.get("k"): r for r in rs if isinstance(r, dict)}
        listas, motivos = [], {}
        for w, n in lote:
            for op in (por.get(w) or {}).get("ops") or []:
                p, mal = comprobar(w, op, n)
                if p:
                    listas.append((w, n, p))
                    break
                motivos.setdefault(w, mal)
        if not listas:
            return lote, [], uso, [], motivos
        txt2 = "\n".join(f"{w}|{w}|{n}|{p['c']}|{p['w']}|{json.dumps(p['g'], ensure_ascii=False)}" for w, n, p in listas)
        js, uso2 = ia.pedir_json(JUEZ, txt2, modelo=a.juez, max_tokens=48000)
        return lote, listas, uso, (js, uso2), motivos

    hechos = Counter()
    for lote, listas, uso, juicio, motivos in ia.en_paralelo(uno, lotes, hilos=a.hilos):
        gasto.suma(a.autor, uso)
        js = {}
        if juicio:
            jr, uso2 = juicio
            gasto.suma(a.juez, uso2)
            js = {r.get("k"): r for r in jr if isinstance(r, dict)}
        with open(a.banco, "a", encoding="utf-8") as f:
            for w, n, p in listas:
                j = js.get(w) or {}
                dif = j.get("dif") if isinstance(j.get("dif"), (int, float)) else n
                r = {**p, "pedido": n, "dif": dif, "nota": j.get("n"), "jok": j.get("ok") is True, "jesp": j.get("esp") or [],
                     "juez": (j.get("por") or "")[:120]}
                r["l"], bueno = nivel_final(r)
                r["ok"] = bueno
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
                hechos["ok" if bueno else "juez_no"] += 1
            for w, mal in motivos.items():
                if not any(x[0] == w for x in listas):
                    f.write(json.dumps({"a": w, "ok": False, "mal": mal[:3]}, ensure_ascii=False) + "\n")
                    hechos["validador_no"] += 1
        print(f"{sum(hechos.values())}/{len(pedidos)} · {dict(hechos)} · ≈{gasto.usd:.2f} USD", flush=True)
        if gasto.agotado:
            print("tope de gasto alcanzado", flush=True)


def nivel_final(r):
    """(estrellas, aprobada). Buena si el juez la da por correcta con nota ≥ 4 y sin españolismos; si le parece más
    fácil de lo pedido, baja de nivel (el juez suele quedarse corto en uno) en vez de perderse."""
    pedido = r.get("pedido") or r.get("l") or 3
    jok = r["jok"] if "jok" in r else (r.get("nota") or 0) >= 4      # filas viejas: sin el ok del juez guardado
    bueno = jok and (r.get("nota") or 0) >= 4 and not r.get("jesp")
    dif = r.get("dif") if isinstance(r.get("dif"), (int, float)) else pedido
    return max(1, min(pedido, int(round(dif)) + 1)), bool(bueno)


def resumen():
    B = leer_banco()
    ok = aprobadas()
    print(len(B), "palabras intentadas ·", len(ok), "pistas aprobadas")
    print("por nivel:", dict(sorted(Counter(p["l"] for p in ok).items())))
    print("por tipo:", dict(Counter(p["t"] for p in ok)))
    mal = Counter(m.split(":")[0].split(" ")[0] for p in B.values() if not p.get("ok") for m in p.get("mal", []))
    print("motivos del validador:", mal.most_common(8))
    for p in random.Random(1).sample(ok, min(12, len(ok))):
        print(f"  {p['l']}★ {p['a']:10} {p['c']}   [{p['w']}]")


def aprobadas():
    """Pistas aprobadas, en el formato de los bancos (id estable por palabra y texto)."""
    out = []
    for p in leer_banco().values():
        if "c" in p:
            p["l"], p["ok"] = nivel_final(p)
        if p.get("ok"):
            k = hashlib.sha1(f"{p['a']}|{p['c']}".encode()).hexdigest()[:9]
            out.append({**p, "id": "aut-" + k})
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("accion", choices=["generar", "resumen"])
    ap.add_argument("--cuantas", type=int, default=1500)
    ap.add_argument("--lote", type=int, default=8)
    ap.add_argument("--hilos", type=int, default=6)
    ap.add_argument("--tope-usd", type=float, default=40)
    ap.add_argument("--nivel", type=int, default=0, help="pedir todas en este nivel")
    ap.add_argument("--autor", default=ia.REVISOR)
    ap.add_argument("--desde", type=int, default=0, help="primera palabra de la lista fija")
    ap.add_argument("--juez", default=ia.SEGUNDO)
    ap.add_argument("--banco", default=BANCO, help="archivo de salida (para pruebas)")
    a = ap.parse_args()
    generar(a) if a.accion == "generar" else resumen()
