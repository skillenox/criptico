"""Temporada 2 (desde el 9-nov-2026).

Reglas de estilo (las verifica construir.py):
  · la definición va al principio o al final de la pista;
  · la respuesta nunca aparece tal cual;
  · cada fragmento (definición, indicador, material) está literalmente en la pista;
  · las respuestas existen en el diccionario y no repiten la temporada 1.
Los candidatos salieron de tools/lexico.py (anagramas, reversos, escondidas...).
"""
from pistas import Banco

B = Banco("t2")
anag, rev, hid, cha, con, sel, sus, hom, dbl = B.anag, B.rev, B.hid, B.cha, B.con, B.sel, B.sus, B.hom, B.dbl
st, ladder, meta = B.st, B.ladder, B.meta

# ───────────────────────────────────────────── anagramas
anag("NOVIA", "Prometida en un avión estrellado", ["Prometida"], ["estrellado"], ["avión"], "avion", 1,
     "Hay aviones que acaban en boda: tienen las mismas letras.")
anag("MEDIO", "Mitad de un miedo nervioso", ["Mitad"], ["nervioso"], ["miedo"], "miedo", 1)
anag("CUARTO", "Habitación para cuatro, desordenada", ["Habitación"], ["desordenada"], ["cuatro"], "cuatro", 1,
     "Una habitación desordenada para cuatro: la vida real, vamos.")
anag("REGALO", "Me alegro, loco, con este obsequio", ["obsequio"], ["loco"], ["alegro"], "alegro", 2)
anag("VIEJA", "Anciana de un viaje accidentado", ["Anciana"], ["accidentado"], ["viaje"], "viaje", 1)
anag("DESTINO", "Suerte que da un sentido extraviado", ["Suerte"], ["extraviado"], ["sentido"], "sentido", 2)
anag("CENAR", "Carne en salsa para comer de noche", ["comer de noche"], ["en salsa"], ["Carne"], "carne", 1,
     "«En salsa» es de los indicadores más sabrosos: todo se mezcla.")
anag("PARED", "Muro que forma un padre a la deriva", ["Muro"], ["a la deriva"], ["padre"], "padre", 1)
anag("MAGIA", "Hechizo de una amiga trastornada", ["Hechizo"], ["trastornada"], ["amiga"], "amiga", 1)
anag("PRENSA", "Los periódicos hacen pensar, alborotados", ["Los periódicos"], ["alborotados"], ["pensar"], "pensar", 2)
anag("HORNO", "Donde se asa un honor maltrecho", ["Donde se asa"], ["maltrecho"], ["honor"], "honor", 2)
anag("VOLAR", "Surcar el aire con valor desatado", ["Surcar el aire"], ["desatado"], ["valor"], "valor", 1)
anag("CAMION", "Camino accidentado para un vehículo de carga", ["vehículo de carga"], ["accidentado"], ["Camino"], "camino", 1)
anag("PEOR", "Pero, revuelto, resulta más malo", ["más malo"], ["revuelto"], ["Pero"], "pero", 1)
anag("FATAL", "Funesto resultado de una falta loca", ["Funesto"], ["loca"], ["falta"], "falta", 1)
anag("TARTA", "Trata mal el postre de cumpleaños", ["postre de cumpleaños"], ["mal"], ["Trata"], "trata", 1,
     "«Mal» es un indicador corto y traicionero: no es un adjetivo, es una orden de desordenar.")
anag("GALERIA", "Alegría desbordada en la sala de exposiciones", ["sala de exposiciones"], ["desbordada"], ["Alegría"], "alegria", 2)
anag("SELVA", "Jungla de velas desordenadas", ["Jungla"], ["desordenadas"], ["velas"], "velas", 1)
anag("NUBE", "Cúmulo que sale de un buen alboroto", ["Cúmulo"], ["alboroto"], ["buen"], "buen", 2,
     "«Un buen alboroto» suena a fiesta; aquí es una instrucción: revuelve BUEN.")
anag("SELLO", "Estampilla para ellos, sin orden", ["Estampilla"], ["sin orden"], ["ellos"], "ellos", 1)
anag("TEMOR", "Miedo al metro averiado", ["Miedo"], ["averiado"], ["metro"], "metro", 1,
     "Superficie y solución dicen casi lo mismo: el miedo al metro averiado es muy real.")
anag("ETERNA", "Perpetua, entera y desmontada", ["Perpetua"], ["desmontada"], ["entera"], "entera", 2)
anag("LEAL", "Fiel a ella, aunque revuelta", ["Fiel"], ["revuelta"], ["ella"], "ella", 1)
anag("ANGULO", "Alguno, retorcido, forma el rincón", ["rincón"], ["retorcido"], ["Alguno"], "alguno", 2)
anag("SARTEN", "Entras a trompicones en el utensilio de freír", ["utensilio de freír"], ["a trompicones"], ["Entras"], "entras", 2)
anag("BAHIA", "Ensenada que había cambiado", ["Ensenada"], ["cambiado"], ["había"], "habia", 1)
anag("PIRATA", "Corsario de una patria rebelde", ["Corsario"], ["rebelde"], ["patria"], "patria", 2)
anag("SIESTA", "Estáis revueltos para la cabezada", ["cabezada"], ["revueltos"], ["Estáis"], "estais", 2)
anag("MONTE", "Cerro que tomen a la desbandada", ["Cerro"], ["a la desbandada"], ["tomen"], "tomen", 2)
anag("PASTOR", "Cuida ovejas con tropas en desorden", ["Cuida ovejas"], ["en desorden"], ["tropas"], "tropas", 2)
anag("TRAIDOR", "Desleal, un tirador desquiciado", ["Desleal"], ["desquiciado"], ["tirador"], "tirador", 2)
anag("LECTURA", "Lo que se lee en un cuartel caótico", ["Lo que se lee"], ["caótico"], ["cuartel"], "cuartel", 2)
anag("SECRETA", "Oculta un rescate desastroso", ["Oculta"], ["desastroso"], ["rescate"], "rescate", 2,
     "Se lee como una orden («oculta el rescate») y es un adjetivo: así se esconde la definición.")
anag("CEREBRAL", "Intelectual, al celebrar desenfrenadamente", ["Intelectual"], ["desenfrenadamente"], ["celebrar"], "celebrar", 3)
anag("ALIMENTAR", "Dar de comer a un almirante mareado", ["Dar de comer"], ["mareado"], ["almirante"], "almirante", 2,
     "Nueve letras, pero el mareo del almirante lo delata.")
anag("SINCERA", "Franca, con narices partidas", ["Franca"], ["partidas"], ["narices"], "narices", 2)
anag("HERMOSA", "Haremos locuras por la bella", ["bella"], ["locuras"], ["Haremos"], "haremos", 2)
anag("ESCENARIO", "Necesario reorganizar las tablas", ["las tablas"], ["reorganizar"], ["Necesario"], "necesario", 3,
     "«Pisar las tablas» es salir a escena.")
anag("INSTANTE", "Lo intentas a lo loco en un momento", ["momento"], ["a lo loco"], ["intentas"], "intentas", 2)
anag("CREACION", "Obra que surge de una reacción fallida", ["Obra"], ["fallida"], ["reacción"], "reaccion", 2)
anag("GOTA", "Lágrima de una toga arrugada", ["Lágrima"], ["arrugada"], ["toga"], "toga", 1)
anag("RISA", "Carcajada de iras desatadas", ["Carcajada"], ["desatadas"], ["iras"], "iras", 1)
anag("DATOS", "Información de todas, mezclada", ["Información"], ["mezclada"], ["todas"], "todas", 1)
anag("ASILO", "Refugio del que salió desorientado", ["Refugio"], ["desorientado"], ["salió"], "salio", 2)
anag("OPINA", "Juzga un piano desafinado", ["Juzga"], ["desafinado"], ["piano"], "piano", 2,
     "Un piano desafinado siempre tiene algo que decir.")
