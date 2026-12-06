#!/usr/bin/env python3
"""Pistas del reto diario que aún no se publican: español neutro (sabor colombiano) y más ingenio.

La palabra, el tipo y la dificultad no cambian (así el reparto de los días sigue igual); solo el texto y su jugada.
El modelo con razonamiento reescribe, el código comprueba la mecánica y el estilo (pistas.mecanica/calidad) y el juez
(otro modelo) aprueba. Lo aprobado va a tools/ajustes_t2.json, que construir.py aplica SOLO a los días futuros.

Uso:  python3 -P tools/neutro_diario.py [--desde 2026-11-21] [--tope-usd 5]
"""
import argparse, json, os, sys
from datetime import timedelta

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import ia  # noqa: E402
import construir as K  # noqa: E402
from pistas import Banco, mecanica, calidad, norm  # noqa: E402

AJUSTES = os.path.join(AQUI, "ajustes_t2.json")

CAMPOS = """Campos de la jugada («v») según el tipo — la mecánica se comprueba con ellos:
  anagrama: {"src": palabra(s) cuyas letras se reordenan}       oculta: {"src": tramo de la pista que la esconde}
  reverso: {"src": palabra que leída al revés da la respuesta}   sustraccion: {"src": palabra, "cut": "first"|"last"}
  charada: {"parts": [trozos que concatenados dan la respuesta]}  contenedor: {"outer": x, "inner": y, "at": posición}
  selector: {"words": [palabras de la pista], "pos": "first"|"last"}  homofono: {"like": palabra que suena igual}
  doble: {} (dos definiciones)"""

SISTEMA = f"""Eres el editor del reto diario de un juego de pistas crípticas. Te paso pistas que AÚN NO se han publicado.
Para cada línea (JSON) decide: si ya es excelente y está en español neutro, devuelve {{"k", "igual": 1}}. Si no, reescríbela
para que sea más ingeniosa y neutra, CONSERVANDO la RESPUESTA, el TIPO de jugada y la dificultad (l de 1 a 3).

{ia.GUIA_NEUTRO}

Reglas: definición exacta al principio o al final; la respuesta nunca aparece; cada fragmento de d (definiciones),
i (indicadores) y f (material) aparece TAL CUAL como palabra en la pista; máximo 95 caracteres; sin comillas; superficie
con sentido propio que despiste. Comprueba la jugada letra por letra antes de responder.

{CAMPOS}

Devuelve SOLO un array JSON: {{"k","c","d":[…],"i":[…],"f":[…],"v":{{…}},"x": explicación para el jugador}} o {{"k","igual":1}}."""

JUEZ = """Eres el juez de pistas crípticas en español neutro. Cada línea: «k|RESPUESTA|original|nueva».
¿La nueva es correcta (definición exacta, piezas y sinónimos correctos), está en español neutro y es al menos tan buena
como la original? Devuelve SOLO un array JSON: {"k","ok": true|false,"n": calidad 1-5 de la nueva,"por": máx. 12 palabras}"""


def futuras(desde):
    out = []
    for n, pk in enumerate(K.paquetes_t2()):
        dia = (K.INICIO_T2 + timedelta(n)).isoformat()
        if dia >= desde:
            out += [(dia, p) for p in pk]
    return out


