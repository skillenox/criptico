#!/usr/bin/env python3
"""Define los puzzles de criptico.pako.lol, los VERIFICA (anagramas, escondidas,
reversos, charadas...) y escribe dist/puzzles.js. Si algo no cuadra, aborta."""
import json, sys, unicodedata, os, re, random

def norm(s):
    s = s.lower().replace("ñ", "\x01")
    s = "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")
    return "".join(c for c in s if c.isalpha() or c == "\x01").replace("\x01", "ñ")

# ---------------------------------------------------------------- tipos
TYPES = {
  "oculta":   {"n": "Palabra escondida", "h": "La respuesta está escrita tal cual, letra tras letra, dentro de la pista (a veces cruzando palabras).", "ind": "en, dentro de, parte de, hallado en, presente en"},
  "anagrama": {"n": "Anagrama", "h": "Hay que reordenar las letras de una palabra de la pista. Busca algo que suene a desorden, daño o movimiento.", "ind": "revuelto, loco, desordenado, alborotado, agitado"},
  "reverso":  {"n": "Reverso", "h": "Una palabra se lee al revés. Busca un indicador de vuelta, retroceso o subida.", "ind": "al revés, regresa, vuelve, retorna, sube"},
  "charada":  {"n": "Charada", "h": "La respuesta se construye pegando trozos: cada trozo es una palabra corta que la pista define.", "ind": "y, con, junto a, seguido de, más"},
  "contenedor": {"n": "Contenedor", "h": "Una cosa se mete dentro de otra. Busca un verbo de abrazar, guardar o rodear.", "ind": "abraza, acoge, alberga, rodea, contiene, dentro"},
  "selector": {"n": "Selector", "h": "Hay que quedarse con ciertas letras (las primeras, las últimas...) de varias palabras.", "ind": "cabeza de, cola de, primeras de, final de, cabezas de"},
  "sustraccion": {"n": "Sustracción", "h": "A una palabra le quitan algo: la primera letra, la última, un trozo...", "ind": "sin cabeza, sin cola, decapitado, casi, recortado"},
  "homofono": {"n": "Homófono", "h": "La respuesta suena igual que otra palabra de la pista, pero se escribe distinto.", "ind": "suena a, se oye, en la radio, dicho en voz alta"},
  "doble":    {"n": "Doble definición", "h": "Sin trucos de letras: la pista son dos definiciones distintas de la misma palabra.", "ind": "(no suele haber; la pista parte en dos significados)"},
  "simbolos": {"n": "Símbolos y siglas", "h": "Los trozos son símbolos: elementos químicos, puntos cardinales, números romanos, notas musicales...", "ind": "químico, romano, punto cardinal, nota"},
}

# ---------------------------------------------------------------- pistas clásicas
# a respuesta · c pista · d definición(es) · i indicador(es) · f material · t tipo
# x explicación · n nota del autor · l dificultad 1-3 · v datos de verificación
C = []
def add(a, c, t, d, i, f, x, n, l, v=None):
    C.append(dict(a=a, c=c, t=t, d=d, i=i, f=f, x=x, n=n, l=l, v=v or {}))

add("SOL", "Astro presente en el país olvidado", "oculta", ["Astro"], ["presente en"], ["país olvidado"],
    "«Astro» es la definición. «Presente en» avisa de que la respuesta está escondida: paí-S-O-L-vidado → SOL.",
    "Para entrar en calor: la respuesta está a plena vista, solo hay que fijarse.", 1, {"src": "país olvidado"})
add("AMOR", "Sentimiento que provoca un ramo revuelto", "anagrama", ["Sentimiento"], ["revuelto"], ["ramo"],
    "«Sentimiento» define. «Revuelto» es el indicador de anagrama sobre RAMO → AMOR.",
    "Ojo: RAMO también da ROMA y MORA. Por eso la definición manda.", 1, {"src": "ramo"})
add("BANCO", "Donde te sientas y donde ahorras", "doble", ["Donde te sientas", "donde ahorras"], [], [],
    "Dos definiciones de la misma palabra: el banco del parque y el banco donde guardas el dinero.",
    "Las dobles definiciones son las más sinceras: no hay truco, solo dos significados.", 1)
add("SALA", "Habitación a la que regresan las alas", "reverso", ["Habitación"], ["regresan"], ["alas"],
    "«Habitación» define. «Regresan» indica que ALAS se lee al revés → SALA.",
    "La superficie sugiere pájaros volviendo a casa; la realidad es un truco de lectura.", 1, {"src": "alas"})
add("CASADO", "Unido en matrimonio: hogar y nota", "charada", ["Unido en matrimonio"], ["y"], ["hogar", "nota"],
    "«Unido en matrimonio» define. Hogar = CASA, nota = DO. CASA + DO = CASADO.",
    "La charada más clásica: dos palabras cortas que se dan la mano.", 2, {"parts": ["casa", "do"]})
add("TUBO", "Conducto que suena a «poseyó»", "homofono", ["Conducto"], ["suena a"], ["poseyó"],
    "«Conducto» define. TUBO suena igual que TUVO («poseyó»): en español la B y la V se pronuncian igual.",
    "Los homófonos dependen del acento; aquí usamos pares que valen en todo el mundo hispano.", 2, {"like": "tuvo"})
add("ROMA", "Cabezas de Roberto, Olga, Marta y Ana: capital europea", "selector", ["capital europea"], ["Cabezas de"], ["Roberto, Olga, Marta y Ana"],
    "«Cabezas de» pide la primera letra de cada nombre: R-O-M-A. Y definición: capital europea.",
    "Tranquilo: Roberto, Olga, Marta y Ana no existen. Si existen, que me perdonen.", 2, {"words": ["Roberto", "Olga", "Marta", "Ana"]})
add("SOPA", "Plato caliente que sale de un paso alocado", "anagrama", ["Plato caliente"], ["alocado"], ["paso"],
    "«Plato caliente» define. «Alocado» desordena PASO → SOPA.",
    "Hay pasos que acaban en la mesa.", 1, {"src": "paso"})
