#!/usr/bin/env python3
"""Piezas de los crípticos difíciles: abreviaturas, símbolos y nombres que el jugador tiene que conocer (o buscar).

Son las piezas clásicas de los crucigramas crípticos: «sodio» = NA, «cien» = C, «río italiano» = PO…
`PIEZAS` mapea cada texto que puede aparecer en una pista a las letras que aporta; `opciones(palabra)` busca
charadas, contenedores, anagramas y restas que se arman con palabras del diccionario y con estas piezas.

Uso:  python3 -P tools/piezas.py PALABRA [PALABRA…]   → jugadas posibles, de más a menos naturales
"""
import os, sys, unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lexico as L  # noqa: E402

# ─────────────── símbolos químicos (el nombre del elemento da su símbolo)
QUIMICA = {
    "hidrógeno": "H", "helio": "HE", "litio": "LI", "berilio": "BE", "boro": "B", "carbono": "C", "nitrógeno": "N",
    "oxígeno": "O", "flúor": "F", "neón": "NE", "sodio": "NA", "magnesio": "MG", "aluminio": "AL", "silicio": "SI",
    "fósforo": "P", "azufre": "S", "cloro": "CL", "argón": "AR", "potasio": "K", "calcio": "CA", "escandio": "SC",
    "titanio": "TI", "vanadio": "V", "cromo": "CR", "manganeso": "MN", "hierro": "FE", "cobalto": "CO", "níquel": "NI",
    "cobre": "CU", "cinc": "ZN", "galio": "GA", "germanio": "GE", "arsénico": "AS", "selenio": "SE", "bromo": "BR",
    "criptón": "KR", "rubidio": "RB", "estroncio": "SR", "itrio": "Y", "circonio": "ZR", "niobio": "NB",
    "molibdeno": "MO", "rutenio": "RU", "rodio": "RH", "paladio": "PD", "plata": "AG", "cadmio": "CD", "indio": "IN",
    "estaño": "SN", "antimonio": "SB", "telurio": "TE", "yodo": "I", "xenón": "XE", "cesio": "CS", "bario": "BA",
    "lantano": "LA", "cerio": "CE", "neodimio": "ND", "samario": "SM", "europio": "EU", "gadolinio": "GD",
    "terbio": "TB", "erbio": "ER", "tulio": "TM", "lutecio": "LU", "hafnio": "HF", "tantalio": "TA",
    "wolframio": "W", "renio": "RE", "osmio": "OS", "iridio": "IR", "platino": "PT", "oro": "AU", "mercurio": "HG",
    "talio": "TL", "plomo": "PB", "bismuto": "BI", "polonio": "PO", "astato": "AT", "radón": "RN", "francio": "FR",
    "radio": "RA", "actinio": "AC", "torio": "TH", "uranio": "U", "neptunio": "NP", "plutonio": "PU",
    "americio": "AM", "curio": "CM", "nobelio": "NO",
}
# ─────────────── números romanos
ROMANOS = {"uno": "I", "dos": "II", "tres": "III", "cuatro": "IV", "cinco": "V", "seis": "VI", "siete": "VII",
           "nueve": "IX", "diez": "X", "once": "XI", "veinte": "XX", "cuarenta": "XL", "cincuenta": "L",
           "sesenta": "LX", "noventa": "XC", "cien": "C", "quinientos": "D", "mil": "M"}