def nueva(p, r):
    """La pista reescrita, armada con los mismos ayudantes de la temporada (que generan la explicación)."""
    B = Banco("tmp")
    v, t = r.get("v") or {}, p["t"]
    args = dict(a=p["a"], c=r["c"].strip(), d=r.get("d") or [], i=r.get("i") or [], f=r.get("f") or [], l=p["l"],
                n=p.get("n", ""), x=(r.get("x") or "").strip() or None)
    try:
        if t == "anagrama": q = B.anag(src=v["src"], **args)
        elif t == "oculta": q = B.hid(src=v["src"], **args)
        elif t == "reverso": q = B.rev(src=v["src"], oculto=bool(v.get("oculto")), **args)
        elif t == "sustraccion": q = B.sus(src=v["src"], cut=v.get("cut", "first"), **args)
        elif t in ("charada", "simbolos"): q = B.cha(parts=v["parts"], t=t, **args)
        elif t == "contenedor": q = B.con(outer=v["outer"], inner=v["inner"], at=int(v["at"]), **args)
        elif t == "selector": q = B.sel(words=v["words"], pos=v.get("pos", "first"), **args)
        elif t == "homofono": q = B.hom(like=v["like"], **args)
        elif t == "doble":
            args.pop("i"); args.pop("f")
            q = B.dbl(**args)
        else:
            return None, ["tipo desconocido"]
    except (KeyError, TypeError, ValueError) as e:
        return None, [f"campos: {e}"]
    mal = mecanica(q) + calidad(q)
    if any(x for x in ("«", "»", '"') if x in q["c"]):
        mal.append("comillas")
    if ia.espanolismos(q["c"]):
        mal.append("españolismos")
    return (q, []) if not mal else (None, mal)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--desde", default="2026-11-21")
    ap.add_argument("--tope-usd", type=float, default=5)
    a = ap.parse_args()
    lista = futuras(a.desde)
    print(len(lista), "pistas en días desde", a.desde, flush=True)
    ajustes = json.load(open(AJUSTES, encoding="utf-8")) if os.path.exists(AJUSTES) else {}
    gasto = ia.Gasto(a.tope_usd)
    pendientes = [(d, p) for d, p in lista if norm(p["a"]).upper() not in ajustes]
    lotes = [pendientes[k:k + 10] for k in range(0, len(pendientes), 10)]

    def uno(lote):
        txt = "\n".join(json.dumps({"k": norm(p["a"]).upper(), "a": p["a"], "t": p["t"], "l": p["l"], "c": p["c"],
                                    "d": p["d"], "i": p["i"], "f": p["f"], "v": p["v"]}, ensure_ascii=False) for _, p in lote)
        rs, uso = ia.pedir_json(SISTEMA, txt, max_tokens=60000)
        por = {r.get("k"): r for r in rs if isinstance(r, dict)}
        hechas, notas = [], {}
        for _, p in lote:
            k = norm(p["a"]).upper()
            r = por.get(k)
            if not r:
                continue
            if r.get("igual"):
                notas[k] = "igual"
                continue
            q, mal = nueva(p, r)
            if q:
                hechas.append((k, p, q))
            else:
                notas[k] = "no valida: " + "; ".join(mal[:2])
        juicio = ([], {})
        if hechas:
            txt2 = "\n".join(f"{k}|{p['a']}|{p['c']}|{q['c']}" for k, p, q in hechas)
            juicio = ia.pedir_json(JUEZ, txt2, modelo=ia.SEGUNDO, max_tokens=30000)
        return hechas, notas, uso, juicio

    for hechas, notas, uso, (js, uso2) in ia.en_paralelo(uno, lotes, hilos=3):
        gasto.suma(ia.REVISOR, uso); gasto.suma(ia.SEGUNDO, uso2)
        jj = {r.get("k"): r for r in js if isinstance(r, dict)}
        for k, p, q in hechas:
            j = jj.get(k) or {}
            if j.get("ok") is True and (j.get("n") or 0) >= 4:
                ajustes[k] = {"c": q["c"], "d": q["d"], "i": q["i"], "f": q["f"], "v": q["v"], "x": q["x"],
                              "antes": p["c"]}
                print(f"  ✎ {p['a']}: {p['c']}  →  {q['c']}", flush=True)
            else:
                notas[k] = "juez: " + (j.get("por") or "sin respuesta")
        for k, n in notas.items():
            if n != "igual":
                print(f"  · {k}: {n}", flush=True)
        json.dump(ajustes, open(AJUSTES, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"≈{gasto.usd:.2f} USD · {len(ajustes)} ajustes", flush=True)


if __name__ == "__main__":
    main()
