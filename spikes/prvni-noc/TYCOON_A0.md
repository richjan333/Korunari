# Tycoon A0 – pracovní smlouva a inventura

## PC HUD – 21. 12. 2026
- Uživatel změnil směr: vyplněný levý dolní roh pro hráče, nad ním levý panel statistik osady, nabídka napravo od rohu. PC má přednost.
- `top-status.js` zobrazuje stav hráče a statistiky podle stávajících UI dat: obyvatelé, klády, prkna, jídlo; obrana a spokojenost jsou výslovně zašedlé `N/A`, protože tento panel nemá ověřený souhrnný údaj. Žádné nové simulace ani zápisy do save.
- Vývoj v izolované kopii, poté záloha `/home/rich/.local/share/korunari-prvni-noc-backups/before-pc-hud-20261221-174217.tar.gz` a cílené nasazení `top-status.js`, `top-status.css`, `osada-smoke.cjs`, nakonec `index.html` (cache v2). Archiv zálohuje serverové soubory, nikoli savy v prohlížečích.
- PASS cílený PC browser smoke na `http://192.168.1.46:18080/spikes/prvni-noc/`: nový hráč v úvodu, pohyb klávesnicí, hodnoty a `N/A`; připravený pátý den: rozmístění, reálné součty, otevření zásob, běžící čas, Esc, focus a akční lišta. Vizuálně zkontrolovány snímky v `/home/rich/.hermes/cache/scratch/korunari-gui/`. HTTP hashe indexu a obou HUD souborů odpovídají ověřené kopii. Není to přirozený průchod do pátého dne. Mobil, jiné velikosti a přihlášená veřejná adresa NOT VERIFIED.
- Původní pozadí z této práce již nebylo aktivní. Izolovaný testovací server po ověření zastaven; produkční `korunari-game` a Caddy ponechány běžet.

Stav 21. 12. 2026: **rozpracováno; brána A0 ještě není uzavřena**. Platí jen pro `spikes/prvni-noc/`. Tato smlouva nepovoluje zapnutí rezervací ani přesunů.

Uživatel upřesnil vizuální směr: na PC sjednotit horní stavový pruh a boční pracovní panel ve stylu strategických her (inspirace SimCity), svět má zůstat hlavní částí obrazu. Nepřidávat druhý současně viditelný inventář nebo funkce, které ve hře neexistují. Mobil má nyní nižší prioritu, jeho omezení je nutné uvést. Worker smí připravit výhradně nové `tycoon-panel.js` a `tycoon-panel.css`; jejich integraci do stávajících souborů a nezávislé ověření dělá integrátor.

**Návrh workera není schválen ani připojen:** opakovaný pokus skončil bez testu a ponechal duplicitní ID, neklávesnicové záložky a globální selektory. `tycoon-panel.js` / `.css` jsou pouze vadné neintegrované koncepty a nesmí se použít bez přepracování a browser testu. `node --check` ověřuje pouze syntaxi, nikoli jejich správnost.

**Produktová priorita uživatele:** zdokonalit prvních deset herních dní místo pouhého prodlužování kampaně. Hodnotit především zajímavost rozhodnutí, srozumitelnost, tempo, udržitelnost zdrojů a skutečnou hratelnost bez zkratek; další obsah nepředbíhá opravy problémů v tomto úseku. Inspirace strategickými hrami Sida Meiera znamená smysluplná rozhodnutí, nikoli kopírování konkrétních herních prvků.

**PC GUI, první řez:** stávající horní stavová lišta zůstala zachována; původní přehled inventáře a detail zásob jsou na šířce ≥651 px přemístěné do pravého rozbalovacího panelu Osada spolu s původním kompasem, lidmi, příležitostmi a frontou. Je to první sjednocení, ne hotové záložkové rozhraní ani nová logistika. Panel běh světa nepozastavuje, Esc zavře nejprve detail a následně Osadu. `osada-smoke.cjs` PASS na lokální URL s `?den=5&rychle=1` (fixture), včetně zásob, běžícího času, Esc, focusu a nepřekrývání akční lišty na 1280×800. `stocks-smoke.cjs` byl přizpůsoben otevření Osady a PASS na PC včetně převodů a uložení/načtení (fixture). Vizuální screenshot `/home/rich/.hermes/cache/scratch/korunari-a0/osada-desktop.png`; mobil a další rozlišení nejsou ověřeny.

**Oprava údajů o nasazení:** `korunari-game` ve skutečnosti připojuje `/home/rich/Korunari` přímo do `/app` a poskytuje jej na portu 18080, takže předchozí změny tohoto checkoutu se na tomto běžícím serveru již projevily bez samostatného deploy kroku. Na `http://192.168.1.46:18080/spikes/prvni-noc/` `osada-smoke.cjs` PASS (PC, fixture den 5) a HTTP obsah indexu, `platform.js` a `platform.css` hashově odpovídá checkoutu. Adresa 18124 neodpovídá. Veřejný 18443 bez pozvánky vrací očekávané 403; přihlášená veřejná cesta neověřena. Neproběhlo samostatné zálohování před těmito změnami; serverová záloha nechrání lokální browser savy. Pro další vývoj nepsat přímo do živého bind mountu: nejprve izolovaná kopie a cílená integrace po ověření, s rollbackem. `deploy-lan.sh` kopíruje všechny JS/CSS včetně vadných konceptů a mění zdrojový index, proto ho bez omezení rozsahu nepouštět.

