# První noc v korunách

Samostatný Three.js prototyp. Nezasahuje do kampaně ani uložených pozic. V kořeni repozitáře spusť `python3 -m http.server 18124 --bind 127.0.0.1` a otevři `http://127.0.0.1:18124/spikes/prvni-noc/`.

Podrž prst nebo myš přímo na scéně a táhni. Plovoucí joystick vznikne v místě dotyku a po puštění se postava zastaví. Na desktopu fungují i WASD a šipky. Na mýtině seber šest prken, postav u značky jednoduchou plošinu se žebříkem a vylez nad les. Stavba a výstup fungují jen zblízka (tlačítko nebo E). První noc nemá chatrč ani vybavení.

Původní vybavená chatrč s přepínatelným řezem zůstává jako samostatná výtvarná ukázka na `chata.html`; není součástí průchodu první nocí.

Přidej `?grafika=1` k adrese jedné z ukázek pro nové materiály a osvětlení; bez parametru zůstává původní vzhled.

První noc (`index.html`) nově výchozí používá `forest.js`: perspektivní kamera, smrkový les při zlatém slunci, mechová zem, kapradí, balvany a plošina kolem kmene podle schváleného konceptu. Kmeny a balvany mají kolize. Původní scéna je dostupná přes `?grafika=stara`.

Smrky, plošina se žebříkem a postava jsou modely z Blenderu (`art/*.glb`), které vytváří skript `art/blender_assets.py`:
`env -i HOME=$HOME PATH=/usr/bin blender -b --factory-startup -P spikes/prvni-noc/art/blender_assets.py`
(`env -i` je nutné, jinak Blender převezme cizí `PYTHONPATH` a nenajde vlastní Python). Hra je načítá přes `vendor/GLTFLoader.js` (Three r128); když se do 15 s nenačtou, použije procedurální scénu. Opakovatelnou sadu WebP (barva, normálová mapa, drsnost) vytvoří `python spikes/prvni-noc/art/generate.py` s NumPy a Pillow. Hra za běhu Python nepotřebuje.

## Ověření

S Playwrightem: `node spikes/prvni-noc/platform-smoke.cjs http://127.0.0.1:18124/spikes/prvni-noc/`. Pro zachovaný řez: `node spikes/prvni-noc/smoke.cjs http://127.0.0.1:18124/spikes/prvni-noc/chata.html`. `PW` volitelně nastaví cestu k `playwright-core`, `CHROME` vybere binárku, `CHROME_ARGS` předává argumenty Chromium a `SHOTS` je existující cílová složka snímků.

**PASS:** Chromium s myší a v mobilní emulaci s dotykem prošlo tažení, změnu směru během držení, zastavení po ukončení gesta, šest prken, stavbu, výstup a restart. Samostatný řez chatrčí také prošel svým testem. Safari na skutečném iPhonu nebylo ověřeno.

## Postava, louka, nastavení (prosinec 2026)

- **Postava** `art/survivor_rig.glb` je MakeHuman (MPFB, CC0) se skutečnou kostrou `game_engine` (53 kostí), vytváří ji `art/mpfb_survivor_rig.py`. Pohyb řídí `survivor.js` procedurálně: klid (dýchání, rozhlížení), chůze/běh podle rychlosti (kolena, lokty, protirotace trupu), sbírání prken v podřepu, stavba v kleku s kladivem (1,5 s), lezení po žebříku; prolínání mezi stavy. Starší `survivor_mh.glb` (tuhé končetiny) zůstává jako záloha.
- **Zem** míchá v shaderu tři CC0 skeny Poly Haven podle masky z `grass.js`: lesní hrabanka (`forest_leaves_02`), louka (`leafy_grass` → `ph_meadow*.webp`) a vyšlapaná hlína (`forest_ground_04`).
- **Tráva**: instancované trsy zakřivených stébel + kvítky na loukách, vítr a rozhrnování kolem postavy ve vertex shaderu, stíny i z trávy.
- **Nastavení** (ozubené kolo vpravo nahoře): posuvník *Detail (LOD)* 1–4 (hustota trávy a podrostu, rozlišení vykreslování) a *Stíny* 0–3 (vypnuté / 1024 / 2048 měkké / 4096 měkké). Ukládá se do `localStorage` (`korunari.prvniNoc.grafika`).
- Vizuální snímky: `node spikes/prvni-noc/visual-shots.cjs URL` (louka, chůze, nastavení, stíny, FPS pro LOD 1 a 4).

## Výtvarný styl hry: „Zlatý podzim“ (schváleno)

Výchozí vzhled je pixelový filtr varianta **A** z `pixelfilter.js`: vykreslení v polovičním rozlišení se zvětšením bez vyhlazení, teplá zlatá korekce barev, posterizace (14 úrovní) s jemným Bayerovým ditherem, napůl přimíchaná paleta 20 barev a lehké ztmavení hran. V nastavení jde vypnout přepínačem *Pixelový filtr*; `?filtr=0` ho vypne, `?filtr=b|c` ukáže zamítnuté varianty (Mech a mlha, Retro soumrak). Srovnávací snímky: `node spikes/prvni-noc/filter-shots.cjs URL`.

> Aktuální stav a další kroky: `../../HANDOFF.md`, herní koncept `../../GAME_DESIGN.md`, úkoly `../../TASKS.md`.
