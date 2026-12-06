# Textury Korunářů

Originální procedurální pixelartové RGB násobicí mapy, vytvořené bez cizích podkladů. Texturu v materiálu násobte základní barvou. Neutrální šeď zachovává odstín barvy, lokální tónování znázorňuje rez, mech a saze. Každá textura má 64 × 64 texelů a ve hře pokrývá asi 6,4 × 6,4 m (jeden texel ≈ jeden pixel obrazu při velikosti pixelu 3×). Motivy se přes hranice převádějí pomocí modulo a lze je opakovat v obou osách. Pro ostré pixely použijte filtrování nearest.

| Soubor | Použití | Typická barva |
|---|---|---|
| `wood_planks.png` | Ošoupaná a poškozená podlaha plošin | `0xc8874a` |
| `wood_wall.png` | Stěny z prken se zatékáním, mechem a záplatami | `0xa8743c` |
| `wood_beam.png` | Trámy a sloupy se suky a stopami sazí | `0x6b4224` |
| `bark.png` | Kůra obřích smrků s mechem | `0x8a4a2a` |
| `ground_grass.png` | Lesní tráva s vyšlapanými místy a střepy | `0x4caf3a` |
| `ground_dirt.png` | Udusaná cesta s kolejemi a kalužemi | `0x8a6a44` |
| `metal_rust.png` | Rezavý vlnitý plech se záplatami a dírami | `0x7a8a96` |
| `concrete.png` | Poškozený panelový beton a rezavá výztuž | `0x9a9a9a` |
| `stone.png` | Hrubé kamenné bloky s mechem | `0x7a7f8a` |

`preview.png` ukazuje násobení typickou barvou: vlevo 2 × 2 dlaždice zvětšené 2×, vpravo 3 × 3 dlaždice v původním rozlišení. Náhled používá nearest bez interpolace.

Generátor vyžaduje Python 3 a Pillow. Z kořene projektu jej spusťte:

```bash
python3 tools/gen_textures.py
```

Pevný seed zajišťuje opakovatelnost; spuštění přepíše generované PNG v této složce.
