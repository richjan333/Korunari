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

## Testy
`tests/run-all.sh` spustí dočasný server na portu 18099 a všechny `tests/*.cjs` (Node + Playwright).
Proměnné: `PW` (cesta k playwright-core), `CHROME` (binárka prohlížeče) a `CHROME_ARGS`. Bez GPU běží SwiftShader,
který je pomalý a časové testy na něm padají; s GPU třeba:
`CHROME_ARGS="--use-angle=vulkan --enable-features=Vulkan --ignore-gpu-blocklist"`.
