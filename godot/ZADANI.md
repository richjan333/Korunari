# KORUNÁŘI: kompletní zadání hry

Tento dokument je úplné zadání. Nemáš k dispozici žádný jiný zdroj, kód ani obrázky. Vše potřebné je zde.

---

## 0. Jak se zadáním pracovat

**Co vzniká:** klasická 3D hra pro jednoho hráče na PC, vytvořená v **Godotu 4** (GDScript). Spouští se jako samostatný program, ovládá se klávesnicí a myší. Hráč přežívá v postapokalyptickém lese tím, že staví osadu z plošin v korunách stromů.

Dokument popisuje hlavně **jak se hra chová**. Vnitřní řešení (scény, uzly, skripty) je na tobě.

**Pravidla práce**

1. Práce je rozdělená na karty v kapitole 20. Dělej jen zadanou kartu a kapitoly, na které odkazuje.
2. Po každé kartě musí jít hra spustit a vše předchozí musí dál fungovat.
3. Karta je hotová, až platí její „Hotovo, když“ a Godot nehlásí chyby.
4. Čísla v dokumentu jsou závazná. Drž je pohromadě na jednom místě, ať se dá hra snadno vyvažovat.
5. Když něco není určeno, zvol nejjednodušší řešení a uveď ho jednou větou u karty.
6. Všechny texty ve hře jsou česky.

**Technické minimum**

- Pravidla hry (suroviny, čas, lidé, nálada) drž odděleně od vzhledu, aby šla měnit bez zásahu do grafiky.
- Všechny modely slož z jednoduchých tvarů. Žádné stažené soubory nejsou potřeba.
- Nic nesmí záviset na počtu snímků za sekundu.

---

## 1. O čem hra je

Svět po pádu civilizace. Voda a krysy roznesly horečku. **Nakažení** v noci bloudí lesem, nespí a skoro neumí šplhat. Dole na zemi už není bezpečno, nahoře v korunách ano. Hráč uteče lesem na mýtinu, postaví první plošinu na smrku a z jednoho nouzového přístřešku postupně vytvoří **osadu v korunách** propojenou žebříky a mosty.

**Hlavní smyčka:** potřeba → sběr nebo výprava na zem → stavba nahoře → noví lidé pomáhají → další potřeba.

**Rytmus dne:** ráno zpráva o noci → den na práci → varování před soumrakem → večer u ohně → spánek nahoře → další ráno.

**Zásady, které nesmíš porušit**

- Každá stavba řeší konkrétní potřebu (jídlo, spánek, déšť, světlo, obrana).
- Země je nebezpečná, plošina bezpečná. Nikdo nepřátelský nikdy nevyleze nahoru.
- **Klády a prkna jsou dvě různé suroviny.** Klády se sbírají a topí se jimi. Prkna vznikají řezáním klád.
- Oheň spaluje klády. Jídlo se musí vypěstovat nebo najít.
- Boj je jen nouzový: klacek krysu odežene. Obrana znamená hlavně utéct nahoru.
- Smrt neznamená konec hry, jen opakování dne od rána.
- Nedokončený úkol nikdy nesmí zabránit jít spát. Úkoly jsou rady, ne povinnosti.
- Osadníci nikdy neumírají a při nájezdu nejsou zraněni.

**Vzhled:** zlatý podzim. Smrkový les, jantarové listnáče, teplé nízké slunce, dlouhé stíny, lehká mlha. V noci tmavomodrá a teplé světlo ohně a lamp. Low-poly. UI: tmavě zelená `#202820`, text `#F2E9D3`, zvýraznění jantarová `#F4BD60`, červená jen pro nebezpečí.

---

## 2. Svět a souřadnice

- Osy `x`, `z` leží na zemi, `y` je výška (stejně jako v Godotu). Jednotka = 1 metr. Terén je rovný, `y = 0`.
- Hratelná oblast: `x` od −30 do 44, `z` od −7,5 do 44. Mimo ni hráč nesmí. Stromy a plošiny mohou stát i dál (záporné `z`).
- Kmeny a velké objekty na zemi jsou kruhové překážky; postava se podél nich posune (klouže).

**Stavební stromy** `[x, z]`

- Hlavní smrk: `[-2.73, -2.57]`, poloměr kmene 0,6.
- Další (poloměr 0,4): `[-5,1.78] [0.84,-5.36] [-6.65,-5.82] [-4.59,-9.35] [-8.68,-1.94] [0.31,-9.26] [-9.59,2.08] [-8.48,-11.38] [-11.48,-7.11] [-4.87,-13.59] [1.14,-13.22] [-14.27,-0.47] [5.99,-4.95]`
- Zbytek světa vyplň ozdobnými stromy, ale ne do 1,5 m od míst v tabulkách níže a ne na trasu útěku.

**Dílna** je první plošina: obdélník `x −3.48…−0.48`, `z −3.32…−0.32` (3 × 3 m), výška 3,2 m, hlavní smrk prochází jejím rohem. Pata žebříku na zemi `[-0.73, 0.28]`.

**Místa na zemi**

| Místo | Pozice [x, z] | Od dne | Co dá |
|---|---|---|---|
| 6 hromad klád | `[5.2,3] [-5.2,7.3] [1,7.4] [-8.1,6.8] [3.1,11.6] [9.4,8.5]` | 2 | 6 klád každá, ráno se doplní na 6 |
| Kameny | `[1, 3.8]` | 2 | kameny na ohniště, jednou |
| Plachta | `[13.2, 16.6]` | 2 | 1 plachta, jednou |
| Tábořiště | `[-13.4, 13.2]` | 3 | 3 konzervy, jednou |
| Hlína | `[3.8, 5.8]` | 3 | hlína pro 1. záhonek, jednou |
| Potok | `[6.45, 4.6]` | 3 | viz kap. 5; od dne 4 jednou sud a vědro |
| Dynamo | `[6.1, 9.2]` | 4 (po sudu) | dynamo a 30 m kabelu, jednou |
| Dodávka | `[12.2, -2.2]` | po vodním kole | 8 součástek, jednou |
| Kůlna | `[-24, 37]` | 5 | 4 osivo, 12 hřebíků, 2 plachty, jednou |

---

## 3. Ovládání, kamera, obrazovka

