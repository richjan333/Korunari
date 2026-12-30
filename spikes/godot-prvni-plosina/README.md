# Korunáři — první plošina (Godot 4)

Samostatná statická scéna pro Godot 4.7.2. Není součástí webové hry, nemění její uložené hry a neobsahuje gameplay. Scéna obsahuje pouze první otevřenou plošinu kolem jednoho stromu, žebřík a postavu v lidském měřítku, bez chaty a pozdější základny.

## Spuštění

    /usr/bin/godot --path /home/rich/Korunari/spikes/godot-prvni-plosina

Projekt lze otevřít v editoru Godotu přes `project.godot` a spustit F5. Výchozí `scene_v2.tscn` obsahuje kořen a skript; deterministický obsah, terén, instance GLB a světlo skript sestaví při spuštění. To není staticky rozložený strom uzlů v editoru. Původní `scene.tscn` a `scene.gd` zůstaly beze změny; F6 spustí právě otevřenou scénu. Dokument `STINY-20261220.md` popisuje iterace, stíny a diagnostické příkazy.

Vygenerování nového obrázku vyžaduje reálný grafický renderer a funkční displej, nikoliv `--headless`:

    /usr/bin/godot --display-driver x11 --rendering-method gl_compatibility --audio-driver Dummy --path /home/rich/Korunari/spikes/godot-prvni-plosina -- --capture /absolutni/cesta.png

Přidej `--detail` za `--` pro bližší kompozici. Při screenshotu se proces po vykreslení ukončí. `screenshots/` obsahuje skutečné snímky z Godot viewportu; dřívější iterace dokumentují ladění, nikoli odlišné scény.

## Kontroly a export

    /usr/bin/godot --headless --editor --path /home/rich/Korunari/spikes/godot-prvni-plosina --quit
    /usr/bin/godot --headless --path /home/rich/Korunari/spikes/godot-prvni-plosina --script res://tools/test_scene.gd
    /usr/bin/godot --headless --path /home/rich/Korunari/spikes/godot-prvni-plosina --script res://tools/test_shadow_scene.gd
    /usr/bin/godot --headless --path /home/rich/Korunari/spikes/godot-prvni-plosina --export-pack Linux /absolutni/cesta.pck

Pro samostatnou nativní binárku jsou nutné odpovídající exportní šablony Godotu. Exportní preset je připraven pro Linux; PCK není samostatná spustitelná aplikace. Výsledek závisí na GPU a ovladači, zejména průhledné jehličí je tvořené skutečnými ploškami s alfa materiálem.

## Assety

Kopie z `spikes/prvni-noc/art` jsou umístěné uvnitř projektu pro přenositelnost: procedurální smrky a první plošina z `blender_assets.py`; kapradí, kameny, pařez a větve jsou od Poly Haven (CC0), stejně jako textura lesní hrabanky; postava je MakeHuman/MPFB s kostrou (CC0). Kůra a dřevo jsou původní textury projektu. Texturu jehličí vytváří místní `tools/make_needles.py`; používá se na plochách 3D smrků, nikoli jako kulisa scény.

Jde o malířsky nasvícenou aproximaci reference s dostupnými assety, nikoli její přesnou reprodukci. Výchozí nová scéna má při vytváření skutečně prořezané spodní trojúhelníky větví hlavního stromu; nejde o herní nástroj ani měnící se počasí. Husté větve zůstávají na okrajích záběru.
