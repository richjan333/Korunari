# Samostatná grafická iterace V3

Varianta je v `scene_v3.tscn` a rozšiřuje zachovanou `scene_v2.gd`. Předchozí scénu, snímky ani výchozí spouštěnou scénu nemění. V3 upravuje tón kůry a dřeva, přidává jemnou atmosférickou mlhu a vícebarevné 3D podzimní listí na terénu. Nejde o nový 3D model lesa nebo věrnou reprodukci předlohy. Statická ukázka vzniká při spuštění skriptem, není rozložená na editovatelné objekty v editoru.

Spuštění:

    godot --path /home/rich/Korunari/spikes/godot-prvni-plosina res://scene_v3.tscn

Ověření:

    godot --headless --path /home/rich/Korunari/spikes/godot-prvni-plosina --script res://tools/test_scene_v3.gd

Snímek `screenshots/iterace-v3.png` je skutečný render z Godotu 4.7.2 v Xpra, OpenGL Compatibility na softwarovém rendereru llvmpipe; není důkazem výkonu nebo identického vzhledu na GPU. Starší GPU snímek verze V2 je v `screenshots/stiny-20261220/05-detail.png`.
