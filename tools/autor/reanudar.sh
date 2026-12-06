#!/bin/sh
# Retoma lo que quedó a medias el 20-nov (Mistral agotó su tope). Desde esa noche todo va por Deeprelay con
# deepseek-v4.1-flash como autor y juez (ia.REVISOR/SEGUNDO). Cada corrida salta lo ya hecho.
# Topes a precio de lista (en el plan de Deeprelay casi todo sale cubierto): ≈ 6 USD en total.
cd "$(dirname "$0")/../.." || exit 1
L=tools/autor/logs
nohup python3 -P tools/autor.py generar --nivel 1 --desde 0 --cuantas 250 --lote 6 --hilos 1 --tope-usd 0.3 >> $L/n1.log 2>&1 &
nohup python3 -P tools/autor.py generar --nivel 2 --desde 250 --cuantas 300 --lote 6 --hilos 1 --tope-usd 0.3 >> $L/n2.log 2>&1 &
nohup python3 -P tools/autor.py generar --nivel 3 --desde 550 --cuantas 350 --lote 6 --hilos 1 --tope-usd 0.3 >> $L/n3.log 2>&1 &
nohup python3 -P tools/autor.py generar --nivel 4 --desde 900 --cuantas 1000 --lote 6 --hilos 3 --tope-usd 2 >> $L/n4.log 2>&1 &
nohup python3 -P tools/autor.py generar --nivel 5 --desde 1900 --cuantas 1000 --lote 6 --hilos 3 --tope-usd 2 >> $L/n5.log 2>&1 &
nohup python3 -I tools/infinito.py --v2 --respuestas 5000 --lote 8 --hilos 2 --tope-usd 1.5 >> $L/infinito-v2.log 2>&1 &
echo "relanzado con deepseek-v4.1-flash por Deeprelay"
