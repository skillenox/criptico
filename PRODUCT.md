# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Hispanohablantes (principalmente en Colombia) que disfrutan de los juegos de palabras: aficionados a crucigramas y acertijos, y principiantes que quieren aprender a leer pistas crípticas. Juegan a diario, sobre todo desde el móvil, en ratos cortos.

## Product Purpose
Diez pistas crípticas nuevas cada día en español neutro con sabor colombiano (desde el 20-nov-2026; nada de coche, ordenador, móvil, vale, tío, coger…). Quien juega descifra la definición y el juego de palabras, suma puntos, encadena combos y mantiene una racha. Además hay entrenamiento (repaso espaciado, gimnasio de indicadores, guía para aprender), archivo, semana (escalera y meta) y ranking. Éxito: volver cada día y superar el reto (7 de 10).

## Positioning
Pistas crípticas originales en español (raras en nuestro idioma), con ayudas progresivas que enseñan en vez de regalar la respuesta.

## Operating Context
- Partida diaria que se publica a medianoche (hora de Colombia).
- Se puede jugar sin cuenta (progreso local, sin puntos). Con cuenta (solo nombre y contraseña, sin correo) se suman puntos, racha, comodines, escudos y ranking.
- Stack: SPA vanilla en `web/` (servida en vivo por nginx), API FastAPI + SQLite en `api/`.

## Capabilities and Constraints
- Ayudas en cuatro escalones; los fallos restan; combo de pistas limpias; reto 7/10; logros (23) y niveles (8); Elo por tipo; repaso Leitner.
- Las pistas ya publicadas no se cambian.
- Cuentas existentes con avatar emoji: deben seguir funcionando.

## Brand Commitments
- Nombre: Críptico. Idioma: español neutro con sabor colombiano.
- Estética pedida por el dueño (15-nov-2026): como un libro, con colores de papel reciclado, modo claro y oscuro, y sellos antiguos con significado: cada pista resuelta recibe un sello, superar el reto pone un matasellos con fecha, los logros son sellos coleccionables. Avatares emoji dentro de un sello tipo ex libris.

## Evidence on Hand
Sin testimonios ni cifras públicas de jugadores. No inventarlos.

## Product Principles
1. La pista es la protagonista: todo lo demás le deja espacio.
2. Enseñar sin regalar: las ayudas guían paso a paso.
3. Volver cada día debe sentirse como abrir el mismo libro por la página siguiente.
4. Jugar sin cuenta es válido; entrar o crear cuenta debe ser evidente y sin fricción.
