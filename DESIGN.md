# Críptico · sistema visual (v4, 15-nov-2026)

Pedido de Santi: remake con los colores y el estilo del dashboard de Grass (app.grass.io). Se toma el lenguaje visual (paleta, bordes, sombras, píldoras), no su marca ni su logo.

## Lenguaje
- Tarjetas blancas (oscuro: `#16171d`) con borde de 1 px casi negro, radio 20 px y sombra sólida `0 5px 0` (sin difuminado, a propósito).
- Botones píldora en mayúsculas: lima con texto negro (principal) o blancos con borde; al presionar bajan 3 px y pierden la sombra.
- La palabra clave del título va resaltada con fondo lima, como marcador (`.titulo em`).
- Estado (v10): resuelta (con o sin ayuda) = lima; revelada = `--gris`. El número siempre va solo y centrado; las marcas son pastillas negras en la esquina: bombilla lima + nº de ayudas, o bandera blanca si se reveló. La fila es una rejilla de 10 columnas iguales (en móvil, 2 filas de 5). Seleccionada = se levanta con un aro. El reto va al lado como barrita «Reto n de 7».
- Fondo con rejilla de puntos que se desvanece hacia abajo.

## Tokens (`web/estilo.css`)
| | Claro | Oscuro |
|---|---|---|
| `--bg` | `#f3f3f1` | `#1c1c1c` (oscuro en grises neutros como Grass, v5) |
| `--paper` | `#ffffff` | `#16171d` |
| `--ink` | `#15161c` | `#f1f2ec` |
| `--borde` | `#191a23` | `#000` (+ anillo blanco 14 %) |
| `--lima` | `#abf600` | `#abf600` |
| `--lima-2` (relleno pálido) | `#f2fed1` | `#1f2a05` |
| `--lima-ink` (texto lima legible) | `#3f6100` | `#c4f53b` |
| `--rojo` / `--azul` / `--ambar` | `#d81818` / `#0a7d9e` / `#8f5d00` | `#ff6b6b` / `#5fd6f5` / `#ffc44d` |
Los nombres heredados (`--teal`, `--gold`, `--violet`, `--coral`, `--verde`, `--card`) apuntan a estos.

## Tipografía
Karla en todo (títulos 700, más ligeros y minimalistas desde la v5), DM Mono para enumeraciones y puntos de la lista.

## Partes de la pista
Definición = `--c-def` lima `#abf600`, indicador = `--c-ind` amarillo `#ffc94a`, material = `--c-fod` azul `#7fd9f7`: rellenos sólidos con texto oscuro, iguales en claro y oscuro (v6). Las ayudas de pista.js nombran esos colores con una `.muestra`; si cambia un color, cambia también el texto.

## Insignias («sellos»)
`CR.util.sello()` sigue marcando lo que importa (pista sin ayuda / resuelta / revelada, reto superado con fecha, logros), ahora como insignias: píldoras con borde y sombra, y la circular en lima. El filtro `#tinta` quedó neutro.

## v6 (20-nov-2026)
- **Dificultad de 1 a 5 estrellas** (`CR.estrellas(l)` en pista.js): estrella SVG del set de íconos, apagadas en `--line-2`, encendidas en `--gold-2`; las de 4–5 (difícil/experta) en naranja (`.estrellas.alta`).
- **Crédito de la comunidad** (`CR.autorDe(p)`): línea discreta «Pista de *nombre*, de la comunidad» bajo el texto de la pista.
- **Panal** (`web/panal.js`, `.pa-*`): celdas SVG de lado plano con la sombra sólida dibujada como un polígono desplazado 4 px; la central en lima. Al pulsar, la cara baja 4 px (como los botones). Barra de rangos con 8 muescas (Larva → Reina). En el celular: rango arriba, panal en medio, lista abajo, todo en una pantalla.
- **Envía tu pista** (`web/comunidad.js`, `.env-*`) y **Pistas de la comunidad** en el admin (`.pr-*`), con pestañas Buzón / Pistas de la comunidad (`CR.adminTabs`).
- Los íconos de los modos nuevos son sprites del mismo pixel art (abeja de avatares.png, tintero de reliquias.png), nunca íconos de línea en esas tarjetas.

