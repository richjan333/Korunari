# Korunáři – návrh vizuálního vylepšení „na úroveň AAA“ (22. 12. 2026)

Výchozí stav: Three.js **r128** (WebGL), ACES tone mapping, jedno směrové slunce + hemisféra + fill, lineární mlha, PCF soft stíny, CC0 textury (Poly Haven), modely z Blenderu, pixelový filtr „Zlatý podzim“ (2× pixely, posterizace, Bayer dither, paleta 20 barev). Platí: **PC má prioritu, mobil teď ne.**

## Realistický cíl
Skutečné AAA (fotogrammetrie, mocap, týmy artistů) v prohlížeči nedáme. Dosažitelný a pro hru lepší cíl je **„stylizované AAA“ v duchu Valheimu**: hrubší textury a lehce pixelový obraz, ale **moderní světlo** – volumetrická mlha, paprsky slunce, měkké AO, záře ohně, silná atmosféra denní doby. Filtr „Zlatý podzim“ zůstává, jen dostane pod sebe kvalitní render.

## Co teď nejvíc brzdí dojem (ze snímků)
1. **Noc je téměř černá a nečitelná.** Chybí měsíční světlo, teplé ostrůvky světla a silueta lesa proti obloze.
2. **Postava svítí tyrkysově** – barva mimo paletu, vypadá jako placeholder a přebíjí scénu.
3. **Jehličí = šum.** Alpha-test karty + dither dělají v korunách „sněhový šum“; koruny jsou tmavé a ploché, chybí prosvětlení listů.
4. **Chybí kontaktní stín (AO)** – plošiny, kmeny a kapradí „plavou“, nesedí na zem.
5. **Plochá hloubka:** lineární mlha bez výškové složky, žádné paprsky světla, žádná obloha mezi korunami.
6. **Na PC je vidět dotykový joystick** a HUD působí jako ladicí panel.

## Fáze 1 – rychlé výhry (dny, velký efekt)
| # | Změna | Proč |
|---|---|---|
| 1 | **Noční osvětlení:** studené měsíční směrové světlo (modrošedé, slabé), světlejší obloha než les, teplý bodový zdroj u ohně a luceren se **stíny a mihotáním** | noc musí být temná, ale čitelná; oheň = bezpečí = vizuální kotva |
| 2 | **Přebarvit postavy** do palety (zemité khaki, olivová, rezavá, šedomodrá) + jemný rim light, aby byly čitelné | konec placeholder dojmu |
| 3 | **Jehličí:** dither v filtru tlumit podle masky (nebo nedithrovat vysokofrekvenční plochy), alpha-to-coverage + menší alphaTest, odstín jehličí náhodně per instance, **průsvitnost** (back-light) v shaderu | konec šumu, koruny začnou „žít“ |
| 4 | **SSAO/GTAO** (SAOPass/SSAOPass) před pixel filtrem | objekty sednou na zem |
| 5 | **Výšková mlha** (exponenciální, hustší dole) + barva mlhy podle denní doby | hloubka lesa, zároveň motiv „dole je nebezpečno“ |
| 6 | **Bloom** jen na emisivní věci (oheň, lucerny, jiskry) | teplo a fokus |
| 7 | Skrýt joystick při myši/klávesnici, kurzor nad interaktivními věcmi | PC-first |

## Fáze 2 – render pipeline (týdny)
- **Upgrade Three.js r128 → aktuální** (moduly, nový color management, `PMREMGenerator`, lepší stíny, volitelně **WebGPURenderer + TSL**). Je to základ všeho ostatního; vyžaduje přepnout `GLTFLoader`/shadery a projet smoke testy.
- **Kaskádové stíny (CSM)** – ostré stíny u postavy, dosah do dálky.
- **Image-based lighting:** HDRI oblohy (Poly Haven) → environment map pro odlesky a ambient, mění se s časem.
- **Fyzikální obloha + mraky** (Sky shader, pomalé mraky, hvězdy v noci), plynulé **LUT gradingy** pro ráno / den / soumrak / noc / déšť.
- **Volumetrické paprsky slunce** mezi kmeny (god rays / raymarch v mlze nízkého rozlišení) – nejsilnější „wow“ obrázek pro les.
- **Pořadí post-procesu:** scéna → AO → volumetrika → bloom → grading LUT → pixel filtr → vinětace. Filtr až na konci, aby pixelizoval hotový obraz.
- **Profil výkonu:** předvolby Nízká/Střední/Vysoká/Ultra, cíl 60 FPS na PC; LOD + impostory pro vzdálené smrky, KTX2/Basis textury, meshopt komprese.

## Fáze 3 – art pass (assety)
- **Style guide** (1 strana): paleta, texel density (např. 256 px/m), míra opotřebení, tloušťka obrysů, referenční obrázky.
- **Stromy:** nové smrky s lepšími větvemi (vrstvené karty + hrubá geometrie), mech a lišejník na severní straně kmenů, kořeny vrostlé do terénu.
- **Plošiny a stavby:** variabilita prken (délka, odstín, prohnutí), hřebíky, provazy, opotřebení na hranách, mech na starých stavbách, stav „rozestavěno“ (lešení, nedokončená prkna).
- **Terén:** decaly (pěšiny, popel u ohniště, kaluže po dešti), kameny a pařezy s blendem do země, spadané jehličí na plošinách.
- **Postavy:** detailnější modely s oblečením a výbavou (batoh, nástroj), odlišné siluety (Marta, Věra, Jirka…), **mocap animace** (Mixamo / CC0 knihovny) místo čistě procedurálních + IK nohou na žebřících a nerovné zemi, jednoduchá mimika/mrkání.
- **Nepřátelé:** zombie a krysy s výraznou siluetou a svítícíma očima v noci (čitelnost hrozby ve tmě).
- **Potok:** flow-map voda, pěna u kamenů, odlesky oblohy, mokré kameny.