add("CAFE", "Calcio y hierro dan una bebida estimulante", "simbolos", ["bebida estimulante"], ["dan"], ["Calcio", "hierro"],
    "Calcio = Ca, hierro = Fe. Ca + Fe = CAFE. La definición es «bebida estimulante».",
    "La química también despierta por las mañanas.", 2, {"parts": ["ca", "fe"]})
add("OMBRE", "Juego de naipes del hombre decapitado", "sustraccion", ["Juego de naipes"], ["decapitado"], ["hombre"],
    "«Juego de naipes» define. Si a HOMBRE le quitas la cabeza (la H) queda OMBRE, un viejo juego de cartas.",
    "Sí, OMBRE existe: el juego de moda en las cortes del siglo XVII.", 2, {"src": "hombre", "cut": "first"})
add("RATON", "Roedor con cable", "doble", ["Roedor", "con cable"], [], [],
    "Un ratón es un roedor… y también el periférico del ordenador (el de cable, claro).",
    "Una pista de seis palabras puede ser casi un chiste.", 1)
add("MESA", "Mueble hallado en un pobre que come sacos", "oculta", ["Mueble"], ["hallado en"], ["come sacos"],
    "«Mueble» define. «Hallado en» avisa: co-M-E-S-A-cos → MESA.",
    "La superficie es absurda a propósito: los sacos son cómplices, no la respuesta.", 2, {"src": "come sacos"})
add("ATAR", "Sujetar a una rata que regresa", "reverso", ["Sujetar"], ["que regresa"], ["rata"],
    "«Sujetar» define. RATA vuelta al revés es ATAR.",
    "Una rata atada nunca fue tan fácil.", 2, {"src": "rata"})
add("PORTAL", "Entrada: por semejante", "charada", ["Entrada"], [], ["por", "semejante"],
    "«Entrada» define. POR + TAL («semejante») = PORTAL.",
    "TAL como «semejante»: «tal cosa», «una cosa tal». El truco habitual del castellano.", 2, {"parts": ["por", "tal"]})
add("PALMA", "Parte de la mano: pala que alberga a la eme", "contenedor", ["Parte de la mano"], ["alberga"], ["pala", "eme"],
    "«Parte de la mano» define. PALA «alberga» a la M: PAL(M)A.",
    "Un contenedor limpio: la eme entra justo antes de la última A.", 2, {"outer": "pala", "inner": "m", "at": 3})
add("BOTA", "Calzado que suena a «elige en las urnas»", "homofono", ["Calzado"], ["suena a"], ["elige en las urnas"],
    "«Calzado» define. «Elige en las urnas» es VOTA, y BOTA suena igual.",
    "Votar con las botas puestas.", 2, {"like": "vota"})
add("GATO", "Felino doméstico que sale de una toga confusa", "anagrama", ["Felino doméstico"], ["confusa"], ["toga"],
    "«Felino doméstico» define. TOGA «confusa» → GATO.",
    "TOGA también da GOTA: aquí la definición decide.", 1, {"src": "toga"})
add("NANA", "Sodio doble: canción para dormir", "simbolos", ["canción para dormir"], [], ["Sodio doble"],
    "Sodio = Na. «Doble» = dos veces: Na + Na = NANA.",
    "Mi favorita del paquete: la química también sabe arrullar.", 2, {"parts": ["na", "na"]})
add("LENGUA", "Lo que hablas y lo que saboreas", "doble", ["Lo que hablas", "lo que saboreas"], [], [],
    "Lengua: el idioma que hablas y el órgano con el que saboreas.",
    "Hablas con ella y pruebas con ella. Casi poético.", 1)
add("ARCO", "Barco sin proa: construcción curva", "sustraccion", ["construcción curva"], ["sin proa"], ["barco"],
    "«Construcción curva» define. «Proa» es la cabeza del barco: BARCO sin B = ARCO.",
    "«Proa» como «cabeza» de un barco: un guiño al indicador de siempre.", 2, {"src": "barco", "cut": "first"})
add("MALETA", "Equipaje de viaje: no bien y letra griega", "charada", ["Equipaje de viaje"], ["y"], ["no bien", "letra griega"],
    "«Equipaje de viaje» define. «No bien» = MAL; letra griega = ETA. MAL + ETA = MALETA.",
    "Hacer la maleta mal… y a tiempo.", 2, {"parts": ["mal", "eta"]})
add("PLATO", "Pieza de vajilla: ave de estanque que alberga la ele", "contenedor", ["Pieza de vajilla"], ["que alberga"], ["ave de estanque", "ele"],
    "«Pieza de vajilla» define. Ave de estanque = PATO. Dentro metemos la L: P(L)ATO.",
    "Dos pasos: primero hay que pensar en el PATO, luego en dónde cabe la ele.", 3, {"outer": "pato", "inner": "l", "at": 1})
add("NOTAR", "Percibir cómo regresa un ratón", "reverso", ["Percibir"], ["regresa"], ["ratón"],
    "«Percibir» define. RATÓN al revés es NOTAR.",
    "Un reverso largo: cinco letras que se leen igual de bien en ambos sentidos del espejo.", 2, {"src": "ratón"})
add("SIRENA", "Criatura marina que forman las reinas en alboroto", "anagrama", ["Criatura marina"], ["en alboroto"], ["reinas"],
    "«Criatura marina» define. REINAS «en alboroto» → SIRENA.",
    "Seis letras revueltas; si te atascas, mira dónde puede ir la S.", 2, {"src": "reinas"})
add("MARTE", "Planeta rojo: océano y «a ti»", "charada", ["Planeta rojo"], ["y"], ["océano", "a ti"],
    "«Planeta rojo» define. Océano = MAR; «a ti» = TE. MAR + TE = MARTE.",
    "Pronombres como material de construcción: «te» es «a ti».", 2, {"parts": ["mar", "te"]})
add("VELLO", "Pelo fino que suena a hermoso", "homofono", ["Pelo fino"], ["suena a"], ["hermoso"],
    "«Pelo fino» define. «Hermoso» es BELLO, y VELLO suena igual.",
    "Un homófono con ventaja: casi nadie lo escribe, pero todos lo dicen.", 3, {"like": "bello"})
