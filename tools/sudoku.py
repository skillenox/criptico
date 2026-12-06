#!/usr/bin/env python3
"""Banco de sudokus (fácil, medio, difícil) con solución única y nivel medido por técnica.

- Una solución completa al azar (backtracking con máscaras de bits).
- Se quitan números en orden aleatorio mientras la solución siga siendo única.
- El nivel lo decide un resolvedor lógico, como en los sudokus serios:
    fácil   → basta con «casilla única» (naked single), 36–40 pistas
    medio   → hace falta «lugar único» (hidden single), 30–35 pistas
    difícil → con esas dos no alcanza (pares, cadenas…), 24–29 pistas
Uso:  python3 -I tools/sudoku.py [N_POR_NIVEL] → api/datos/sudokus.json
"""
import json, os, random, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.join(AQUI, "..", "api", "datos", "sudokus.json")
FILA = [[r * 9 + c for c in range(9)] for r in range(9)]
COL = [[r * 9 + c for r in range(9)] for c in range(9)]
CAJA = [[(br * 3 + r) * 9 + bc * 3 + c for r in range(3) for c in range(3)] for br in range(3) for bc in range(3)]
UNIDADES = FILA + COL + CAJA
VECINOS = [set() for _ in range(81)]
for u in UNIDADES:
    for i in u:
        VECINOS[i] |= set(u) - {i}
TODOS = 0x3FE  # bits 1..9


def candidatos(g, i):
    m = TODOS
    for j in VECINOS[i]:
        if g[j]:
            m &= ~(1 << g[j])
    return m


def bits(m):
    return [v for v in range(1, 10) if m >> v & 1]


def contar(g, tope=2):
    """Número de soluciones (se detiene en 'tope')."""
    g = g[:]
    def rec():
        mejor, mc = -1, None
        for i in range(81):
            if not g[i]:
                m = candidatos(g, i)
                n = bin(m).count("1")
                if n == 0:
                    return 0
                if mc is None or n < mc:
                    mejor, mc = i, n
                    if n == 1:
                        break
        if mejor < 0:
            return 1
        total = 0
        for v in bits(candidatos(g, mejor)):
            g[mejor] = v
            total += rec()
            if total >= tope:
                break
        g[mejor] = 0
        return total
    return rec()


def completa(rnd):
    g = [0] * 81
    def rec(i):
        if i == 81:
            return True
        vs = bits(candidatos(g, i))
        rnd.shuffle(vs)
        for v in vs:
            g[i] = v
            if rec(i + 1):
                return True
        g[i] = 0
        return False
    rec(0)
    return g


def nivel_logico(g):
    """1 si basta casilla única, 2 si hace falta lugar único, 3 si no alcanza con eso."""
    g = g[:]
    usado = 1
    while 0 in g:
        avance = False
        for i in range(81):                      # casilla única
            if not g[i]:
                m = candidatos(g, i)
                if bin(m).count("1") == 1:
                    g[i] = bits(m)[0]
                    avance = True
        if avance:
            continue
        for u in UNIDADES:                       # lugar único
            for v in range(1, 10):
                if any(g[i] == v for i in u):
                    continue
                donde = [i for i in u if not g[i] and candidatos(g, i) >> v & 1]
                if len(donde) == 1:
                    g[donde[0]] = v
                    avance = True
                    usado = 2
        if not avance:
            return 3
    return usado


RANGO = {"facil": (36, 40, 1), "medio": (30, 35, 2), "dificil": (24, 29, 3)}


def vaciar(sol, rnd, minimo):
    g = sol[:]
    orden = list(range(81))
    rnd.shuffle(orden)
    for i in orden:
        if sum(1 for x in g if x) <= minimo:
            break
        v, g[i] = g[i], 0
        if contar(g) != 1:
            g[i] = v
    return g


def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 150
    rnd = random.Random(20261115)
    banco = {k: [] for k in RANGO}
    intentos = 0
    while any(len(v) < n for v in banco.values()) and intentos < n * 60:
        intentos += 1
        sol = completa(rnd)
        for k, (lo, hi, nv) in RANGO.items():
            if len(banco[k]) >= n:
                continue
            g = vaciar(sol, rnd, rnd.randint(lo, hi) if nv < 3 else lo)
            pistas = sum(1 for x in g if x)
            if lo <= pistas <= hi and nivel_logico(g) == nv:
                banco[k].append({"p": "".join(map(str, g)), "s": "".join(map(str, sol)), "pistas": pistas})
        if intentos % 50 == 0:
            print(intentos, {k: len(v) for k, v in banco.items()}, flush=True)
    for k in banco:
        for j, s in enumerate(banco[k]):
            s["id"] = f"{k[:3]}-{j + 1}"
    with open(SALIDA, "w") as f:
        json.dump(banco, f, separators=(",", ":"))
    print("listo:", {k: len(v) for k, v in banco.items()}, "→", SALIDA)


if __name__ == "__main__":
    main()