- **WASD / šipky:** pohyb vzhledem ke kameře. Alternativně tažení myší po scéně (plovoucí joystick).
- **Q / R:** otáčení kamery. Kolečko přibližuje.
- **E:** hlavní akce (první v seznamu). **Esc:** zavře okno.
- Kamera perspektivní, šikmo shora (asi 45–50°), plynule sleduje hráče. Když je hráč pod plošinou, plošiny nad ním zprůhledni; stejně tak koruny a kmeny mezi kamerou a hráčem.

**Obrazovka**

- *Nahoře:* den, fáze a čas do setmění; zdraví, sytost, únava; batoh (kg z 3 kg); zásoby; počet lidí, nálada, obrana.
- *Vlevo:* karta s jediným aktuálním cílem a šipka či značka v terénu, která k němu vede.
- *Dole:* tlačítka akcí dostupných u hráče (dosah 1,2 m, stejné patro). Když akci nelze provést, tlačítko je šedé a **říká proč** („Chybí 2 prkna“).
- *Panel Osada* (klávesa O): zásoby, lidé a jejich role, Martina fronta práce, stavění, obrana, výpravy.
- *Dialogy:* jméno, text, 1–4 odpovědi. Hlášky postav jako bubliny asi 6 s.
- Hlavní menu: **Pokračovat / Nová hra / Nastavení**; při pauze i **Zpět do hry**. Nová hra nad uloženou se ptá na potvrzení.
- Při otevřeném editoru, dialogu nebo menu čas stojí.
- Akce s trváním ukazuje kruhový nebo pruhový postup; odejitím z dosahu se zruší a nic nestojí.

---

## 4. Co si hra pamatuje

Všechno v tomto seznamu se ukládá a po načtení musí být přesně stejné:

- **Čas:** číslo dne, fáze (den / noc / spánek), kolik dne uplynulo.
- **Hráč:** poloha a patro, zdraví, sytost, únava, který odpočinek dnes využil.
- **Batoh a zásoby:** počty všech surovin a jídel z kapitol 5 a 6, voda ve vědru.
- **Osada:** plošiny, žebříky, mosty, střechy, nábytek s polohou a otočením, nábytek ve skladu, objednávky ve frontě, kabely.
- **Vybavení:** palivo každého ohniště, růst a zalití každého záhonku, obsah každého regálu, voda ve sběrači, náboj baterií.
- **Svět:** zbytek klád v hromadách, co už bylo sebráno (jednou / který den).
- **Lidé:** Marta a její stav, osadníci, jejich role, lůžka, nálada a počet hladových dní; čekající host a den příštího příchodu.
- **Obrana:** body každého prvku, pořadí příštího nájezdu.
- **Příběh:** splněné cíle, stav finále a kapitol, učiněné volby.

---

## 5. Suroviny

| Surovina | Kde se bere | K čemu je |
|---|---|---|
| klády | hromady, Jirka, role Dřevo | palivo, řezání, stavba |
| prkna | 1 kláda → 2 prkna (řeže Marta, 3 s) | skoro vše |
| hřebíky | kůlna, výpravy, obchodník | plošiny, elektřina, obrana |
| šrot | výpravy, lesní nálezy | ohniště, elektřina |
| součástky | dodávka, výpravy, obchodník | elektřina, rádio |
| plachty | les, kůlna, výpravy | střechy |
| kabel (m) | dynamo, obchodník | propojení elektřiny |
| voda (vědro, max 1) | potok, sběrač | zalévání |
| osivo | kůlna, nouzově potok | záhonek |

**Hmotnost v batohu, pohodlný limit 3 kg:** konzerva 0,4 · brambora 0,25 · pečená 0,25 · kořínky 0,25 · maso 0,4 · osivo 0,05 · hřebík 0,05 · šrot 0,5. Ostatní suroviny nic neváží. Nad limitem jde hráč pomaleji (×0,68), nic nezahazuje.

**Sběr klád:** hráč stojí do 0,9 m od hromady, automaticky 1 kláda za 1,1 s. Sbírat nejde, když je krysa blíž než 1,5 m.

**Potok**

- *Naplavená konzerva:* od dne 3, 1× denně.
- *Nouzové kořínky:* 1× denně; jen když má hráč sytost pod 50 a nikde žádné jídlo: sytost +45.
- *Nouzové osivo:* 1× denně, jen když nikde není osivo ani brambora: +1 osivo.
- *Nabrat vodu:* potřebuje vědro.

**Výpravy za šrotem** (každé místo 1× denně; prohledání stojí 6 sytosti, musí zbýt alespoň 20)

| Místo | Pozice | Od | Kořist |
|---|---|---|---|
| Rezavý plot | `[-7.5, 13]` | den 3 | 2–3 hřebíky, 1 plachta, 1 šrot |
| Vrak vozíku | `[-12.5, 23.5]` | den 5, po kůlně | 3–4 hřebíky, 1 šrot, každý 4. den součástka |
| Zřícený přístřešek | `[-19.5, 33]` | den 5, po kůlně | 3–4 hřebíky, 2 šrot, součástka při `den % 5 == 2`, plachta při `den % 6 == 0` |
| Lesní haraburdí | 2 náhodná místa denně | den 3 | 1–2 šrot, zdarma |

**Východní les** (od dne 3)

| Místo | Pozice | Obnova | Efekt |
|---|---|---|---|
| Borůvky | `[29, 11]` | 2 dny | +10 sytosti |
| Posed | `[37.6, 22.4]` | 3 dny | 2 klády, 2 hřebíky, −6 sytosti |
| Koryto | `[27.4, 34]` | 3 dny | 3 hřebíky, 1 součástka, 2 šrot, −6 sytosti |
| Autobus | `[36.8, -1.5]` | 4 dny | 1 součástka, 1 konzerva, −8 sytosti |

---

## 6. Hráč

- **Zdraví** 0–100, **sytost** 0–100, **únava** 0–1.
- Rychlost chůze: `3.45 × (1 − 0.45 × únava) × (přetížen ? 0.68 : 1)` m/s. Sprint 5,1 m/s jen v úvodním útěku.
- Sytost klesá o 0,06 za sekundu ve dne. Na 0 hráč zemře.
- Nahoře na plošině se ve dne léčí 2 zdraví za sekundu (s ošetřovnou 4). Na zemi se neléčí.
- **Smrt:** krátké ztmavení a důvod, potom se načte ranní záloha téhož dne; sytost bude alespoň 60.

**Jídlo** (jíst jde kdykoli z batohu)