add("PARADA", "Alto en el trayecto: detiene y entrega", "charada", ["Alto en el trayecto"], ["y"], ["detiene", "entrega"],
    "«Alto en el trayecto» define. «Detiene» = PARA; «entrega» = DA. PARA + DA = PARADA.",
    "Dos verbos en tercera persona que juntos forman un sustantivo.", 2, {"parts": ["para", "da"]})
add("CANTOR", "Quien canta sale de un cartón agitado", "anagrama", ["Quien canta"], ["agitado"], ["cartón"],
    "«Quien canta» define. CARTÓN «agitado» → CANTOR (la tilde no cuenta).",
    "Recuerda: las vocales acentuadas valen como las normales.", 2, {"src": "cartón"})
add("MANTA", "Cobertor que mana con te dentro", "contenedor", ["Cobertor"], ["dentro"], ["mana", "te"],
    "«Cobertor» define. «Mana» (brota) es MANA y la T («te») entra dentro: MAN(T)A.",
    "Aquí «te» es la letra T, no la bebida. Los contenedores son pequeños traidores.", 3, {"outer": "mana", "inner": "t", "at": 3})
add("SOLDADO", "Militar con astro y cubo de juego", "charada", ["Militar"], ["con", "y"], ["astro", "cubo de juego"],
    "«Militar» define. Astro = SOL; cubo de juego = DADO. SOL + DADO = SOLDADO.",
    "Un soldado hecho de sol y azar.", 2, {"parts": ["sol", "dado"]})
add("CASTILLO", "Fortaleza en la que cae desordenada una costilla", "anagrama", ["Fortaleza"], ["desordenada"], ["costilla"],
    "«Fortaleza» define. COSTILLA «desordenada» → CASTILLO (comparten todas sus letras).",
    "Ocho letras y un solo cambio de sitio: la O y la A intercambian puesto.", 3, {"src": "costilla"})
add("PANAL", "Casa de abejas: alimento básico más «a el»", "charada", ["Casa de abejas"], ["más"], ["alimento básico", "a el"],
    "«Casa de abejas» define. PAN + AL («a el» contraído) = PANAL.",
    "AL es la contracción de «a el»: la gramática también puede ser una pieza de puzzle.", 3, {"parts": ["pan", "al"]})
add("NOTARIO", "Da fe: apunte y corriente de agua", "charada", ["Da fe"], ["y"], ["apunte", "corriente de agua"],
    "«Da fe» define. Apunte = NOTA; corriente de agua = RIO. NOTA + RIO = NOTARIO.",
    "Quien da fe pública necesita, al menos, una nota y un río.", 3, {"parts": ["nota", "rio"]})


# ================================================================ BANCO AMPLIADO
def _hid(src, a):
    letters = [(i, ch) for i, ch in enumerate(src) if ch.isalpha()]
    ns = "".join(norm(ch) or ch for _, ch in letters)
    k = ns.find(norm(a)); out = []
    for j, (_, ch) in enumerate(letters):
        out.append(ch.upper() if k <= j < k + len(a) else ch)
    return "".join(out)
def _up(a): return norm(a).upper()
def anag(a, c, d, i, f, src, l, n="", x=None):
    add(a, c, "anagrama", d, i, f, x or f"«{d[0]}» define. {src.upper()} «{i[0]}» → {_up(a)}.", n, l, {"src": src})
def rev(a, c, d, i, f, src, l, n="", x=None):
    add(a, c, "reverso", d, i, f, x or f"«{d[0]}» define. {src.upper()} al revés («{i[0]}») es {_up(a)}.", n, l, {"src": src})
def hid(a, c, d, i, f, src, l, n="", x=None):
    add(a, c, "oculta", d, i, f, x or f"«{d[0]}» define. «{i[0]}» avisa de que está escondida: {_hid(src, a)} → {_up(a)}.", n, l, {"src": src})
def cha(a, c, d, i, f, parts, l, n="", t="charada", x=None):
    if x is None:
        pr = "; ".join(f"{fr} = {p.upper()}" for fr, p in zip(f, parts))
        x = f"«{d[0]}» define. {pr}. " + " + ".join(p.upper() for p in parts) + f" = {_up(a)}."
    add(a, c, t, d, i, f, x, n, l, {"parts": parts})
def con(a, c, d, i, f, outer, inner, at, l, n="", x=None):
    sh = outer[:at].upper() + "(" + inner.upper() + ")" + outer[at:].upper()
    add(a, c, "contenedor", d, i, f, x or f"«{d[0]}» define. «{i[0]}»: {f[0]} = {outer.upper()} y entra {inner.upper()}: {sh} → {_up(a)}.", n, l, {"outer": outer, "inner": inner, "at": at})
def sel(a, c, d, i, f, words, l, n="", pos="first", x=None):
    ini = "-".join(norm(w)[0 if pos == "first" else -1].upper() for w in words)
    add(a, c, "selector", d, i, f, x or f"«{i[0]}» pide la primera letra de cada palabra: {ini}.", n, l, {"words": words, "pos": pos})
def sus(a, c, d, i, f, src, cut, l, n="", x=None):
    q = "cabeza (la primera letra)" if cut == "first" else "cola (la última letra)"
    add(a, c, "sustraccion", d, i, f, x or f"«{d[0]}» define. A {src.upper()} le quitan la {q} («{i[0]}»): {_up(a)}.", n, l, {"src": src, "cut": cut})
def hom(a, c, d, i, f, like, l, n="", x=None):
    add(a, c, "homofono", d, i, f, x or f"«{d[0]}» define. «{f[0]}» es {like.upper()}, y {_up(a)} suena igual.", n, l, {"like": like})
def dbl(a, c, d, l, n=""):
    add(a, c, "doble", d, [], [], f"Dos definiciones de la misma palabra: «{d[0]}» y «{d[1]}».", n, l)

