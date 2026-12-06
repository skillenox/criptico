#!/usr/bin/env python3
"""Quinta: adivina la palabra de cinco letras en seis intentos (versión propia de Críptico).

Dos listas:
  · respuestas: palabras comunes del español neutro (mexicano / latinoamericano) elegidas a mano a partir de las
    más usadas del DRAE: sin conjugaciones sueltas, sin españolismos (coche, móvil, tarta, grifo…), sin nombres
    propios ni groserías. Se barajan con semilla fija: el servidor da una por día desde INICIO.
  · validas: TODO lo que se acepta como intento: todas las formas de cinco letras del DRAE (plurales, femeninos,
    verbos conjugados, americanismos), más infinitivos e imperativos con pronombre del corpus (darle, hazlo).
Las tildes no cuentan (árbol = ARBOL) y la Ñ es su propia letra. Las respuestas guardan su forma con tilde para
mostrarla al final.

Salida: api/datos/quinta.json.   Uso: python3 -I tools/quinta.py
Añadir palabras: al final de EXTRA (solo se agregan al final del orden, así los días ya publicados no cambian).
"""
import json, os, random, re, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import lexico as L  # noqa: E402

SALIDA = os.path.join(AQUI, "..", "api", "datos", "quinta.json")
LETRAS = set("abcdefghijklmnñopqrstuvwxyz")
RANGO = 25000

# Fuera de las respuestas (siguen valiendo como intento): conjugaciones, imperativos de vosotros, españolismos,
# nombres propios, países y gentilicios, extranjerismos, groserías y palabras raras para el día a día.
FUERA = set("""
estoy vamos estas hemos tenia pense sabia seria queda trata acaba acabo estes entra salio veras haras llega perdi
salga quedo senti diste lleve podre ponte ponga pongo penso conto leido busco venia mirad nacio envia muera pagan
canta acabe manda abran adoro calla envie maten abrio matan rompe falla toman baila salia segui comes saque comen
comio menti subio miran metes salva sobra suban niego piden andas desee posee elegi echas valen adora vendo tarda
parad usare atrae quemo violo valga lanzo vendi corri valia tocan rodea huido sento coman abres sopla abren meten
sacan corra salid aleja nomas cuido rompa dobla sente cante lloro probe tened metan chupa bailo duran tiran gasta
cerre pegue usara gaste peleo traga porta tardo sufra soplo frena borra probo formo luche moran quejo valgo flote
cansa amara poseo queme anima pario subid cague servi tirad decid pesan coran pelee arman estad sacad cazan caben
pican calmo casen cagas folla pateo ladra ronca sueno abrid pasad tomad estes conte rompi crea elegi corro
coche coger movil joder zorra polla porno verga cagar tarta grifo vater lejia euros jerez semen orina orgia porro
mamon meado utero pezon droga ebria matar violo chupa friki gilipollas
david henry jesus paris maria simon julia robin rusia japon nancy oscar pedro diana pablo colin house mason green
allen bruno carla diego romeo marta jorge carlo anton ramon milan lucia luisa brent celia juana lopez delia margo
maura petra olive della berta guido belen silva weber leila lidia aspen maris neron eagle sioux amish rouge voila
modus dance swing heavy light party break stand drive coach prime cross grand blues crack shock flash hobby sauna
spray bacon chips lobby jumbo tests stock donut maple gamma kappa quark morse tesla volvo apolo satan judas troya
siria india china corea suiza congo malta alpes libia latin hindi hindu islam judio judia arabe indio turco turca
sueco sueca belga danes irani checa gales chili mateo venus texas bambi titan cosmo fenix freud
fundo cisco alijo nobel ferry royal curry pizca motel boxeo esqui glass guido bledo carey limbo rally
sexto sexta bingo ninja zombi karma helio sodio ostra vison anexo arado ocaso relax retro senil tanga fango
estos dante grant roman lucio porto roque vasco persa curro pelis pedia pasan casan echan andan pegan place
rinde hiere falle falte salte quite quito mande desea lleva corre cruza grita busca cuida quita monta patea pilla
silba vibra salve parta rompo canso borro falto erase vente verme verse verte coste trina polis soles ceros fines
panes bocas retos motos males crash aloja gatos patos nubes vasos tazas jugos
dique rizos goles cines remos palas moros hindu caros patas fotos notas solas autos manos monos mares pelos
artes ramos telas algas acres genes camas palos mates tacos picos cocos tests euros
""".split())