anag("GRADO", "Escalón de una droga adulterada", ["Escalón"], ["adulterada"], ["droga"], "droga", 2)
anag("ACERO", "Metal de Corea, fundido", ["Metal"], ["fundido"], ["Corea"], "corea", 1)
anag("MENTIRA", "Embuste que termina mal", ["Embuste"], ["mal"], ["termina"], "termina", 1)
anag("CREDITO", "Préstamo directo, aunque enrevesado", ["Préstamo"], ["enrevesado"], ["directo"], "directo", 2)
anag("PESCADO", "Merluza, por ejemplo, de pecados guisados", ["Merluza, por ejemplo"], ["guisados"], ["pecados"], "pecados", 2)
anag("NERVIOS", "Tensión que produce una versión alterada", ["Tensión"], ["alterada"], ["versión"], "version", 2)
anag("MASCARA", "Antifaz ante cámaras estropeadas", ["Antifaz"], ["estropeadas"], ["cámaras"], "camaras", 2)
anag("BROMAS", "Chanzas que da una sombra extraña", ["Chanzas"], ["extraña"], ["sombra"], "sombra", 2)
anag("PASION", "Ardor de lo que opinas en ebullición", ["Ardor"], ["en ebullición"], ["opinas"], "opinas", 2)
anag("RANGO", "Categoría de un grano molido", ["Categoría"], ["molido"], ["grano"], "grano", 1)
anag("RETRASO", "Demora de un arresto chapucero", ["Demora"], ["chapucero"], ["arresto"], "arresto", 2)
anag("GOMA", "Caucho de un mago chiflado", ["Caucho"], ["chiflado"], ["mago"], "mago", 1)
anag("ROPA", "Vestimenta de un paro descontrolado", ["Vestimenta"], ["descontrolado"], ["paro"], "paro", 1)
anag("NIEGO", "Rechazo a un genio desequilibrado", ["Rechazo"], ["desequilibrado"], ["genio"], "genio", 2,
     "«Rechazo» parece un sustantivo; aquí es el verbo: yo rechazo, yo niego.")
anag("RENTA", "Entra a empujones el alquiler", ["alquiler"], ["a empujones"], ["Entra"], "entra", 1)
anag("CORTES", "Tajos en un sector dividido", ["Tajos"], ["dividido"], ["sector"], "sector", 2)
anag("LIBRAS", "Brasil en crisis por unas monedas británicas", ["monedas británicas"], ["en crisis"], ["Brasil"], "brasil", 2)
anag("ACIDO", "Caído en desgracia, muy agrio", ["agrio"], ["en desgracia"], ["Caído"], "caido", 2)
anag("BARRO", "Robar torpemente en el fango", ["fango"], ["torpemente"], ["Robar"], "robar", 1)
anag("AVES", "Pájaros que veas en bandada", ["Pájaros"], ["en bandada"], ["veas"], "veas", 1,
     "Pájaros en bandada: la superficie hace de indicador sin que se note.")
anag("TENIS", "Sentí trastocado el deporte de raqueta", ["deporte de raqueta"], ["trastocado"], ["Sentí"], "senti", 2)
anag("ESPADA", "Arma pesada, mal blandida", ["Arma"], ["mal blandida"], ["pesada"], "pesada", 1)
anag("OBRAS", "Sobra el desorden en las construcciones", ["construcciones"], ["desorden"], ["Sobra"], "sobra", 2)
anag("CINE", "Cien, en tropel, hacia la sala de proyección", ["sala de proyección"], ["en tropel"], ["Cien"], "cien", 1)
anag("CAOS", "Cosa rara, el desorden total", ["desorden total"], ["rara"], ["Cosa"], "cosa", 1)
anag("MORA", "Ramo deshecho de fruta silvestre", ["fruta silvestre"], ["deshecho"], ["Ramo"], "ramo", 1)
anag("LISA", "Suave, como una isla sacudida", ["Suave"], ["sacudida"], ["isla"], "isla", 1)
anag("ACTOR", "Intérprete que va a tocar sin ritmo", ["Intérprete"], ["sin ritmo"], ["tocar"], "tocar", 2)
anag("NAVE", "Vena rota en la embarcación", ["embarcación"], ["rota"], ["Vena"], "vena", 1)
anag("LAGO", "Masa de agua algo agitada", ["Masa de agua"], ["agitada"], ["algo"], "algo", 1,
     "La superficie describe el lago y a la vez da la orden: «algo», agitado.")
anag("NORTE", "Punto cardinal donde entro perdido", ["Punto cardinal"], ["perdido"], ["entro"], "entro", 1)
anag("TONTA", "Tanto lío para una boba", ["boba"], ["lío"], ["Tanto"], "tanto", 1)
anag("NOTAS", "Santo despistado en las calificaciones", ["calificaciones"], ["despistado"], ["Santo"], "santo", 1)
anag("TEMER", "Tener miedo de meter de cualquier manera", ["Tener miedo"], ["de cualquier manera"], ["meter"], "meter", 2)
anag("PRESA", "Pesar agitado para la víctima del cazador", ["víctima del cazador"], ["agitado"], ["Pesar"], "pesar", 2)
anag("CONEJOS", "Orejudos de un consejo disparatado", ["Orejudos"], ["disparatado"], ["consejo"], "consejo", 2)
anag("MATE", "Infusión de tema confuso", ["Infusión"], ["confuso"], ["tema"], "tema", 2)

# ───────────────────────────────────────────── palabras escondidas
hid("RANA", "Anfibio, en el fondo, para nada simpático", ["Anfibio"], ["en el fondo"], ["para nada"], "para nada", 1)
hid("DAMA", "Señora que guarda nada más que secretos", ["Señora"], ["que guarda"], ["nada más"], "nada más", 1,
    "«Guarda» es un indicador de escondida muy limpio: lo de dentro se queda dentro.")
hid("FAMA", "Gloria que esconde el sofá más cómodo", ["Gloria"], ["esconde"], ["sofá más"], "sofá más", 2)
hid("VACA", "Rumiante que hay en la nueva casa", ["Rumiante"], ["que hay en"], ["nueva casa"], "nueva casa", 1)
hid("BARCO", "Embarcación escondida: hay que acabar con ella", ["Embarcación"], ["escondida"], ["acabar con"], "acabar con", 2)
hid("TREN", "Convoy oculto entre nosotros", ["Convoy"], ["oculto"], ["entre nosotros"], "entre nosotros", 1)
hid("MOTO", "Vehículo de dos ruedas escondido, como todo lo bueno", ["Vehículo de dos ruedas"], ["escondido"], ["como todo"], "como todo", 1)
hid("ANCLA", "Sujeta el barco, tan claro en su interior", ["Sujeta el barco"], ["en su interior"], ["tan claro"], "tan claro", 2)
hid("LUTO", "Duelo absoluto, por dentro", ["Duelo"], ["por dentro"], ["absoluto"], "absoluto", 1)
hid("RIO", "Corriente que esconde un tipo serio", ["Corriente"], ["que esconde"], ["serio"], "serio", 1,
    "La superficie habla de modas; la respuesta, de agua.")
hid("BESO", "Gesto de amor que en parte sabe solo a fresa", ["Gesto de amor"], ["en parte"], ["sabe solo"], "sabe solo", 2)
hid("AVE", "Pájaro escondido una vez más", ["Pájaro"], ["escondido"], ["una vez"], "una vez", 1)
hid("VALLE", "Hondonada oculta en la nueva llegada", ["Hondonada"], ["oculta en"], ["nueva llegada"], "nueva llegada", 2)
hid("TECHO", "Este chocolate esconde una cubierta", ["cubierta"], ["esconde"], ["Este chocolate"], "este chocolate", 2,
    "La cobertura de chocolate despista: la cubierta es la del tejado.")
hid("COCO", "Fruto tropical poco cocido, por dentro", ["Fruto tropical"], ["por dentro"], ["poco cocido"], "poco cocido", 1)
hid("PLATA", "El viento sopla tanto que esconde un metal", ["metal"], ["esconde"], ["sopla tanto"], "sopla tanto", 2)
hid("DIA", "Perdí algo, en parte, durante la jornada", ["jornada"], ["en parte"], ["Perdí algo"], "perdí algo", 1)
hid("REY", "Monarca escondido en padre y madre", ["Monarca"], ["escondido en"], ["padre y"], "padre y", 1)
hid("MULA", "Bestia de carga que esconde la fórmula", ["Bestia de carga"], ["que esconde"], ["fórmula"], "fórmula", 1)
hid("RAMA", "Gajo del árbol escondido en el drama", ["Gajo del árbol"], ["escondido en"], ["drama"], "drama", 1)
hid("CAPA", "Manto que se ve en una escapada", ["Manto"], ["que se ve en"], ["escapada"], "escapada", 1)
hid("ORCA", "Cetáceo que asoma en la horca", ["Cetáceo"], ["que asoma en"], ["horca"], "horca", 1)
hid("LATA", "Envase que contiene la plata", ["Envase"], ["que contiene"], ["plata"], "plata", 1)
hid("CANTO", "Melodía dentro de un encanto", ["Melodía"], ["dentro de"], ["encanto"], "encanto", 1)
hid("ROBLE", "Árbol oculto en el problema", ["Árbol"], ["oculto en"], ["problema"], "problema", 1,
    "El árbol no deja ver el problema. O al revés.")