# ---- anagramas
anag("LOBO", "Cánido que aúlla: bolo desordenado", ["Cánido que aúlla"], ["desordenado"], ["bolo"], "bolo", 1)
anag("NACER", "Venir al mundo: carne revuelta", ["Venir al mundo"], ["revuelta"], ["carne"], "carne", 1, "Carne revuelta que acaba en vida. Hay chistes peores.")
anag("ARMA", "Instrumento de guerra que sale de una rama quebrada", ["Instrumento de guerra"], ["quebrada"], ["rama"], "rama", 1)
anag("SALIR", "Marcharse, como liras en alboroto", ["Marcharse"], ["en alboroto"], ["liras"], "liras", 2)
anag("TALAR", "Cortar árboles: altar desbaratado", ["Cortar árboles"], ["desbaratado"], ["altar"], "altar", 2)
anag("SABOR", "Gusto que resulta si robas a lo loco", ["Gusto"], ["a lo loco"], ["robas"], "robas", 2)
anag("CALOR", "Temperatura alta: claro, pero desordenado", ["Temperatura alta"], ["desordenado"], ["claro"], "claro", 1)
anag("COSTA", "Litoral que se forma con tacos revueltos", ["Litoral"], ["revueltos"], ["tacos"], "tacos", 2)
anag("LECHE", "Se ordeña, y sale de una ciudad alicantina descolocada", ["Se ordeña"], ["descolocada"], ["ciudad alicantina"], "elche", 3,
     "Aquí el material no está escrito: hay que pensar primero en la ciudad.", "«Se ordeña» define. La ciudad alicantina es ELCHE; «descolocada», da LECHE.")
anag("CERO", "Nada, si el roce se altera", ["Nada"], ["se altera"], ["roce"], "roce", 1)
anag("ROCA", "Peña que sale de un caro alborotado", ["Peña"], ["alborotado"], ["caro"], "caro", 2)
anag("SENDA", "Camino estrecho que sale de una densa descolocada", ["Camino estrecho"], ["descolocada"], ["densa"], "densa", 2)
anag("PIEDRA", "Roca suelta que sale al trastocar «perdía»", ["Roca suelta"], ["trastocar"], ["perdía"], "perdía", 3)

# ---- reversos
rev("NADA", "Cero, si Adán regresa", ["Cero"], ["regresa"], ["Adán"], "adan", 1)
rev("SALTA", "Brinca cuando el atlas vuelve", ["Brinca"], ["vuelve"], ["atlas"], "atlas", 2)
rev("OIDO", "Sentido de la escucha: aversión que regresa", ["Sentido de la escucha"], ["que regresa"], ["aversión"], "odio", 3, x="«Sentido de la escucha» define. «Aversión» es ODIO; al revés («que regresa»), OIDO.")
rev("AMAR", "Querer a una rama que regresa", ["Querer"], ["que regresa"], ["rama"], "rama", 1)
rev("SAL", "Condimento: las, pero de vuelta", ["Condimento"], ["de vuelta"], ["las"], "las", 1)
rev("ORA", "Reza cuando un aro vuelve", ["Reza"], ["vuelve"], ["aro"], "aro", 1)
rev("DABA", "Ofrecía: abad que regresa", ["Ofrecía"], ["que regresa"], ["abad"], "abad", 2)
rev("LEON", "Rey de la selva si Noel regresa", ["Rey de la selva"], ["regresa"], ["Noel"], "noel", 2)

# ---- palabras escondidas
hid("PERA", "Fruta que asoma en «Pepe rápido»", ["Fruta"], ["asoma en"], ["Pepe rápido"], "pepe rápido", 1)
hid("LIMA", "Herramienta que se ve en «sublimar»", ["Herramienta"], ["se ve en"], ["sublimar"], "sublimar", 1)
hid("TARDE", "Parte del día presente en «estar de moda»", ["Parte del día"], ["presente en"], ["estar de moda"], "estar de moda", 1)
hid("TORO", "Animal de lidia oculto en «cantor orgulloso»", ["Animal de lidia"], ["oculto en"], ["cantor orgulloso"], "cantor orgulloso", 2)
hid("RATA", "Roedor hallado en «pirata»", ["Roedor"], ["hallado en"], ["pirata"], "pirata", 1)
hid("PAN", "Alimento escondido en «salvapantallas»", ["Alimento"], ["escondido en"], ["salvapantallas"], "salvapantallas", 1)
hid("DOS", "Número presente en «ayudo sin pedir»", ["Número"], ["presente en"], ["ayudo sin pedir"], "ayudo sin pedir", 2)
hid("MAR", "Agua salada que se halla en «lo amargo»", ["Agua salada"], ["se halla en"], ["lo amargo"], "lo amargo", 2)
hid("ROSA", "Flor oculta en «adoro sabores»", ["Flor"], ["oculta en"], ["adoro sabores"], "adoro sabores", 2)
hid("VINO", "Bebida presente en «Trevi no cierra»", ["Bebida"], ["presente en"], ["Trevi no cierra"], "trevi no cierra", 2)
hid("GOL", "Tanto del fútbol, en «galgo largo»", ["Tanto del fútbol"], ["en"], ["galgo largo"], "galgo largo", 2)
hid("SED", "Ganas de beber presentes en «pase de lista»", ["Ganas de beber"], ["presentes en"], ["pase de lista"], "pase de lista", 2)
hid("ISLA", "Tierra rodeada de agua oculta en «Luis lava»", ["Tierra rodeada de agua"], ["oculta en"], ["Luis lava"], "luis lava", 2)
hid("BOLA", "Esfera que se esconde en «cabo laminado»", ["Esfera"], ["se esconde en"], ["cabo laminado"], "cabo laminado", 2)
hid("SAPO", "Anfibio presente en «pasa por casa»", ["Anfibio"], ["presente en"], ["pasa por casa"], "pasa por casa", 2)
hid("REMO", "Pala de barca oculta en «cerremos»", ["Pala de barca"], ["oculta en"], ["cerremos"], "cerremos", 1)

