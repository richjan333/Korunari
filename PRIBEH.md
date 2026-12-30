# Korunáři – příběh po „Světle pro ostatní“ (návrh, 30. 12. 2026)

Držíme pravidlo ze [GAME_DESIGN.md](GAME_DESIGN.md): každá kapitola začíná potřebou, přinese stavbu nebo výpravu a něco v osadě natrvalo změní. Nikdy netrestá smrtí osady; neúspěch jde zopakovat.

**Hlavní otázka:** nejdřív „přežiju?“, potom „kdo další přežil?“ a nakonec „komu můžeme věřit?“

## Co už víme
- Vzkaz po signálu: „Viděli jsme vás. Je nás pět. — L.“
- Kája (12) zůstala u autobusu, ze kterého dospělí odešli.
- Tomáš umí elektřinu a chce opravit rádio, Lenka sbírala v lese stopy pro výzkumný ústav, Ota hlídal sklad na kraji města, kde „začalo být ticho“.

## Kapitola 7: Pětka z autobusu (`story.js`)
„L.“ je Libor, řidič autobusu. Pět dospělých šlo pro pomoc a zpátky netrefili.
1. **Vysílačka** na dílně (součástky, prkna, kabel).
2. **Rozhovor:** dva nemocní, jídlo došlo. Když v osadě žije Kája, Libora pozná.
3. **Balík u cesty:** 6 jídel a plachta. Ráno tam místo něj leží pět oblázků.
4. **Dohoda:** buď řemeslo (prkna → součástky a hřebíky), nebo jídlo (brambory → konzervy a osivo). Platí natrvalo, dar přijde každý třetí den.

Závěr: v rádiu se občas ozve třetí hlas, který neodpovídá.

## Kapitola 8: Třetí hlas (hotovo, `voice.js`)
Začne nejdřív dva dny po dohodě s Liborem. Dokud ji hráč neřeší, hra běží dál.
1. **Potřeba:** každou třetí noc vysílačka opakuje čísla „12, 7, 31, 4“. Osada se nevyspí: nálada −4, další ráno se celá vrátí.
2. **Čísla:** zapsat si je u vysílačky. Jsou to označení stromů, dvanáctka je strom s dílnou. Když v osadě žije Lenka, přizná to sama; jinak hráč najde plechový štítek.
3. **Tři antény** na třech různých stromech (každá 1 součástka, 2 prkna, 2 hřebíky). Čím vyšší plošina, tím lepší signál; jde to i ze země. Anténu lze zdarma přendat výš nebo sundat a dostat materiál zpět.
4. **Zaměření:** tři stopy a čtyři místa, sedí jen výzkumný ústav. Slabý signál jednu nebo dvě stopy zašumí. Vedle se dá zkusit znovu další den, s Tomášem hned (a Tomáš zlepší i příjem).
5. **Změna natrvalo:** čísla ztichnou a vysílačka předem hlásí déšť a nájezdy podle skutečných rozvrhů hry (u vysílačky, v přehledu a v ranních zprávách).

Závěr: u jednoho čísla hlas pokaždé jen mlčí. Je to strom u skladu na kraji města.

## Kapitola 9: Ticho ve skladu (hotovo, `depot.js`)
Začne nejdřív dva dny po zaměření třetího hlasu. Dokud ji hráč neřeší, hra běží dál.
1. **Potřeba:** někdo v osadě má horečku a léky došly. Nemocný jen nepracuje ve své roli a má náladu −10, dokud nedostane léky. Nikdo neumře ani neodejde.
2. **Výprava:** od rozcestníku na východním okraji mapy, za potokem. Vezme 30 % dne a 25 % sytosti, vyrazit jde jen v první půlce dne. Volí se jedna výbava: *jídlo* (1 porce, cesta vezme jen 10 % sytosti), *světlo* (1 kláda, po špatných dveřích jde hledat dál týž den), *prázdný batoh* (2 dávky léků navíc, plachta, 4 hřebíky, 2 součástky).
3. **Sklad:** vrata (rampa +8 % dne, pod vraty −15 % zdraví, s Otou klíč zdarma) a troje dveře s nápovědou od Oty nebo ze zápisníku. Omyl jde další den zopakovat.
4. **Rozhodnutí:** Ota kdysi nechal jedenáct lidí za vraty. *Říct to* (nálada −6, za 3 dny +12), nebo *mlčet* (Ota na hlídce dá obraně bod navíc, za 6 dní to vyjde najevo a nálada klesne o 10). Bez Oty totéž přes zápisník.
5. **Změna natrvalo:** ošetřovna na předním okraji dílny (6 prken, 4 hřebíky, 1 plachta). Občasná rýma trvá 1 den místo 3 (s doktorem Hrubým bez ošetřovny 2) a hráč se nahoře hojí dvakrát rychleji.

Závěr: lidé za vraty tehdy přežili a šli na sever. Strom u skladu je suchý a z dvanáctky s dílnou začíná padat jehličí.

## Kapitola 10: Les si pamatuje (návrh)
- **Potřeba:** stromy s čísly z rádia začínají prosychat, i ten s dílnou.
- **Hra:** z ústavu přinést rozbor půdy, vyčistit potok a přesunout část osady na zdravé stromy, než dílna přestane být bezpečná.
- **Odhalení:** třetí hlas je automat. Měl lidi varovat už před lety, jen ho nikdo neposlouchal.

## Kapitola 11: Město v korunách (finále, návrh)
- **Potřeba:** přichází zima a obě osady ji samy nepřečkají.
- **Hra:** dlouhá lávka k autobusu, společný sklad, zásoby na deset klidných dní.
- **Tři závěry podle rozhodnutí:** *Jedna osada* (všichni spolu), *Dvě světla* (spojenci, každý doma), *Volání dál* (automat vysílá náš vzkaz a přicházejí další).

## Doporučené pořadí
Kapitoly 7, 8 a 9 jsou hotové. Další je 10, která navazuje na usychající dvanáctku.
