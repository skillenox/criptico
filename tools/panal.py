#!/usr/bin/env python3
"""Panal: siete letras en un panal de hexágonos; la del centro va en todas las palabras.

Reglas (juego de palabras de letras en panal, versión propia de Críptico):
  · palabras de 4 letras o más, solo con las letras del panal (se pueden repetir) y siempre con la central;
  · 4 letras = 1 punto; más largas = 1 por letra; la que usa las 7 letras (la «obra maestra») suma +7.
  · Solo valen palabras comunes del diccionario (sin tildes: «cancion» vale por canción). Sin S, para que los plurales
    no regalen la mitad del panal.

Genera api/datos/panales.json: una lista en orden fijo; el servidor da uno por día desde INICIO.

Uso:  python3 -P tools/panal.py [--cuantos 420]
"""
import argparse, json, os, random, sys
from collections import Counter

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import lexico as L  # noqa: E402

SALIDA = os.path.join(AQUI, "..", "api", "datos", "panales.json")
RANGO = 22000            # qué tan común debe ser una palabra para contar
VETADAS = set("""puta puto mierda culo polla verga joder marica maricon pene vagina teta tetas cojon follar ramera
zorra perra cabron idiota imbecil subnormal retrasado mongolico pajero pendejo chingar mamar orto ojete teton nazi
puton putada violar violacion suicidio suicida matar asesinar asesino droga cocaina heroina coger cagar mear pedo caca""".split())
VOCALES = set("aeiou")


def validas():
    """Formas comunes sin S, de 4 letras o más, solo letras a-z y ñ."""
    out = {}
    for w in L.palabras():
        if 4 <= len(w) <= 14 and w.isalpha() and "s" not in w and w not in VETADAS and L.rango(w) <= RANGO \
                and set(w) <= set("abcdefghijklmnñopqrtuvwxyz"):
            out[w] = frozenset(w)
    return out


def puntos(w, letras):
    return (1 if len(w) == 4 else len(w)) + (7 if set(w) == letras else 0)


def generar(cuantos):
    V = validas()
    print(len(V), "palabras válidas", flush=True)
    bases = sorted({fs for w, fs in V.items() if len(fs) == 7 and L.rango(w) <= 12000}, key=lambda fs: "".join(sorted(fs)))
    rnd = random.Random(20261121)
    rnd.shuffle(bases)
    panales, vistos = [], set()
    for fs in bases:
        if len(panales) >= cuantos:
            break
        if not 2 <= len(fs & VOCALES) <= 3 or "".join(sorted(fs)) in vistos:
            continue
        pal = [w for w, s in V.items() if s <= fs]
        mejor = None
        for centro in sorted(fs, key=lambda ch: rnd.random()):
            sol = sorted(w for w in pal if centro in w)
            maestras = [w for w in sol if set(w) == fs]
            if 15 <= len(sol) <= 55 and maestras:
                maximo = sum(puntos(w, fs) for w in sol)
                # prefiere el centro que deja un panal ni muy pobre ni muy largo
                cand = (abs(len(sol) - 32), centro, sol, maestras, maximo)
                if not mejor or cand[0] < mejor[0]:
                    mejor = cand
        if not mejor:
            continue
        _, centro, sol, maestras, maximo = mejor
        vistos.add("".join(sorted(fs)))
        resto = sorted(fs - {centro}, key=lambda ch: rnd.random())
        panales.append({"id": f"pa-{len(panales) + 1}", "centro": centro, "letras": resto, "palabras": sol,
                        "maestras": maestras, "max": maximo})
    json.dump({"version": 1, "panales": panales}, open(SALIDA, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    n = [len(p["palabras"]) for p in panales]
    print(len(panales), "panales →", SALIDA, "· palabras por panal:", min(n), "a", max(n), "· media", sum(n) // len(n))
    print("centros:", Counter(p["centro"] for p in panales).most_common(8))
    for p in panales[:3]:
        print(f"  {p['centro'].upper()} + {''.join(p['letras']).upper()}: {len(p['palabras'])} palabras, máx {p['max']}, "
              f"maestras {p['maestras']}; ej. {', '.join(p['palabras'][:10])}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--cuantos", type=int, default=420)
    generar(ap.parse_args().cuantos)
