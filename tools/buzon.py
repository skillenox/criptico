#!/usr/bin/env python3
"""Lee el buzón de criptico (reportes y comentarios) desde el contenedor.
  python3 tools/buzon.py            → lo no leído
  python3 tools/buzon.py --todo     → todo
  python3 tools/buzon.py --marcar   → lo muestra y lo marca como leído
"""
import json, subprocess, sys

todo, marcar = "--todo" in sys.argv, "--marcar" in sys.argv
sql = ("SELECT b.id, b.ts, COALESCE(u.nombre,'(sin cuenta)'), b.tipo, b.modo, b.ref, b.motivo, b.texto FROM buzon b "
       "LEFT JOIN usuarios u ON u.id=b.usuario " + ("" if todo else "WHERE b.leido=0 ") + "ORDER BY b.id")
out = subprocess.run(["docker", "exec", "criptico-api", "sqlite3", "-json", "/data/criptico.db", sql], capture_output=True, text=True).stdout
filas = json.loads(out or "[]")
for f in filas:
    v = list(f.values())
    print(f"#{v[0]} {v[1][:16]} · {v[2]} · {v[3]}/{v[4]} {('· ' + v[5]) if v[5] else ''}\n   {v[6] or ''} {v[7] or ''}\n")
print(len(filas), "mensajes")
if marcar and filas:
    subprocess.run(["docker", "exec", "criptico-api", "sqlite3", "/data/criptico.db",
                    f"UPDATE buzon SET leido=1 WHERE id <= {max(list(f.values())[0] for f in filas)}"])