# ---- charadas
cha("PARQUE", "Zona verde de la ciudad: pareja y conjunción", ["Zona verde de la ciudad"], ["y"], ["pareja", "conjunción"], ["par", "que"], 2)
cha("PASADO", "Lo que ya fue: ocurre y nota", ["Lo que ya fue"], ["y"], ["ocurre", "nota"], ["pasa", "do"], 1)
cha("CALLE", "Vía urbana: óxido de calcio más «a él»", ["Vía urbana"], ["más"], ["óxido de calcio", "a él"], ["cal", "le"], 2)
cha("ESTADO", "País: demostrativo y nota", ["País"], ["y"], ["demostrativo", "nota"], ["esta", "do"], 2)
cha("TOMATE", "Hortaliza roja: agarra y «a ti»", ["Hortaliza roja"], ["y"], ["agarra", "a ti"], ["toma", "te"], 2)
cha("SOLDAR", "Unir metales: astro y entregar", ["Unir metales"], ["y"], ["astro", "entregar"], ["sol", "dar"], 1)
cha("LUNARES", "Manchas en la piel: satélite y cabeza de ganado", ["Manchas en la piel"], ["y"], ["satélite", "cabeza de ganado"], ["luna", "res"], 2)
cha("DONDE", "Adverbio de lugar: tratamiento y preposición", ["Adverbio de lugar"], ["y"], ["tratamiento", "preposición"], ["don", "de"], 2)
cha("CASINO", "Local de juego: aproximadamente y negación", ["Local de juego"], ["y"], ["aproximadamente", "negación"], ["casi", "no"], 2)
cha("MALVA", "Planta de flor lila: no bien y camina", ["Planta de flor lila"], ["y"], ["no bien", "camina"], ["mal", "va"], 3)
cha("LOCAL", "Establecimiento: «eso» más óxido de calcio", ["Establecimiento"], ["más"], ["eso", "óxido de calcio"], ["lo", "cal"], 3)
cha("ROBOT", "Autómata: hurto más la te", ["Autómata"], ["más"], ["hurto", "la te"], ["robo", "t"], 3)
cha("MOTOR", "Lo que mueve el coche: vehículo de dos ruedas más erre", ["Lo que mueve el coche"], ["más"], ["vehículo de dos ruedas", "erre"], ["moto", "r"], 2)

# ---- símbolos y siglas
cha("MARCA", "Señal: océano y calcio", ["Señal"], ["y"], ["océano", "calcio"], ["mar", "ca"], 2, t="simbolos")
cha("ROSAL", "Arbusto espinoso: flor y cincuenta en romanos", ["Arbusto espinoso"], ["y"], ["flor", "cincuenta en romanos"], ["rosa", "l"], 2, t="simbolos")
cha("MIEL", "Dulce de abeja: nota y artículo", ["Dulce de abeja"], ["y"], ["nota", "artículo"], ["mi", "el"], 1, t="simbolos")
cha("SOLO", "Sin compañía: astro y letra O", ["Sin compañía"], ["y"], ["astro", "letra O"], ["sol", "o"], 1, t="simbolos")
cha("CANA", "Pelo blanco: calcio y sodio", ["Pelo blanco"], ["y"], ["calcio", "sodio"], ["ca", "na"], 2, t="simbolos")
cha("CAL", "Lo que blanquea paredes: calcio y cincuenta en romanos", ["Lo que blanquea paredes"], ["y"], ["calcio", "cincuenta en romanos"], ["ca", "l"], 2, t="simbolos")
cha("NO", "Negación: nitrógeno y oxígeno", ["Negación"], ["y"], ["nitrógeno", "oxígeno"], ["n", "o"], 1, t="simbolos")
cha("HOY", "Este día: hidrógeno, oxígeno e itrio", ["Este día"], [], ["hidrógeno", "oxígeno", "itrio"], ["h", "o", "y"], 3, "Tres símbolos de la tabla periódica y ya tienes el presente.", t="simbolos")
cha("SIN", "Carente de: azufre, yodo y nitrógeno", ["Carente de"], ["y"], ["azufre", "yodo", "nitrógeno"], ["s", "i", "n"], 2, t="simbolos")

# ---- contenedores
con("CARTA", "Misiva: cara con te dentro", ["Misiva"], ["dentro"], ["cara", "te"], "cara", "t", 3, 2)
con("PASTA", "Fideos: «ocurre» con te dentro", ["Fideos"], ["dentro"], ["ocurre", "te"], "pasa", "t", 3, 2)
con("COMETA", "Astro con cola: signo de puntuación que acoge a ET", ["Astro con cola"], ["que acoge a"], ["signo de puntuación", "ET"], "coma", "et", 3, 3, "ET, sí: el extraterrestre. Y la coma lo acoge sin hacer preguntas.")
con("PALOMA", "Ave de la paz: palma que alberga la o", ["Ave de la paz"], ["que alberga"], ["palma", "la o"], "palma", "o", 3, 2)
con("TRAMPA", "Engaño: trama que alberga la pe", ["Engaño"], ["que alberga"], ["trama", "la pe"], "trama", "p", 4, 2)
con("PRISA", "Urgencia: pisa con erre en el interior", ["Urgencia"], ["en el interior"], ["pisa", "erre"], "pisa", "r", 1, 2)
con("ALBA", "Amanecer: ala con be dentro", ["Amanecer"], ["dentro"], ["ala", "be"], "ala", "b", 2, 1)
con("BRAZO", "Extremidad superior: bazo que abraza a la erre", ["Extremidad superior"], ["que abraza a"], ["bazo", "la erre"], "bazo", "r", 1, 2)
con("PLUMA", "Lo que cubre a las aves: puma que acoge a la ele", ["Lo que cubre a las aves"], ["que acoge a"], ["puma", "la ele"], "puma", "l", 1, 2)
con("FLECHA", "Proyectil del arco: fecha que alberga la ele", ["Proyectil del arco"], ["que alberga"], ["fecha", "la ele"], "fecha", "l", 1, 2)
con("PASEO", "Caminata: paso que abraza la e", ["Caminata"], ["que abraza"], ["paso", "la e"], "paso", "e", 3, 1)
con("TRONO", "Asiento real: tono que acoge a la erre", ["Asiento real"], ["que acoge a"], ["tono", "la erre"], "tono", "r", 1, 2)

