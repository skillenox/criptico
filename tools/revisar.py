#!/usr/bin/env python3
"""Revisión de calidad del banco del modo Infinito con DeepSeek (por lotes, sin razonamiento, con caché).

Para cada pista pide:
  n — nota de la pista críptica (1-5): definición exacta, jugada justa, superficie natural
  c — qué tan conocida es la RESPUESTA para un hispanohablante adulto cualquiera (1-5)
  p — una pista de crucigrama clásico con sabor: evocadora, con contexto, sin la palabra
El resultado se guarda en lexico/revision_cache.jsonl; tools/infinito.py --solo-armar y
tools/crucigramas.py lo usan para filtrar y para el crucigrama clásico.

Uso:  python3 -I tools/revisar.py [--tope-usd 0.8]
"""
import argparse, json, os, re, sys, time

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import infinito as I  # noqa: E402  (pedir() y la clave)

CACHE = os.path.join(AQUI, "..", "lexico", "revision_cache.jsonl")
BANCO = os.path.join(AQUI, "..", "api", "datos", "infinito.json")

SISTEMA = """Eres el editor jefe de un juego de pistas crípticas en castellano (para Colombia y Latinoamérica).
Para cada línea «k|RESPUESTA|tipo|pista» devuelve un objeto JSON:
- "n": nota de la pista (1-5). 5 = definición exacta y natural, jugada impecable, frase que suena bien.
  3 = se entiende pero algo forzada. 1-2 = definición imprecisa o rara, sin sentido, o engañosa de forma injusta.
  Sé exigente: si la definición solo encaja con un sentido rebuscado de la palabra, como mucho 2.
- "c": qué tan conocida es la RESPUESTA para un adulto cualquiera (1-5). 5 = palabra de todos los días (casa, lluvia),
  3 = se conoce pero no se usa mucho, 1 = rara, técnica, regional de España o anticuada.
- "p": una pista de CRUCIGRAMA CLÁSICO para la misma respuesta, con sabor: 5 a 14 palabras, evocadora, con contexto o un
  ejemplo concreto (no un simple sinónimo suelto), que lleve a la respuesta sin ambigüedad y SIN usar la palabra ni su familia.
  Ejemplos: SIERRA → "Herramienta dentada del carpintero, o cadena de montañas"; LLUVIA → "La trae una nube gris y te obliga a sacar el paraguas".
Devuelve SOLO un array JSON con {"k","n","c","p"} por línea, en el mismo orden."""


def pedir(lote, cfg):
    clave, base, modelo = cfg
    texto = "\n".join(f"{p['id']}|{p['ab']}|{p['t']}|{p['c']}" for p in lote)
    cuerpo = {"model": modelo, "temperature": 0.4, "max_tokens": 70 * len(lote) + 200,
              **({"thinking": {"type": "disabled"}} if re.search(r"opencode|deepseek\.com", base) else {}),
              "messages": [{"role": "system", "content": SISTEMA}, {"role": "user", "content": texto}]}
    import urllib.request
    req = urllib.request.Request(base + "/chat/completions", data=json.dumps(cuerpo).encode(), method="POST",
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer " + clave,
                                          "x-opencode-session": "criptico-revision"})
    with urllib.request.urlopen(req, timeout=180) as r:
        j = json.load(r)
    m = re.search(r"\[.*\]", j["choices"][0]["message"]["content"], re.S)
    return (json.loads(m.group(0)) if m else []), j.get("usage", {})


def leer():
    out = {}
    if os.path.exists(CACHE):
        for linea in open(CACHE, encoding="utf-8"):
            if linea.strip():
                r = json.loads(linea)
                out[r["k"]] = r
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lote", type=int, default=40)
    ap.add_argument("--tope-usd", type=float, default=0.8)
    a = ap.parse_args()
    P = json.load(open(BANCO, encoding="utf-8"))["pistas"]
    hecho = leer()
    faltan = [p for p in P.values() if p["id"] not in hecho]
    print(len(P), "pistas,", len(faltan), "por revisar", flush=True)
    cfg = I.env_ia()
    ent = sal = 0
    for n in range(0, len(faltan), a.lote):
        lote = faltan[n:n + a.lote]
        try:
            rs, uso = pedir(lote, cfg)
        except Exception as e:
            print("lote falló:", repr(e)[:200], flush=True); time.sleep(5); continue
        ent += uso.get("prompt_tokens", 0); sal += uso.get("completion_tokens", 0)
        gasto = ent * 0.30 / 1e6 + sal * 1.20 / 1e6
        por = {r.get("k"): r for r in rs if isinstance(r, dict)}
        with open(CACHE, "a", encoding="utf-8") as f:
            for p in lote:
                r = por.get(p["id"])
                if r and isinstance(r.get("n"), (int, float)) and isinstance(r.get("c"), (int, float)):
                    f.write(json.dumps({"k": p["id"], "n": r["n"], "c": r["c"], "p": str(r.get("p") or "")[:120]}, ensure_ascii=False) + "\n")
        print(f"lote {n // a.lote + 1}: {len(por)}/{len(lote)} · ≈{gasto:.3f} USD", flush=True)
        if gasto >= a.tope_usd:
            print("tope de gasto alcanzado"); break


if __name__ == "__main__":
    main()
