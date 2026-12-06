"""Hoja de avatares pixel art (CC0, Angais/pixel-art-atlas-1.4m).
El orden sigue AVATARES de api/app/main.py: el emoji guardado en la BD es la clave.
  python3 -P tools/avatares.py ~/datos-pixel-atlas/crudo web/avatares.png
"""
import os, sys
import numpy as np
from PIL import Image

IDS = [46983, 41265, 37153, 52353, 75162, 5820, 6122, 10438, 3782, 31864, 53594, 200074,
       22515, 2494, 3048, 51344, 10755, 1700, 9644, 4117, 4541, 5518, 842, 21094,
       # exclusivos (se ganan con crucigramas e Infinito; mismo orden que EXCLUSIVOS en api/app/crucigramas.py)
       20667, 8894, 9068, 437939, 11576, 22482, 13001, 46152,
       # exclusivos del sudoku: ábaco, cubo, esfinge
       434685, 7482, 14835,
       # 21-nov, por modo: diario (reloj de arena, vela, pluma, lupa), Infinito (farol, cometa),
       # Panal (tarro de miel, colmena, abeja reina), Cartamáticas (naipe, birrete, copa, medalla, pizarra)
       2612, 10957, 1580, 415, 1648, 2515, 421076, 7784, 5751, 6079, 13205, 2648, 11008, 39032]

crudo, salida = sys.argv[1], sys.argv[2]
tokens = np.load(os.path.join(crudo, 'tokens.npy'), mmap_mode='r', allow_pickle=False)
paleta = np.load(os.path.join(crudo, 'palette.npy'), allow_pickle=False)
hoja = Image.new('RGBA', (16 * len(IDS), 16), (0, 0, 0, 0))
for k, i in enumerate(IDS):
    t = np.asarray(tokens[i]).reshape(16, 16)
    im = np.dstack((paleta[t], (t != 0).astype('uint8') * 255)).astype('uint8')
    hoja.paste(Image.fromarray(im, 'RGBA'), (16 * k, 0))
hoja.save(salida, optimize=True)