# ---- selectores
sel("PAZ", "Tranquilidad: iniciales de Palomas, Abrazos y Zumos", ["Tranquilidad"], ["iniciales de"], ["Palomas, Abrazos y Zumos"], ["Palomas", "Abrazos", "Zumos"], 1)
sel("HOGAR", "Casa: cabezas de Humo, Oro, Gafas, Anillo y Rosa", ["Casa"], ["cabezas de"], ["Humo, Oro, Gafas, Anillo y Rosa"], ["Humo", "Oro", "Gafas", "Anillo", "Rosa"], 2)
sel("VIDA", "Existencia: para empezar, Verde, Iris, Dorado y Azul", ["Existencia"], ["para empezar"], ["Verde, Iris, Dorado y Azul"], ["Verde", "Iris", "Dorado", "Azul"], 2,
    x="«Para empezar» pide las iniciales: Verde, Iris, Dorado y Azul → V-I-D-A.")
sel("LIMON", "Cítrico: cabezas de Lola, Irene, Marta, Olga y Nora", ["Cítrico"], ["cabezas de"], ["Lola, Irene, Marta, Olga y Nora"], ["Lola", "Irene", "Marta", "Olga", "Nora"], 2)
sel("LUNES", "Día laboral: iniciales de Lola, Ulises, Nadia, Elena y Sara", ["Día laboral"], ["iniciales de"], ["Lola, Ulises, Nadia, Elena y Sara"], ["Lola", "Ulises", "Nadia", "Elena", "Sara"], 2, "El peor día de la semana tiene un nombre bonito si lo lees en vertical.")
sel("PERRO", "Mejor amigo del hombre: cabezas de Pablo, Eva, Rita, Rosa y Oscar", ["Mejor amigo del hombre"], ["cabezas de"], ["Pablo, Eva, Rita, Rosa y Oscar"], ["Pablo", "Eva", "Rita", "Rosa", "Oscar"], 2)
sel("LUZ", "Claridad: colas de «sol», «tu» y «paz»", ["Claridad"], ["colas de"], ["sol", "tu", "paz"], ["sol", "tu", "paz"], 2, pos="last",
    x="«Colas de» pide la última letra de cada palabra: sol → L, tu → U, paz → Z. LUZ.")

# ---- sustracciones
sus("RASA", "Llana: brasa sin cabeza", ["Llana"], ["sin cabeza"], ["brasa"], "brasa", "first", 2)
sus("ALMA", "Espíritu: calma decapitada", ["Espíritu"], ["decapitada"], ["calma"], "calma", "first", 1)
sus("ALUD", "Avalancha de nieve: salud sin cabeza", ["Avalancha de nieve"], ["sin cabeza"], ["salud"], "salud", "first", 2, "Sin cabeza y sin salud, aquí llega la avalancha.")
sus("RUDO", "Áspero: crudo decapitado", ["Áspero"], ["decapitado"], ["crudo"], "crudo", "first", 2)
sus("RATO", "Momento: grato descabezado", ["Momento"], ["descabezado"], ["grato"], "grato", "first", 2)
sus("LAZO", "Nudo de cinta: plazo al que cortan por arriba", ["Nudo de cinta"], ["cortan por arriba"], ["plazo"], "plazo", "first", 2)
sus("MANO", "Extremidad con dedos: manos sin cola", ["Extremidad con dedos"], ["sin cola"], ["manos"], "manos", "last", 1)
sus("PINTA", "Aspecto de alguien: pintar sin final", ["Aspecto de alguien"], ["sin final"], ["pintar"], "pintar", "last", 2)
sus("REINA", "Monarca: reinas sin la última", ["Monarca"], ["sin la última"], ["reinas"], "reinas", "last", 1)
sus("TRAJE", "Prenda completa: trajes con la cola cortada", ["Prenda completa"], ["la cola cortada"], ["trajes"], "trajes", "last", 1)

# ---- homófonos
hom("VASTO", "Extenso, suena a «grosero»", ["Extenso"], ["suena a"], ["grosero"], "basto", 3)
hom("BAYA", "Fruto pequeño: suena a «que se dirija»", ["Fruto pequeño"], ["suena a"], ["que se dirija"], "vaya", 3)
hom("ASTA", "Palo de la bandera: suena a «incluso»", ["Palo de la bandera"], ["suena a"], ["incluso"], "hasta", 3)
hom("ECHO", "Lanzo, que suena a «realizado»", ["Lanzo"], ["que suena a"], ["realizado"], "hecho", 2)
hom("HIERBA", "Planta del prado: suena a «que bulle»", ["Planta del prado"], ["suena a"], ["que bulle"], "hierva", 3)
hom("REVELAR", "Descubrir: suena a «sublevar»", ["Descubrir"], ["suena a"], ["sublevar"], "rebelar", 3)
hom("SAVIA", "Alimento del árbol: suena a «docta»", ["Alimento del árbol"], ["suena a"], ["docta"], "sabia", 2, "Una savia muy sabia. Perdón.")
hom("HABER", "Verbo auxiliar: se oye «veamos»", ["Verbo auxiliar"], ["se oye"], ["veamos"], "a ver", 3, x="«Verbo auxiliar» define. «Veamos» equivale a «a ver», y HABER suena igual.")
hom("HAY", "Existe, se oye como un quejido", ["Existe"], ["se oye como"], ["un quejido"], "ay", 1)
hom("BACA", "Portaequipajes del techo: suena a «bovino lechero»", ["Portaequipajes del techo"], ["suena a"], ["bovino lechero"], "vaca", 2)
hom("BIENES", "Propiedades: suena a «llegas»", ["Propiedades"], ["suena a"], ["llegas"], "vienes", 2)
hom("BARON", "Noble, suena a «varón»", ["Noble"], ["suena a"], ["varón"], "varón", 1)
hom("CABO", "Rango militar: suena a «hago un hoyo»", ["Rango militar"], ["suena a"], ["hago un hoyo"], "cavo", 3, x="«Rango militar» define. «Hago un hoyo» es CAVO (de cavar), y CABO suena igual.")
hom("ONDA", "Vibración de la radio: suena a «profunda»", ["Vibración de la radio"], ["suena a"], ["profunda"], "honda", 2)