hid("LORO", "Papagayo de color oscuro, por dentro", ["Papagayo"], ["por dentro"], ["color oscuro"], "color oscuro", 2)
hid("CABRA", "Animal de monte en una historia macabra", ["Animal de monte"], ["en"], ["macabra"], "macabra", 1)
hid("LIRA", "Instrumento de Orfeo en algo delirante", ["Instrumento de Orfeo"], ["en"], ["delirante"], "delirante", 2)
hid("CURA", "Sacerdote metido en la locura", ["Sacerdote"], ["metido en"], ["locura"], "locura", 1)
hid("MISA", "Oficio religioso que lleva la camisa", ["Oficio religioso"], ["que lleva"], ["camisa"], "camisa", 1)
hid("DADO", "Cubo de juego que lleva el soldado", ["Cubo de juego"], ["que lleva"], ["soldado"], "soldado", 1)
hid("PUMA", "Felino escondido en la espuma", ["Felino"], ["escondido en"], ["espuma"], "espuma", 1)
hid("MAGO", "Hechicero en el estómago", ["Hechicero"], ["en"], ["estómago"], "estómago", 1,
    "Hay quien siente mariposas en el estómago; aquí hay un hechicero.")
hid("ARPA", "Instrumento de cuerdas en la zarpa", ["Instrumento de cuerdas"], ["en"], ["zarpa"], "zarpa", 1)
hid("BOTE", "Lancha que se esconde en el rebote", ["Lancha"], ["que se esconde en"], ["rebote"], "rebote", 1)
hid("RENO", "Ciervo del norte en un mar sereno", ["Ciervo del norte"], ["en"], ["sereno"], "sereno", 2)
hid("MENTA", "Hierbabuena dentro de la alimentación", ["Hierbabuena"], ["dentro de"], ["alimentación"], "alimentación", 2)
hid("CEBO", "Le dice bonito al pez, pero esconde carnada", ["carnada"], ["esconde"], ["dice bonito"], "dice bonito", 2,
    "El pez escucha piropos; tú tienes que ver la carnada dentro de «dice bonito».")

# ───────────────────────────────────────────── reversos
rev("ANIMAL", "Una lámina vuelta del revés muestra una bestia", ["bestia"], ["vuelta del revés"], ["lámina"], "lamina", 2)
rev("LIDER", "Jefe que da la vuelta al redil", ["Jefe"], ["da la vuelta al"], ["redil"], "redil", 2,
    "Un buen pastor rodea el redil; un buen jefe, también.")
rev("SOJA", "Devolvió los ajos y se llevó una legumbre", ["legumbre"], ["Devolvió"], ["ajos"], "ajos", 2)
rev("ORGANO", "Asno salvaje retrocede ante el instrumento de la iglesia", ["instrumento de la iglesia"], ["retrocede"], ["Asno salvaje"], "onagro", 3,
    "El onagro es un asno salvaje de Asia: palabra rara, pero el órgano tira de ella.",
    x="«Instrumento de la iglesia» es la definición. El asno salvaje es el ONAGRO; al revés («retrocede»), ÓRGANO.")
rev("ARROZ", "Grano que la zorra trae de vuelta", ["Grano"], ["trae de vuelta"], ["zorra"], "zorra", 1)
rev("RAZA", "Casta que surge del azar al revés", ["Casta"], ["al revés"], ["azar"], "azar", 1)
rev("SODIO", "Elemento químico que regresa a los oídos", ["Elemento químico"], ["regresa"], ["oídos"], "oidos", 2)
rev("SOSO", "Sin gracia, los osos dan media vuelta", ["Sin gracia"], ["dan media vuelta"], ["osos"], "osos", 1)
rev("AVAL", "La lava regresa como garantía", ["garantía"], ["regresa"], ["lava"], "lava", 2)
rev("ATRAPA", "Aparta, de regreso, y caza", ["caza"], ["de regreso"], ["Aparta"], "aparta", 2)
rev("SANAR", "Curar a unas ranas que retroceden", ["Curar"], ["que retroceden"], ["ranas"], "ranas", 1)
rev("RARO", "Orar al revés es extraño", ["extraño"], ["al revés"], ["Orar"], "orar", 1)
rev("LIGA", "El ágil retrocede en el campeonato", ["campeonato"], ["retrocede"], ["ágil"], "agil", 2)
rev("SERIA", "Grave, como los aires que regresan", ["Grave"], ["que regresan"], ["aires"], "aires", 2)
rev("SACO", "Bolsa grande de unos gansos que vuelven", ["Bolsa grande"], ["que vuelven"], ["gansos"], "ocas", 3,
    x="«Bolsa grande» es la definición. Los gansos son OCAS; vueltas del revés dan SACO.")
rev("IRAS", "Cóleras de un sari puesto del revés", ["Cóleras"], ["puesto del revés"], ["sari"], "sari", 2)
rev("SUPO", "Se enteró del opus al revés", ["Se enteró"], ["al revés"], ["opus"], "opus", 2)
rev("SET", "Parcial de tenis con tés de vuelta", ["Parcial de tenis"], ["de vuelta"], ["tés"], "tes", 2)
rev("SAETA", "Flecha de unas descreídas que vuelven", ["Flecha"], ["que vuelven"], ["descreídas"], "ateas", 3,
    x="«Flecha» es la definición. Unas descreídas son ATEAS; vueltas del revés dan SAETA.")
rev("SARTA", "Atrás, de vuelta, queda una ristra", ["ristra"], ["de vuelta"], ["Atrás"], "atras", 2)

# ───────────────────────────────────────────── sustracciones
sus("HORA", "Ahora, sin empezar, dura sesenta minutos", ["sesenta minutos"], ["sin empezar"], ["Ahora"], "ahora", "first", 1)
sus("CERCA", "Acerca, sin la primera, a poca distancia", ["a poca distancia"], ["sin la primera"], ["Acerca"], "acerca", "first", 1)
sus("GENTE", "Agente que pierde la cabeza entre la multitud", ["multitud"], ["pierde la cabeza"], ["Agente"], "agente", "first", 1)
sus("AÑO", "Doce meses en un baño descabezado", ["Doce meses"], ["descabezado"], ["baño"], "baño", "first", 1)
sus("ALTA", "Elevada, como una falta sin cabeza", ["Elevada"], ["sin cabeza"], ["falta"], "falta", "first", 1)
sus("ARTE", "Habilidad del planeta rojo, decapitado", ["Habilidad"], ["decapitado"], ["planeta rojo"], "marte", "first", 2,
    x="«Habilidad» es la definición. El planeta rojo es MARTE; decapitado (sin la M), ARTE.")
sus("ANDA", "La banda, sin principio, camina", ["camina"], ["sin principio"], ["banda"], "banda", "first", 1)
sus("OJO", "Órgano visual de un rojo decapitado", ["Órgano visual"], ["decapitado"], ["rojo"], "rojo", "first", 1)
sus("IRA", "La gira, sin cabeza, acaba en furia", ["furia"], ["sin cabeza"], ["gira"], "gira", "first", 1)
sus("ESPACIO", "Despacio, sin empezar, por el cosmos", ["cosmos"], ["sin empezar"], ["Despacio"], "despacio", "first", 2)
sus("ROBAR", "Probar, decapitado, para hurtar", ["hurtar"], ["decapitado"], ["Probar"], "probar", "first", 1)
sus("ESTE", "Oeste sin cabeza señala el oriente", ["oriente"], ["sin cabeza"], ["Oeste"], "oeste", "first", 1,
    "Le cortas la cabeza al oeste y apunta justo al lado contrario.")
sus("ENTRO", "Accedo al centro sin cabeza", ["Accedo"], ["sin cabeza"], ["centro"], "centro", "first", 1)
sus("OLOR", "Aroma de un color sin inicio", ["Aroma"], ["sin inicio"], ["color"], "color", "first", 1)
sus("AREA", "Zona de la tarea descabezada", ["Zona"], ["descabezada"], ["tarea"], "tarea", "first", 1)
sus("LECCION", "Elección, sin la primera, en clase", ["clase"], ["sin la primera"], ["Elección"], "eleccion", "first", 2)
sus("LEGAL", "Ilegal sin la primera: está permitido", ["permitido"], ["sin la primera"], ["Ilegal"], "ilegal", "first", 1,
    "Basta una letra para pasar de un lado de la ley al otro.")
