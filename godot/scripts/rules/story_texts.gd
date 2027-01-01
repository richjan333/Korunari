class_name StoryTexts
## Texty příběhu: delší obrazy (scene) a dialogy.

const NUMBERS := "12, 7, 31, 4"
const PACT_ASK := "„Balík dorazil, díky. Takhle to dlouho nevydržíme každý sám. Čím si budeme pomáhat?“"
const MISS := {
	"hlaska": "Z hlásky se ozve jen vítr v drátech. Bez proudu nemá kdo vysílat.",
	"sklad": "Směrem ke skladu není slyšet vůbec nic. Ani šum.",
	"vysilac": "Vysílač jen pobrukuje sám pro sebe. Hlas zeslábl."}
const DOOR_MISS := {
	"office": "V kanceláři jsou jen vybledlé kalendáře a popraskané lahvičky.",
	"loft": "Na ochozu je dusno a prázdno. Krabice se teplem rozpadly."}
const CLUES: Array[String] = ["Hlas jde z východu, za potokem.", "Shora zní čistěji. Jde z kopce.", "V pozadí hučí stroj. Má vlastní proud."]

const SCENES := {
	"svetlo": ["Na východě třikrát bliklo světlo.", "Ráno ležel pod žebříkem vzkaz:\n\n„Viděli jsme vás. Je nás pět. — L.“", "Začalo to úkrytem ve větvích.\nTeď na vaše světlo někdo spoléhá.", "KORUNÁŘI\n\nSvětlo pro ostatní\n\nDěkujeme za hru. Osada žije dál."],
	"pristav": ["Šest lidí. Světla mezi větvemi.\nTři rána, kdy nikdo nevstával hladový.", "Lesem se nese, že nad zemí stojí místo, kde se dá zůstat.", "KORUNÁŘI\n\nPřístav v korunách"],
	"libor": ["Mezi stromy teď po večerech svítí dvě světla.", "Libor se pokaždé ptá na dítě z autobusu.\nNěkde v lese ještě je.", "A v rádiu se občas ozve třetí hlas, který neodpovídá."],
	"libor_kaja": ["Mezi stromy teď po večerech svítí dvě světla.", "Kája Liborovi odpustila, ale jen napůl.\nAž uvidí, že opravdu přijede.", "A v rádiu se občas ozve třetí hlas, který neodpovídá."],
	"cisla": ["„12, 7, 31, 4.“\n\nPořád dokola, klidně, jako když někdo předčítá.", "Na kmeni za dílnou je pod mechem plechový štítek.\nDvanáct.\n\nTo není poloha. To je strom.", "Odkud hlas mluví? Tři antény na třech stromech. Čím výš, tím líp uslyší."],
	"cisla_lenka": ["„12, 7, 31, 4.“\n\nPořád dokola, klidně, jako když někdo předčítá.", "Lenka se přestala usmívat.\n„To jsou stromy. Dvanáctka je ten, na kterém stojí dílna.“\n\nVíc říct nechtěla.", "Odkud hlas mluví? Tři antény na třech stromech. Čím výš, tím líp uslyší."],
	"treti_hlas": ["Všechny tři antény ukázaly na kopec za potokem. Na výzkumný ústav.", "„…dvanáct. Vlhkost stoupá. Sedm. Otřesy.“\n\nKdosi ten les poslouchal strom po stromu.", "Když víš, jak poslouchat, hlas řekne předem, kdy přijde déšť a kdy nájezd.", "U jednoho čísla pokaždé jen mlčí. Je to strom u skladu na kraji města."],
	"treti_hlas_lenka": ["Všechny tři antény ukázaly na kopec za potokem. Na výzkumný ústav.", "„Pracovala jsem pro ně,“ řekla Lenka u ohně. „Ty štítky jsem přibíjela sama. Nikdy nám neřekli proč.“\n\nNikdo se nezlobil. Někdo jí přisunul hrnek.", "Když víš, jak poslouchat, hlas řekne předem, kdy přijde déšť a kdy nájezd.", "U jednoho čísla pokaždé jen mlčí. Je to strom u skladu na kraji města."],
	"sklad_rekl": ["Lůžko pod plachtou, skříňka s léky. Nemoc tu má odteď krátkou.", "Pod vraty skladu kdysi někdo prostrčil lístek:\n„Čekali jsme do rána. Jdeme dál, na sever. Jedenáct.“\n\nPřečetli jste ho nahlas všem.", "Ráno leželo na dílně plno rezavého jehličí.\nDvanáctka začíná usychat."],
	"sklad_mlcel": ["Lůžko pod plachtou, skříňka s léky. Nemoc tu má odteď krátkou.", "Pod vraty skladu kdysi někdo prostrčil lístek:\n„Čekali jsme do rána. Jdeme dál, na sever. Jedenáct.“\n\nSložil jsi ho a schoval.", "Ráno leželo na dílně plno rezavého jehličí.\nDvanáctka začíná usychat."],
}

static func scene(key: String) -> Array[String]:
	var out: Array[String] = []
	out.assign(SCENES.get(key, []))
	return out

static func call_text(kaja: bool) -> String:
	var text := "„Tady Libor. Řídil jsem autobus, dokud bylo kam jet. Je nás pět. Dva jsou nemocní a jídlo došlo včera.“"
	if not kaja:
		text += "\n\nChvíli je slyšet jen šum. „Bylo s námi ještě dítě. Šli jsme pro pomoc a zpátky netrefili.“"
	return text + "\n\n„Když můžete, nechte něco u cesty. Šest porcí a plachtu.“"

static func clue_text(n: int, tomas: bool) -> String:
	var lines: Array[String] = []
	for i in CLUES.size():
		lines.append(CLUES[i] if i < n else "Jen šum.")
	if tomas:
		lines.append("Tomáš drží sluchátko: „Točte pomalu. Šum odečtu.“")
	return "\n".join(lines) + "\n\nOdkud hlas mluví?"

static func start_text(ota: bool) -> String:
	return "Sklad stojí na kraji města. Tam a zpět je to třetina dne.\n" + ("„Půjdu s tebou,“ řekne Ota. „Vím, kde co leželo.“" if ota else "Půjdeš bez průvodce.") + "\n\nUneseš jen jedno."

static func gate_text(ota: bool) -> String:
	return "Za posledními domy přestali zpívat ptáci. Na vratech je křídou jedenáct čárek." + ("\n\nOta se na ně dívá dlouho. Pak vytáhne klíč." if ota else "")

static func hall_text(ota: bool) -> String:
	return "Takové ticho, že slyšíš vlastní rukáv.\n\n" + ("„Léky nesnášely slunce ani teplo,“ šeptá Ota." if ota else "V zápisníku u vrat stojí: „Léky nesmí na slunce ani do tepla.“")

static func secret_text(ota: bool) -> String:
	var text := "Ve sklepě je chlad a krabice s léky. A složka z ústavu: o nákaze věděli měsíce předem. Poslední list říká, že sklad dostal příkaz zavřít vrata."
	if ota:
		text += "\n\n„Zavřel jsem já,“ řekne Ota. „Venku jich bylo jedenáct a klepali.“"
	return text + "\n\nMá to osada vědět?"

static func home_text(choice: String, full: bool) -> String:
	var text := "Večer to u ohně řekneš. Nikdo nekřičí, jen je dlouho ticho." if choice == "told" else "Složku schováš na dno batohu."
	return text + ("\n\nMáš léky, dvě dávky navíc, plachtu, hřebíky a součástky." if full else "\n\nMáš léky.")