| Jídlo | Sytost | Podmínka |
|---|---|---|
| konzerva | +45 | |
| maso | +40 | |
| pečená brambora | +35 | sytost pod 95 |
| kořínky | +25 | |
| syrová brambora | +15 | sytost pod 60 |

Vsedě na židli u stolu +10 navíc.

**Odpočinek** (každý druh nábytku 1× denně): židle −0,10 únavy; lavice −0,15; drobnosti (stolička, bedýnka, podnožka) −0,05; zdřímnutí ve vlastní posteli (3 s) −0,20.

---

## 7. Čas, noc a ráno

- Den 1 je scénář (kap. 8). Den 2 trvá 310 s, další dny 520 s. V nastavení nabídni zrychlený režim: 170 s.
- Při 72 % dne varování „Slunce klesá, vrať se nahoru“. Světlo plynule přechází do večera.
- Na konci dne nastane **noc a trvá, dokud hráč nejde spát**. Akce „Jít spát“ je na plošině u postele, bez postele kdekoli na dílně. Dříve lze použít „Ukončit den dříve“.
- Spánek: 2,4 s tma, potom nové ráno.
- **Déšť:** v noci dne 2, 4 a potom od 7 každou třetí (7, 10, 13…).

**Ranní výpočet, přesně v tomto pořadí**

1. `den += 1`, čas 0, únava 0, denní omezení se vynulují, hromady klád na 6.
2. Hráč spal bez postele → únava 0,3 a zdraví −8.
3. Pršelo a postel nemá střechu → únava +0,2 a zdraví −12. (Zdraví po bodech 2–3 nejméně 1.)
4. Pršelo a stojí sběrač → voda +3 pod střechou, jinak +2, max. 3.
5. Vyhodnotí se, kdo včera nejedl, a nálada (kap. 13).
6. Ranní přínosy osadníků (kap. 13).
7. Obchodník, příběh, výsledek nájezdu.
8. Uloží se **ranní záloha**.
9. Zobrazí se ranní zpráva: co se stalo, co přibylo, kdo přišel či odešel.

Růst záhonku a hoření běží jen ve dne v reálném čase hry.

---

## 8. První den: útěk

Krátký scénář na 1–2 minuty. V menu nabídni „Přeskočit útěk“ (rovnou den 2).

1. Šest krátkých textových obrazů (jdou přeskočit): horečka z vody a krys → město ztichlo → nakažení nespí → rádio z ústavu v lese opakuje čísla → kdo zůstal dole, nepřežil → „Dole už není bezpečno.“
2. Hráč začíná v `[-27, 23]` a běží po vyznačené stezce lesem obloukem k mýtině `[2, 6]`, asi 20 s sprintem. Rozděl ji na 5 úseků.
3. Honí ho 2 nakažení (1,55 m/s) a krysy (2,45 m/s). Když jsou dál než 15 m, zrychlí na 4,5, aby zůstal tlak. Kousnutí nejvýš jednou za 1,3 s: krysa −10, nakažený −25.
4. **Padlý strom:** držením E 1,4 s přeleze (nakažení ho musí obejít), nebo ho hráč oběhne.
5. **Hlídka:** 2 nakažení přejdou přes cestu rychlostí 2,4. Hráč se schová za označený kmen (do 1,15 m) a počká, nejdéle 9 s.
6. Chycení = návrat na začátek posledního úseku, ne na začátek hry.
7. Na mýtině pronásledovatelé ztratí stopu. Hráč posbírá **6 prken** (0,22 s kus) kolem `[-4.2, 3.8]`.
8. U hlavního smrku akce „Postavit plošinu“ (6 prken, 1,5 s) → vznikne **dílna** se žebříkem.
9. Vyleze nahoru (1,9 s). Dole 5 s hledají, nevylezou, odejdou. „Jít spát“ → den 2.

---

## 9. Dny 2–6: postup hrou

Tyto kroky ukazuje karta cíle. Nic není povinné, hráč může dělat věci v jiném pořadí.

**Den 2: oheň a Marta**

1. Sebrat kameny a alespoň 1 kládu. Na dílně postavit **ohniště** (kameny + 1 kláda, 1,55 s).
2. Kouř přiláká **Martu** (52, truhlářka). Dojde k žebříku, řekne „Viděla jsem kouř. Můžu k tobě nahoru?“ a čeká. Pustit nahoru, nebo odložit (přijde zítra znovu).
3. Marta si sama za 3 s postaví **kozlík** a začne řezat klády na prkna.
4. Ze 4 prken vyrobí 2 postele (hráčovu a svou, 3 s).
5. Najít plachtu a se 2 kládami zastřešit dílnu; v noci bude pršet.

**Den 3: jídlo.** Konzervy, hlína. Záhonek (2 prkna + hlína). Odemkne se editor plošin a Martina fronta. První brambora do záhonku: s hlínou hráč dostane 1 osivo.

**Den 4: voda, první osadník.** Sud a vědro, sběrač vody (sud + 2 prkna, 1,8 s). Dynamo. Přijde první host (kap. 13).

**Den 5: kůlna a obrana.** Výprava ke kůlně, elektřina, obranné prvky.

**Den 6+:** obchodník, finále (kap. 17).

**Oheň a vaření**

- Palivo 0–1, plné vyhoří za 90 s. Přiložit 1 kládu lze pod 0,65 a doplní na 1.
- Brambora se peče 10 s, pokud oheň hoří. V kotlíku je hned hotová.
- Oheň svítí a mihotá, vyhaslý jen doutná.

**Záhonek**

- Zasadit 1 osivo nebo 1 bramboru. Roste 240 s; zalitý roste ×2,2 (zalití platí do rána, stojí 1 vodu).
- Sklizeň 4 brambory. Ukaž 4 viditelné fáze růstu.

---

## 10. Marta a její fronta práce

- Bere materiál z hráčova batohu a ze všech regálů, ke kterým vede cesta; nejdřív z regálů.
- Dělá jednu věc naráz. Když na první práci chybí materiál, přeskočí ji a udělá první možnou.
- **Materiál se odečte až při dokončení**, ne při objednání.
- Když nemá zakázku, řeže klády na prkna, dokud nějaké jsou.
- Zakázku z editoru provede takto: vyrobí (1,7 s) → odnese na místo → namontuje (2,4 s). Plošina 3,2 s, střecha 2,05 s, vodní kolo 2,4 s.
- Objednaný kus má na plošině rezervované místo a zobrazí se průsvitně. Objednávku lze zrušit. Je-li místo zablokované, přesune se na nejbližší volné.
- Na místo skutečně dojde: po plošinách, mostech a žebřících. V noci spí.
- Až přijde Jirka, přebírá z fronty vždy další volnou zakázku souběžně s Martou. Dva lidé nikdy nedělají na stejné.