# Español neutro y mexicano que el corpus de subtítulos casi no trae pero todos entienden.
EXTRA = """
chido guero guera cuate elote nopal tamal atole ejote mamey comal tejon jalar chavo chava chulo chela morra
gacho chafa fresa torta nieve pluma carpa renta lindo padre carro cajon llave salsa mango papas jugos dulce
queso crema arroz huevo pollo bolsa plato vasos tazas suelo techo cerro playa monte selva nubes lluvia trueno
abeja perro gatos pato tigre cebra burro conejo raton oveja cabra mosca grillo ardilla venado compa orale
tieso yerba traba riego lapso alamo mitin aleta toser fobia alzar fauna purga botar tenaz clava docil ileso avaro
horda pulga bazar fetal velar latex catre arduo apego jadeo pardo exodo viril idear tecla pecar credo galon edema
ozono tapiz mambo tiara vigia garbo alfil tenor arpon termo erizo llano basto brava tenue sauce clero morsa nevar
grava tifon ruedo tosca banal zarpa bocon gruta rumba nacho bombo batea manco visor huron astro litio laton boina
larva trote arete cromo furor pujar savia yarda risco lirio censo piton bruma magma paria fiero pavor mixta omiso
tarot ardid grato divan kayak nitro domar rosca fonda totem axila trufa bilis mueca olivo impar moler fideo forja
dueto errar tanda pudor calza liceo mamut bemol virar saten gemir panal sigma lince prosa dorso cinto trepa tosco
miope optar apice sarta traza voraz agrio vivaz pompa cutis salmo caqui caoba pauta rugir zafar koala obeso colar
retar ninfa conga caspa llaga cedro pulpa rubor mixto trazo cocer obrar nicho toldo perno noria celta dogma plebe
abeto nogal bagre iluso minar matiz manso sagaz piojo brasa rosal betun surco mirlo fardo bozal veraz gaita tapia
untar necia avido hebra galgo sarna patin parra fogon cauto telar cauce junco rimel lemur burdo taiga polea atrio
legua yelmo hidra arido rimar ebano molar dedal cabal equis acebo
""".split()


def validas():
    P = L.palabras()
    out = {w for w in P if len(w) == 5 and set(w) <= LETRAS}
    # pronombres pegados que el DRAE no trae como forma: darle, verlo, hazme, irnos…
    imperativos = {"haz", "pon", "ten", "dad", "den", "da", "di", "ve", "ven", "sal", "oye", "ama", "une", "rie", "usa",
                   "lee", "lea", "mira", "dime", "dale", "deja", "toma", "trae", "come", "bebe", "sube", "baja"}
    for w in L._cargar()[2]:
        if len(w) != 5 or not set(w) <= LETRAS or w in out:
            continue
        for k in (2, 3):
            base, cl = w[:-k], w[-k:]
            if cl in ({"lo", "la", "le", "me", "te", "se"} if k == 2 else {"nos", "les", "los", "las"}) \
                    and (base in imperativos or (base.endswith("r") and base in P)):
                out.add(w)
    return out


def respuestas(V):
    Le = L.lemas()
    base = sorted((w for w in Le if len(w) == 5 and set(w) <= LETRAS and L.rango(w) <= RANGO and w not in FUERA),
                  key=lambda w: (L.rango(w), w))
    extra = [w for w in EXTRA if len(w) == 5 and w in V and w not in FUERA and w not in base]
    rnd = random.Random(20261206)
    rnd.shuffle(base)
    # las extra van repartidas por el banco, no todas juntas al final
    for i, w in enumerate(extra):
        base.insert((i * 97 + 31) % (len(base) + 1), w)
    return base


def _tildes():
    """forma con tilde de cada lema del DRAE (y su femenino): «árbol», «cañón», «lápiz»."""
    out = {}
    for linea in open(os.path.join(L.LEX, "rae_lemas.txt"), encoding="utf-8"):
        base, *resto = [x.strip() for x in linea.strip().split(",")]
        base = re.sub(r"\d+$", "", base)
        formas = [base] + [base[: len(base) - len(f)] + f for f in resto if f and len(f) < len(base)]
        for f in formas:
            if re.fullmatch(r"[a-záéíóúüñ]{5}", f):
                out.setdefault(L.norm(f), f)
    return out


TILDES = _tildes()


def bonita(w):
    return TILDES.get(w, w)


def main():
    V = validas()
    R = respuestas(V)
    falta = [w for w in R if w not in V]
    assert not falta, falta
    datos = {"version": 1, "respuestas": R, "bonitas": {w: bonita(w) for w in R if bonita(w) != w},
             "validas": sorted(V)}
    with open(SALIDA, "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False, separators=(",", ":"))
    print(len(R), "respuestas ·", len(V), "intentos válidos →", os.path.relpath(SALIDA))
    print("primeras:", " ".join(R[:30]))
    print("con tilde:", len(datos["bonitas"]), list(datos["bonitas"].items())[:12])


if __name__ == "__main__":
    main()
