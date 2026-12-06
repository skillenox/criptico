"""Hoja de sprites de los logros (CC0, Angais/pixel-art-atlas-1.4m), 16×16 en fila.
El orden es el de LOGRO_SPR en web/nucleo.js.
  python3 -P tools/logros.py ~/datos-pixel-atlas/crudo web/logros.png
"""
import os, sys
import numpy as np
from PIL import Image

IDS = {  # código del logro → id en el atlas
    "primera": 17570, "reto": 1695, "completo": 6627, "perfecto": 442310, "racha3": 12685, "racha7": 444966,
    "racha14": 18038, "racha30": 1065, "combo5": 4117, "combo10": 10420, "combo20": 2515, "escalera": 40852,
    "meta": 13683, "tipos": 10636, "especialista": 13205, "cien": 496, "quinientas": 3128, "madrugador": 5153,
    "nocturno": 5673, "relampago": 36873, "archivista": 1910, "repaso": 40075, "gimnasio": 6195, "cruci": 1047,
    "cruci_limpio": 11857, "sudoku": 4081, "sudoku_limpio": 9193, "sudoku10": 12605,
}
crudo, salida = sys.argv[1], sys.argv[2]
tokens = np.load(os.path.join(crudo, 'tokens.npy'), mmap_mode='r', allow_pickle=False)
paleta = np.load(os.path.join(crudo, 'palette.npy'), allow_pickle=False)
hoja = Image.new('RGBA', (16 * len(IDS), 16), (0, 0, 0, 0))
for k, i in enumerate(IDS.values()):
    t = np.asarray(tokens[i]).reshape(16, 16)
    hoja.paste(Image.fromarray(np.dstack((paleta[t], (t != 0).astype('uint8') * 255)).astype('uint8'), 'RGBA'), (16 * k, 0))
hoja.save(salida, optimize=True)
print(list(IDS))