---

## 11. Plošiny

Hlavní stavební systém hry. Vše se řeší v **editoru** (panel Osada → Stavět): pohled shora na mřížku, stromy jako kruhy, stávající plošiny jako obdélníky, okamžitý náhled, cena a důvod, proč to případně nejde.

**Nová plošina**

- Hráč vybere strom, výšku **3,2 / 5,0 / 6,8 / 8,6 m**, rozměry **1,5–6 m po 0,5 m** a polohu kmene: střed / okraj / roh. Buňka mřížky = 0,5 m.
- V místě kmene vznikne otvor o poloměru `kmen + 0,15`. Plošina smí obejmout více stromů. Okraj plošiny nesmí protínat kmen.
- **Převis** = vzdálenost nejvzdálenějšího rohu od nejbližšího kmene: do 2,2 m bez vzpěr; do 3,5 m se u každého vzdálenějšího rohu přidá vzpěra; nad 3,5 m stavbu odmítni.
- Dvě plošiny se smějí půdorysně překrývat jen s výškovým rozdílem alespoň 1,75 m.
- Plošina musí být žebříkem nebo mostem spojená s hotovou plošinou či se zemí.

**Cena**

```
prkna   = max(2, ceil((plocha − plocha otvorů) × 0.6))
klády   = 1 + počet vzpěr
hřebíky = vzpěry == 0 ? 1 : max(1, ceil(vzpěry / 2))
žebřík  : + ceil(výškový rozdíl / 1.1) prken
most    : + ceil(délka × 1.2) prken, a 1 kláda, je-li delší než 3 m
```

Kontrola včetně žebříku ze země na 3,2 m: 2,5 × 2,5 se stromem uprostřed = 7 prken, 1 kláda, 1 hřebík. 4 × 4 uprostřed = 13 prken, 5 klád, 2 hřebíky.

**Spojení**

- *Žebřík ze země:* jen na plošiny do výšky 3,6 m.
- *Žebřík mezi plošinami:* rozdíl 0,3–2,2 m, místa se musí půdorysně dotýkat nebo překrývat; na horní plošině je otvor nebo výstup přes okraj.
- *Most:* rozdíl výšek do 0,35 m, délka 0,3–6 m, rovný, neprochází kmenem.
- Lezení je akce E u paty či vrcholu, trvá 1,9 s. Po mostě se chodí normálně.

**Zbourání:** jen hotovou plošinu, na které nic dalšího nezávisí, bez kabelů a s prázdnými regály. Nábytek se vrátí do skladu. Dílnu zbourat nejde.

**Střecha:** 2 klády + 2 prkna + 1 plachta; první střecha dílny jen 1 plachta + 2 klády. Plošina nad jinou (do 2,5 m) funguje jako střecha pro to, co zakrývá celé.

**Pohyb postav:** každá plošina je mřížka buněk, země je volná plocha s překážkami. Žebříky a mosty jsou hrany grafu. Cestu hledej nejdřív po grafu plošin (BFS), potom po buňkách plošiny (BFS). Hráč nesmí spadnout, okraj ho zastaví.

---

## 12. Nábytek

Umisťuje se v editoru na buňky 0,5 × 0,5 m, otáčí se po 90°.

**Pravidlo umístění:** buňky jsou volné (ne kmen, ne ústí žebříku či mostu, ne jiný nábytek). Po umístění musí zůstat ze všech ústí průchod (BFS po volných buňkách) ke všem ostatním ústím a alespoň k jedné sousední buňce každého kusu nábytku. Jinak odmítni: „Zablokovalo by to průchod.“

| Kus | Buňky | Cena | Účinek |
|---|---|---|---|
| Ohniště | 2×2 | 3 šrot (první: kameny + kláda) | teplo, vaření |
| Kotlík | 1×1 | zdarma, získáš s prvním ohništěm | vaření ihned; vlastní palivo, 1 kláda na 90 s |
| Kozlík | 2×1 | první zdarma od Marty, další 1 kláda | řezání |
| Postel hráče, Marty | 1×2 | 2 prkna každá | spánek |
| Palanda | 1×3 | 5 prken | 2 lůžka pro osadníky |
| Regál | 2×1 | 2 prkna | společný sklad bez limitu; nejde odstranit plný |
| Stůl | 2×2 | 3 prkna | společné jídlo |
| Židle | 1×1 | 2 prkna | sezení, odpočinek |
| Lavice kolem kmene | 3×3 do L | 4 prkna | odpočinek |
| Záhonek | 2×1 | 2 prkna (první navíc hlína) | brambory |
| Sběrač vody | 1×1 | sud + 2 prkna | voda z deště |
| Louč | 1×1 | 1 prkno, 1 kláda | světlo |
| Lampa | 1×1 | 1 prkno, 2 hřebíky | elektrické světlo |
| Solární panel | 2×1 | 1 prkno, 1 šrot, 2 součástky | elektřina |
| Větrná turbína | 1×1 | 2 prkna, 2 šrot, 3 hřebíky, 3 součástky | elektřina |
| Baterie | 1×1 | 1 prkno, 2 hřebíky, 2 součástky | ukládá energii |
| Bedýnka, stolička, věšák, ptačí budka | 1×1 | 2 prkna | útulnost |
| Truhla | 2×1 | 3 prkna | útulnost |
| Podnožka, rámeček | 1×1 | 1 prkno | útulnost |

Elektrické kusy se odemknou po stavbě vodního kola. Všechny regály sdílejí obsah v panelu Osada, ale osadník bere jen z těch, ke kterým dojde. Do regálu se ukládá vše z batohu včetně prken a klád.

---

## 13. Osadníci

**Kapacita:** nejvýš 10 lidí včetně hráče a Marty. Počet míst = 2 (hráč a Marta) + lůžka v palandách.

**Příchod:** od dne 4, jeden host naráz. Objeví se ve dne mezi 5. sekundou a 55 % dne v `[7.5, 7.5]`, dojde k žebříku a čeká do setmění. Hráč si s ním promluví:

- *Přijmout* (jen s volným lůžkem) → další host nejdříve za 2 dny.
- *Odmítnout* → on sám se vrátí nejdříve za 2 dny, další host nejdříve zítra.

**Pořadí hostů**

| Jméno | Věk, profese | Vlastnost |
|---|---|---|
| Jirka | 34, dřevorubec | role Dřevo, pomáhá Martě stavět |
| Věra | 71, kuchařka | ráno hráči +10 sytosti |
| doktor Hrubý | 58, lékař | ráno hráči +15 zdraví, kratší nemoci |
| Bohouš | 49, tesař | ráno +1 prkno |
| Růžena | 63, zahradnice | ráno zalije záhonky |
| Ota | 41, hlídač | zkušená hlídka |
| Lenka | 29, stopařka | zkušená hlídka |
| Tomáš | 22, student elektro | pomáhá s rádiem |
| Kája | 12, dítě | jen Kuchyně, Zahrada nebo Volno |

Každý má 3–5 vlastních vět podle povahy. Marta: praktická, suchý humor. Jirka: málomluvný dříč. Věra: laskavá, komanduje. Hrubý: unavený, přesný. Kája: zvědavý.

**Jídlo:** od dne 4 každý kromě hráče sní denně 1 hotovou porci z dostupného regálu v pořadí pečená, kořínky, maso, konzerva. Dojde si pro ni, sedne ke stolu (židle do 2,5 m od stolu) a 8 s jí. Hráč jí sám. Po 3 hladových dnech v řadě osadník odejde; vrátí se, až bude v regálech alespoň `počet lidí + 1` porcí. **Marta nikdy neodejde.**

**Nálada** každého 0–100, začíná na 50: najedl se +5; nejedl −10; jedl vestoje −5; večer u ohně +6. Nálada osady je průměr.

**Večer u ohně:** od 86 % dne se všichni sejdou kolem hořícího ohniště a sednou si do kruhu. Kdo vydrží 6 s, má +6 nálady. Vyhaslé ohniště první příchozí zapálí za 1 kládu. Osadníci si povídají v bublinách.

### Role

Každému kromě Marty a hráče nastaví hráč v panelu jednu roli. Změna platí hned.

**Síla** = 2; +1, když je v roli zkušený; −1, když včera nejedl nebo má náladu pod 40.

| Role | Zkušení | Co dělá |
|---|---|---|
| Dřevo | Jirka, Bohouš | denně až `síla × 2` klád. Jde na zem, bere 2 naráz (2,2 s na kládu), nese je ke kozlíku. Vychází před 72 % dne, končí v 86 %, vyhýbá se krysám do 4,2 m |
| Kuchyně | Věra | ráno upeče až `síla` brambor z regálů za 1 kládu; 1 bramboru nechá na sadbu; přestane, když je porcí dost pro všechny |
| Zahrada | Růžena | denně `síla` úkonů: sklidit, zasadit, zalít |
| Hlídka | Ota, Lenka | obrana `síla − 1`, celkem ze všech hlídek max. 2 |
| Volno | | nic; Věra i tak upeče 1 bramboru |

Jirka začíná v roli Dřevo, ostatní ve Volnu. Dospělému lze místo role zadat **sběr** (1 kořínky denně) nebo **lov** (1 maso denně); práce trvá 8 s a výsledek uloží do regálu.

Práce mají být **vidět**: postavy opravdu chodí, nesou klády, sedí, spí v posteli.

---

## 14. Nebezpečí

**Krysy** (ve dne, od dne 2, jen když je hráč na zemi)

- Nejvýš 2. První 9 s po sestupu, další po 16 s. Objeví se 10–13 m od hráče, ne v záběru těsně u něj.
- Rychlost 2,7 m/s, 2 životy. Kousnutí −10 jednou za 1,2 s (první 0,35 s po doběhnutí).
- Když hráč vyleze, 3 s čenichají pod žebříkem a utečou.
- **Klacek** (akce nebo mezerník): dosah 1,5 m, −1 život, omráčení 0,9 s a odhození.

**Nakažení** (v noci): 4 bloudí pod stromy rychlostí 1,05 m/s. Kousnutí −25 jednou za 1,2 s. Nelze je zabít ani nevylezou; pod žebříkem postávají. Noc na zemi je tedy skoro jistá smrt, ale útěk k žebříku musí být možný.

Kousnutí dej najevo: červený okraj obrazovky, otřes, text příčiny.

---

## 15. Obrana a nájezdy

Od dne 5 lze ve dne na zemi u žebříku postavit tři prvky:

| Prvek | Obrana | Cena | Oprava 1 bodu |
|---|---|---|---|
| Kůly | 3 | 3 klády | 1 kláda |
| Plechovkový poplach | 2 | 1 prkno, 2 hřebíky | 1 hřebík |
| Zábrana | 3 | 4 prkna, 3 hřebíky | 1 prkno |

Obrana osady = součet zbývajících bodů + hlídky (max. 2). Oprava vrací body do plné hodnoty.

**Nájezd:** v noci dne 7 a potom každý třetí den (7, 10, 13…). Síla `min(6, 2 + floor(pořadí / 2))`, pořadí od 0: tedy 2, 2, 3, 3, 4, 4, 5, 5, 6… Dva dny předem na něj hra upozorní a ukáže sílu a současnou obranu.

Vyhodnotí se po usnutí:

- **Obrana ≥ síla: ubráněno.** Jeden prvek ztratí 1 bod (2 při síle nad 4).
- **Obrana < síla: průnik.** `rozdíl = síla − obrana`. Ztratí se nejvýš `rozdíl` od každého druhu, max. 4 prkna, 3 klády, 2 jídla a nikdy víc než polovina zásoby. Nálada všech −8, prvek ztratí 1 bod.

Lidé se nikdy nezraní. Ranní zpráva řekne přesně, co se stalo.

---

## 16. Obchodník a elektřina

### Obchodník

Přijde ve dne 6 a potom každý třetí den (6, 9, 12…), stojí na `[-0.9, 5.9]` do soumraku. Měnou jsou suroviny.

