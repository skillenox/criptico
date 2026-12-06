# Pruebas del motor de Cartamáticas: python3 tools/cartamaticas-pruebas/correr.py [partidas_fuzz_por_comodín]
import os, sys, json
from playwright.sync_api import sync_playwright
d = os.path.dirname(os.path.abspath(__file__)); n = int(sys.argv[1]) if len(sys.argv) > 1 else 3
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page()
    pg.goto("file://" + d + "/pruebas.html"); r = pg.evaluate("correr()")
    print("\n".join(l for l in r if not l.startswith("ok")) or f"escenas: {len(r)} ok")
    pg.goto("file://" + d + "/fuzz.html"); print(json.dumps(pg.evaluate(f"todo({n})"), ensure_ascii=False))
