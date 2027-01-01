# Korunáři v Godotu – jak je hra postavená

Desktopová hra (Godot 4.7.2, GDScript, Forward+, klávesnice a myš). Žádný web ani mobil. Co hra dělá, určuje `ZADANI.md` (kapitoly a karty K01–K35).
Původní webová verze je jen předloha: `../spikes/prvni-noc/` (pravidla, vzhled, modely). Kód se nekopíruje, píše se nativně pro Godot.

## Vrstvy
- `scripts/core/` – sdílený základ: `Balance` (všechna čísla), `WorldMap` (stromy, místa), `GameState` (celý stav jako prostá data), `GameAction`, autoload `Hra` (čas, akce, signály), autoload `Snimek`. **Mění jen hlavní vývojář.**
- `scripts/rules/` – pravidla: statické funkce nad `GameState`, bez uzlů a bez vzhledu. Moduly `tick/actions/morning/goal` volá `Hra` (viz hlavička `hra.gd`).
- `scripts/world/`, `scripts/people/`, `scripts/ui/` – vzhled a ovládání. Čtou `Hra.s`, poslouchají signály, stav mění jen přes pravidla.
- `scripts/main.gd` poskládá díly podle cest v `PARTS`; díl je skript dědící z Node/Node3D/CanvasLayer, který si vše postaví sám v `_ready()`.

## Zásady
- Typovaný GDScript, tabulátory, identifikátory anglicky, komentáře a všechny texty hry česky. Krátce a čitelně, žádné zbytečné vrstvy.
- Výdej surovin: `s.pay(cost)` – nejdřív kontrola všeho, pak odečtení. Nic nesmí záviset na FPS.
- **Jeden vzhled pro jeden druh věci.** Ohniště, louč, lampa i plošina vypadají a svítí stejně všude, bez ohledu na to, kde stojí hráč. Žádná zjednodušená náhrada „mimo plošinu hráče“.
- **Nejvyšší grafika je základ.** SDFGI, stíny, objemová mlha, SSAO/SSIL, TAA, husté porosty. Nižší úrovně (LOD, stíny) se odvodí ubíráním později, proto počty a dosahy drž v konstantách nahoře ve skriptu.
- Nálada: zlatý podzim, nízké teplé slunce, dlouhé stíny, lehká mlha; noc tmavomodrá a čitelná, teplé světlo ohňů a lamp. UI: `#202820`, text `#F2E9D3`, jantar `#F4BD60`, červená jen nebezpečí.
- Materiály: PBR textury v `assets/tex` a `assets/props`; nic nesmí vypadat jako jednobarevný plast.

## Příkazy
- Testy: `tools/testy.sh` (vše, i s importem) nebo `tools/testy.sh test/test_x.gd`. Testy dědí z `GutTest`, soubor `test/test_<modul>.gd`.
- Snímek z GPU bez okna: `tools/snimek.sh res://scenes/demo/x.tscn /abs/cesta.png --snimku=180 [--cas=noc]`; vlastní přepínače scéna čte `Snimek.arg("cas", "den")`. Snímek si vždy prohlédni nástrojem Read.
- Hra: `godot --path .` (přepínač `-- --hra` přeskočí menu).
- Návody: `skills/<téma>/SKILL.md` (MIT/Apache-2.0, cizí obecné návody; přednost má tento soubor).
