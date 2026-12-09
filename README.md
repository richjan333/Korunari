# Korunáři

Post-apo idle hra v prohlížeči. 3D scéna vykreslená jako pixel art (Three.js).

Žiješ na základně v korunách obřích smrků. Dole se těží dřevo a šrot, v noci tam chodí mrtvoláci.
Hra má 10 levelů: Smrkový les, Rozpadlá vesnice, Sídliště, Zahrádka, Starý mlýn, Lom a kovárna, Obrana, Drezína, Kolonie a Rudý měsíc.

## Hraní
- Online: GitHub Pages (`index.html` v kořeni repozitáře), jen pro jednoho hráče.
- Vlastní server s multiplayerem: `python3 server.py [port]` (výchozí 18080, jen standardní knihovna Pythonu).
  Server vydává soubory hry a na `/ws` drží místnosti pro multiplayer.

## Multiplayer (až 4 hráči)
- Tlačítko **Spolu** → Založit místnost → kód (např. `K7QX`) pošli ostatním, nebo jim pošli odkaz `…/?room=K7QX`.
- Vidíte se navzájem v jednom lese, chat klávesou T nebo Enter.
- Zatím (fáze 1) má každý svůj postup: stavby, batoh a víčka se nesdílejí.
- Kód: `server.py` (místnosti, přeposílání zpráv), `net.js` (klient). Hra mu zpřístupňuje `window.KOR`.

## Android
- `manifest.webmanifest` + `sw.js`: hru jde přes HTTPS nainstalovat na plochu jako aplikaci (PWA).
- Do Google Play ji půjde zabalit jako TWA (Bubblewrap), viz poznámky v historii vývoje.

## Ovládání
- WASD / šipky, nebo táhni myší či prstem.
- Sekání, sběr a boj běží samy, stačí stát u věci.
- Barevné čtverce: žlutý staví, zelený prodává, oranžový bere suroviny, modrý vydává, fialový je žebřík.

Postup se ukládá do localStorage prohlížeče.

## Návrhář (klávesa B)
- Trámy, sloupy, podlahy, schody, žebříky, lanovka, šachta, světla a nábytek, viz `build.js`.
- **Zdi (E9):** Zeď, Okno a Dveře po metrech na hranách buněk. Zeď se kreslí z rohu do rohu (max 8 m) a pokračuje
  z konce, Esc kreslení ukončí. V patrech potřebuje podlahu aspoň z jedné strany, jinak spadne. Dveřmi se dá projít,
  zdí ani oknem ne (hráč, nepřátelé i cesty pomocníků). Zdi mezi kamerou a hráčem se zkrátí na sokl.
- **Elektřina (E10, `power.js`):** zdroj je solár, jeho svorka je na rozvodnici na východní stěně chatrče.
  Spotřebiče jsou Žárovka (svorka u paty) a Svítidlo na zeď. Tlačítko *Elektřina* přepíná režim světa:
  - *základní*: se solárem svítí všechno, dráty nejsou potřeba,
  - *pokročilá*: spotřebič jede, jen když k němu vede drát od rozvodnice (pod proudem modrý, jinak šedý).
- **Drát:** kliká se bod po bodu na líc zdi (mřížka 12,5 cm), horní hranu zdi (přehození na druhou stranu),
  podlahu, svorky nebo jiný drát (odbočka). Klik na svorku či drát spojí a ukončí, Enter ukončí, Esc zahodí.
  Úsek mezi body max 4 m, cena 1 klubko drátů za 3 m. Nástroj zapne **detailní pohled** (ostré vykreslení,
  přiblížení; ručně klávesa V). C sníží všechny zdi před hráčem.

## Svět (E11)

Svět je asi 4× větší (`WB` v `index.html`: x −95…175, z −100…100). Na západě za původním lesem je hustý **divoký les** (2300 stromů ke kácení,
mýtina se čtyřmi obřími smrky na druhou základnu, lovecká chata), na severozápadě **jezero** s molem a rybářskou boudou a **bažina** (bahno zpomaluje, mlha).
Za mostem na jih od trati je **vrakoviště** (auta, šrot, psi), za zátarasem **továrna** (železo, ozubená kola) a **vojenský areál** s bunkrem,
který hlídají obrnění mrtvoláci (typ `brute`, 7 životů, neshoří ve dne). Obsah se generuje vlastním seedem, takže původní svět zůstal stejný.
Stromy jsou v blocích 40×40 m, stín vrhají jen bloky u hráče. Minimapa: malá = výřez ~110 m kolem hráče, klik = celý svět, neprozkoumané je ztmavené.
Bitmapa prozkoumání se ze starých savů převede (`_eb` v `saveExp`). Pomocníci hledají cestu po skryté mřížce (A*, `KW.navSet/navPath`).

## Textury povrchů (Vzhled)

Post-apo textury v `textures/` (64×64, generuje `tools/gen_textures.py`) se skládají do jednoho atlasu 3×3 a násobí barvu materiálu.
Druh textury vybírá shader podle výsledné barvy pixelu a tvaru plochy: hnědá vodorovná = prkna, hnědá hranatá svislá = prkenná zeď nebo trám,
zaoblená svislá = kůra, zelená = tráva, šedá = plech nebo beton, rudá = rez, na zemi hnědá a písková = hlína.
Mapuje se ve světových souřadnicích podle dominantní osy normály, jeden texel odpovídá zhruba jednomu pixelu (při 3×), takže textura nezrní.
Textury mají stavby a stromy (define `KTEX`) a zem (`KGND`), postavy a předměty ne. Volba Vypnuté / Jemné / Výrazné se ukládá do `kor_tex`.

## Zvuk (`audio.js`)

Všechny zvuky se syntetizují přes WebAudio, hra nemá žádné zvukové soubory. `sfx(k)` v `index.html` dál řeší síť a ztlumení,
samotný zvuk hraje `KA.play(k, {d, dx})` (d = vzdálenost pro ztišení, dx = strana pro stereo). Efekty: sekání, šrot a kov, kámen,
kopání, víčka, stavba, zranění, výstřel, zásah a skolení nepřítele, úkol, level, stmívání, sténání mrtvoláka a štěkot psa.
Ambient (`KA.tick`, 4× za sekundu) míchá vítr a šumění listí (silnější v divokém lese a nahoře na plošině), vodu u jezera,
bažinu, hukot v podzemí a náhodné drobnosti: ptáky ve dne, cvrčky a vytí v noci, žáby v bažině, kapky pod zemí.
Nejbližší mrtvolák v okolí občas zasténá a pes štěká, obojí podle vzdálenosti a ze správné strany.
Ve *Vzhledu* jsou posuvníky Hlasitost / Efekty / Okolí (`kor_vol`) a tlačítko Zvuk (`kor_mute`).

## Testy
`tests/run-all.sh` spustí dočasný server na portu 18099 a všechny `tests/*.cjs` (Node + Playwright), nebo jen zadané (`tests/run-all.sh tests/sound.cjs`).
Proměnné: `PW` (cesta k playwright-core), `CHROME` (binárka prohlížeče) a `CHROME_ARGS`. `PW` a `CHROME` se dohledají samy (npx cache, globální npm, ms-playwright, systémový chromium). Bez GPU běží SwiftShader,
který je pomalý a časové testy na něm padají; s GPU třeba:
`CHROME_ARGS="--use-angle=vulkan --enable-features=Vulkan --ignore-gpu-blocklist"`.