| Id | Dáš | Dostaneš | Limit |
|---|---|---|---|
| A | 3 prkna | 4 hřebíky | 3× |
| B | 4 klády | 5 hřebíků | 2× |
| C | 8 prken | 6 m kabelu | 2× |
| D | 8 klád | 1 součástka | 2× |
| E | 14 prken | 1 součástka | 2× |
| F | 12 prken | 1 plachta | 1× |
| G | 4 brambory | 2 konzervy | 2× |
| H | 2 brambory | 3 osivo | 2× |

Nabídky se střídají: `A D F G H` → `B C E G F` → `A C D F H` → znovu.

### Elektřina

- **Vodní kolo** u potoka `[6.1, 7.2]`: dynamo + 4 prkna + 3 hřebíky. Dává stále 3 W.
- **Solární panel:** ve dne 2 W, za deště 1 W, v noci 0.
- **Turbína:** `[0,1,2,3,2,1,1,0,2,3][(den×3 + floor(čas/30)) % 10]` W.
- **Lampa** odebírá 1 W. **Baterie** má kapacitu 120, nabíjí a vybíjí nejvýš 2 jednotky za sekundu.
- **Kabely** se natahují v editoru klepnutím na dva kusy. Délka = přímá vzdálenost ve 3D × 1,06, zaokrouhlená nahoru, max. 24 m; spotřebuje stejně metrů kabelu. Odpojení vrátí všechen kabel. Dva zdroje nelze spojit přímo; lampy lze řetězit.
- Propojené kusy tvoří **ostrov** (souvislá komponenta grafu). Každý ostrov se počítá zvlášť: přebytek nabíjí baterie, nedostatek se z nich bere. Nestačí-li ani to, jas lamp = nabídka / poptávka.

---

## 17. Finále

**„Světlo pro ostatní“** (den 6+, stojí vodní kolo a kůlna je prozkoumaná)

1. V kůlně `[-24, 37]` najít plán majáku.
2. Na dílně postavit **stožár**: 8 prken, 4 klády, 6 hřebíků.
3. Přidat **reflektor**: 2 součástky, 1 plachta. Podmínka: zapojená svítící lampa a zapojená baterie.
4. Dvě **klidná rána** po sobě: předchozí den všichni jedli a hráč má sytost alespoň 50.
5. Ve dne maják rozsvítit: ubere 90 z baterií, potřebuje svítící lampu.
6. Ráno, jestli všichni jedli, přijde odpověď světlem z dálky: **„Viděli jsme vás. Je nás pět. — L.“** Závěrečná scéna a titulky. Jinak lze zkusit znovu.

**„Přístav v korunách“** navazuje: 6 lidí, 3 svítící lampy, 3 klidná rána po sobě → druhý epilog. Potom volná hra bez konce.

---

## 18. Příběhové kapitoly po finále

Rozšíření; dělej až po dokončení všeho předchozího.

**Kapitola 7: Pětka z autobusu.** Postav **rádio** (3 součástky, 2 prkna, 5 m kabelu) a zavolej Liborovi. Domluví balík na `[-14.6, 25.2]`: dones tam 6 jídel a 1 plachtu. Druhý den dohoda:

- *Nářadí:* dáš 10 prken; potom každé 3 dny dar 2 součástky + 3 hřebíky.
- *Jídlo:* dáš 4 brambory; potom každé 3 dny dar 2 konzervy + 1 osivo.

Dar čeká na vyzvednutí, ale nehromadí se.

**Kapitola 8: Třetí hlas** (2 dny po dohodě). Každou třetí noc rádio opakuje „12, 7, 31, 4“; nálada všech −4. Zapiš čísla a postav 3 antény na 3 různých stromech (každá 1 součástka, 2 prkna, 2 hřebíky). Signál antény podle výšky: na zemi 1; pod 4 m 2; pod 6 m 3; výš 4. Součet, s Tomášem +2: alespoň 8 = 3 stopy, alespoň 5 = 2 stopy, jinak 1. Stopy: *hlas jde z východu*, *z kopce*, *má vlastní proud*. Hráč vybere zdroj: hláska / sklad / **ústav (správně)** / vysílač. Omyl = další pokus zítra (s Tomášem hned). Odměna: předpověď deště a nájezdů.

**Kapitola 9: Ticho ve skladu** (2 dny potom). Jeden osadník dostane horečku: nepracuje, nálada −10 do vyléčení, nikdy nezemře. Výprava od `[14.2, -2.6]` do skladu ústavu, řešená dialogem:

- Vyrazit před 45 % dne. Trvá 30 % dne a stojí 25 sytosti.
- Vzít jednu věc: *jídlo* (1 porce, výprava stojí jen 10 sytosti), *světlo* (1 kláda, lze zkusit druhé dveře týž den), *prázdný batoh* (navíc 2 léky, plachta, 4 hřebíky, 2 součástky).
- Brána: Otův klíč zdarma / po rampě +8 % dne / protáhnout se −15 zdraví (potřeba alespoň 35).
- Dveře: kancelář / **sklep (správně, léky musí být v chladu a tmě)** / ochoz.
- Uvnitř záznam, že ústav o nákaze věděl. Volba: *říct to* (nálada −6 hned, +12 za 3 dny), nebo *mlčet* (+1 obrana s hlídkou, −10 za 6 dní).
- Po návratu vyléčit nemocného. Odemkne se **ošetřovna** (6 prken, 4 hřebíky, 1 plachta): léčení ×2. Jednou za 8 dní někdo nastydne (nálada −4) na 3 dny, s Hrubým na 2, s ošetřovnou na 1.

---

## 19. Ukládání a rady

**Ukládání** na disk: ručně z menu, automaticky ráno a při setmění. Drž dvě poslední automatické verze a ranní zálohu. Poškozený nebo neúplný zápis hru neshodí, použije se starší. Uložení nesmí být možné během umírání ani spánku.

**Karta cíle** ukáže první platnou položku:

1. je noc → jít spát
2. zdraví pod 35 → vylézt nahoru
3. sytost pod 40 → najíst se nebo najít jídlo
4. není osivo ani brambora → nouzové osivo u potoka
5. batoh nad 3 kg → uložit do regálu
6. kroky dne 2: kameny → ohniště → Marta → plachta → střecha → postele
7. v regálech je méně hotových porcí než lidí → uvařit
8. dnes je nájezd a obrana nestačí → posílit obranu
9. kroky dne 3 a 4: konzervy → hlína → záhonek → regál → sud → sběrač
10. čeká host → promluvit; chybí lůžko → palanda
11. kůlna → dynamo → vodní kolo → dodávka
12. finále, potom kapitoly
13. jinak „Rozšiř osadu“