## Kanonický stav a dostupnost

- Batoh/ruce jsou `s.inv`. Stojící regály ukládají položky do `s.d2.store[id]`; u pily jsou k řezání klády `s.d2.stock`. `s.d2.planks` je produkční čítač, nikoli další sklad; nábytkové `s.d2.furnishing.stock` je samostatný sklad hotových kusů.
- `Campaign.martaStock(s,k)` je dostupnost pro hráčem objednanou práci Marty: hráč plus skutečné regály u Marty pro klády, prkna a hřebíky. Do této dostupnosti se nepočítají klády `d2.stock` určené k řezání, ani ostatní regály. Některé osobní stavby Marty používají jen hráčův inventář. Projekt musí zjišťovat vlastní pravidla, nikoli považovat celkové vlastnictví za okamžitou dostupnost.
- Žádné skutečné rezervace surovin ani nový dovoz prken zde nezavádíme. Stávající zapisovače rezervace nerespektují.

## A1: návrh zpětně kompatibilní čtecí smlouvy

`Stocks.overview(s)` zachová nynější `{rows, shelves, summary, note}` a stávající položky řádků `{key,name,unit,player,shelf,shelves,marta,total,usable,martaUsable}`. Přidání atributů je možné bez změny významu stávajících. `marta` dnes znamená klády u pily, nikoli vše dostupné Martě; `martaUsable` představuje dostupnost podle `Campaign.martaStock`, nikoli fyzický sklad. GUI musí tuto odlišnost vysvětlit, ne je sčítat.

Nová aditivní projekce má vypsat fyzická umístění s identitou regálu a doplnit skutečné klíče, kategorii a typ nosnosti. Zahrnout jen existující regály; ignorovat osamocené záznamy, volné zdroje v lese a produkční čítače. Neznámé položky a stav chybějících dat doložit testem; nezavádět nový počítač ani alias zásob. `korinky` a `maso` je třeba prověřit podle současných pravidel jídla a regálů. Rezervace a náklad nepředstírat jako existující systém. Projektovat dostupnost podle reálné akce, nikoli prohlásit každou položku ve skladu za použitelnou.

Výstup má být deterministický a nesmí změnit vstupní stav včetně starých/chybějících polí; otestovat hlubokou rovnost před/po, regály na chybějící plošině, rozdíl hráč/Marta, starý save a žádné dvojí započítání. Zjištění ve free analýzách je před implementací nutné nezávisle zkontrolovat proti zdrojům.

## Mapa čtení a zápisů: první průchod

- `campaign.js`: `commit` a dokončování zakázek; pila `tick` mění `d2.stock`, `d2.planks`, `inv.prkna`; `stash`/`unstash`, `martaStock`, `commitMarta`, instalace a migrace. Ověřit i dynamický přístup přes klíče nákladů, nejen přímé `inv.prkna`.
- `floors.js`, `spans.js`, `long-bridge.js`, `upper-build.js`, `west-build.js`, `tree-expedition.js`: osobní stavební výdaje a vrácení prken; `floors.js` též migrace obsahu zaniklé přístavby.
- `member-work.js`, `community.js`: Jirkovy klády k pile, náklad a některé ranní produkce. `food-work.js`, `vera-cook.js` a obsluha v `platform.js` zapisují jídlo do regálů / z regálů. U nich oddělit fyzický náklad od obsahu regálu.
- `stocks.js`, `d2ui.js`, `platform.js`, `day2-scene.js` a panely staveb tyto údaje čtou nebo zobrazují. Viditelné počty nesmějí vytvářet paralelní zdroj pravdy.

Tento seznam je pracovní; před přijetím jako úplný ještě dohledat nepřímé zápisy (`inv[k]`, předávané odkazy, migrace a reset checkpointu), potvrdit na odpovídajících testech a zapsat finální vlastnictví souborů pro A1/B1.

## Základní kontrola

Node 564/564 PASS; úvod a zásoby PASS v desktopu i emulovaném mobilu v izolovaném Chromium/Vulkan. Výchozí `community-overview-smoke` selhal kvůli očekávání starého textu `nesimulují`, zatímco `community.js` označuje Jirkovu činnost `active` a `platform.js` ji zobrazuje jako `Nosí klády (funguje)`. Test byl upraven na skutečný stav a opakovaný běh PASS desktop i emulovaný dotyk. `furniture-haul-smoke` PASS: Jirka fyzicky donesl židli a následovala instalace. `save-transaction-smoke` PASS desktop i emulovaný mobil, včetně zachování stavu po odmítnutí poškozeného save.

