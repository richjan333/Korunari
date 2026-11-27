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
