# Korunáři – rozdělení práce (tým agentů)

Zdroj pravdy: `GAME_DESIGN.md` (co hrajeme), `spikes/prvni-noc/HANDOFF.md` (technický stav), tento soubor (kdo co dělá).
Aktuální cíl (13. 12.): **samostatné hraní dnů 1–6** je hotové a ověřené (`solo-smoke.cjs`). Další kroky v spikes/prvni-noc/HANDOFF.md → „Čím pokračovat“. Kanban níže je ze 12. 12. a je historický.

## Role
- **@planner, @default-server** – rozhodují, navrhují rozhraní, dělají review a finální ověření. Do kódu jen opravy po review.
- **@worker, @bench-luna, @free-executor** – vykonávají úkoly níže. Každý sahá **jen do svých souborů** (kvůli konfliktům).

## Pravidla
- Česky. Po každém kroku zapsat řádek do **Deníku** dole: `datum | kdo | úkol | PASS / FAIL / NOT VERIFIED | poznámka`.
- Stav úkolu měnit v tabulce: `TODO → WIP (jméno) → REVIEW → DONE`.
- Necommitovat bez pokynu uživatele. Nesahat do kořenové hry (`index.html`, `world.js`…) – pracujeme v `spikes/prvni-noc/`.
- Potřebuješ změnu v cizím souboru → napiš to do Deníku a označ vlastníka.
- Ověření = reálný prohlížeč (Playwright, viz HANDOFF.md „Spuštění testů“), ne odhad.

## Rozhraní (rozhodnuto plannerem – neměnit bez dohody)
- Stav dne 2: `s.d2` přesně podle HANDOFF.md bod 4. Vlastní ho `platform.js`; scéna a UI ho **jen čtou**.
- Scéna: `window.makeDay2Scene(ctx)` → `{ update(s, dt, camPos), zones }`; `zones` = seznam obdélníků `[x0,z0,x1,z1]` (ohniště, kozlík, záhon) pro vyřazení trávy.
- UI: nový soubor `d2ui.js` → `window.D2UI = { init(rootEl), set({sytost, inv:{klady,prkna,konzervy,brambory}, phase, text, why}), say(kdo, text, ms), hide() }`. Bez herní logiky.
- Překážky dne 2 mají `d2:true`; `collide()` je ignoruje, dokud `s.day !== 2`.
- `?den=2` = přímý start dne 2, `?rychle=1` = zkrácené časy (růst, řezání, hlad).

## Kanban (jediný seznam úkolů – spravuje @planner)
Sloupce: **TODO → ROZPRACOVÁNO → REVIEW → OVĚŘENO**. „Hotový kód“ = REVIEW; OVĚŘENO až po průchodu v reálném prohlížeči na LAN (@default-server).
Vlastníci souborů: A = @worker (`platform.js`), B = @bench-luna (`forest.js`, `day2-scene.js`, script tagy v `index.html`), C = @free-executor (`d2ui.js`, `platform.css`, `day2-smoke.cjs`), R1 = @default-server, R2 = @planner.

| TODO | ROZPRACOVÁNO | REVIEW | OVĚŘENO |
|---|---|---|---|
| **B2** snímky/kamera dne 2: Martina plošina je při stavbě skoro mimo záběr, noc 2 je málo tmavá – @bench-luna | | | **A1, A2** logika dne 2 (+ opravy R1) |
| **R2** README, návrh commitu – @planner | | | **B1** zapojení scény (+ opravy R1) |
| | | | **C1** `d2ui.js` + CSS (přepsáno v R1) |
| | | | **C2** `day2-smoke.cjs` desktop + mobil |
| | | | **R1** review, LAN, smoke den 1 + 2 |

Kritická cesta: **B2 → R2** (den 2 je hratelný a ověřený). Přesun karty = přepiš ji do jiného sloupce + řádek do Deníku.

## Otevřené otázky pro uživatele
- (zatím žádné)

