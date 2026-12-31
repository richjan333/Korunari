# Přestavba: jednotná plošina (návrh, 28. 12. 2026)

## Rozhodnutí uživatele
- Staré savy nemusí fungovat; začíná se „od začátku“.
- Každá plošina je instance jedné třídy Plošina se stejným základem a stejným designérem.
- Les má patra (výšky na kmenech), na kterých se plošiny staví.
- Dílna je **předpostavená instance** Plošiny na hlavním smrku; první noc a příběh s Martou zůstávají.
- Ohniště, kozlík s pilou, regály, postele, záhonek… jsou **obyčejný nábytek** (postavit, přesunout, uklidit).
- Pevné plošiny základny, podlahy mezi stromy, výpravy a stavby západ/nahoře **nahradí Plošina** (na patře stromu,
  případně přes víc kmenů), spojené žebříky a lávkami.

## Co zůstane (už je obecné)
- `trees.js`: stromy, patra (GRID 3,2 / 5,0 / 6,8 / 8,6 m), konektory, režimy center/edge/corner, vyložení a vzpěry.
- `tree-registry.js`: pevné i generované stromy lesa.
- `bridge-geometry.js`, `bridge-walk.js`, `npc-idle.js` (bezpečné cesty po palubě), `construction-graph.js` (cesty mezi patry).
- `platform-designer.js` (UI designéru) – jen dostane jednotný model.
- Katalog nábytku, objednávky u Marty, roznášení, komunita, jídlo – přepojí se na Plošinu.

## Datový model (nový save)
```
s.d2.platforms = [{
  id:'pl1', name, tree:'main', y, mode:'center'|'edge'|'corner', side, w, d,   // geometrie přes trees.js
  extraTrunks:[treeId…],                                                       // plošina přes víc kmenů
  link:{kind:'ladder'|'bridge', from:'ground'|platformId, at:[x,y,z], to:[x,y,z]},
  state:'planned'|'building'|'built', roof:false, owner:null|'marta'|'player'|memberId
}]
s.d2.items = [{id, type, platform:'pl1', col, row, rot, …stav kusu (náplň regálu, oheň, úroda)}]
s.d2.stock = {type:n}, s.d2.orders = […]
```
Patro (level) se neukládá – odvodí se z pořadí plošin; cesty počítá graf z `link`.

## Modul `platforms.js` (čistá pravidla, Node i prohlížeč)
- `Platforms.all(s)`, `get(s,id)`, `at(s,[x,y,z])`, `byLevel(s,level)`, `route(s,a,b)`.
- Instance: `{id,name,level,y,rect,trunks,supports,cells:{cols,rows},access:[…],pinned:[kmeny, nástupy],items,roof}`
  a metody `check(cmd)/apply(cmd)` pro place/move/remove/order/roof, `accessSites()`, `residents()`, `furniture()`.
- Jedna kontrola místa pro všechno: mřížka, kmeny, nástupy (volný průchod ke každému kusu), překryvy, rezervace objednávek.
- Střecha: plachta uvázaná ke kmenům, bez sloupků; stejně na každé plošině.
- Založení plošiny: strom + patro + režim + rozměr → `planned`; staví hráč nebo Marta (zakázka); dílna = `built` od startu.

## Etapy (každá končí funkční hrou ve vývojové kopii; produkce zůstává p22, dokud nebude hratelný začátek)
1. **Jádro**: `platforms.js` + katalog (vč. ohniště, kozlíku, postele, záhonu) + testy. Nic se zatím nevykresluje.
2. **Scéna**: kreslení libovolné instance z dat (paluba, díra pro kmen, zábradlí, žebřík/lávka, střecha, nábytek);
   dílna vykreslená jako instance; konec pevných palub v `forest.js`/`day2-scene.js`.