## Cartamáticas (21-nov-2026, alfa)
- Vocabulario propio, nunca el del juego en que se inspira: cada ante tiene un **Ejercicio**, un **Problema** y un **Examen** (con nombre y regla, p. ej. «La Columna»). Nada de «ciegas» ni «jefes» en la interfaz (el código interno sí los usa).
- Modo roguelike de cartas de póker (`#/cartamaticas`). Motor puro en `web/cartamaticas-motor.js` (`window.CM`, sin DOM, azar con semilla guardado en la partida); mesa en `web/cartamaticas.js`; estilos aparte en `web/cartamaticas.css`.
- Mesa: superficie `--negro` con la rejilla de puntos; naipes de papel claro (`--cm-papel`) con borde negro y sombra sólida en los dos temas. Fichas = azul `--cm-f`, Mult = rojo `--cm-m`, dinero = ámbar `--cm-d`; el lima solo para lo que se toca, lo elegido y lo que se gana.
- Palos dibujados en SVG (nunca los caracteres ♠♥♦♣); en las descripciones, `texto()` los convierte. Comodines, jefes, mejoras y sobres son sprites del atlas CC0 (`web/cartamaticas.png`, `tools/cartamaticas.py`, orden = `CM.SPR`). Operaciones = carta lima con el signo; Teoremas = carta negra con el símbolo en lima.
- Animación: GSAP con la curva «cr»; cada suma flota sobre quien la hace y la nota sube por la escala pentatónica (`CR.sonido.nota`).

## Movimiento (21-nov-2026)
Referencia: las ventanas de codemelon.net / stepbro.site (GSAP Flip + CustomEase). Reglas:
- Una ventana **nace del botón que la abrió** y **vuelve a él** al cerrarse (`CR.anim.hacia`: mover y escalar desde el rectángulo del origen). `modal()` toma el origen solo (lo último tocado hace menos de 1,2 s); las que salen solas (gato de Google, celebraciones, aviso de Cartamáticas) pasan `origen: null` y suben desde abajo.
- Curvas: abrir `cr.abre` 0,7 s, cerrar `cr.cierra` 0,5 s; ninguna se pasa de 1. Nunca cerrar con una curva que acelera hasta el final (se ve cortada).
- Forma, nitidez (blur 14 → 0) y fondo del velo van en animaciones separadas. El velo anima su **color de fondo**, nunca su opacidad (apagaría la ventana).
- Si el contenido cambia de alto, `CR.anim.alto`; si algo cambia de sitio, se mide antes y después y se desliza (fichas, comodines al reordenar).
- Cambio de pantalla: la transición nativa solo funde (sin desplazar); el movimiento lo ponen las entradas de cada vista. Sin transición con una ventana abierta.
- En Cartamáticas, cada cambio de estado funde la pantalla vieja encima de la nueva (`fundir`) y las cartas salen de la mesa hacia abajo, nunca desaparecen de golpe.

## Ranking por modo (21-nov-2026)
`#/ranking/<periodo>/<modo>[/mano]`: General, Cartamáticas, Infinito, Crucigramas, Sudoku y Panal en una fila de chips (se desliza en celular), periodo debajo. API `api/app/rankings.py` (`/api/ranking-modo`, `/api/cartas/partida`). Cartamáticas sube el avance de cada partida al ganar cada ronda y al terminar; el servidor guarda el máximo.

## Perfiles, amigos y avatares por modo (21-nov-2026)
- `#/jugador/<nombre>`: perfil público (se abre tocando una fila o el podio del ranking). Muestra nivel, racha, avances por modo (`.avances`, cada uno lleva a su ranking), mapa mental, constancia, avatares por modo (`.col-av`) y solo los logros conseguidos. API `api/app/perfiles.py`.
- Amigos mutuos: solicitud → aceptar (tabla `amistades`). Las solicitudes sin responder ponen un punto rojo con el número sobre el avatar de la cabecera; se responden en la tarjeta «Amigos» de tu perfil.
- 25 avatares exclusivos agrupados por modo (diario, Cartamáticas, Infinito, Crucigramas, Sudoku, Panal); definidos en `EXCLUSIVOS` de `api/app/crucigramas.py`, sprites en `tools/avatares.py` (mismo orden que `AVATARES` en nucleo.js). Al ganar uno, un aviso con su sprite (`/api/avatares/nuevos`, columna `usuarios.avs_vistos`). En tu perfil se tocan para ponérselos.