sus("PRECIO", "Aprecio sin inicio lo que cuesta", ["lo que cuesta"], ["sin inicio"], ["Aprecio"], "aprecio", "first", 1)
sus("POCA", "Época sin principio, escasa", ["escasa"], ["sin principio"], ["Época"], "época", "first", 2)
sus("SALTO", "Asalto descabezado en un brinco", ["brinco"], ["descabezado"], ["Asalto"], "asalto", "first", 1)
sus("ERROR", "Terror sin cabeza: una equivocación", ["equivocación"], ["sin cabeza"], ["Terror"], "terror", "first", 1)
sus("PAGAR", "Apagar, sin la primera, es abonar", ["abonar"], ["sin la primera"], ["Apagar"], "apagar", "first", 1)
sus("RUTA", "Fruta descabezada que marca el camino", ["camino"], ["descabezada"], ["Fruta"], "fruta", "first", 1)
sus("ASCO", "Un casco sin cabeza da repugnancia", ["repugnancia"], ["sin cabeza"], ["casco"], "casco", "first", 1)
sus("AZAR", "Cazar, sin empezar, es cuestión de suerte", ["suerte"], ["sin empezar"], ["Cazar"], "cazar", "first", 1)
sus("MES", "Mesa sin cola: treinta días", ["treinta días"], ["sin cola"], ["Mesa"], "mesa", "last", 1)
sus("LOCA", "Local sin cola, chiflada", ["chiflada"], ["sin cola"], ["Local"], "local", "last", 1)
sus("META", "Metal sin final: el objetivo", ["objetivo"], ["sin final"], ["Metal"], "metal", "last", 1)
sus("IDEA", "Ideal sin cola, una ocurrencia", ["ocurrencia"], ["sin cola"], ["Ideal"], "ideal", "last", 1)
sus("PLAN", "Plano recortado: un proyecto", ["proyecto"], ["recortado"], ["Plano"], "plano", "last", 1)
sus("ROBO", "Robot sin cola: un hurto", ["hurto"], ["sin cola"], ["Robot"], "robot", "last", 1)
sus("CARA", "¡Caray! Sin final queda el rostro", ["rostro"], ["Sin final"], ["Caray"], "caray", "last", 1)
sus("MUSICA", "Musical sin cola: melodía", ["melodía"], ["sin cola"], ["Musical"], "musical", "last", 1)
sus("HISTORIA", "Historial sin la última: el pasado", ["pasado"], ["sin la última"], ["Historial"], "historial", "last", 2)

# ───────────────────────────────────────────── homófonos
hom("OLA", "Onda del mar que suena a saludo", ["Onda del mar"], ["suena a"], ["saludo"], "hola", 1,
    x="«Onda del mar» es la definición. El saludo es HOLA, y OLA suena igual: la hache no suena.")
hom("VAYA", "Exclamación de sorpresa que suena a cerca", ["Exclamación de sorpresa"], ["suena a"], ["cerca"], "valla", 3,
    "La trampa está en «cerca»: no es un adverbio, es un sustantivo.",
    x="«Exclamación de sorpresa» es la definición. «Cerca» no es «al lado»: es una VALLA, y VAYA suena igual.")
hom("CALLO", "Dureza del pie que suena a «se desplomó»", ["Dureza del pie"], ["suena a"], ["se desplomó"], "cayó", 2)
hom("VESTIA", "Llevaba puesto, suena a fiera", ["Llevaba puesto"], ["suena a"], ["fiera"], "bestia", 2)
hom("ARIA", "Pieza de ópera que se oye como «realizaría»", ["Pieza de ópera"], ["se oye como"], ["realizaría"], "haría", 3)
hom("HAYA", "Árbol que suena a «encuentra»", ["Árbol"], ["suena a"], ["encuentra"], "halla", 2)
hom("ECHA", "Lanza, como suena «fabricada»", ["Lanza"], ["como suena"], ["fabricada"], "hecha", 2)
hom("HOYO", "Agujero que suena a «escuchó»", ["Agujero"], ["suena a"], ["escuchó"], "oyó", 1)
hom("ALA", "Extremidad de ave que suena a «¡vamos!»", ["Extremidad de ave"], ["suena a"], ["vamos"], "hala", 2,
    x="«Extremidad de ave» es la definición. «¡Vamos!» es ¡HALA!, y ALA suena igual.")
hom("SERVIA", "Atendía en la mesa: suena a país balcánico", ["Atendía en la mesa"], ["suena a"], ["país balcánico"], "serbia", 2)
hom("HIERRO", "Metal que suena a equivocación", ["Metal"], ["suena a"], ["equivocación"], "yerro", 3,
    "YERRO es un error; HIERRO, un metal. Al oído, idénticos.")
hom("HOJEAR", "Pasar las páginas suena a echar un vistazo", ["Pasar las páginas"], ["suena a"], ["echar un vistazo"], "ojear", 3)
hom("RALLAR", "Desmenuzar el queso se oye como hacer líneas", ["Desmenuzar el queso"], ["se oye como"], ["hacer líneas"], "rayar", 2)
hom("BASTA", "¡Ya está bien!, suena a extensa", ["Ya está bien"], ["suena a"], ["extensa"], "vasta", 2)
hom("BACILO", "Microbio que suena a «dudo»", ["Microbio"], ["suena a"], ["dudo"], "vacilo", 2)

# ───────────────────────────────────────────── dobles definiciones
dbl("MUÑECA", "Juguete que une la mano y el brazo", ["Juguete", "une la mano y el brazo"], 1)
dbl("BANDA", "Faja del uniforme que toca rock", ["Faja del uniforme", "toca rock"], 2)
dbl("CRUCERO", "Viaje en barco y cruce de la iglesia", ["Viaje en barco", "cruce de la iglesia"], 3)
dbl("PILA", "Batería para bautizar", ["Batería", "para bautizar"], 2)
dbl("MUELLE", "Resorte en el puerto", ["Resorte", "puerto"], 2)
dbl("CANAL", "Cadena de televisión por la que pasan barcos", ["Cadena de televisión", "pasan barcos"], 2)
dbl("CARRERA", "Estudios universitarios a toda velocidad", ["Estudios universitarios", "a toda velocidad"], 2)
dbl("HOJA", "Página que cae en otoño", ["Página", "cae en otoño"], 1)
dbl("NOTA", "Calificación de do, re o mi", ["Calificación", "do, re o mi"], 1)
dbl("ESCALA", "Parada del avión en la partitura", ["Parada del avión", "en la partitura"], 2)
dbl("RED", "Trampa del pescador conectada a internet", ["Trampa del pescador", "conectada a internet"], 1)
dbl("LLAMA", "Fuego andino", ["Fuego", "andino"], 2, "Una arde; la otra escupe. Las dos, en los Andes, o casi.")
dbl("BATERIA", "Instrumento de percusión que carga el móvil", ["Instrumento de percusión", "carga el móvil"], 2)
dbl("CORRIENTE", "Común y eléctrica", ["Común", "eléctrica"], 2)
dbl("CINTA", "Lazo de película", ["Lazo", "película"], 2)
dbl("GRANO", "Semilla en la cara", ["Semilla", "en la cara"], 1)
dbl("FRESA", "Fruta que usa el dentista", ["Fruta", "usa el dentista"], 2, "La fresa del dentista no sabe a fresa. Por desgracia.")
dbl("CUBO", "Balde de tres dimensiones", ["Balde", "tres dimensiones"], 2)
dbl("ALIANZA", "Anillo de pacto", ["Anillo", "pacto"], 2)
dbl("MONO", "Simio de mecánico", ["Simio", "de mecánico"], 2, "El mono de trabajo: ese traje entero de taller.")
dbl("TIRANTE", "Tenso, sujeta el pantalón", ["Tenso", "sujeta el pantalón"], 2)
dbl("CAÑA", "Cerveza de pescar", ["Cerveza", "de pescar"], 2)
dbl("PEGA", "Golpea con pegamento", ["Golpea", "con pegamento"], 2)
dbl("BOTIN", "Calzado del ladrón", ["Calzado", "del ladrón"], 2, "El botín del ladrón y el que se calza: misma palabra, distinto pie.")
dbl("RECETA", "Instrucciones del médico y del cocinero", ["Instrucciones del médico", "del cocinero"], 1)
dbl("MANGO", "Fruta para agarrar el cuchillo", ["Fruta", "agarrar el cuchillo"], 1)
dbl("PIÑA", "Fruta del pino", ["Fruta", "del pino"], 1)
dbl("PRIMA", "Pariente con gratificación", ["Pariente", "gratificación"], 2)
dbl("CUELLO", "Parte del cuerpo de la camisa", ["Parte del cuerpo", "de la camisa"], 1)
dbl("PUENTE", "Día festivo que cruza el río", ["Día festivo", "cruza el río"], 2)