3. **Pohyb**: hráč, Marta a členové chodí po instancích (patra, žebříky, lávky) přes jeden graf.
4. **Hra**: `campaign.js` přepojený na Plošinu – první noc v dílně, Marta, zakázky, objednávky, roznášení, postele/komunita,
   jídlo, záhonek, střechy; designér na každé plošině. Nový save.
5. **Úklid**: odstranit `base-layout` decks, `floors.js`, `tree-expedition.js`, `west-build.js`, `upper-build.js`,
   `long-bridge.js`, Martin domov a staré výjimky; staré testy nahradit; smoke celého začátku hry. Pak nasazení.

## Rizika
- Největší práce je etapa 4 (`campaign.js` ~800 hustých řádků, `platform.js` ~1650) a pohyb postav (etapa 3).
- Testy: ze 107 souborů se velká část vztahuje ke starým plošinám a bude nahrazena.
- Odhad: etapa 1 jedno sezení, etapy 2–4 každá jedno až dvě sezení, etapa 5 jedno.

## Stav etapy 1 (28. 12. 2026) – HOTOVO
- `platforms.js` + `platforms.test.cjs` (10 testů). Svět `s.world`; zatím ho nic ve hře nepoužívá.
- `trees.js`: volby `noLegacy` (bez palub base-layout) a `gridOnly` (jen patra GRID 3,2/5,0/6,8/8,6 m) pro `place`; nové `gridLayer`.
- Dílna = `DILNA` (hlavní smrk, 3,2 m, kmen v rohu, 3 × 3 m, žebřík ze země), postavená zdarma ve `fresh()`.
- Spojení: žebřík ze země (≤ 3,6 m), žebřík mezi plošinami (≤ 2,2 m; přes hranu nebo průlezem), lávka na stejném patře (≤ 6 m, mimo kmeny).
  Místo nástupu se ukládá do `link.at`, aby se po změnách světa vybralo stejné.
- Nábytek: jedna kontrola místa (kmen, nástupy, překryv, rezervace, průchod BFS od nástupů), sklad, přesun i mezi plošinami,
  objednávky (rezervace, instalace, přesun na nejbližší volné místo), střecha (plachta, nebo kryje plošina nad).
- Etapa 4 musí doplnit: výrobu u Marty, roznášení, přiřazení lůžek, obsah regálů, kabely; náklady spojení jsou zatím odhad.
- Malé plošiny kolem kmene (2,5 × 2,5 m) mají jen úzký prstenec buněk a nábytek tam snadno zavře průchod.

## Stav etapy 2 (29. 12. 2026) – HOTOVO
- `world-scene.js`: kreslí každou instanci `s.world` jedním kódem – paluba s otvory pro kmeny, obvodové trámy, trámy ke kmeni, vzpěry,
  zábradlí s mezerou u nástupu přes hranu, žebřík (ze země, přes hranu, průlezem), visutá lávka, střecha (plachta ke kmeni),
  nábytek (vlastní modely ohniště, kozlíku, postele a záhonu; ostatní `furnModel` z day2-scene), objednávky průsvitně, nepostavená plošina jako stín.
- Zapíná se `?svet=novy`: `platform.js` založí `s.world = Platforms.fresh()`, `forest.js` skryje starou dílnu,
  `day2-scene.js` (`hideLegacy`) skryje staré paluby, lávky, střechy, ohniště, kozlík, regály, postele, záhon a starý nábytek.
  Bez přepínače se hra nemění.
- Test `world-scene-smoke.cjs` (snímky v `evidence/plosiny/`).
- Zatím NEŘEŠENO (etapa 3): hráč a postavy dál chodí po starých palubách (dílna 2,96 m vs nová 3,2 m), staré překážky zůstávají;
  plošina nad pohledem v designéru ho zakrývá (zprůhlednění pater nad hráčem).
- Známé: `free-platforms-smoke.cjs` padá už na p22 (čeká na staré tlačítko „Postavit vyvýšený záhonek“), etapa 4 ho stejně nahradí.

