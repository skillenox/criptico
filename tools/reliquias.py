"""Hoja de sprites del modo Infinito (CC0, Angais/pixel-art-atlas-1.4m), 16×16 en fila.
Orden = REL en web/infinito.js: corazón, corazón roto, tinta, amuleto, lupa, pluma, marcapáginas, reloj, sello, pergamino.
  python3 -P tools/reliquias.py ~/datos-pixel-atlas/crudo web/reliquias.png
"""
import os, sys
import numpy as np
from PIL import Image

IDS = [588, 18940, 2876, 18284, 8751, 5642, 448789, 31094, 445899, 496]
crudo, salida = sys.argv[1], sys.argv[2]
tokens = np.load(os.path.join(crudo, 'tokens.npy'), mmap_mode='r', allow_pickle=False)
paleta = np.load(os.path.join(crudo, 'palette.npy'), allow_pickle=False)
hoja = Image.new('RGBA', (16 * len(IDS), 16), (0, 0, 0, 0))
for k, i in enumerate(IDS):
    t = np.asarray(tokens[i]).reshape(16, 16)
    hoja.paste(Image.fromarray(np.dstack((paleta[t], (t != 0).astype('uint8') * 255)).astype('uint8'), 'RGBA'), (16 * k, 0))
hoja.save(salida, optimize=True)