# ───────────────────────────────────────────── charadas
cha("CARACOL", "Rostro y hortaliza forman un molusco", ["molusco"], ["y"], ["Rostro", "hortaliza"], ["cara", "col"], 2)
cha("GIRASOL", "Flor que da vueltas al astro rey", ["Flor"], [], ["da vueltas", "astro rey"], ["gira", "sol"], 1,
    "Superficie y solución coinciden: el girasol sigue al sol.")
cha("CALAMAR", "Pequeña bahía junto al océano para un cefalópodo", ["cefalópodo"], ["junto al"], ["Pequeña bahía", "océano"], ["cala", "mar"], 2)
cha("PATADA", "Extremidad animal que da un golpe con el pie", ["golpe con el pie"], [], ["Extremidad animal", "da"], ["pata", "da"], 2)
cha("PEREZA", "Vagancia de la pe que ora", ["Vagancia"], [], ["la pe", "ora"], ["pe", "reza"], 2)
cha("MARTES", "Día de océano e infusiones", ["Día"], ["e"], ["océano", "infusiones"], ["mar", "tes"], 2)
cha("PIEDAD", "Extremidad y entregad con compasión", ["compasión"], ["y"], ["Extremidad", "entregad"], ["pie", "dad"], 2)
cha("ROSARIO", "Rezo de flor y corriente", ["Rezo"], ["y"], ["flor", "corriente"], ["rosa", "rio"], 1)
cha("PAPAYA", "El pontífice, ahora, come fruta tropical", ["fruta tropical"], [], ["pontífice", "ahora"], ["papa", "ya"], 2,
    "Imagina al Papa con una papaya. Ya está.")
cha("MILAGRO", "Un millar y un campo hacen un prodigio", ["prodigio"], ["y"], ["millar", "campo"], ["mil", "agro"], 2)
cha("ESPOSA", "Es y posa la mujer casada", ["mujer casada"], ["y"], ["Es", "posa"], ["es", "posa"], 1)
cha("CANDADO", "Cierre de chucho y cubo de juego", ["Cierre"], ["y"], ["chucho", "cubo de juego"], ["can", "dado"], 1)
cha("CANTINA", "Bar del perro con bañera", ["Bar"], ["con"], ["perro", "bañera"], ["can", "tina"], 2)
cha("COLMENA", "Casa de abejas: verdura y mineral", ["Casa de abejas"], ["y"], ["verdura", "mineral"], ["col", "mena"], 3,
    "La MENA es el mineral tal como sale de la mina.")
cha("PALADAR", "Sentido del gusto de una herramienta al entregar", ["Sentido del gusto"], [], ["herramienta", "entregar"], ["pala", "dar"], 2)
cha("MANADA", "Rebaño que brota y entrega", ["Rebaño"], ["y"], ["brota", "entrega"], ["mana", "da"], 2)
cha("COLADA", "Fila que entrega ropa lavada", ["ropa lavada"], [], ["Fila", "entrega"], ["cola", "da"], 2)
cha("PECADO", "Mancha de la piel con nota: es una falta", ["falta"], ["con"], ["Mancha de la piel", "nota"], ["peca", "do"], 2,
    "Una peca y un do: el pecado más inocente.")
cha("SOLEDAD", "Aislamiento de un astro con años", ["Aislamiento"], ["con"], ["astro", "años"], ["sol", "edad"], 2)
cha("VAPOR", "Gas que camina a favor", ["Gas"], [], ["camina", "a favor"], ["va", "por"], 1)
cha("HORARIO", "Sesenta minutos y una corriente: el calendario de clases", ["calendario de clases"], ["y"], ["Sesenta minutos", "corriente"], ["hora", "rio"], 2)
cha("RECREO", "Nota y pienso en el descanso escolar", ["descanso escolar"], ["y"], ["Nota", "pienso"], ["re", "creo"], 2)
cha("MIRADA", "Observa y entrega un vistazo", ["vistazo"], ["y"], ["Observa", "entrega"], ["mira", "da"], 1)
cha("COMEDIA", "Almuerza una jornada: es una obra cómica", ["obra cómica"], [], ["Almuerza", "jornada"], ["come", "dia"], 2)
cha("RETRATO", "Nota y acuerdo en una pintura de alguien", ["pintura de alguien"], ["y"], ["Nota", "acuerdo"], ["re", "trato"], 2)
cha("SALIDA", "Cloruro de sodio y marcha hacia la puerta de escape", ["puerta de escape"], ["y"], ["Cloruro de sodio", "marcha"], ["sal", "ida"], 2)
cha("ESTELA", "El rastro del barco es tejido", ["El rastro del barco"], [], ["es", "tejido"], ["es", "tela"], 2)
cha("MARGEN", "Borde del océano con herencia genética", ["Borde"], ["con"], ["océano", "herencia genética"], ["mar", "gen"], 2)
cha("CONSUELO", "Con piso, un alivio", ["alivio"], [], ["Con", "piso"], ["con", "suelo"], 1)
cha("SANDIA", "Un santo cada jornada: fruta de verano", ["fruta de verano"], [], ["santo", "jornada"], ["san", "dia"], 1)
cha("POSADA", "Modela y entrega un mesón", ["mesón"], ["y"], ["Modela", "entrega"], ["posa", "da"], 2)
cha("PELADO", "Monda y nota para el calvo", ["calvo"], ["y"], ["Monda", "nota"], ["pela", "do"], 2)
cha("ROSADO", "Vino de flor con nota", ["Vino"], ["con"], ["flor", "nota"], ["rosa", "do"], 1)
cha("VERDAD", "Mirar y entregad la certeza", ["certeza"], ["y"], ["Mirar", "entregad"], ["ver", "dad"], 1)
cha("SALDO", "Condimento con nota, lo que queda en la cuenta", ["lo que queda en la cuenta"], ["con"], ["Condimento", "nota"], ["sal", "do"], 1)
cha("CAÑADA", "Junco que entrega un paso entre montes", ["paso entre montes"], [], ["Junco", "entrega"], ["caña", "da"], 3)

# ───────────────────────────────────────────── símbolos
cha("CALDO", "Calcio, cincuenta y nota en la sopa", ["sopa"], ["y"], ["Calcio", "cincuenta", "nota"], ["ca", "l", "do"], 2, t="simbolos")
cha("CORREO", "Mensaje que va deprisa con oxígeno", ["Mensaje"], ["con"], ["va deprisa", "oxígeno"], ["corre", "o"], 2, t="simbolos")
cha("HELECHO", "Helio y cama para una planta sin flor", ["planta sin flor"], ["y"], ["Helio", "cama"], ["he", "lecho"], 3, t="simbolos")
cha("HELADO", "Helio a un costado del postre frío", ["postre frío"], [], ["Helio", "costado"], ["he", "lado"], 2, t="simbolos")
cha("MARCO", "Moldura de océano con cobalto", ["Moldura"], ["con"], ["océano", "cobalto"], ["mar", "co"], 2, t="simbolos")
cha("PERAL", "Fruta y cincuenta romanos dan un árbol", ["árbol"], ["y"], ["Fruta", "cincuenta romanos"], ["pera", "l"], 2, t="simbolos")
cha("VERSO", "Mirar al suroeste en la línea del poema", ["línea del poema"], [], ["Mirar", "suroeste"], ["ver", "so"], 2, t="simbolos")
cha("SEDAL", "Tejido fino y cincuenta para el hilo de pescar", ["hilo de pescar"], ["y"], ["Tejido fino", "cincuenta"], ["seda", "l"], 2, t="simbolos")
cha("LIRIO", "Litio y corriente para una flor", ["flor"], ["y"], ["Litio", "corriente"], ["li", "rio"], 2, t="simbolos")
cha("SEMANA", "Selenio que brota durante siete días", ["siete días"], [], ["Selenio", "brota"], ["se", "mana"], 3, t="simbolos")