## Stav etapy 3 (29. 12. 2026) – HOTOVO
- `world-walk.js` + `world-walk.test.cjs` (6 testů): chůze po palubě (okraj, kmeny, nábytek, klouzání), přechody z patra
  (žebřík ze země, žebřík / průlez, lávka – nahoru i zpět), průběh přechodu (lezení, průvěs lávky), cesta přes víc plošin
  (graf `Platforms.route` + hledání cesty po buňkách paluby), `go()` pro postavy (plán se přepočítá při změně světa nebo cíle).
- `platform.js` v novém světě: hráč chodí přes `worldMove`, přechody nabízí tlačítko („Vylézt: …“, „Slézt: …“, „Přejít lávku: …“,
  „Slézt dolů“; staré přechody se skryjí), patro bodu `lvOf` = `WorldWalk.levelAt`, značka cíle vede k prvnímu přechodu,
  Marta a osadníci (`martaGo`, `memberWorkMove`) jdou přes `WorldWalk.go`; starý výstup Marty po hlavním žebříku je vypnutý.
- `world-scene.js`: patra nad hráčem (nebo nad plošinou otevřenou v designéru) se zprůhlední.
- Test `world-walk-smoke.cjs`.
- Zatím NEŘEŠENO (etapa 4): starý příběh dál zadává zakázky se starými místy (regál u Marty, stolička, truhla, postel Marty…) –
  v novém světě pak Marta jde na zem; volné toulání osadníků (npc-idle) a krysy/zombie znají jen staré paluby;
  na zemi se obchází jen staré překážky (kmeny).

## Stav etapy 4 (2026-12-29) – hotovo, zapnuté zatím jen s `?svet=novy`
- 4a: ohniště, kozlík, regály jako nábytek dílny (world-game.js, kontrola místa, objednávky, designér, střechy). Konce lávek/žebříků se ukládají (`link.pa`), aby je nábytek nezavřel.
- 4b: zakládání plošin (strom, patro, způsob kmene, rozměr, spojení); postaví hráč nebo Marta zakázkou `wbuild:plN`.
- 4c: Martina a hráčova postel jdou do skladu (`martaCot`, `playerCot`), kde stojí Martina postel, tam má Marta domov (spí v ní); palandy osadníků z nábytku světa; záhonek = rezervace v designéru, Marta ho postaví, pak kus nábytku; plán střech podle postelí.
- 4d: 1. den je dílna návrh, stojí po stavbě první noci; save obsahuje `s.world` a kontroluje ho `Platforms.valid`; scéna se po načtení překreslí; úkol „Martina plošina“ v novém světě nahrazen „postav Martinu postel“.
- Testy: world-game.test.cjs (13), smokes world-walk/-scene/-designer/-found/-life/-save; prolog (platform-smoke) s `?svet=novy` prochází.

### Zbývá pro etapu 5
- Nový svět zapnout jako výchozí (bez parametru), staré moduly (base-layout pevné paluby, tree-decks, floors, tree-expedition, west/upper-build, martaHome, gardenHome) odstranit a staré testy nahradit.
- Toulání osadníků, krysy a zombie znají jen staré paluby → převést na `WorldWalk`.
- Výpravy (kůlna, západ, horní patro) a elektřina/kabely ověřit v novém světě.
- Doladit ceny plošin, žebříků a lávek (zatím odhad: plošina 14 prken / 6 klád / 10 hřebíků).
- Nasazení p23 jen se souhlasem.

## Stav etapy 5 (2026-12-29) – část 1 hotová
- Nový svět je výchozí; `?svet=stary` zatím zapne původní paluby. Savy bez `s.world` nový svět odmítne (a naopak).
- Osadníci v novém světě: ráno se najedí z regálu, ve dne se procházejí po plošině své palandy, v noci spí v palandě (`worldMember`).
  Práce osadníků (Jirka – prkna, Věra – vaření, sběr jídla) v novém světě zatím NEběží.