# ─────────────── el resto: cada texto, sus letras (pueden ser varias opciones separadas por |)
OTRAS = {
    # puntos cardinales
    "norte": "N", "sur": "S", "este": "E", "oeste": "O", "noreste": "NE", "noroeste": "NO", "sureste": "SE", "suroeste": "SO",
    # notas musicales
    "nota": "DO|RE|MI|FA|SOL|LA|SI", "nota musical": "DO|RE|MI|FA|SOL|LA|SI",
    # letras griegas (nombre castellano)
    "letra griega": "PI|RO|MU|NU|XI|ETA|TAU|FI|JI|PSI|BETA|ZETA|THETA|IOTA|KAPPA|DELTA|GAMMA|SIGMA|OMEGA|ALFA|EPSILON|LAMBDA|OMICRON|IPSILON",
    # ríos y geografía corta (para buscar en el mapa)
    "río italiano": "PO", "río siberiano": "OB", "río ruso": "OB|URAL|VOLGA|DON|LENA", "río egipcio": "NILO", "río aragonés": "EBRO",
    "río parisino": "SENA", "río francés": "SENA|LOIRA|RODANO", "río alemán": "RIN|ELBA|ODER", "río inglés": "TAMESIS",
    "río andaluz": "GENIL", "río suizo": "AAR", "río escocés": "TAY|DEE",
    "capital peruana": "LIMA", "capital italiana": "ROMA", "capital noruega": "OSLO", "capital qatarí": "DOHA",
    "capital vietnamita": "HANOI", "capital togolesa": "LOME", "capital de Malí": "BAMAKO", "capital de Yemen": "SANA",
    "capital de Fiyi": "SUVA", "capital cubana": "HABANA", "capital chilena": "SANTIAGO", "capital rusa": "MOSCU",
    # mitología
    "dios egipcio": "RA|AMON|SET|ISIS|OSIRIS|HORUS|APIS|ATON|PTAH", "dios solar egipcio": "RA", "dios del amor": "EROS",
    "diosa de la aurora": "EOS", "dios de la guerra": "ARES|MARTE", "diosa de la tierra": "GEA", "dios nórdico": "ODIN|THOR|LOKI|TYR",
    "musa": "CLIO|ERATO|TALIA|EUTERPE", "titán": "ATLAS|CRONOS", "mensajero de los dioses": "HERMES",
    # abreviaturas comunes (del uso y del diccionario)
    "usted": "UD", "ustedes": "UDS", "señor": "SR", "señora": "SRA", "doctor": "DR", "don": "D", "santo": "SAN|STO|S",
    "kilo": "K", "kilómetro": "KM", "metro": "M", "litro": "L", "gramo": "G", "tonelada": "T", "hora": "H", "minuto": "MIN",
    "segundo": "S", "grado": "GR", "número": "N|NUM", "página": "P|PAG", "capítulo": "CAP", "artículo": "ART",
    "etcétera": "ETC", "teléfono": "TEL", "calle": "C", "avenida": "AV", "plaza": "PL", "siglo": "S",
    # matrículas / códigos de país muy conocidos
    "España": "E|ES", "Francia": "F|FR", "Alemania": "D|DE", "Italia": "I|IT", "Portugal": "P|PT", "Japón": "J|JP",
    "Suiza": "CH", "Islandia": "IS", "Sudáfrica": "ZA", "Noruega": "N|NO", "Suecia": "S|SE", "Austria": "A|AT", "Bélgica": "B|BE",
    "Puerto Rico": "PR", "onza": "OZ", "hectárea": "HA", "área": "A",
    "Nueva Zelanda": "NZ", "inteligencia artificial": "IA", "sociedad anónima": "SA",
    "Estados Unidos": "EEUU|USA", "Reino Unido": "UK|GB",
    # pequeñas palabras que se esconden en pistas inglesas y aquí también
    "cero": "O", "nada": "O", "vocal": "A|E|I|O|U", "consonante": "",
    # ajedrez y siglas muy vistas
    "rey": "R", "reina": "D", "dama": "D", "torre": "T", "alfil": "A", "caballo": "C", "peón": "P",
    "Unión Europea": "UE", "Naciones Unidas": "ONU", "espías americanos": "CIA", "agencia americana": "CIA",
    "lado": "L|R", "izquierda": "I|IZQ", "derecha": "D|DCHA", "par": "PAR", "ego": "YO",
}


def _norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if unicodedata.category(c) != "Mn").replace("ñ", "ñ")


PIEZAS = {}   # texto normalizado → [(letras, categoría, texto bonito)]
for tabla, cat in ((QUIMICA, "química"), (ROMANOS, "romano"), (OTRAS, "otra")):
    for k, v in tabla.items():
        for x in v.split("|"):
            if x:
                PIEZAS.setdefault(_norm(k), []).append((x, cat, k))