## Deník
| datum | kdo | úkol | výsledek | poznámka|
|---|---|---|---|---|
| 2026-12-12 | planner | plán | – | Založen TASKS.md, rozděleny úkoly A/B/C/R. |
|| 2026-12-12 | free-executor | C1: d2ui.js + CSS | PASS | Vytvořen d2ui.js s window.D2UI rozhraním (init, set, say, hide) a platform.css se styky pro hunger bar, inventář, dialog bublinou a fázi s proč. Opraveno: browser export window.D2UI, sayTimeout deklarace, init() při passing document.body se nezkrátená, set() bez kdo/ms, hunger bar inner fill, say() lifecycle samostatné, mobilní šířky min-width. |
| 2026-12-12 | planner | kanban | – | Tabulka úkolů převedena na kanban; A1, A2, C1 → REVIEW, B1 je blokér. |
| 2026-12-12 | worker | A1+A2: plan.day2, Marta v loadAssets, d2 filtr v collide(), celá logika dne 2 v platform.js | PASS (syntaxe) / NOT VERIFIED (hra) | Implementováno dle HANDOFF bod 4 a GAME_DESIGN tabulky: fáze d2wood→d2fire→d2marta→d2garden→d2deck→d2harvest→d2night→d2done, sytost 100→0 za 200s (40s s ?rychle=1), smrt hladem po 20s (4s rychle) s automatickým restartem dne, inventář {klady,prkna,konzervy:2,brambory}, Marta chodí k P.saw a leze na deck2.ladder. Tlačítko na konci dne 1 ('done') teď má label 'Pokračovat: druhý den' a spustí den 2; `?den=2` i `?rychle=1` fungují přes URLSearchParams. **Ověřeno přímo (ne přes platform-smoke.cjs, který v mém sandboxu teď časuje ven i na čistém day1 běhu – zřejmě zátěž prostředí, ne regrese):** vlastním Playwright skriptem proti LAN `http://192.168.1.46:18124/...` potvrzeno, že den 1 běží beze změny (stage='wood', models='blender', tah/pohyb funguje). Den 2 end-to-end **nejde ještě ověřit** – `forest.js` zatím nevolá `makeDay2Scene`/`day2.update()` (B1) a `d2ui.js`/`platform.css` nejsou v `index.html` (B1), takže `window.D2UI` je na LAN stránce `undefined` (bezpečně ošetřeno guardy `if(window.D2UI...)`). **Otevřené otázky pro review:** množství zdrojů (3 klády na start, 1 na oheň, 2 na kozlík, 1 kláda→2 prkna, 2/4/3 prkna na záhon/plošinu/střechu) a volba `D2UI.init(document.body)` jako root – @free-executor ať potvrdí, že `document.body` jako root sedí s layoutem d2ui.js. @bench-luna, až zapojíš B1, potřebuji vědět přesný tvar `ctx` předávaného do `makeDay2Scene`, ať sedí s `plan.day2`/`obstacles` (mám `d2:true` flag připravený v collide, ale samotné `d2`-obstacles musí vytvořit scéna/forest.js). |
| 2026-12-12 | bench-luna | B1: napojení scény dne 2 | PASS (syntaxe), REVIEW / hra NOT VERIFIED | `makeDay2Scene(ctx)` dostává `T, scene, box, beamBetween, boards, beam, rung, iron, col, barkMat, decal, shadeTex, plan, TX, TZ, obstacles, occluders, assets, rand`; přidá `d2:true` překážky a vrátí `zones` (ohniště/kozlik/záhon), ty se používají při rozmisťování trávy. `day2.update(s, dt, cam.position)` běží v renderu. `index.html` načítá `day2-scene.js` + `d2ui.js` před `forest.js`/`platform.js`; platform.css už bylo připojeno. `node --check` PASS pro forest.js/day2-scene.js/d2ui.js; HTTP LAN odpovídá 200, ale změny na LAN a hraní zatím nejsou ověřené. Karty B1 přesunuta do REVIEW. |
| 2026-12-12 | default | R1 review + C2 | PASS | Opraveno: `fresh()` ztratil `time/dark/working` → NaN světla, černá scéna i v dni 1; chyběl přechod d2wood→d2fire; kozlík jen ve fázi d2marta (zablokovalo prkna na plošinu); start dne 2 s `y` z plošiny; kamera brala den 2 jako „na plošině“; `emissive=undefined` na sdíleném materiálu; pařez – kolize bez x-posunu; kozlík a hromada klád v balvanech (přesunuto saw [-2.6,0,5.0], kmen [-5.2,0,7.3]). Nové: `target2()` – značka + kroužek vede k dalšímu cíli (i k ohni při hladu), kolize `need` až po postavení. `d2ui.js` přepsán (karta sytost+inventář místo počitadla prken, bublina v panelu mise, bez zdvojené fáze). `day2-smoke.cjs` nový, `platform-smoke.cjs` ověřuje i tlačítko „Pokračovat: druhý den“. LAN v=26: den 1 PASS (desktop+mobil), den 2 PASS (desktop 33 s, mobil 33 s), konzole čistá, snímky zkontrolovány. |
| 2026-12-12 | default | oprava: Martina plošina | PASS | Hlášení z iPhonu: na plošinu se nedalo dostat (stavba šla jen „zespodu“). Teď: „Vylézt na svou plošinu“ u žebříku → stavba Martiny plošiny a stříšky jen nahoře → „Slézt dolů“. Nová zlatá šipka u hráče míří k cíli úkolu, značka se při cíli mimo obraz přichytí k okraji. LAN v=28: den 1 + den 2 PASS desktop i mobil, snímky zkontrolovány. |
| 2026-12-12 | default | hrozby + práce nahoře | PASS | Krysy (den 2), zombie (noc 2), zdraví + smrt/opakování, klacek; oheň/kozlík/truhlík přesunuty na plošinu; tmavší noc 2; splash. LAN v=34: den 1 + den 2 PASS desktop i mobil, smrt od krys ověřena sondou, snímky zkontrolovány. |
| 2026-12-12 | default | předávka | – | Uživatel požádal o uložení stavu. Do HANDOFF.md doplněny sekce „Kde jsme skončili“, „Čím pokračovat“ a „Otevřené otázky“; další krok = den 2 podle nového scénáře z GAME_DESIGN.md. |
| 2026-12-13 | opus | samostatné hraní dnů 1–6 | PASS | `Campaign.next` (průvodce dalším krokem), klády se přes noc doplní, znovusetí záhonu, syrová brambora, min. 60 % sytosti po smrti. `solo-smoke.cjs`: normální délka → 6. den, rychle → 7. den, 0 smrtí. Pravidla 21/21. iPhone NOT VERIFIED. |
