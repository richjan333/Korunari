# Korunáři — co musí umět kompletní postapo tycoon

Druhý návrh směru, nikoli seznam schválených funkcí. Doplňuje `AGENTS.md`: tam je pořadí nejbližší implementace GUI a zásob; tady je cílová podoba a hranice vydání 1.0. Základ je současný prototyp `spikes/prvni-noc/`, ne nová hra vedle něj.

## 1. Co mají Korunáři nabídnout

**Začneš tím, že se ukryješ ve větvích. Skončíš tím, že na rozsvícenou osadu mohou spoléhat lidé, které ještě neznáš.**

Postapo není jen vzhled světa a tycoon není tabulka zisků. Dole zůstalo vybavení ze starého světa, ale cesta pro něj stojí čas a je nebezpečná. Nahoře je bezpečno, ale na malé plošiny se nevejde všechno a dlouhé trasy stojí práci. Hráč postupně vyměňuje osobní dřinu za spolehlivou organizaci. Jeho skutečný kapitál jsou **lidé, vybavení, propojené plošiny a denní rezerva**.

Z toho vyplývají tři pravidla:

1. **Dole se získává, nahoře se zhodnocuje.** Výprava otevře novou možnost; dlouhodobý chod nezávisí na nekonečném vybírání téhož vraku. Základní obnovitelné zásoby a vzácné jednorázové nálezy mají odlišnou roli.
2. **Prostor má ekonomickou cenu.** Výrobna blízko skladu šetří práci, ale zabere místo na lůžka. Delší lávka může zpřístupnit vhodnou plošinu, kratší může odstranit úzké místo. Hra musí ten rozdíl ukázat ve skutečném pracovním dni, ne jen v popisu stavby.
3. **Velitel není kurýr.** Nejdřív si hráč kládu odnese sám. Později zadá, kde má být rezerva a co má přednost. Běžné dohody jde nastavovat z panelu Osada; průzkum, první obsluha a nouzový zásah zůstávají ve světě. Hráč nemusí denně znovu přidělovat každé jídlo ani každý úkol.

### Co už máme a co zatím z toho dělá prototyp

Zdrojáky a místní `HANDOFF.md` už popisují úvod, lidi a jejich práci, pěstování a vaření, regály, Martiny zakázky, Jirkovo nošení nábytku, výpravy, lávky i elektrickou síť. To jsou stavební kameny. **Ještě to neprokazuje, že hráč může řídit pravidelný provoz, poznat příčinu výpadku, překonat ho a dojít k zakončení.** Před další expanzí je potřeba dokončit vztahy mezi existujícími systémy. Současný průchod nebyl pro tento návrh znovu testován.

## 2. Kampaň od první noci po rozsvícenou osadu

| Kapitola | Nová odpovědnost | Co má hráč na konci umět |
|---|---|---|
| **1. Nad zemí** | Přežít noc, zajistit oheň a přístřeší. Zachovat hratelný úvod, nezahltit ho personálem ani skladem. | Vrátit se do bezpečí, poznat, co do noci chybí, a rozhodnout, zda to ještě stihne. |
| **2. Osada místo úkrytu** | Marta, výroba prken, regály, záhon a první skutečný dovoz mezi plošinami. | Napojit alespoň jeden kompletní řetězec a pozorovat, že nezávisí na každém jeho kroku. |
| **3. Jedna špatná noc** | Nový člověk potřebuje lůžko a porci; změna počasí prověří zásoby nebo dostupnost jedné trasy. | Poznat, kde a proč se provoz zadrhl, změnit prioritu či uspořádání a další den se obnovit. |
| **4. Světlo pro ostatní** | Navržené finále: z existujících typů nálezů a elektriky vytvořit **signální světlo nad osadou**. Jeho rozsvícení musí být slučitelné s běžným chodem osady. | Udržet světlo přes závěrečnou noc, aniž osada obětuje základní jídlo či bezpečný návrat. Ráno odpověď z lesa, krátký epilog a možnost pokračovat v sandboxu. |

Milník z `AGENTS.md` — čtyři obyvatelé a tři noci bez hladu a konzerv — použít jako **důkaz soběstačnosti před finále**, ne jako samotné finále. Počet lidí i délka jsou výchozí návrh k ověření. V kampani neodemykej postup jen proto, že nastal správný den: čas může představit příležitost, ale další závazek má stát na viditelné připravenosti osady. Finální příležitost při neúspěchu zůstane opakovatelná.

## 3. Co ještě udělat pro 1.0