- Krysy, zombie a příchozí se drží u nejbližšího žebříku ze země (`groundFoot`). Kabely a lampy fungují na všech plošinách.
- „Slézt dolů“ jde zvolit odkudkoli z plošiny, postava sama dojde k žebříku.
- Pevné regály příběhu otevírají správné zásoby (shelf1/shelf2) i v novém světě.
- Ceny: paluba ~0,6 prkna/m² (dílna 3×3 m = 5–6 prken), kláda na trám + vzpěry, žebřík ~1 prkno na 1,1 m, lávka ~1,2 prkna/m.
- Testy: 110 jednotkových, 24 prohlížečových (z toho 8 world-*). 94 testů starého světa odloženo do `stary-svet-testy/` (README).

## Stav etapy 5, část 2 (2026-12-29)
- Svět plošin je jediný svět hry (`NEW_WORLD=true`, přepínač `?svet=stary` zrušen). Kód starého světa se nespouští.
- Práce osadníků v novém světě: Jirka nosí klády z hromad (`memberWorkContext`), Věra peče brambory u ohně / kotlíku
  (vera-cook.js zná kotlík jako nábytek světa), sběr jídla do regálů (`foodShelfSite`). Místa stání hledá `worldStand`.
  Přenášení prken mezi regály (PlankDelivery) v novém světě zatím neběží.
- Zásoby v regálech jsou vidět na regálech plošin (shelfLoad/showLoad z day2-scene).
- Sud na dešťovou vodu je pevné vybavení (`collector` → typ `barrel`), záhon z příběhu bez výběru místa se postaví na volné místo.
- Nové testy: world-work-smoke (Jirka, Věra, sběr), world-ground-smoke (slézt dolů, šrot, potok, kůlna, opékání, záhon);
  mapa-smoke vrácen mezi aktivní. Aktivní sada: 110 jednotkových + 27 prohlížečových.

### Zbývá (vyřešeno v úklidu níže)
- Fyzicky smazat kód starého světa – hotovo (úklid 1–3).
- PlankDelivery v novém světě – zrušeno spolu se starým světem.

## Úklid starého světa (2026-12-29) – HOTOVO
- Smazáno 14 modulů: tree-decks, floors, beams, spans, bridge-walk, long-bridge, tree-expedition, west-build, upper-build,
  construction-graph, npc-bridge-routes, npc-bridge-visit, plank-delivery, bridge-geometry; jejich `<script>` v index.html.
- platform.js jen pro svět plošin (editory lan, lávek, podlah, trámů, staré paluby, starý pohyb hráče a NPC, migrace starých savů).
- day2-scene.js bez kreslení starých palub, lávek, lan, trámů, podlah a střech; forest.js bez prořezu a kamery starých palub.
- campaign/community/wires/vera-cook bez větví starých palub; stocks.js čte regály světa (`Campaign.shelves`).
- Styly smazaných panelů (#plank-order, #spans, #beams, #floors, #expedition, #span-labels) odstraněny; #treedeck zůstává
  (dialog „Založit plošinu“).
- Testy: 42 jednotkových testů starého světa a složka `stary-svet-testy/` (94 prohlížečových) smazány; 5 testů převedeno na svět
  (stocks, marta-materials, roast-potato, trees, campaign). Aktivní sada: 68 jednotkových + 26 prohlížečových, vše prochází.
- Herní kód (*.js bez testů): ~9 580 → ~6 950 řádků.

### Co zůstává záměrně
- `base-layout.js` a `tree-registry.js` jako data: trees.js z nich bere polohy pevných smrků a hlavního kmene, campaign.js
  souřadnice cest a míst příběhu (ohniště, kozlík, potok…). Převod na čistá data stromů by byl další samostatný krok.
- V campaign.js zůstávají nepoužívané funkce starých palub (furnitureView pro 'workshop' apod.) tam, kde na ně ještě odkazují
  testy příběhu; ve hře se v novém světě nevolají s pevnými palubami.
- Nasazení p23 jen se souhlasem uživatele.