# ───────────────────────────────────────────── contenedores
con("CARRO", "Carreta costosa que guarda una erre", ["Carreta"], ["que guarda"], ["costosa", "erre"], "caro", "r", 2, 1)
con("PERLA", "Joya del mar que monda con una erre dentro", ["Joya del mar"], ["dentro"], ["monda", "erre"], "pela", "r", 2, 2)
con("TRAPO", "Cubro con una erre dentro el paño", ["paño"], ["dentro"], ["Cubro", "erre"], "tapo", "r", 1, 2)
con("GRASA", "Venda que guarda una erre de sebo", ["sebo"], ["que guarda"], ["Venda", "erre"], "gasa", "r", 1, 2)
con("BLANCO", "Color de la nieve en un asiento que acoge a la ele", ["Color de la nieve"], ["que acoge a"], ["asiento", "ele"], "banco", "l", 1, 1)
con("CEBRA", "Cera que alberga una be para un animal rayado", ["animal rayado"], ["que alberga"], ["Cera", "be"], "cera", "b", 2, 2)
con("CUERVO", "Pájaro negro de piel curtida que acoge a la uve", ["Pájaro negro"], ["que acoge a"], ["piel curtida", "uve"], "cuero", "v", 4, 2)
con("MUNDO", "Planeta callado que abraza a la ene", ["Planeta"], ["que abraza a"], ["callado", "ene"], "mudo", "n", 2, 2,
    "Un mudo que abraza: el mundo entero.")
con("LLANTO", "Lágrimas en un plano que encierra la te", ["Lágrimas"], ["que encierra"], ["plano", "te"], "llano", "t", 4, 2)
con("SANTO", "Beato saludable con té dentro", ["Beato"], ["dentro"], ["saludable", "té"], "sano", "t", 3, 1,
    "«Té» aquí es la letra T, no la infusión. Aunque un beato sano bien podría tomarse un té.")
con("TEMPLO", "Ritmo que alberga la ele en una iglesia", ["iglesia"], ["que alberga"], ["Ritmo", "ele"], "tempo", "l", 4, 2)
con("TROPA", "Choca con una erre dentro del ejército", ["ejército"], ["dentro"], ["Choca", "erre"], "topa", "r", 1, 2)
con("CAMPO", "Terreno de un jefe mafioso que esconde una eme", ["Terreno"], ["que esconde"], ["jefe mafioso", "eme"], "capo", "m", 2, 2)
con("HUERTO", "Vacío, con te dentro, donde se cultiva", ["donde se cultiva"], ["dentro"], ["Vacío", "te"], "huero", "t", 4, 3,
    "«Huero» es vacío: el huevo que no da pollito.")
con("PLOMO", "Tirador que acoge a la ele, metal pesado", ["metal pesado"], ["que acoge a"], ["Tirador", "ele"], "pomo", "l", 1, 2)
con("CALVO", "Sin pelo, hago un hoyo con la ele dentro", ["Sin pelo"], ["dentro"], ["hago un hoyo", "ele"], "cavo", "l", 2, 2)
con("ARENA", "Granos de playa en una superficie que encierra una ene", ["Granos de playa"], ["que encierra"], ["superficie", "ene"], "area", "n", 3, 2)
con("LISTO", "Inteligente, suave con te dentro", ["Inteligente"], ["dentro"], ["suave", "te"], "liso", "t", 3, 2)
con("PASTO", "Hierba de un paso con té dentro", ["Hierba"], ["dentro"], ["paso", "té"], "paso", "t", 3, 1)
con("SOMBRA", "Silueta oscura en un resto que alberga la eme", ["Silueta oscura"], ["que alberga"], ["resto", "eme"], "sobra", "m", 2, 2)
con("POSTRE", "Poste que encierra una erre para el final de la comida", ["final de la comida"], ["que encierra"], ["Poste", "erre"], "poste", "r", 4, 2)
con("SABLE", "Espada que conoce la ele por dentro", ["Espada"], ["por dentro"], ["conoce", "ele"], "sabe", "l", 3, 2)
con("POLVO", "Helado de palo con uve dentro, ceniza fina", ["ceniza fina"], ["dentro"], ["Helado de palo", "uve"], "polo", "v", 3, 2)
con("ESPINA", "Agente secreta con una ene dentro, púa de rosa", ["púa de rosa"], ["dentro"], ["Agente secreta", "ene"], "espía", "n", 4, 2)
con("MOSCA", "Insecto en un café que guarda una ese", ["Insecto"], ["que guarda"], ["café", "ese"], "moca", "s", 2, 2,
    "Una mosca en el café: la superficie es un desastre; la mecánica, impecable.")
con("CARPA", "Tienda de circo en un manto con erre dentro", ["Tienda de circo"], ["dentro"], ["manto", "erre"], "capa", "r", 2, 2)
con("GRAMO", "Unidad de peso de un ciervo que abraza una erre", ["Unidad de peso"], ["que abraza"], ["ciervo", "erre"], "gamo", "r", 1, 2)
con("CAMINO", "Canoso que alberga una nota en la senda", ["senda"], ["que alberga"], ["Canoso", "nota"], "cano", "mi", 2, 3)
con("MONEDA", "Pieza de cambio de una tendencia que acoge al neón", ["Pieza de cambio"], ["que acoge al"], ["tendencia", "neón"], "moda", "ne", 2, 3)
con("PANTERA", "Felino negro en la cesta del pan con te dentro", ["Felino negro"], ["dentro"], ["cesta del pan", "te"], "panera", "t", 3, 2)

# ───────────────────────────────────────────── selectores
sel("MAPA", "Muestra algunos países amplios, de entrada, el plano", ["plano"], ["de entrada"], ["Muestra algunos países amplios"], ["Muestra", "algunos", "países", "amplios"], 2)
sel("ORO", "Metal que oculta, al principio, ricos orfebres", ["Metal"], ["al principio"], ["oculta", "ricos orfebres"], ["oculta", "ricos", "orfebres"], 1)
sel("SEDA", "Tejido fino: inicialmente, sastres elegantes de Asia", ["Tejido fino"], ["inicialmente"], ["sastres elegantes de Asia"], ["sastres", "elegantes", "de", "Asia"], 2)
sel("PIANO", "Instrumento de teclas: para empezar, pulsa insistentemente a nuestro oído", ["Instrumento de teclas"], ["para empezar"], ["pulsa insistentemente a nuestro oído"], ["pulsa", "insistentemente", "a", "nuestro", "oído"], 2)
sel("FARO", "Fuego alto, rocas oscuras: de entrada, la luz del puerto", ["luz del puerto"], ["de entrada"], ["Fuego alto, rocas oscuras"], ["Fuego", "alto", "rocas", "oscuras"], 2)
sel("AGUA", "Líquido que, al principio, apaga grandes urgencias ardientes", ["Líquido"], ["al principio"], ["apaga grandes urgencias ardientes"], ["apaga", "grandes", "urgencias", "ardientes"], 2)
sel("HUMO", "Hoguera, un montón oscuro: en cabeza, lo que sale de la chimenea", ["lo que sale de la chimenea"], ["en cabeza"], ["Hoguera, un montón oscuro"], ["Hoguera", "un", "montón", "oscuro"], 2)
sel("DUDA", "Incertidumbre que, de entrada, deja un dilema abierto", ["Incertidumbre"], ["de entrada"], ["deja un dilema abierto"], ["deja", "un", "dilema", "abierto"], 2,
    "La superficie y la definición se dan la mano: un dilema abierto es pura duda.")
sel("CIELO", "Para empezar, cubre inmenso el lienzo oscuro: el firmamento", ["firmamento"], ["Para empezar"], ["cubre inmenso el lienzo oscuro"], ["cubre", "inmenso", "el", "lienzo", "oscuro"], 2)
sel("VELA", "Viento en las alturas, al principio, impulsa la lona del barco", ["lona del barco"], ["al principio"], ["Viento en las alturas"], ["Viento", "en", "las", "alturas"], 2)
sel("CENA", "Comida nocturna: inicialmente, comemos en nuestra alcoba", ["Comida nocturna"], ["inicialmente"], ["comemos en nuestra alcoba"], ["comemos", "en", "nuestra", "alcoba"], 2)
sel("TIGRE", "Felino: al principio, temible, inquieto, grande, rayado, elegante", ["Felino"], ["al principio"], ["temible, inquieto, grande, rayado, elegante"], ["temible", "inquieto", "grande", "rayado", "elegante"], 1)
sel("BUHO", "Ave nocturna que, en cabeza, busca un hueco oscuro", ["Ave nocturna"], ["en cabeza"], ["busca un hueco oscuro"], ["busca", "un", "hueco", "oscuro"], 2)
sel("ZORRO", "Astuto que, de entrada, zigzaguea, olfatea, rastrea, roba y oculta", ["Astuto"], ["de entrada"], ["zigzaguea, olfatea, rastrea, roba y oculta"], ["zigzaguea", "olfatea", "rastrea", "roba", "oculta"], 2)
sel("PLAYA", "Orilla del mar: al principio, paseo largo al yate amarrado", ["Orilla del mar"], ["al principio"], ["paseo largo al yate amarrado"], ["paseo", "largo", "al", "yate", "amarrado"], 2)
sel("FLOR", "Rosa, por ejemplo: inicialmente, fragante, linda, olorosa, roja", ["Rosa, por ejemplo"], ["inicialmente"], ["fragante, linda, olorosa, roja"], ["fragante", "linda", "olorosa", "roja"], 1)