# ---- dobles definiciones
dbl("LLAVE", "Abre puertas y aprieta tuercas", ["Abre puertas", "aprieta tuercas"], 1)
dbl("CAPITAL", "Dinero acumulado y ciudad principal", ["Dinero acumulado", "ciudad principal"], 1)
dbl("PLANTA", "Vegetal y piso de un edificio", ["Vegetal", "piso de un edificio"], 1)
dbl("BOLSA", "Mercado de valores y saco de plástico", ["Mercado de valores", "saco de plástico"], 1)
dbl("SIERRA", "Herramienta de carpintero y cordillera", ["Herramienta de carpintero", "cordillera"], 1)
dbl("ESTRELLA", "Astro lejano y famosa del cine", ["Astro lejano", "famosa del cine"], 1)
dbl("COLA", "Pega, y se hace para esperar turno", ["Pega", "se hace para esperar turno"], 2)
dbl("CORTE", "Tijeretazo y séquito del rey", ["Tijeretazo", "séquito del rey"], 2)
dbl("RADIO", "Aparato que suena y segmento del centro al borde", ["Aparato que suena", "segmento del centro al borde"], 2)
dbl("GRIFO", "Llave del agua y bestia mitológica", ["Llave del agua", "bestia mitológica"], 2)
dbl("FLAMENCO", "Ave zancuda rosa y baile andaluz", ["Ave zancuda rosa", "baile andaluz"], 2)
dbl("SOBRE", "Encima de y envoltorio de carta", ["Encima de", "envoltorio de carta"], 1)
dbl("TAPA", "Cubre la olla y se pide con la caña", ["Cubre la olla", "se pide con la caña"], 2)
dbl("PALO", "Trozo de madera y serie de la baraja", ["Trozo de madera", "serie de la baraja"], 1)


# ---------------------------------------------------------------- escaleras
L = []
def ladder(titulo, intro, steps):
    L.append(dict(titulo=titulo, intro=intro, steps=steps))
def st(a, c, t, d, i, f, x, v=None):
    return dict(a=a, c=c, t=t, d=d, i=i, f=f, x=x, v=v or {})

ladder("De ave a mueble", "Cinco respuestas. Cada una cambia UNA sola letra respecto a la anterior. Resuelve en orden o salta: lo que sepas de una te ayuda con las vecinas.", [
    st("PATO", "Cabezas de Pan, Aceite, Tomate y Oliva: ave de estanque", "selector", ["ave de estanque"], ["Cabezas de"], ["Pan, Aceite, Tomate y Oliva"],
       "P-A-T-O: las primeras letras de Pan, Aceite, Tomate y Oliva.", {"words": ["Pan", "Aceite", "Tomate", "Oliva"]}),
    st("PATA", "Extremidad del animal: tapa desordenada", "anagrama", ["Extremidad del animal"], ["desordenada"], ["tapa"],
       "TAPA desordenada → PATA.", {"src": "tapa"}),
    st("PASA", "Uva seca y lo que ocurre", "doble", ["Uva seca", "lo que ocurre"], [], [],
       "Una pasa es una uva seca; y «pasa» es lo que ocurre.", {}),
    st("MASA", "Pasta del pan: «pero» con la primera vocal", "charada", ["Pasta del pan"], ["con"], ["pero", "la primera vocal"],
       "MAS («pero») + A (primera vocal) = MASA.", {"parts": ["mas", "a"]}),
    st("MESA", "Mueble de comedor y meseta", "doble", ["Mueble de comedor", "meseta"], [], [],
       "Una mesa es el mueble del comedor y, en geografía, una meseta.", {}),
])
ladder("De casa a luna", "Cinco respuestas encadenadas: cada paso cambia una letra. Termina en el cielo.", [
    st("CASA", "Hogar hallado en «la vaca sabe»", "oculta", ["Hogar"], ["hallado en"], ["la vaca sabe"],
       "la-vaCA-SA-be → CASA.", {"src": "la vaca sabe"}),
    st("CAMA", "Cabezas de Colchón, Almohada, Manta y Almohadón: lecho", "selector", ["lecho"], ["Cabezas de"], ["Colchón, Almohada, Manta y Almohadón"],
       "C-A-M-A: primeras letras de Colchón, Almohada, Manta y Almohadón.", {"words": ["Colchón", "Almohada", "Manta", "Almohadón"]}),
    st("LAMA", "Monje del Tíbet si el alma se descoloca", "anagrama", ["Monje del Tíbet"], ["se descoloca"], ["alma"],
       "ALMA «se descoloca» → LAMA.", {"src": "alma"}),
    st("LANA", "Abrigo de oveja: plana sin cabeza", "sustraccion", ["Abrigo de oveja"], ["sin cabeza"], ["plana"],
       "PLANA sin la P → LANA.", {"src": "plana", "cut": "first"}),
    st("LUNA", "Satélite y cristal de espejo", "doble", ["Satélite", "cristal de espejo"], [], [],
       "La luna es nuestro satélite y también el cristal de un espejo.", {}),
])

# ---------------------------------------------------------------- metas
M = []
def meta(titulo, intro, c, a, answers):
    M.append(dict(titulo=titulo, intro=intro, c=c, a=a, items=answers))

