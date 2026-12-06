#!/usr/bin/env python3
"""Crucigramas (críptico y clásico) armados con las pistas del banco del modo Infinito.

Cuadrícula libre de 11×11: las palabras se entrecruzan y no se tocan si no es en un cruce.
Cada palabra lleva la pista críptica del banco (tipo «criptico») o solo su definición (tipo «clasico»).
Sin IA: todo sale de api/datos/infinito.json, que ya está verificado.

Uso:  python3 -I tools/crucigramas.py [N_POR_TIPO] → api/datos/crucigramas.json
"""
import json, os, random, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
BANCO = os.path.join(AQUI, "..", "api", "datos", "infinito.json")
SALIDA = os.path.join(AQUI, "..", "api", "datos", "crucigramas.json")
TAM = 11


def colocar(palabras, rnd, objetivo=14, intentos=400):
    """Cuadrícula libre: devuelve [(palabra, x, y, dir)] con dir 'h' o 'v'."""
    g = {}
    dirs = {}       # casilla → direcciones de las palabras que pasan por ella
    puestas = []

    def cabe(w, x, y, d):
        dx, dy = (1, 0) if d == "h" else (0, 1)
        if x < 0 or y < 0 or x + dx * (len(w) - 1) >= TAM or y + dy * (len(w) - 1) >= TAM:
            return None
        # antes y después de la palabra, vacío
        if g.get((x - dx, y - dy)) or g.get((x + dx * len(w), y + dy * len(w))):
            return None
        cruces = 0
        for i, ch in enumerate(w):
            cx, cy = x + dx * i, y + dy * i
            actual = g.get((cx, cy))
            if actual:
                # cruzar sí; ir por encima de otra palabra en la misma dirección, no (VISTA dentro de VISTAZO)
                if actual != ch or d in dirs.get((cx, cy), ()):
                    return None
                cruces += 1
            else:   # una celda nueva no puede tener vecinas a los lados (pegaría palabras)
                if g.get((cx + dy, cy + dx)) or g.get((cx - dy, cy - dx)):
                    return None
        return cruces if cruces < len(w) else None

    def poner(w, x, y, d):
        dx, dy = (1, 0) if d == "h" else (0, 1)
        for i, ch in enumerate(w):
            g[(x + dx * i, y + dy * i)] = ch
            dirs.setdefault((x + dx * i, y + dy * i), set()).add(d)
        puestas.append((w, x, y, d))

    primera = max(palabras[:12], key=len)
    poner(primera, (TAM - len(primera)) // 2, TAM // 2, "h")
    usadas = {primera}
    for _ in range(intentos):
        if len(puestas) >= objetivo:
            break
        w = rnd.choice(palabras)
        if w in usadas:
            continue
        mejor = None
        celdas = list(g.items())
        rnd.shuffle(celdas)
        for (cx, cy), ch in celdas:
            for i, wc in enumerate(w):
                if wc != ch:
                    continue
                for d in "hv":
                    x, y = (cx - i, cy) if d == "h" else (cx, cy - i)
                    c = cabe(w, x, y, d)
                    if c and (not mejor or c > mejor[0]):
                        mejor = (c, x, y, d)
        if mejor:
            poner(w, mejor[1], mejor[2], mejor[3])
            usadas.add(w)
    return puestas


def numerar(puestas):
    """Números de crucigrama: en orden de lectura, una casilla que empieza alguna palabra."""
    inicios = sorted({(y, x) for _, x, y, _ in puestas})
    num = {(x, y): k + 1 for k, (y, x) in enumerate(inicios)}
    return num


def buena(p):
    """Pista críptica que vale para un crucigrama: bien calificada y no demasiado difícil."""
    return p.get("n_rev", 0) >= 4 and p["s"] <= 3.8


def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 40
    P = json.load(open(BANCO, encoding="utf-8"))["pistas"]
    rnd = random.Random(20261115)
    por_resp = {}
    for p in P.values():
        # solo palabras que conoce cualquiera (la revisión las calificó 4 o 5 de 5) y con pista clásica revisada
        if 3 <= len(p["a"]) <= 9 and p["a"].isalpha() and p.get("c_rev", 0) >= 4 and p.get("cl"):
            por_resp.setdefault(p["a"], []).append(p)
    salida = []
    for tipo in ("criptico", "clasico"):
        ya = set()                       # una palabra no se repite entre crucigramas del mismo tipo
        for k in range(n):
            mejor = None
            for _ in range(30):
                # el críptico usa pistas no muy difíciles: en cuadrícula ya ayudan los cruces
                cands = [a for a, ps in por_resp.items() if a not in ya and
                         (tipo == "clasico" or any(buena(p) for p in ps))]
                rnd.shuffle(cands)
                pal = sorted(cands[:400], key=len, reverse=True)
                puestas = colocar(pal, rnd)
                if not mejor or len(puestas) > len(mejor):
                    mejor = puestas
            if len(mejor) < 10:
                continue
            num = numerar(mejor)
            entradas = []
            for w, x, y, d in mejor:
                ps = por_resp[w]
                if tipo == "criptico":
                    # la mejor nota primero; entre iguales, variedad de tipos y no tan difícil
                    p = max((p for p in ps if buena(p)), key=lambda p: (p.get("n_rev", 0), p["t"] != "oculta", -p["s"]), default=ps[0])
                    pista = p["c"].replace("«", "").replace("»", "")
                else:
                    p = ps[0]
                    pista = p["cl"]
                entradas.append({"n": num[(x, y)], "dir": d, "x": x, "y": y, "a": w, "ab": p["ab"], "pista": pista,
                                 "x_exp": p["x"] if tipo == "criptico" else "", "t": p["t"]})
                ya.add(w)
            entradas.sort(key=lambda e: (e["dir"], e["n"]))
            salida.append({"id": f"{tipo[:3]}-{k + 1}", "tipo": tipo, "numero": k + 1, "tam": TAM, "entradas": entradas})
    with open(SALIDA, "w", encoding="utf-8") as f:
        json.dump({"version": 1, "crucigramas": salida}, f, ensure_ascii=False, separators=(",", ":"))
    from collections import Counter
    print(len(salida), "crucigramas →", SALIDA, dict(Counter(c["tipo"] for c in salida)))
    print("palabras por crucigrama:", sorted(len(c["entradas"]) for c in salida))


if __name__ == "__main__":
    main()