| Oblast | Nezbytné minimum | Poznávací znak, že je hotovo |
|---|---|---|
| **Ekonomika a automatizace** | Dotáhnout dřevo → pilu → stavbu a záhon + voda → kuchyň → porce. Zavést rezervu u pracoviště, priority a fyzické doručení tam, kde rozložení něco mění. Rozlišit vlastníka, lokaci, dostupnost a rezervaci podle `AGENTS.md`. | Hráč zvládne výpravu, zatímco běžný provoz osady pokračuje; po návratu není nucen ručně zopakovat odloženou směnu. Hraje se jinak s dílnou u skladu než se vzdálenou dílnou. |
| **Lidé a směny** | Malé obsazení s různými skutečnými schopnostmi; lůžko, porce, dostupnost a praktická volba role či priority. Popsat, kdo zastoupí člověka nebo co může dočasně udělat hráč. | Přijetí dalšího člověka není automaticky výhodné. UI ukáže, co osada získá a co ji to bude denně stát. |
| **Vertikální stavění** | Dokončit společná pravidla přístupu hráčů a pracovníků tam, kde jsou určena k provozu. Náhled ukáže cenu, dopravní důsledek a kdo ztratí přístup při odstranění spoje. Zachovat malé plošiny a rezervy průchodů. | Nová cesta má viditelný přínos. Legální stavbou nebo přesunem nábytku nejde bez varování odříznout obsazené lůžko či povinný krok kampaně. |
| **Výpravy a postapo** | Raději několik zapamatovatelných míst než velkou prázdnou mapu: využít potok, kůlnu a vrak jako odlišné příležitosti. Každá výprava má očekávaný přínos, riziko cesty a možnost včas se vrátit. Vzácné nálezy nesmějí nenápadně zablokovat příběh. | Hráč si vybere výpravu podle problému osady. Spotřebované součástky mají pro kritický projekt buď jasnou náhradu, nebo pravidlo rozebrání s předvídatelným výnosem. |
| **Krize a návrat** | Nejprve jediná ohlášená zkouška, třeba déšť zpozdí zásobování zespodu. Použít stávající pravidla a přidat nouzovou ruční obsluhu či změnu priorit, ne plošný postih. Zachovat bezpečí nahoře; smrt hráče dál vrací stejný den. | Dvě odlišné reakce fungují: připravená rezerva nebo včasný zásah. Selhání má zřetelnou příčinu a cestu zpět, ne skrytou spirálu hladu nebo výpadků. |
| **GUI a výuka** | Panel Osada, kontextové akce a vysvětlení blokované práce; ukázat potřebu dřív než nástroj. Před soumrakem konkrétní odhad, ráno stručná bilance toho, co výroba a stavba změnily. | Nový hráč bez pomoci pozná rozdíl mezi „máme čtyři prkna“ a „Marta nemá dvě dostupná prkna“ a najde místo nebo akci, která to vyřeší. |
| **Kampaň a atmosféra** | Přechody kapitol, motivace lidí, opakovatelná závěrečná zkouška, epilog a pokračování. Zvuk má dát vědět o změně počasí, dílně a nebezpečí i bez čtení HUDu; klíčové signály mají také text či ikonu. | Úvod, růst i konec tvoří jeden průchod. Finále vypadá a zní jako výsledek toho, co hráč postavil, ne jako další položka v seznamu. |
| **Vydání a spolehlivost** | Jednoznačné Nová hra / Pokračovat, místní zálohy a ruční export/import před veřejným vydáním (validace před nahrazením slotu), migrace save, zotavení po chybě načtení, kontrola práv a kredity k assetům, ověřený balík z čistého checkoutu. Otestovat desktop, klávesnici, mobilní dotyk a fyzický Safari, pokud je iPhone podporovaný. | Čistý build se dá spustit bez lokálních souborů vývojáře. Načtení uprostřed práce neztratí ani nezdvojí zásoby. Hráč se dostane od nové hry po epilog bez vývojářských zkratek. |

## 4. Rozhodnutí, na kterém stojí celý návrh

**První zkouška tycoonu nemá být rádio, další biom ani nová role.** Po čtecích Zásobách a GUI z `AGENTS.md` zprovoznit jeden skutečný řetězec: chybí prkna → hráč vybere ruční zásah nebo dovoz → Jirka doručí → Marta zahájí práci. Pak tutéž scénu znovu zahrát s jiným rozložením skladu nebo nedostupným nosičem. Sledovat, jestli hráč rozumí důvodu čekání, vidí práci z okna hry a ušetřený čas skutečně využije jinde. Pokud automatizace jen vymění běhání za mnoho kliknutí, nepřidávat další komodity, ale opravit rutinu a priority.

Po této zkoušce: **jídlo a kapacita osady → jedna krize a zotavení → kompletní průchod s finále → ladění a vydání**. Použít ověřovací pravidla z `AGENTS.md`. Při hraní sledovat vedle poruch i počet ručních zásahů do rutiny, dobu práce strávenou cestou a to, zda hráči dokážou vysvětlit, proč se jim osada zlepšila. Nejdřív s prototypovými hodnotami, pak teprve volit prahy a obtížnost.

**Mimo povinný rozsah 1.0:** multiplayer, více map a osad, frakční diplomacie, měna a obchod, rozsáhlý boj, roční období, technologický strom a procedurální kampaň. Ani PWA, ani výměna enginu nevyřeší chybějící herní smyčku. Znovu je zvažovat až po prokázání, že současná osada stojí za to řídit.