---

## 20. Karty pro kanban

Každá karta je samostatný úkol. Sloupce: **Připraveno → Dělá se → Kontrola → Hotovo.** Do „Dělá se“ patří jen karta, jejíž závislosti jsou hotové. Do „Hotovo“ se přesune až po vyzkoušení ve spuštěné hře.

Milníky: **K01–K14** hratelný začátek · **K15–K22** stavění a výpravy · **K23–K30** živá osada · **K31–K35** příběh a dokončení.

Pro zkoušení přidej ve vývojové verzi skrytou nabídku: přejít na zvolený den s přiměřenými zásobami a hotovými předchozími kroky, zrychlit čas, přidat suroviny.

### K01 – Les, hráč a kamera

- **Co:** Mýtina s rovnou zemí a lesem, chůze hráče, kamera šikmo shora s otáčením a přiblížením, kolize s kmeny, hranice světa.
- **Kapitoly:** 2, 3
- **Závisí na:** –
- **Hotovo, když:** hráč chodí po mýtině, o kmeny se zastaví nebo po nich sklouzne, za hranici se nedostane.

### K02 – Menu a pauza

- **Co:** Hlavní menu, pauza, nastavení, konec hry. Čas při otevřeném menu stojí.
- **Kapitoly:** 3
- **Závisí na:** K01
- **Hotovo, když:** nová hra jde spustit, pozastavit a ukončit.

### K03 – Akce a stavový řádek

- **Co:** Horní řádek s hodnotami, akce klávesou E, šedé akce s důvodem, ukazatel průběhu, bubliny a dialogy s odpověďmi.
- **Kapitoly:** 3
- **Závisí na:** K01
- **Hotovo, když:** u zkušebního předmětu se akce objeví, proběhne a odejitím se zruší.

### K04 – Dílna a žebřík

- **Co:** Dílna rovnou stojí. Lezení po žebříku, chůze po plošině, zprůhlednění toho, co hráče zakrývá.
- **Kapitoly:** 2, 11
- **Závisí na:** K03
- **Hotovo, když:** hráč vyleze a sleze; z okraje nejde spadnout.

### K05 – Sběr a batoh

- **Co:** Hromady klád, suroviny, hmotnost batohu, zpomalení při přetížení.
- **Kapitoly:** 2, 5
- **Závisí na:** K03
- **Hotovo, když:** z hromady lze sebrat 6 klád; nad 3 kg hráč zpomalí.

### K06 – Den, noc a spánek

- **Co:** Plynutí dne, změna světla, varování před soumrakem, noc do usnutí, nové ráno, déšť, ranní zpráva.
- **Kapitoly:** 7
- **Závisí na:** K04
- **Hotovo, když:** den přejde v noc, noc sama neskončí, po spánku je další den a hromady jsou plné.

### K07 – Zdraví, sytost, únava

- **Co:** Hodnoty hráče, jídlo z batohu, léčení nahoře, vliv špatného spánku.
- **Kapitoly:** 6, 7
- **Závisí na:** K05, K06
- **Hotovo, když:** jídlo zvedá sytost podle tabulky a únava zpomaluje.

### K08 – Ukládání a smrt

- **Co:** Ruční a automatické uložení, ranní záloha, smrt vrací na ráno téhož dne.
- **Kapitoly:** 4, 6, 19
- **Závisí na:** K07
- **Hotovo, když:** po vypnutí a zapnutí hra pokračuje stejně; smrt vrátí ráno se sytostí alespoň 60.

### K09 – Krysy a klacek

- **Co:** Krysy ve dne na zemi, kousnutí, klacek, útěk krys, když hráč vyleze.
- **Kapitoly:** 14
- **Závisí na:** K07
- **Hotovo, když:** krysa kouše za 10, dvě rány ji zabijí, nahoru nevyleze.

### K10 – Nakažení v noci

- **Co:** Čtyři bloudící postavy pod stromy, pronásledování hráče na zemi.
- **Kapitoly:** 14
- **Závisí na:** K06, K07
- **Hotovo, když:** noc na zemi je velmi nebezpečná, na plošině bezpečná.

### K11 – Oheň a vaření

- **Co:** Ohniště z kamenů a klády, palivo, přikládání, pečení, kotlík.
- **Kapitoly:** 9, 12
- **Závisí na:** K05, K07
- **Hotovo, když:** plné palivo vydrží 90 s a brambora se upeče za 10 s.

### K12 – Příchod Marty a řezání

- **Co:** Marta přijde za kouřem, čeká u žebříku, postaví kozlík a řeže klády na prkna.
- **Kapitoly:** 9, 10
- **Závisí na:** K11
- **Hotovo, když:** z 1 klády jsou za 3 s 2 prkna; odložená Marta přijde další den.

### K13 – Postele a střecha dílny

- **Co:** Dvě postele, plachta v lese, zastřešení, vliv na noc.
- **Kapitoly:** 7, 9, 11
- **Závisí na:** K12
- **Hotovo, když:** s postelí a střechou hráč po dešti nepřijde o zdraví.

### K14 – Karta cíle

- **Co:** Jeden aktuální cíl podle pořadí v kapitole 19 a ukazatel cesty k němu.
- **Kapitoly:** 9, 19
- **Závisí na:** K13
- **Hotovo, když:** podle karty lze bez další nápovědy projít celý den 2.

### K15 – Editor: nová plošina

- **Co:** Pohled shora, výběr stromu, výšky, rozměru a polohy kmene, výpočet ceny, vzpěry, důvody odmítnutí.
- **Kapitoly:** 11
- **Závisí na:** K13
- **Hotovo, když:** ceny sedí s kontrolními příklady v kapitole 11 a převis nad 3,5 m je odmítnut.

### K16 – Žebříky a mosty mezi plošinami

- **Co:** Pravidla spojení, jejich cena, lezení a chůze přes ně.
- **Kapitoly:** 11
- **Závisí na:** K15
- **Hotovo, když:** hráč přejde po mostě a vyleze na vyšší plošinu.

### K17 – Chůze postav po osadě

- **Co:** Postavy hledají cestu přes zem, žebříky, plošiny a mosty.
- **Kapitoly:** 11
- **Závisí na:** K16
- **Hotovo, když:** Marta dojde na libovolnou spojenou plošinu; bez cesty počká a řekne to.

