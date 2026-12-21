# Plošiny, designér a Martin katalog – smlouva mezi balíky (13. 12. 2026)

Zadání od uživatele: pěstební i vlastní plošina mají být dál od dílny. Hráčova plošina stojí výš nad dílnou i nad Martinou plošinou, k pěstební se dostane lávkou. Designér plošiny (dílna, pěstební, moje, další v budoucnu) přiblíží kameru a umožní rozmístit nábytek. Marta má seznam nábytku, který umí vyrobit: židle, stůl, regál, záhonek, louč.
Návrh vychází ze SOLa (`~/.hermes/profiles/opus/cache/scratch/designer/sol-navrh.md`); opus ho zjednodušil na MVP níže.

## Pravidla pro všechny agenty
- Česky (komentáře, texty ve hře). Styl souborů zachovat (hustý kód, bez buildu, `window.*` + `module.exports`).
- **Každý sahá jen do svých souborů** (tabulka dole). Potřeba změny jinde → napiš to do své závěrečné zprávy.
- Necommitovat. Nespouštět dlouhodobé servery na portech 18124/18130 (patří opusovi). Pro vlastní test si pusť server na svém portu (A: nic, B: 18141, C: 18142) jako proces na pozadí a po skončení ho zabij (`kill $(lsof -t -iTCP:PORT -sTCP:LISTEN)`, ne `pkill -f`).
- Prohlížeč: `PW=/home/rich/.npm/_npx/45df0b9154053328/node_modules/playwright-core CHROME=/usr/bin/chromium CHROME_ARGS='--use-angle=vulkan --enable-features=Vulkan --ignore-gpu-blocklist'`. Snímky ukládej do `~/.hermes/profiles/opus/cache/scratch/designer/<balík>/`.
- Hotovo = ověřeno skutečným spuštěním (node test / Playwright). Ve zprávě: PASS / FAIL / NOT VERIFIED, seznam změněných souborů a změny veřejného API.

## Geometrie – `base-layout.js` (HOTOVO, vlastní opus; neměnit bez dohody)
`window.BaseLayout` / `require('./base-layout.js')`:
- `decks.{workshop,marta,player,garden,west,far}` = `{id,name,level,key,parent,y,rect:[l,b,r,f],ladder:[[x,y,z] start,[x,y,z] konec],kind:'ladder'|'bridge',tree:[x,z],sag?,editable,pinned:[{id,at:[x,z],size:[w,d],need?}], …}`.
- Levely: 0 zem, 1 dílna (y 2.96), 2 Marta (4.55), **4 hráč (y 6.35, žebřík z Martiny plošiny)**, 5 západní, **6 pěstební (= dosavadní `bridgeEast`, lávka z dílny)**, 7 daleký. Level 3 se už nepoužívá (stará `gardenWing`).
- `player.bed`, `player.bedSite`, `garden.planter`, `garden.planterSite` = postel / místo k ní, záhonek / místo u něj.
- `levelOf([x,y,z])` (obdélník + výška), `path(a,b)` (levely přes rodiče), `nextLink(a,b)` → `{deck,down}` další spoj na cestě, `cellSize=.5`.

## Pravidla – `campaign.js` (balík A)
- `gardenDeck` už není samostatná stavba: pěstební plošinu odemyká `bridgeEast` (5 prken, od 3. dne, label „Postavit visutou lávku k pěstební plošině (5 prken)“). `d.gardenDeck` drž jako zrcadlo `d.bridgeEast` (kvůli starým savům a kódu).
- `playerDeck`: 4 prkna, jen když `d.deck2`; místo stavby = `player.ladder[0]` (na Martině plošině).
- `garden` (záhonek): `d.bridgeEast && d.soil`, místo = `garden.planterSite`; `sites.garden/plant/waterGarden` míří na `planterSite`. `sites` pro přesunuté věci počítat z BaseLayout.
- Průvodce `next()`: rozvoj `deck → bridgeEast → soil → garden → shelf1 → playerDeck → bridgeWest → bridgeFar`. Nábytek a designér **nikdy nejsou podmínkou průchodu**.
- **Katalog** `Campaign.catalog[type] = {type,name,cost:{prkna,klady?},cells:[w,d],allowed:[deckId],effect}`:
  `chair` Židle 2 prkna 1×1 D/H `rest` · `table` Stůl 3 prkna 2×2 D/H `meal` · `shelf` Regál 2 prkna 2×1 D/H `storage` · `torch` Louč 1 prkno + 1 kláda 1×1 D/Z/H `light` · `planter` Záhonek → **objednávka = existující projekt `garden`** (pevné místo, ne volný kus).
