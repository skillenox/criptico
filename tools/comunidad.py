#!/usr/bin/env python3
"""Revisor de las pistas que envía la comunidad (corre en el contenedor criptico-revisor, con salida a internet).

Cada pocos minutos toma las propuestas «pendiente», le pide al revisor con razonamiento que las analice (tipo,
definición, jugada en la notación de tools/dificiles.py, nota, dificultad, españolismos), comprueba la jugada letra
por letra con el validador y deja el análisis en propuestas.juicio con estado «revisada». Decide un admin en #/admin.

Uso:  python3 -P tools/comunidad.py [--una-vez]
"""
import argparse, json, os, sqlite3, sys, time

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import ia  # noqa: E402
from dificiles import revisar  # noqa: E402

DB = os.environ.get("CRIPTICO_DB", os.path.join(AQUI, "..", "data", "criptico.db"))

SISTEMA = f"""Eres el editor de un juego de pistas crípticas en español. Jugadores de la comunidad envían pistas.
Cada línea es «k|RESPUESTA|pista|explicación del autor (puede venir vacía)». Analiza cada una con rigor:
- Identifica la definición (al principio o al final), el tipo (anagrama, oculta, reverso, sustraccion, charada,
  contenedor, selector, doble, homofono) y la jugada completa.
- Escribe la jugada en esta notación (se comprobará letra por letra con código):
  CA+NA charada · IN(MAR,E) E dentro de MAR · ANA(TOMAN) anagrama · REV(ROMA) al revés · DEL(CAMINOS,S) quitar ·
  CAB(X) sin la primera · COL(X) sin la última · HID(texto de la pista) escondida · INI(texto) iniciales.
  Glosas: [texto tal cual en la pista, LETRAS] por cada trozo en mayúsculas.
- Juzga: ¿la definición es exacta? ¿los sinónimos y piezas son correctos? ¿la superficie es natural e ingeniosa?
  ¿hay palabras de España (coche, ordenador, móvil, zumo, vale, tío, chaval, coger…)? Sé justo pero exigente:
  es una persona que lo hizo con cariño; si casi funciona, di cómo arreglarla.
{ia.GUIA_NEUTRO}
Devuelve SOLO un array JSON: {{"k","ok": true si la pista funciona, "t","d":[definición(es) tal cual],
"i":[indicador(es) tal cual],"f":[material tal cual en la pista],"w":jugada,"g":[[texto,LETRAS],…],
"n": calidad 1-5,"dif": dificultad 1-5,"esp":[españolismos],"x": explicación para el jugador (1-2 frases),
"sugerencia": cómo mejorarla o "" si no hace falta,"por": veredicto en máx. 15 palabras}}"""


def revisar_pendientes(c):
    filas = c.execute("SELECT id, a, c, x FROM propuestas WHERE estado='pendiente' ORDER BY id LIMIT 12").fetchall()
    if not filas:
        return 0
    txt = "\n".join(f"{f[0]}|{f[1]}|{f[2]}|{f[3]}" for f in filas)
    rs, uso = ia.pedir_json(SISTEMA, txt, max_tokens=60000)
    por = {str(r.get("k")): r for r in rs if isinstance(r, dict)}
    n = 0
    for pid, a, pista, _ in filas:
        r = por.get(str(pid))
        if not r:
            continue
        verif = None
        if r.get("w") and r.get("t") != "doble":
            try:
                d = (r.get("d") or [""])[0]
                verif = revisar({"a": a, "c": pista, "d": d, "w": r["w"], "g": r.get("g") or []}, "dificil")
                verif = [m for m in verif if not m.startswith("difícil:") and "comillas" not in m]
            except (TypeError, ValueError) as e:
                verif = [f"no se pudo comprobar: {e}"[:80]]
        r["verificada"] = verif == [] if verif is not None else None
        r["problemas"] = verif or []
        r["esp"] = sorted(set((r.get("esp") or []) + ia.espanolismos(pista)))
        c.execute("UPDATE propuestas SET estado='revisada', juicio=? WHERE id=? AND estado='pendiente'",
                  (json.dumps(r, ensure_ascii=False), pid))
        n += 1
    c.commit()
    return n


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--una-vez", action="store_true")
    ap.add_argument("--cada", type=int, default=120, help="segundos entre rondas")
    a = ap.parse_args()
    while True:
        try:
            c = sqlite3.connect(DB, timeout=30)
            n = revisar_pendientes(c)
            c.close()
            if n:
                print(time.strftime("%H:%M"), n, "propuestas revisadas", flush=True)
        except Exception as e:
            print("ronda falló:", repr(e)[:200], flush=True)
        if a.una_vez:
            break
        time.sleep(a.cada)


if __name__ == "__main__":
    main()