def pieza_ok(texto, letras):
    """¿«texto» puede dar «letras» como pieza (símbolo, romano, abreviatura…)?"""
    return any(x == letras.upper() for x, _, _ in PIEZAS.get(_norm(texto), []))


# por letras: qué textos las dan (para buscar jugadas)
POR_LETRAS = {}
for k, ops in PIEZAS.items():
    for x, cat, bonito in ops:
        POR_LETRAS.setdefault(x.lower(), []).append((bonito, cat))


def _comunes(n=25000):
    return {w for w in L.comunes(n, minlen=2) if w.isalpha()}


_C = None


def comunes():
    global _C
    if _C is None:
        _C = _comunes()
    return _C


def trozo(t):
    """Cómo se puede pedir un trozo de letras: palabra del diccionario (y su rango) o pieza."""
    out = []
    if len(t) >= 3 and t in comunes():
        out.append(("palabra", L.rango(t)))
    for bonito, cat in POR_LETRAS.get(t, []):
        out.append((f"{cat}:{bonito}", 3000 if cat != "otra" else 1500))
    return out


def opciones(w, maximo=12):
    """Jugadas verificables para w (minúsculas): [(coste, descripción)]; menos coste = más natural."""
    w = _norm(w)
    ops = []
    # charadas de 2 y 3 trozos
    for i in range(1, len(w)):
        a, b = w[:i], w[i:]
        for ta, ra in trozo(a):
            for tb, rb in trozo(b):
                if ta == tb == "palabra" and min(len(a), len(b)) >= 3:
                    ops.append((ra + rb, f"charada {a.upper()}({ta}) + {b.upper()}({tb})"))
                elif "palabra" in (ta, tb) or len(w) <= 5:
                    ops.append((ra + rb + 2000, f"charada {a.upper()}({ta}) + {b.upper()}({tb})"))
        for j in range(i + 1, len(w)):
            a, b, c = w[:i], w[i:j], w[j:]
            for ta, ra in trozo(a):
                for tb, rb in trozo(b):
                    for tc, rc in trozo(c):
                        if sum(t == "palabra" for t in (ta, tb, tc)) >= 1:
                            ops.append((ra + rb + rc + 4000, f"charada {a.upper()}({ta}) + {b.upper()}({tb}) + {c.upper()}({tc})"))
    # contenedores: B dentro de A
    for i in range(1, len(w) - 1):
        for j in range(i + 1, len(w)):
            dentro, fuera = w[i:j], w[:i] + w[j:]
            for tf, rf in trozo(fuera):
                for td, rd in trozo(dentro):
                    if tf == "palabra" or td == "palabra":
                        ops.append((rf + rd + 1500, f"contenedor {fuera[:i].upper()}({dentro.upper()}){fuera[i:].upper()}: {fuera.upper()}({tf}) abraza {dentro.upper()}({td})"))
    # reverso de palabra o de charada corta
    r = w[::-1]
    if r != w and r in comunes():
        ops.append((L.rango(r) + 1000, f"reverso de {r.upper()}"))
    # resta: X sin una pieza / sin un trozo
    for x in comunes():
        if len(x) == len(w) + 1 or len(x) == len(w) + 2:
            for k in range(len(x)):
                for n in (1, 2):
                    if x[:k] + x[k + n:] == w:
                        quita = x[k:k + n]
                        for tq, rq in trozo(quita) or ([("letra", 0)] if n == 1 and k in (0, len(x) - 1) else []):
                            ops.append((L.rango(x) + rq + 2500, f"resta {x.upper()} sin {quita.upper()}({tq})"))
    ops = sorted(set(ops))
    vistos, out = set(), []
    for c, d in ops:
        if d not in vistos:
            vistos.add(d)
            out.append((c, d))
        if len(out) >= maximo:
            break
    return out


if __name__ == "__main__":
    for w in sys.argv[1:]:
        print(w.upper())
        for c, d in opciones(w):
            print(f"  {c:>7}  {d}")