# ───────────────────────────────────────────── escaleras (una por semana)
ladder("Del lácteo al número", "Cinco respuestas. Cada una cambia UNA sola letra respecto a la anterior: lo que sepas de una te ayuda con las vecinas.", [
    st("QUESO", "Lácteo escondido aunque sonríe el ratón", "oculta", ["Lácteo"], ["escondido"], ["aunque sonríe"],
       "«Lácteo» es la definición. Escondido en aunQUE SOnríe → QUESO.", {"src": "aunque sonríe"}),
    st("HUESO", "Lo que roe el perro y la semilla del melocotón", "doble", ["Lo que roe el perro", "la semilla del melocotón"], [], [],
       "Dos definiciones: el hueso que roe el perro y el hueso del melocotón.", {}),
    st("HUEVO", "Lo pone la gallina: al principio, hay un embrión vivo ovalado", "selector", ["Lo pone la gallina"], ["al principio"], ["hay un embrión vivo ovalado"],
       "Primeras letras de hay, un, embrión, vivo, ovalado → H-U-E-V-O.", {"words": ["hay", "un", "embrión", "vivo", "ovalado"]}),
    st("NUEVO", "Recién estrenado, el menú evocador lo esconde", "oculta", ["Recién estrenado"], ["lo esconde"], ["menú evocador"],
       "«Recién estrenado» es la definición. Escondido en meNÚ EVOcador → NUEVO.", {"src": "menú evocador"}),
    st("NUEVE", "Número escondido: que continúe vendiendo", "oculta", ["Número"], ["escondido"], ["continúe vendiendo"],
       "«Número» es la definición. Escondido en contiNÚE VEndiendo → NUEVE.", {"src": "continúe vendiendo"}),
])
ladder("De la cima al sabor", "Cinco palabras encadenadas, una letra distinta en cada paso.", [
    st("PUNTA", "Extremo afilado y delantero del equipo", "doble", ["Extremo afilado", "delantero del equipo"], [], [],
       "La punta de un lápiz y el punta, el delantero.", {}),
    st("PUNTO", "Signo final y tanto del partido", "doble", ["Signo final", "tanto del partido"], [], [],
       "El punto que cierra la frase y el punto que se gana en el marcador.", {}),
    st("JUNTO", "Al lado: cabezas de Juan, Úrsula, Nora, Teo y Olga", "selector", ["Al lado"], ["cabezas de"], ["Juan, Úrsula, Nora, Teo y Olga"],
       "Iniciales de Juan, Úrsula, Nora, Teo y Olga → J-U-N-T-O.", {"words": ["Juan", "Úrsula", "Nora", "Teo", "Olga"]}),
    st("JUSTO", "Equitativo y apenas suficiente", "doble", ["Equitativo", "apenas suficiente"], [], [],
       "Justo es lo equitativo y también lo que llega por los pelos.", {}),
    st("GUSTO", "Placer del paladar", "doble", ["Placer", "del paladar"], [], [],
       "El gusto como placer («con gusto») y como sentido del paladar.", {}),
])
ladder("Del órgano a la manera", "Cinco pasos, una letra cada vez. Empieza con hambre.", [
    st("BOCA", "Serpiente que se traga la ce: por ahí se come", "contenedor", ["por ahí se come"], ["se traga"], ["Serpiente", "la ce"],
       "La serpiente es la BOA y se traga la C: BO(C)A.", {"outer": "boa", "inner": "c", "at": 2}),
    st("BODA", "Ceremonia nupcial: al principio, besos, oraciones, dulces, anillos", "selector", ["Ceremonia nupcial"], ["al principio"], ["besos, oraciones, dulces, anillos"],
       "Iniciales de besos, oraciones, dulces, anillos → B-O-D-A.", {"words": ["besos", "oraciones", "dulces", "anillos"]}),
    st("TODA", "Entera, con un dato revuelto", "anagrama", ["Entera"], ["revuelto"], ["dato"],
       "DATO revuelto → TODA.", {"src": "dato"}),
    st("TODO", "La totalidad está en el método", "oculta", ["La totalidad"], ["está en"], ["método"],
       "Dentro de méTODO → TODO.", {"src": "método"}),
    st("MODO", "Manera de un domo derruido", "anagrama", ["Manera"], ["derruido"], ["domo"],
       "DOMO (cúpula) derruido → MODO.", {"src": "domo"}),
])
ladder("Del varón al aseo", "Cinco respuestas, una letra distinta en cada paso. Acaba bajo el agua.", [
    st("MACHO", "Masculino y mulo", "doble", ["Masculino", "mulo"], [], [],
       "Macho es lo masculino y, en el campo, también el mulo.", {}),
    st("MUCHO", "Cuantioso: de entrada, mares, uvas, cielos, hojas, olas", "selector", ["Cuantioso"], ["de entrada"], ["mares, uvas, cielos, hojas, olas"],
       "Iniciales de mares, uvas, cielos, hojas, olas → M-U-C-H-O.", {"words": ["mares", "uvas", "cielos", "hojas", "olas"]}),
    st("MUCHA", "Abundante: cabezas de Marta, Ulises, Carlos, Hugo y Ana", "selector", ["Abundante"], ["cabezas de"], ["Marta, Ulises, Carlos, Hugo y Ana"],
       "Iniciales de Marta, Ulises, Carlos, Hugo y Ana → M-U-C-H-A.", {"words": ["Marta", "Ulises", "Carlos", "Hugo", "Ana"]}),
    st("LUCHA", "Pelea de una chula alborotada", "anagrama", ["Pelea"], ["alborotada"], ["chula"],
       "CHULA alborotada → LUCHA.", {"src": "chula"}),
    st("DUCHA", "Hábil y bajo el chorro de agua", "doble", ["Hábil", "bajo el chorro de agua"], [], [],
       "Ducha es quien es hábil («ducha en la materia») y el chorro de agua del baño.", {}),
])
ladder("Del perjuicio al envase", "Cinco pasos: cada respuesta cambia una sola letra.", [
    st("DAÑO", "Perjuicio de una doña trastornada", "anagrama", ["Perjuicio"], ["trastornada"], ["doña"],
       "DOÑA trastornada → DAÑO.", {"src": "doña"}),
    st("BAÑO", "Aseo y capa de chocolate", "doble", ["Aseo", "capa de chocolate"], [], [],
       "El baño de casa y el baño de chocolate de un bizcocho.", {}),
    st("BAJO", "Instrumento de cuatro cuerdas y de poca altura", "doble", ["Instrumento de cuatro cuerdas", "de poca altura"], [], [],
       "El bajo eléctrico y lo que es bajo.", {}),
    st("BAJA", "Permiso por enfermedad y desciende", "doble", ["Permiso por enfermedad", "desciende"], [], [],
       "Estar de baja y bajar: baja.", {}),
    st("CAJA", "Recipiente que encaja por dentro", "oculta", ["Recipiente"], ["por dentro"], ["encaja"],
       "Dentro de enCAJA → CAJA.", {"src": "encaja"}),
])
ladder("De la colmena al asunto", "Cinco respuestas encadenadas. Pasa por el tejado y termina en conversación.", [
    st("CERA", "Material de la vela: caer de mala manera", "anagrama", ["Material de la vela"], ["de mala manera"], ["caer"],
       "CAER de mala manera → CERA.", {"src": "caer"}),
    st("CEJA", "Pelo sobre el ojo en el dulce jarabe", "oculta", ["Pelo sobre el ojo"], ["en"], ["dulce jarabe"],
       "Escondida en dulCE JArabe → CEJA.", {"src": "dulce jarabe"}),
    st("TEJA", "Pieza del tejado que se esconde en los que protejan", "oculta", ["Pieza del tejado"], ["que se esconde en"], ["protejan"],
       "Dentro de proTEJAn → TEJA.", {"src": "protejan"}),
    st("TELA", "Tejido que late a lo loco", "anagrama", ["Tejido"], ["a lo loco"], ["late"],
       "LATE a lo loco → TELA.", {"src": "late"}),
    st("TEMA", "Asunto con una meta desordenada", "anagrama", ["Asunto"], ["desordenada"], ["meta"],
       "META desordenada → TEMA.", {"src": "meta"}),
])