### K18 – Martina fronta práce

- **Co:** Objednávky, přeskakování prací bez materiálu, rezervace místa, stavba, zrušení, bourání plošin.
- **Kapitoly:** 10, 11
- **Závisí na:** K17
- **Hotovo, když:** Marta postaví objednanou plošinu s mostem a materiál se odečte jednou, až při dokončení.

### K19 – Nábytek

- **Co:** Katalog, umístění na mřížku, otáčení, kontrola průchodu, účinky odpočinku.
- **Kapitoly:** 6, 12
- **Závisí na:** K18
- **Hotovo, když:** kus, který by zablokoval průchod, editor odmítne.

### K20 – Regály a společné zásoby

- **Co:** Ukládání a vybírání, panel Osada, Marta bere materiál z dosažitelných regálů.
- **Kapitoly:** 10, 12
- **Závisí na:** K19
- **Hotovo, když:** Marta staví z materiálu v regálu; plný regál nejde odstranit.

### K21 – Záhonek a voda

- **Co:** Hlína, sázení, zalévání, růst, sklizeň, sud, vědro, sběrač, potok.
- **Kapitoly:** 5, 9, 12
- **Závisí na:** K20
- **Hotovo, když:** zalitý záhonek dozraje asi za 110 s a dá 4 brambory.

### K22 – Výpravy

- **Co:** Šrot, východní les, kůlna, lesní nálezy, nouzové jídlo a osivo.
- **Kapitoly:** 2, 5
- **Závisí na:** K09, K20
- **Hotovo, když:** každé místo dá správnou kořist a obnoví se ve správný den.

### K23 – Příchod osadníků

- **Co:** Hosté, přijetí a odmítnutí, palandy a kapacita, povahy a hlášky, spánek v lůžku.
- **Kapitoly:** 13
- **Závisí na:** K20
- **Hotovo, když:** od dne 4 přijde Jirka a bez volného lůžka ho nelze přijmout.

### K24 – Společné jídlo a nálada

- **Co:** Denní porce z regálu, stolování, hlad, odchod a návrat, nálada, večer u ohně, ranní přínosy.
- **Kapitoly:** 7, 13
- **Závisí na:** K21, K23
- **Hotovo, když:** po 3 hladových dnech osadník odejde a po doplnění jídla se vrátí; Marta neodejde.

### K25 – Role osadníků

- **Co:** Dřevo, Kuchyně, Zahrada, Hlídka, Volno, sběr a lov, síla podle zkušenosti a nálady.
- **Kapitoly:** 13
- **Závisí na:** K24
- **Hotovo, když:** každá práce je vidět a přinese množství podle síly.

### K26 – Jirka staví s Martou

- **Co:** Dvě souběžné práce z jedné fronty.
- **Kapitoly:** 10
- **Závisí na:** K25
- **Hotovo, když:** oba staví najednou a nikdy ne stejnou zakázku.

### K27 – Obrana a nájezdy

- **Co:** Kůly, poplach, zábrana, opravy, upozornění, noční vyhodnocení, ztráty.
- **Kapitoly:** 15
- **Závisí na:** K22, K25
- **Hotovo, když:** den 7 je síla 2: s kůly ubráněno, bez obrany ztráta podle pravidel.

### K28 – Obchodník

- **Co:** Návštěvy každý třetí den, střídání nabídek, limity výměn.
- **Kapitoly:** 16
- **Závisí na:** K22
- **Hotovo, když:** den 6 nabízí sadu A D F G H a limity platí.

### K29 – Elektřina

- **Co:** Dynamo, vodní kolo, dodávka se součástkami, kabely, lampy, solár, turbína, baterie, oddělené ostrovy.
- **Kapitoly:** 2, 12, 16
- **Závisí na:** K19, K22
- **Hotovo, když:** kolo utáhne 3 lampy naplno, se čtvrtou svítí všechny na 75 %.

### K30 – První den: útěk lesem

- **Co:** Úvodní obrazy, honička, padlý strom, hlídka, úseky, stavba první plošiny.
- **Kapitoly:** 8
- **Závisí na:** K09, K13
- **Hotovo, když:** projde se od úvodu do rána dne 2; chycení vrátí na začátek úseku.

### K31 – Finále

- **Co:** Maják, klidná rána, odpověď světlem, epilog, Přístav v korunách.
- **Kapitoly:** 17
- **Závisí na:** K24, K29
- **Hotovo, když:** lze dosáhnout obou epilogů a hrát dál.

### K32 – Kapitola 7: Pětka z autobusu

- **Co:** Rádio, Libor, balík, dohoda a dary.
- **Kapitoly:** 18
- **Závisí na:** K31
- **Hotovo, když:** obě dohody fungují a dar se nehromadí.

### K33 – Kapitola 8: Třetí hlas

- **Co:** Čísla v noci, antény, stopy, volba zdroje, předpověď.
- **Kapitoly:** 18
- **Závisí na:** K16, K27, K32
- **Hotovo, když:** tři vysoké antény dají 3 stopy a správná volba odemkne předpověď.

### K34 – Kapitola 9: Ticho ve skladu

- **Co:** Horečka, výprava s volbami, tajemství, ošetřovna, nastydnutí.
- **Kapitoly:** 18
- **Závisí na:** K33
- **Hotovo, když:** kapitolu lze projít s každou volbou a nikdo nezemře.

### K35 – Vzhled, zvuk a vyvážení

- **Co:** Podzimní atmosféra, světlo, mlha, zvuky, doladění tempa a plynulosti.
- **Kapitoly:** 1
- **Závisí na:** K34
- **Hotovo, když:** hra je plynulá s 10 lidmi a 8 plošinami.

---

## 21. Čemu se vyhnout

- Nespojuj klády a prkna do „dřeva“.
- Nedělej peníze, obchod s penězi, multiplayer, úrovně postavy ani střelné zbraně.
- Neposunuj hru, když je zavřená nebo zastavená.
- Nenech nepřátele vylézt na plošinu.
- Neteleportuj postavy; nemá-li postava cestu, počká a řekne to.
- Neodečítej materiál dvakrát ani do záporu. Každý výdej: nejdřív zkontrolovat vše, potom odečíst vše.
- Neskrývej důvod, proč něco nejde.
- Nezačínej kartu, dokud nejsou hotové karty, na kterých závisí.