**FAIL `solo-smoke`** na izolované URL: při skutečném automatickém průchodu od úvodu se druhý den po zapálení ohně a příchodu Marty zastavil na plošině, cíl ukazoval cestu za plachtou a 120 sekund nepřibyl pokrok. Bez smrti; příčina se prověřuje. Nejde zatím rozhodnout, zda je chyba v ovládání automatického hráče, nebo ve hře. Tento běh není důkaz dohratelnosti do šestého dne. Fixture nejsou důkaz přirozeného průchodu. LAN, fyzický Safari a výkon zatím NOT VERIFIED.

**Další kontrola:** `member-work-smoke` PASS: Jirka cestu absolvoval, složil klády, uložení a načtení během cesty zachovalo součet. `days45-smoke` FAIL ve 4. dni: očekává už odstraněné tlačítko „Přejít lávkou na pěstební plošinu“ z hlavní plošiny. Současná trasa vede přes Martinu plošinu po postavené lávce a ovládá se chůzí (`designer-smoke.cjs` 69–80); pro její postavení jsou navíc třeba materiály. Test zatím nebyl přepsán ani opakovaně ověřen; nelze z něj tvrdit, že 4.–6. den prošel. V `solo-smoke` byla experimentálně vyloučena nesouvisející akce „Použít kotlík“, která mohla přebíjet cestu k žebříku; nový dlouhý běh běží a hypotéza není dosud prokázána.

**Opakovaný sólo průchod:** po vynechání kotlíku skutečně překonal druhý den a dosáhl třetího, ale opět FAIL: po 120 s bez pokroku při stavbě záhonku, na pozici `level=1, x=-0.509, z=-3.258`, `target=null`, bez dostupných tlačítek; v inventáři 3 prkna, hlína a pěstební plošina připraveny. Bez smrti. Příčina ani odpovědnost testu versus hry zatím nejsou ověřeny; diagnostikuje se přechod po lávce. `work-smoke` mezitím PASS myší i emulovaným dotykem.

**PC lávky:** `bridge-walk-smoke` ověřil všech 5 druhů lávky klávesami v obou směrech, zastavení a pokračování a save/load na dlouhé lávce. Běh používá fixture a není náhradou přirozeného průchodu. Chůze vyžaduje držet směr; `target2()` při `bridgeWalk` záměrně vrací `null`. Testovací snapshot `secondDay()` byl rozšířen o kopii `bridgeWalk` (red/green ověřeno browser smokem) a sólo ovladač při aktivním přechodu nepouští již držený směr. Dlouhý sólo průchod po úpravě běží; příčina předchozího selhání a dosažení 6. dne nejsou zatím potvrzeny. Původní pokus o bridge smoke bez `?den=5` selhal na chybějícím počátečním stavu; opakování se správným URL prošlo.

**Další sólo běh (`rychle=1`) FAIL:** dostal se znovu do 3. dne, ale před přechodem k zahradě stál 120 s. Snímek `solo-zaseknuto.png` ukázal otevřený editor „Návrh lana ke stromu“ – automatický hráč jej vybral místo pokračování úkolu. Testovací ovladač nově vynechává všechny akce „Navrhnout…“; opakovaný průchod běží. Samotná hra při tomto zjištění opravována nebyla; nejde o doloženou chybu herní logiky ani průchod až do 6. dne.

**Další opakování:** po vyloučení návrhářů automatický hráč postavil a osadil záhonek, ale třetí noc opět uvízl při návratu z pěstební plošiny. Hypotéza, že zastavuje příliš daleko od vstupu, se snížením hranice vzdálenosti nepotvrdila: další běh skončil 0,13 m od cíle. Experimentální snížení hranice vráceno zpět; příčina není ověřena. Oddělený fixture `bridge-walk-smoke` přechod klávesami prokazuje, neprokazuje však správnou navigaci tohoto sólo ovladače. Nespouštět další opakování bez cílené diagnostiky směru vstupu a stavu postavy.

**Oprava `days45-smoke`:** test nyní staví skutečnou dlouhou lávku z Martiny plošiny a přechází po ní tam i zpět. Používá zkratku `?den=4`, doplňuje zásoby na 12 prken a 6 hřebíků a přetáčí čas. První nezávislý běh po opravě PASS desktop, ale na emulovaném mobilu vypršel při čekání na sběrač. Po doplnění diagnostiky další nezávislý běh PASS desktop i emulovaný mobil až do 6. dne; předchozí mobilní timeout tím není vysvětlen ani prokázán jako odstraněný.

Vizuální baseline: snímek `community-overview-desktop.png` v `/home/rich/.hermes/cache/scratch/korunari-a0/` ukazuje scénu s plošinami a dlouhý levý panel, jehož spodní část je při daném viewportu mimo viditelnou část; horní souhrn, položky hráče a karta zásob část údajů opakují. Je to vývojová fixture 5. dne, ne uložená skutečná dlouhodobá osada. Scratch artefakty jsou dočasné.