## Fáze 4 – atmosféra a „juice“
- **Částice:** padající jehličí a listí, prach v paprscích, světlušky a jiskry v noci, kouř z ohně stoupající nad koruny (vidí ho Marta!).
- **Déšť:** kapky + šikmé pruhy v mlze, **mokré materiály** (nižší roughness, tmavší), kapání ze střech, kaluže, blesky osvětlující les.
- **Vítr** jednotně pro trávu, kapradí, koruny, plachty a provazové lávky (houpání lávky pod postavou).
- **Stavební feedback:** prkna „dopadnou“ na místo s lehkým squash, prach, zvuk; ghost náhled s barvou platné/neplatné polohy.
- **Kamera:** jemné zpomalení a přiblížení u důležitých momentů (příchod přeživšího, první noc), lehký DOF tilt-shift v přehledu osady.
- **UI:** diegetičtější HUD (dřevo/papír, ruční písmo pro nadpisy), ikonky surovin, plynulé přechody; panel zúžit, ať víc vynikne scéna.

## Doporučené pořadí
1. Fáze 1 body 1–4 (noc, barvy postav, jehličí, AO) – největší rozdíl za nejméně práce.
2. Upgrade Three.js – bez něj je další práce stavěná na starém základu.
3. Volumetrika + obloha + LUT po denních dobách.
4. Art pass stromů a postav.

## Rozhodnutí k udělání
- **Zůstat u Three.js, nebo přejít do Godotu 4?** (spike `spikes/godot-prvni-plosina/` existuje.) Godot 4 dává hotové SDFGI/VoxelGI, volumetrickou mlhu, kaskádové stíny a lepší výkon; web export je ale slabší a prototyp by se přepisoval. Pro „AAA vzhled“ je Godot silnější, pro hraní v prohlížeči na LAN Three.js.
- **Míra pixelace:** ponechat 2× pixely, nebo přejít na jemnější (1,5×) s ostřejším detailem?

## Three.js vs Godot – rozbor (22. 12. 2026)

Fakta z projektu: prototyp `spikes/prvni-noc` má ~7 700 řádků JS a ~150 Playwright testů/smoke; hra běží v prohlížeči na LAN i veřejně (Caddy, `janca.hopto.org`), multiplayer přes WebSocket (`net.js`, `server.py`). Godot 4.7.2 je nainstalovaný, GPU AMD RX 9060 XT. Godot spike `spikes/godot-prvni-plosina` běží v režimu **Compatibility** (GLES3) – tedy **bez** SDFGI, volumetrické mlhy, SSAO, SSIL a SSR. Jeho snímky proto neukazují, co Godot umí naplno.

**Klíčové omezení:** Godot 4.7 exportuje na web jen přes WebGL 2 / Compatibility renderer. Forward+ (SDFGI, volumetrika…) v prohlížeči oficiálně nejede; WebGPU backend je jen experimentální mimo hlavní větev. Godot ve webu by tedy vypadal **stejně nebo hůř** než vylepšené Three.js.

| | Three.js (upgrade + WebGPU) | Godot 4 Forward+ (desktop) | Godot 4 web |
|---|---|---|---|
| Strop vzhledu | vysoký, ale GI, volumetriku, AO skládáme sami (TSL, post-processing) | **nejvyšší „zadarmo“:** SDFGI, volumetrická mlha, SSAO/SSIL, TAA/FSR, editor světel | jako WebGL, bez pokročilých efektů |
| Hraní v prohlížeči / LAN / odkaz | **ano**, beze změny | ne – stahuje se aplikace (Linux/Windows) | ano, ale velký wasm a slabší výkon |
| Kód a testy | zůstanou, upgrade r128 → aktuální je refaktor, ne přepis | **kompletní přepis** logiky (GDScript), testy znovu | kompletní přepis |
| Multiplayer | funguje (`net.js`) | přepsat (ENet/WebSocket v Godotu) | přepsat |
| Nástroje pro art | Blender → GLB, vše v kódu | editor scén, materiálů, animací, částic – rychlejší iterace vzhledu | totéž |
| Riziko | střední (upgrade knihovny) | vysoké (týdny–měsíce bez nových funkcí hry) | vysoké a bez vizuálního zisku |

### Doporučení
1. **Teď zůstat u Three.js** a udělat Fázi 1 + upgrade. Design hry se pořád mění a hra v prohlížeči je její silná stránka. Přepis by zmrazil vývoj gameplaye.
2. **Levný test, než se rozhodne natrvalo (~1 den):** přepnout Godot spike na `forward_plus`, zapnout SDFGI, volumetrickou mlhu, SSAO a stejnou scénu vyfotit vedle Three.js po Fázi 1. Rozhoduje se pak podle skutečných snímků, ne odhadu.
3. **Přejít do Godotu jen tehdy**, když bude rozdíl na snímcích zásadní **a** bude v pořádku, že se hra stahuje jako aplikace (konec hraní přes odkaz). Rozumný okamžik je až po ustálení pravidel hry (kapitoly 1–3), ne uprostřed.

## Ověření
Každý krok ověřit srovnávacími snímky (`visual-shots.cjs`, `filter-shots.cjs`, `night-shots.cjs`) před/po ve stejné pozici a denní době a měřením FPS na PC při předvolbě Vysoká.