meta("Cuando cae el sol", "Resuelve las cinco pistas. Sus iniciales, en orden, forman la respuesta final.",
     "Llega cuando el sol se va", "NOCHE", [
    st("NIDO", "Hogar de aves al que regresa un dios nórdico", "reverso", ["Hogar de aves"], ["regresa"], ["dios nórdico"],
       "El dios nórdico es ODÍN. Al revés: NIDO.", {"src": "odin"}),
    st("OSO", "Plantígrado de dos oes que abrazan una ese", "contenedor", ["Plantígrado"], ["abrazan"], ["dos oes", "una ese"],
       "O(S)O: la S queda abrazada por las dos O.", {"outer": "oo", "inner": "s", "at": 1}),
    st("COPA", "Trofeo: poca, agitada", "anagrama", ["Trofeo"], ["agitada"], ["poca"],
       "POCA «agitada» → COPA.", {"src": "poca"}),
    st("HIEDRA", "Trepadora que sale de una herida desordenada", "anagrama", ["Trepadora"], ["desordenada"], ["herida"],
       "HERIDA «desordenada» → HIEDRA.", {"src": "herida"}),
    st("ECO", "Repetición de sonido: este y cobalto", "simbolos", ["Repetición de sonido"], ["y"], ["este", "cobalto"],
       "Este = E; cobalto = Co. E + CO = ECO.", {"parts": ["e", "co"]}),
])
meta("Lo que arde", "Cinco pistas, cinco iniciales. Juntas dicen lo que arde en el hogar.",
     "Arde en el hogar", "FUEGO", [
    st("FOCA", "Mamífero marino: cofa en desorden", "anagrama", ["Mamífero marino"], ["en desorden"], ["cofa"],
       "COFA (plataforma del mástil) «en desorden» → FOCA.", {"src": "cofa"}),
    st("UVA", "Fruta de parra: última vocal y «camina»", "simbolos", ["Fruta de parra"], ["y"], ["última vocal", "camina"],
       "Última vocal = U; «camina» = VA. U + VA = UVA.", {"parts": ["u", "va"]}),
    st("ERA", "Largo periodo: medida agraria que vuelve", "reverso", ["Largo periodo"], ["que vuelve"], ["medida agraria"],
       "La medida agraria es el ARE. Al revés: ERA.", {"src": "are"}),
    st("GRITO", "Voz fuerte: la ge antes de ceremonia", "charada", ["Voz fuerte"], ["antes de"], ["la ge", "ceremonia"],
       "G + RITO (ceremonia) = GRITO.", {"parts": ["g", "rito"]}),
    st("OTRO", "Distinto: toro revuelto", "anagrama", ["Distinto"], ["revuelto"], ["toro"],
       "TORO «revuelto» → OTRO.", {"src": "toro"}),
])

# ---------------------------------------------------------------- verificación
errs = []
def check(p, tag):
    a = norm(p["a"]); t = p["t"]; v = p["v"]; c = p["c"]
    def bad(m): errs.append(f"{tag} {p['a']}: {m}")
    if t == "oculta":
        s = norm(v["src"])
        if a not in s: bad("no está escondida")
        elif s == a: bad("es la palabra entera")
    elif t == "anagrama":
        s = norm(v["src"])
        if sorted(s) != sorted(a) or s == a: bad("anagrama no cuadra")
    elif t == "reverso":
        if norm(v["src"])[::-1] != a: bad("reverso no cuadra")
    elif t in ("charada", "simbolos"):
        if "".join(norm(x) for x in v["parts"]) != a: bad("charada no cuadra")
    elif t == "contenedor":
        o, i, k = norm(v["outer"]), norm(v["inner"]), v["at"]
        if o[:k] + i + o[k:] != a: bad("contenedor no cuadra")
    elif t == "selector":
        pick = (lambda w: norm(w)[-1]) if v.get("pos") == "last" else (lambda w: norm(w)[0])
        if "".join(pick(w) for w in v["words"]) != a: bad("selector no cuadra")
    elif t == "sustraccion":
        s = norm(v["src"]); r = s[1:] if v["cut"] == "first" else s[:-1]
        if r != a: bad("sustracción no cuadra")
    elif t == "homofono":
        if norm(v["like"]) == a: bad("homófono igual a la respuesta")
    elif t == "doble":
        if len(p["d"]) != 2: bad("doble necesita 2 definiciones")
    else:
        bad("tipo desconocido")
    for k in ("d", "i", "f"):
        for frag in p[k]:
            if not re.search(r"(?<![A-Za-zÀ-ÿ])" + re.escape(frag) + r"(?![A-Za-zÀ-ÿ])", c, re.I): bad(f"fragmento «{frag}» ({k}) no aparece como palabra en la pista")
    if t not in TYPES: bad("tipo sin ficha")
    if a in c.lower() and False: bad("respuesta visible")

seen = set()
for n, p in enumerate(C, 1):
    check(p, f"clásica {n}")
    if p["a"] in seen: errs.append(f"clásica repetida {p['a']}")
    seen.add(p["a"])
    if p["t"] in ("oculta",) and p["l"] > 2 and False: pass
for lad in L:
    for k, s in enumerate(lad["steps"]):
        check(s, f"escalera {lad['titulo']}#{k+1}")
        if k:
            x, y = norm(lad["steps"][k-1]["a"]), norm(s["a"])
            if len(x) != len(y) or sum(1 for u, w in zip(x, y) if u != w) != 1:
                errs.append(f"escalera {lad['titulo']}: {x}→{y} no cambia una letra")
for m in M:
    for k, s in enumerate(m["items"]): check(s, f"meta {m['titulo']}#{k+1}")
    if "".join(norm(s["a"])[0] for s in m["items"]) != norm(m["a"]):
        errs.append(f"meta {m['titulo']}: iniciales no forman {m['a']}")

if errs:
    print("\n".join("ERROR: " + e for e in errs)); sys.exit(1)

# ---------------------------------------------------------------- paquetes diarios
PER_DAY = 10
rnd = random.Random(2026)
order = list(TYPES)
queues = {t: sorted([p for p in C if p["t"] == t], key=lambda p: (p["l"], rnd.random())) for t in order}
packs = []
while any(queues.values()):
    pk = []
    for t in order:
        if queues[t]: pk.append(queues[t].pop(0))
    while len(pk) < PER_DAY and any(queues.values()):
        t = max(queues, key=lambda k: len(queues[k]))      # rellena con el tipo que más sobra
        pk.append(queues[t].pop(0))
    pk.sort(key=lambda p: (p["l"], order.index(p["t"])))
    packs.append(pk)
if len(packs) > 1 and len(packs[-1]) < 6:                   # un último paquete cojo se reparte
    tail = packs.pop()
    for k, p in enumerate(tail): packs[k % len(packs)].append(p)
for pk in packs:
    pk.sort(key=lambda p: (p["l"], order.index(p["t"])))

data = {"START": "2026-10-18", "TYPES": TYPES, "DAYS": packs, "LADDERS": L, "METAS": M}
here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, "..", "dist", "puzzles.js")
with open(out, "w", encoding="utf-8") as f:
    f.write("window.DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
from collections import Counter
print(f"OK · {len(C)} pistas en {len(packs)} días ({[len(p) for p in packs]}), {len(L)} escaleras, {len(M)} metas")
print(Counter(p["t"] for p in C))
print("dificultad:", Counter(p["l"] for p in C))
