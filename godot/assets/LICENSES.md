# Zdroje a licence pohybů a postav

Všechno níže je CC0 1.0 (volné dílo, bez povinnosti uvádět autora): https://creativecommons.org/publicdomain/zero/1.0/

| Soubor ve hře | Zdroj | Licence a ověření |
|---|---|---|
| `people_anim.glb` (klipy idle, talk, walk, jog, crouch, hammer, interact, table, sit, sitTalk, swing, hit) | Universal Animation Library [Standard], Quaternius: https://opengameart.org/content/universal-animation-library (stránka autora https://quaternius.com/packs/universalanimationlibrary.html) | CC0: stránka OpenGameArt i `License.txt` v balíku, ověřeno 30. 12. 2026 |
| `people_anim.glb` (klipy fold, rail, no, yes, lantern, carry, harvest, plant, water, chop, eat, rise, zidle, zwalk, zscratch) | Universal Animation Library 2 [Standard], Quaternius: https://opengameart.org/content/universal-animation-library-2 (https://quaternius.com/packs/universalanimationlibrary2.html) | CC0: stránka OpenGameArt i `License.txt` v balíku, ověřeno 30. 12. 2026 |
| `people/*.glb`, `survivor_rig.glb`, `marta_rig.glb` (těla, oblečení, vlasy, boty, kůže) | MakeHuman system assets (balík `makehuman_system_assets_cc0`) přes doplněk MPFB pro Blender: https://static.makehumancommunity.org/mpfb.html | CC0: https://static.makehumancommunity.org/about/license.html (základní assety) a hlavičky souborů balíku („explicitly released as CC0“), ověřeno 31. 12. 2026; samotný doplněk (GPL) se do hry nedostává |
| opasek, brašny, batoh, šátky, čepice, kapuce, nástroje, krysy | vlastní, generované skriptem `mpfb_people.py`, případně kódem v `survivor.js` a `threats.js` | vlastní práce |

Převod: `anim_retarget.cjs` čte jen data rotací z GLB balíků a ukládá je na vlastní kanonickou kostru, síť figuríny se nepřebírá.
Potisk a barevné pruhy z triček MakeHuman skript zamalovává.

Velikost stahovaných podkladů postav: celkem 17,6 MB (klipy 0,4 MB, devět modelů 17,2 MB), tedy o 12,5 MB víc než dva původní modely (5,1 MB). Hned při startu se stáhne 6,6 MB (hrdina, Marta, nakažený, klipy), ostatní modely až s příchodem obyvatele.

# Licence grafických podkladů

## Rozšířený les (Poly Haven, CC0 1.0)
Staženo 30. 12. 2026 z polyhaven.com, zmenšeno a převedeno skripty `les_assets.py` a `les_vetev.py` (Blender). Barvy jsou bez zapečeného světla. Listy břízy a buku, borka břízy, borůvčí, houby, autobus, posed a šrot jsou vlastní tvorba v `forest-extra.js`.

| Soubory | Zdroj | Licence |
|---|---|---|
| `les_atlas.webp`, `les_vetev.webp` | https://polyhaven.com/a/fir_sapling, https://polyhaven.com/a/fir_sapling_medium, https://polyhaven.com/a/pine_sapling_small | CC0 |
| `les_props.glb` | https://polyhaven.com/a/dead_tree_trunk_02, https://polyhaven.com/a/tree_stump_02, https://polyhaven.com/a/rock_moss_set_02 | CC0 |
| `les_bark_brown_02*.webp` | https://polyhaven.com/a/bark_brown_02 | CC0 |
| `les_pine_bark*.webp` | https://polyhaven.com/a/pine_bark | CC0 |
| `les_bark_platanus*.webp` | https://polyhaven.com/a/bark_platanus | CC0 |

## Povrchy staveb a stromů (Poly Haven, CC0 1.0)
Staženo 30. 12. 2026 z polyhaven.com (1k JPG), zmenšeno a převedeno do WebP; do barvy je přimíchané zastínění spár, látka je odbarvená.

| Soubory | Zdroj | Licence |
|---|---|---|
| `ph_bark*.webp` | https://polyhaven.com/a/pine_bark | CC0 |
| `ph_timber*.webp` | https://polyhaven.com/a/rough_wood | CC0 |
| `ph_rust*.webp` | https://polyhaven.com/a/rusty_metal_02 | CC0 |
| `ph_cloth*.webp` | https://polyhaven.com/a/rough_linen | CC0 |