# ───────────────────────────────────────────── metas (una por semana)
meta("Para leer", "Resuelve las cinco pistas. Sus iniciales, en orden, forman la respuesta final.",
     "Tomo para leer", "LIBRO", [
    st("LIMO", "Barro de un limón sin cola", "sustraccion", ["Barro"], ["sin cola"], ["limón"],
       "LIMÓN sin la última letra → LIMO, el barro fino.", {"src": "limón", "cut": "last"}),
    st("IRIS", "Arcoíris y parte del ojo", "doble", ["Arcoíris", "parte del ojo"], [], [],
       "Iris es el arcoíris (la mensajera de los dioses) y la parte coloreada del ojo.", {}),
    st("BOLSO", "Cartera de unos lobos alborotados", "anagrama", ["Cartera"], ["alborotados"], ["lobos"],
       "LOBOS alborotados → BOLSO.", {"src": "lobos"}),
    st("RIZO", "Bucle que mete una zeta en la corriente", "contenedor", ["Bucle"], ["que mete"], ["zeta", "corriente"],
       "La corriente es el RÍO y dentro va la Z: RI(Z)O.", {"outer": "rio", "inner": "z", "at": 2}),
    st("OLLA", "Cazuela dentro de la cebolla", "oculta", ["Cazuela"], ["dentro de"], ["cebolla"],
       "Escondida en cebOLLA → OLLA.", {"src": "cebolla"}),
])
meta("Sala de exposiciones", "Cinco pistas, cinco iniciales: juntas dicen dónde se cuelgan los cuadros.",
     "Lugar de exposiciones", "MUSEO", [
    st("MITO", "Leyenda que duerme en el dormitorio", "oculta", ["Leyenda"], ["en"], ["dormitorio"],
       "Escondida en dorMITOrio → MITO.", {"src": "dormitorio"}),
    st("UÑA", "Lo que se pinta en la pezuña", "oculta", ["Lo que se pinta"], ["en"], ["pezuña"],
       "Dentro de pezUÑA → UÑA.", {"src": "pezuña"}),
    st("SUDOR", "Transpiración de unos duros revueltos", "anagrama", ["Transpiración"], ["revueltos"], ["duros"],
       "DUROS revueltos → SUDOR.", {"src": "duros"}),
    st("ETAPA", "Fase de letra griega con padre", "charada", ["Fase"], ["con"], ["letra griega", "padre"],
       "Letra griega = ETA; padre, en familia, PA. ETA + PA = ETAPA.", {"parts": ["eta", "pa"]}),
    st("OCA", "Ganso de oxígeno y calcio", "simbolos", ["Ganso"], ["y"], ["oxígeno", "calcio"],
       "Oxígeno = O; calcio = Ca. O + CA = OCA.", {"parts": ["o", "ca"]}),
])
meta("Del campo al horno", "Resuelve las cinco y lee sus iniciales: sale el cereal del pan.",
     "Cereal del pan", "TRIGO", [
    st("TUNA", "Fruta del nopal y grupo de estudiantes músicos", "doble", ["Fruta del nopal", "grupo de estudiantes músicos"], [], [],
       "La tuna es el fruto del nopal y también la estudiantina que canta bajo los balcones.", {}),
    st("REJA", "Barrotes escondidos en la oreja", "oculta", ["Barrotes"], ["escondidos en"], ["oreja"],
       "Dentro de oREJA → REJA.", {"src": "oreja"}),
    st("IMAN", "Atrae los clavos un maní tostado", "anagrama", ["Atrae los clavos"], ["tostado"], ["maní"],
       "MANÍ tostado → IMÁN.", {"src": "maní"}),
    st("GASA", "Vapor con la primera vocal da una venda", "charada", ["venda"], ["con"], ["Vapor", "la primera vocal"],
       "Vapor = GAS; la primera vocal, A. GAS + A = GASA.", {"parts": ["gas", "a"]}),
    st("ODA", "Poema dentro de un codazo", "oculta", ["Poema"], ["dentro de"], ["codazo"],
       "Dentro de cODAzo → ODA.", {"src": "codazo"}),
])
meta("Copos", "Cinco respuestas: sus iniciales cubren el paisaje de blanco.",
     "Cae en invierno", "NIEVE", [
    st("NATA", "Crema escondida en la sonata", "oculta", ["Crema"], ["escondida en"], ["sonata"],
       "Dentro de soNATA → NATA.", {"src": "sonata"}),
    st("IDOLO", "Estrella admirada: yodo y engaño", "simbolos", ["Estrella admirada"], ["y"], ["yodo", "engaño"],
       "Yodo = I; engaño = DOLO. I + DOLO = ÍDOLO.", {"parts": ["i", "dolo"]}),
    st("ENANO", "Pequeñito y bien anotado, por dentro", "oculta", ["Pequeñito"], ["por dentro"], ["bien anotado"],
       "Dentro de biEN ANOtado → ENANO.", {"src": "bien anotado"}),
    st("VENADO", "Ciervo con un vaso sanguíneo y nota", "charada", ["Ciervo"], ["y"], ["vaso sanguíneo", "nota"],
       "Vaso sanguíneo = VENA; nota = DO. VENA + DO = VENADO.", {"parts": ["vena", "do"]}),
    st("ESCAMA", "Placa del pez: es lecho", "charada", ["Placa del pez"], [], ["es", "lecho"],
       "ES + CAMA (lecho) = ESCAMA.", {"parts": ["es", "cama"]}),
])
meta("A bailar", "Cinco pistas y sus iniciales: un ritmo caribeño que también acompaña los nachos.",
     "Ritmo caribeño que se moja con nachos", "SALSA", [
    st("SEÑAL", "Indicio de leñas apiladas a lo loco", "anagrama", ["Indicio"], ["a lo loco"], ["leñas"],
       "LEÑAS a lo loco → SEÑAL.", {"src": "leñas"}),
    st("ARCA", "Cofre escondido en el jerarca", "oculta", ["Cofre"], ["escondido en"], ["jerarca"],
       "Dentro de jerARCA → ARCA.", {"src": "jerarca"}),
    st("LOSA", "Lápida de una mujer sola, rota", "anagrama", ["Lápida"], ["rota"], ["sola"],
       "SOLA rota → LOSA.", {"src": "sola"}),
    st("SALON", "Sala grande hecha con lonas revueltas", "anagrama", ["Sala grande"], ["revueltas"], ["lonas"],
       "LONAS revueltas → SALÓN.", {"src": "lonas"}),
    st("AJO", "Bulbo que se encuentra en el trabajo", "oculta", ["Bulbo"], ["que se encuentra en"], ["trabajo"],
       "Dentro de trabAJO → AJO.", {"src": "trabajo"}),
])
meta("La estación del sol", "Seis pistas esta vez: sus iniciales forman la estación más calurosa.",
     "Estación del calor", "VERANO", [
    st("VIOLA", "Instrumento de cuerda y flor", "doble", ["Instrumento de cuerda", "flor"], [], [],
       "La viola, hermana mayor del violín, y la viola, la flor (pariente del pensamiento).", {}),
    st("EDEN", "Paraíso que pueden esconder", "oculta", ["Paraíso"], ["esconder"], ["pueden"],
       "Dentro de puEDEN → EDÉN.", {"src": "pueden"}),
    st("RUBI", "Piedra roja en un querubín", "oculta", ["Piedra roja"], ["en"], ["querubín"],
       "Dentro de queRUBÍn → RUBÍ.", {"src": "querubín"}),
    st("ASPA", "Brazo del molino que pasa revuelto", "anagrama", ["Brazo del molino"], ["revuelto"], ["pasa"],
       "PASA revuelto → ASPA.", {"src": "pasa"}),
    st("NUDO", "Lazo apretado en un menudo lío", "oculta", ["Lazo apretado"], ["en"], ["menudo"],
       "Dentro de meNUDO → NUDO.", {"src": "menudo"}),
    st("OCASO", "Puesta de sol: ganso y suroeste", "simbolos", ["Puesta de sol"], ["y"], ["ganso", "suroeste"],
       "Ganso = OCA; suroeste = SO. OCA + SO = OCASO.", {"parts": ["oca", "so"]}),
])