- Objednávky u Marty: klíč `make:<type>` v existující frontě `d.queue` (`assign/cancel/martaProject/beginMarta`); stejné podmínky jako dnešní zakázky. Suroviny se odečtou jednou při dokončení; hotový kus → `d.furnishing.stock[type]++`. Max. 1 čekající na druh.
- Stav: `s.d2.furnishing = {stock:{[type]:n}, items:[{id,type,deck,col,row,rot}], serial:n}`. Mřížka: `cols=floor((r-l)/cellSize)`, `rows=floor((f-b)/cellSize)`, buňka (col,row) = obdélník `[l+col*c, b+row*c, …]`, `rot 0..3`, při lichém rot se `cells` prohodí; (col,row) = levý zadní roh zabrané plochy.
- `Campaign.checkFurniture(s,cmd)` / `applyFurniture(s,cmd)` → `{ok, reason?, id?}`; `cmd`: `{op:'place',type,deck,col,row,rot}`, `{op:'move',id,col,row,rot}`, `{op:'remove',id}`. Odmítnout: mimo mřížku, překryv s jiným kusem, s `pinned` (vždy, i bez `need`), druh nesmí na tuto plošinu, nic ve skladu. Plný regál nejde uklidit. `reason` je česká věta pro hráče.
- `Campaign.furnitureView(s,deckId)` → `[{id,type,x,y,z,rot,aabb:[l,b,r,f],site:[x,y,z]}]` (site = bod, kde hráč stojí při použití; před kusem, uvnitř plošiny).
- `Campaign.useFurniture(s,id)` → `{ok,text}`: `chair` −0.1 únavy (jednou za den), `table` sní konzervu nebo bramboru z batohu s bonusem +10 sytosti, `shelf` → regál s klíčem id v `d.store` (stash/unstash přijmou i id kusu), `torch` nic (jen světlo).
- `Campaign.migrate(state)` → doplní `furnishing`, `gardenDeck→bridgeEast`; vrací stav (platform pak řeší polohy).

## Scéna a kamera – `forest.js`, `day2-scene.js` (balík B)
- Plošiny z `window.BaseLayout` (ne z `plan.day2.gardenWing/sleepWing`): pěstební = paluba kolem `garden.tree` s lávkou z dílny (stávající `treeDeck/hangingBridge` pro `bridgeEast`, nový obdélník); hráčova plošina y 6.35 kolem hlavního kmene se **skutečným žebříkem** z Martiny plošiny, zábradlí, postel na `player.bed` když `d.playerDeck && d.beds`; záhonek na `garden.planter`. Starou `gardenWing` a `sleepWing` odstranit. Větve v cestě prořezat (`pruneBoxes`), kmen = překážka na levelu 4 a 6.
- Nábytek: modely `chair/table/shelf/torch` (low-poly z `box`/`beamBetween`, sdílené materiály) podle `Campaign.furnitureView(s,deck)` pro všechny `editable` plošiny; louč = emisivní plamen + **jedno** `PointLight` bez stínů u nejbližší louče k hráči (svítí jen v noci).
- **NOVÉ API** v objektu z `makeForestScene`: `setDesignerView({deck}|null)` – kamera se plynule přiblíží nad střed `deck.rect` (strmější úhel, plošina vyplní volnou plochu nad spodním panelem ~40 % výšky), skryje střechu plachty a ořízne listí/větve nad plošinou; `null` = návrat ke sledování hráče. `setDesignerPreview({cells:[[l,b,r,f]…],ok}|null)` – mřížka plošiny + zelený/červený náhled. `designerPick(clientX,clientY)` → `[x,z]` průsečík s rovinou aktuální plošiny nebo `null`.
- `day2.update(s,dt,camPos)` dál bere stav; designér scéna dostává jen přes API výše.

## Designér UI – `platform-designer.js`, `platform.css` (balík C)
- **NOVÉ** `window.PlatformDesigner.init({root, onPick, onPreview, onApply, onClose})` → `{open(model), update(model), close(), isOpen()}`.
  `model = {deck:{id,name,cols,rows}, stock:[{type,name,count}], items:[{id,type,name,col,row,rot}], catalog}`;
  `onPick(clientX,clientY)` → `{col,row}|null` (dodá platform); `onPreview(cmd|null)` → `{ok,reason}`; `onApply(cmd)` → `{ok,reason}`; `onClose()`.
- Spodní panel (max ~40 % výšky, na mobilu přes celou šířku): sklad hotového nábytku (karty s počtem), vybraný kus, tlačítka **Umístit**, **Otočit**, **Uklidit**, **Hotovo**. Tap/klik na plošinu = vybrat buňku (náhled) nebo vybrat položený kus. Žádné tažení ani pinch; dotykové cíle ≥ 44 px; Esc = zavřít. Hláška `reason` při neplatném tahu. Klik na panel nesmí propadnout do hry (pointer na canvas se nespustí).
- Test: `designer-fixture.html` + `designer-ui-smoke.cjs` (Playwright, mock callbacky, myš i dotyk).

## Integrace – `platform.js`, `index.html`, smoke testy (balík D, opus)
Patra a cesty z BaseLayout, kolize s nábytkem, akce „Navrhnout plošinu“, rozhovor „Co umíš vyrobit?“, akce u nábytku, save v2 + migrace v1, načtení skriptů, úprava stávajících smoků (bridges/days45/marta/batoh/solo).

| Balík | Model | Vlastní soubory |
|---|---|---|
| A pravidla | sol | `campaign.js`, `campaign.test.cjs` |
| B scéna + kamera | sonnet | `forest.js`, `day2-scene.js` |
| C designér UI | sonnet | `platform-designer.js`, `designer-fixture.html`, `designer-ui-smoke.cjs`, `platform.css` (jen nová sekce `/* designér */` na konci) |
| D integrace | opus | `platform.js`, `index.html`, `base-layout.js`, `*-smoke.cjs` |
