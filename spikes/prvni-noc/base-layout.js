'use strict';
// Registr plošin základny – jediný zdroj souřadnic pro pravidla (campaign.js), scénu (forest.js, day2-scene.js),
// řízení (platform.js) a designér (platform-designer.js). Bez DOM a Three.js; v Node přes require.
// Souřadnice: x,z ve světě, y = výška paluby. rect = [l,b,r,f] (min x, min z, max x, max z).
// ladder = [začátek na rodičovské plošině (nebo na zemi), konec na této plošině]; kind = 'ladder' | 'bridge'.
// key = příznak stavby v s.d2 (null = dílna, stojí od první noci). editable = plošina má designér.
(() => {
 const workshop = {id:'workshop', name:'Dílna', level:1, key:null, parent:0, y:2.96, rect:[-3.63,-3.22,-.37,-.48],
  ladder:[[-1.42,0,1.66],[-1.42,2.96,-1.08]], kind:'ladder', tree:[-2.73,-2.57], editable:true};
 // Martina plošina: od verze rozvržení 2 je o 1 m širší na západ a o 1 m hlubší na sever (útulné obydlí, místo i pro palandu).
 // Východní a jižní hrana (žebříky z dílny a na hráčovu plošinu) zůstávají; staré savy posouvá campaign.migrate (col+2,row+2).
 const MARTA_OLD_RECT = [-5.83, -3.88, -3.45, -1.75];
 const marta = {id:'marta', name:'Martina plošina', level:2, key:'deck2', parent:1, y:4.55, rect:[-6.83,-4.88,-3.45,-1.75],
  ladder:[[-3.3,2.96,-1.3],[-3.6,4.55,-1.75]], kind:'ladder', tree:[-2.73,-2.57], editable:true};
 // Hráčova plošina: na hlavním smrku za dílnou, o patro výš než Marta; žebřík z východního okraje Martiny plošiny.
 const player = {id:'player', name:'Moje plošina', level:4, key:'playerDeck', parent:2, y:6.35, rect:[-3.22,-4.55,-.52,-2.05],
  ladder:[[-3.58,4.55,-3.56],[-3.14,6.35,-3.56]], kind:'ladder', tree:[-2.73,-2.57], editable:true,
  bed:[-1.12,6.35,-3.05], bedSite:[-1.12,6.35,-3.98]};
 // Pěstební plošina: na vzdálenějším zadním smrku (forest.js mids[5] = at(6.4,-4.4) ≈ [.311,-9.264]), přístup jen dlouhou
 // visutou lávkou z dílny. Dřív stála natěsno u dílny na mids[1] [.84,-5.36]; celá plošina se posunula o GARDEN_SHIFT
 // (strom, obdélník, záhon, rezervy i konec lávky), začátek lávky v dílně zůstal. Staré savy převádí migrateSave.
 const GARDEN_OLD = {rect:[-.2,-6.45,2.8,-4.45], tree:[.84,-5.36]}, GARDEN_SHIFT = [-.53,-3.9];
 const garden = {id:'garden', name:'Pěstební plošina', level:6, key:'bridgeEast', parent:1, y:3.2, rect:[-.73,-10.35,2.27,-8.35],
  ladder:[[-.5,2.96,-3.08],[-.38,3.2,-8.45]], kind:'bridge', tree:[.31,-9.26], sag:.3, editable:true,
  go:'Přejít lávkou na pěstební plošinu', bed:null, planter:[1.77,3.2,-9.85], planterSite:[1.77,3.2,-9.1]};
 const west = {id:'west', name:'Západní plošina', level:5, key:'bridgeWest', parent:1, y:3.05, rect:[-6.05,.85,-2.95,4.55],
  ladder:[[-3.55,2.96,-.6],[-5.7,3.05,1.2]], kind:'bridge', tree:[-5,1.78], sag:.16, editable:true,
  go:'Přejít lávkou na západní plošinu'};
 const far = {id:'far', name:'Daleký smrk', level:7, key:'bridgeFar', parent:5, y:3.3, rect:[-10.65,1.15,-8.55,5.0],
  ladder:[[-6.0,3.05,1.85],[-8.6,3.3,2.0]], kind:'bridge', tree:[-9.59,2.08], sag:.32, editable:true,
  go:'Přejít dlouhou lávkou na daleký smrk'};
 // Skutečný kmen bočních smrků: kolizní poloměr 0,4 m (day2-scene treeDeck) = rezerva 0,8×0,8 m; oblouková lavice objímá právě tuto rezervu.
 west.trunkR = far.trunkR = .4;
 const list = [workshop, marta, player, garden, west, far];
 // Pevné objekty a rezervy na plošinách (nábytek na ně nesmí): at=[x,z] střed, size=[šířka x, hloubka z],
 // need = příznak v s.d2, bez kterého objekt ještě nestojí (rezerva platí i tak – místo zůstane volné).
 // until = příznak v s.d2, po kterém objekt odejde (postel se přestěhuje) a místo se uvolní pro nábytek.
 workshop.pinned = [
  {id:'fire', at:[-1.5,-2.85], size:[.8,.8], need:'firePit'}, {id:'saw', at:[-.78,-1.95], size:[.9,.55], need:'saw'},
  {id:'sawWork', at:[-1.32,-1.95], size:[.5,.5]}, {id:'shelf1', at:[-.65,-2.62], size:[.8,.45], need:'shelf1'},
  {id:'collector', at:[-.82,-.68], size:[.6,.6], need:'collector'}, {id:'bed', at:[-1.42,-2.14], size:[.8,1.6], need:'beds', until:'playerDeck'},
  {id:'martaBed', at:[-2.65,-1.3], size:[.8,1.6], need:'beds', until:'martaBedMoved'}, {id:'ladder', at:[-1.42,-1.08], size:[.7,.7]},
  {id:'toMarta', at:[-3.3,-1.3], size:[.6,.6]}, {id:'toGarden', at:[-.5,-3.08], size:[.6,.6]}, {id:'toWest', at:[-3.55,-.6], size:[.6,.6]},
  {id:'trunk', at:[-2.73,-2.57], size:[.8,.8]}];
 player.pinned = [{id:'bed', at:[-1.12,-3.05], size:[.8,1.6]}, {id:'bedSite', at:[-1.12,-3.98], size:[.6,.5]},
  {id:'ladder', at:[-3.14,-3.56], size:[.7,.7]}, {id:'trunk', at:[-2.73,-2.57], size:[1,1]}];
 garden.pinned = [{id:'planter', at:[1.77,-9.85], size:[1,1]}, {id:'planterSite', at:[1.77,-9.1], size:[.6,.5]},
  {id:'bridge', at:[-.38,-8.45], size:[.7,.7]}, {id:'trunk', at:[.31,-9.26], size:[.9,.9]}];
 // Martina plošina (souřadnice ze scény a platform.js): konec žebříku z dílny, začátek žebříku na hráčovu plošinu, postel po přestěhování
 // (martaBed), regál shelf2, truhla, stolička. 'path' = průchod mezi oběma žebříky (chodí se podél východního okraje); nábytek ho nesmí zavřít.
 // Marta si po plošině chodí k pracovním bodům (idleChores) a nesrazí se s nábytkem – ty rezervované nejsou, jen ji může nábytek zakrýt.
 marta.pinned = [{id:'ladder', at:[-3.6,-1.75], size:[.7,.7]}, {id:'toPlayer', at:[-3.58,-3.56], size:[.7,.7]},
  {id:'path', at:[-3.78,-2.655], size:[.7,1.11], path:true}, {id:'martaBed', at:[-5.22,-2.88], size:[.7,1.56], need:'martaBedMoved'},
  {id:'shelf2', at:[-4.4,-2.75], size:[.9,.5], need:'shelf2'}, {id:'martaChest', at:[-3.78,-2.92], size:[.6,.4], need:'martaChest', optional:true},
  {id:'martaStool', at:[-4.52,-2.16], size:[.5,.5], need:'martaStool', optional:true}];
 // Západní plošina: přistání lávky z dílny, odchod dlouhé lávky na daleký smrk a kmen; 'path' = pruh podél zadní a levé hrany kolem kmene.
 west.pinned = [{id:'bridge', at:[-5.7,1.2], size:[.7,.7]}, {id:'toFar', at:[-6.0,1.85], size:[.7,.7]},
  {id:'path', at:[-5.325,1.1], size:[1.45,.5], path:true}, {id:'path2', at:[-5.8,1.625], size:[.5,.55], path:true},
  {id:'trunk', at:[-5,1.78], size:[.8,.8]}];
 // Daleký smrk: jen přistání lávky a kmen (nic dalšího tam nestojí).
 far.pinned = [{id:'bridge', at:[-8.6,2.0], size:[.7,.7]}, {id:'path', at:[-8.85,2.95], size:[.6,1.9], path:true}, {id:'trunk', at:[-9.59,2.08], size:[.8,.8]}];
 // Přesouvatelné pevné vybavení hlavní plošiny: ohniště, kozlík (s pracovním místem Marty) a dílenský regál. Polohy jsou
 // výchozí (staré savy); přesun je v s.d2.fixtures a snapuje na čtvrtmetrovou mřížku. pins = jména rezerv v workshop.pinned,
 // off = posun pracovního místa od kozlíku, need = příznak v s.d2, bez kterého kus ještě nestojí.
 workshop.fixtures = {fire: {name: 'Ohniště', pins: ['fire'], need: 'firePit'},
  saw: {name: 'Kozlík', pins: ['saw', 'sawWork'], off: {sawWork: [-.54, 0]}, need: 'saw'}, shelf1: {name: 'Regál', pins: ['shelf1'], need: 'shelf1', rotatable: true}};
 // Původní regál u Marty se přesouvá taky (otočený se vejde mezi postel a průchod). Stolička a truhla jsou jen volitelné doplňky:
 // dokud nestojí, jejich rezerva přesunu regálu nebrání a Marta je pak nepostaví tam, kde už stojí regál.
 marta.fixtures = {shelf2: {name: 'Regál u Marty', pins: ['shelf2'], need: 'shelf2', rotatable: true}};
 // Plátěná střecha: na každé plošině kromě pěstební (záhon potřebuje slunce a déšť). Hlavní plošina má od druhého dne vlastní
 // plátno (d.cover, pevné sloupky ve scéně); ostatní mají sloupky v rozích, které nezasahují do přístupů.
 for (const d of list) d.roofable = d.id !== 'garden';
 const ROOF_LEGACY = [[-3.37, -2.85], [-3.37, -.59], [-.5, -2.85], [-.5, -.59]];
 const roofPosts = id => { const d = byLevelId(id); if (!d || !d.roofable) return []; if (id === 'workshop') return ROOF_LEGACY.map(p => p.slice());
  const [l, b, r, f] = d.rect, keep = (d.pinned || []).filter(p => /^(ladder|bridge|to[A-Z]|path|trunk)/.test(p.id));
  return [[l + .1, b + .1], [r - .1, b + .1], [l + .1, f - .1], [r - .1, f - .1]].filter(([x, z]) => !keep.some(p =>
   x + .12 > p.at[0] - p.size[0] / 2 - .05 && x - .12 < p.at[0] + p.size[0] / 2 + .05 && z + .12 > p.at[1] - p.size[1] / 2 - .05 && z - .12 < p.at[1] + p.size[1] / 2 + .05)); };
 const decks = Object.fromEntries(list.map(d => [d.id, d]));
 const byLevelId = id => Object.hasOwn(decks, id) ? decks[id] : null;
 const byLevel = Object.fromEntries(list.map(d => [d.level, d]));
 // Patro bodu: obdélník + výška (ne jen výškový práh – hráčova plošina je výš než Martina).
 function levelOf(p) {
  let best = null;
  for (const d of list) { const [l,b,r,f] = d.rect;
   if (Math.abs(p[1] - d.y) < .35 && p[0] > l - .3 && p[0] < r + .3 && p[2] > b - .3 && p[2] < f + .3) best = d; }
  return best ? best.level : (p[1] < .5 ? 0 : null);
 }
 // Cesta po patrech: seznam levelů od a do b přes rodiče (strom s kořenem 0 = zem).
 function path(a, b) {
  const up = l => { const out = [l]; while (l > 0) { l = byLevel[l] ? byLevel[l].parent : 0; out.push(l); } return out; };
  const pa = up(a), pb = up(b), common = pa.find(l => pb.includes(l));
  return [...pa.slice(0, pa.indexOf(common) + 1), ...pb.slice(0, pb.indexOf(common)).reverse()];
 }
 // Další spoj na cestě z levelu a do b: {deck, down} – down=true znamená jít po spoji zpět k rodiči.
 function nextLink(a, b) {
  const p = path(a, b); if (p.length < 2) return null;
  const n = p[1];
  return byLevel[n] && byLevel[n].parent === a ? {deck: byLevel[n], down:false} : {deck: byLevel[a], down:true};
 }
 const cellSize = .5;
 // Migrace uložených her ze staré (natěsnané) pěstební plošiny. Bod je „na staré plošině“, když má výšku plošiny (±.35)
 // a leží ve starém obdélníku (+.3 jako levelOf); takový bod se posune o GARDEN_SHIFT, takže hráč/Marta stojí na stejném
 // místě nové plošiny. Starý a nový obdélník se nepřekrývají → migrace je idempotentní. Hráč/Marta na patře 6 mimo
 // starou i novou plošinu (poškozená pozice) se postaví na konec lávky; rozjetý přechod (link/upperClimb) se nepřerušuje.
 const onOldGarden = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite) && Math.abs(p[1] - garden.y) < .35 &&
  p[0] > GARDEN_OLD.rect[0] - .3 && p[0] < GARDEN_OLD.rect[2] + .3 && p[2] > GARDEN_OLD.rect[1] - .3 && p[2] < GARDEN_OLD.rect[3] + .3;
 const round = v => Math.round(v * 1e6) / 1e6, shiftGarden = p => [round(p[0] + GARDEN_SHIFT[0]), p[1], round(p[2] + GARDEN_SHIFT[1])];
 function migrateActor(a, moving) {
  if (!a || typeof a !== 'object') return;
  if (a.link) for (const k of ['a', 'b']) if (onOldGarden(a.link[k])) a.link[k] = shiftGarden(a.link[k]);
  if (a.level !== garden.level) return;
  const p = [a.x, a.y, a.z];
  if (onOldGarden(p)) [a.x, a.y, a.z] = shiftGarden(p);
  else if (!a.link && !moving && levelOf(p) !== garden.level) [a.x, a.y, a.z] = garden.ladder[1].slice();
 }
 function migrateSave(st) {
  if (!st || typeof st !== 'object') return st;
  migrateActor(st, !!st.upperClimb);
  const d = st.d2; if (d) { migrateActor(d.marta, false); if (d.job && onOldGarden(d.job.site)) d.job.site = shiftGarden(d.job.site); }
  return st;
 }
 const api = {martaOldRect: MARTA_OLD_RECT, decks, list, byLevel, roofPosts, levelOf, path, nextLink, cellSize, migrateSave, gardenShift: {old: GARDEN_OLD, shift: GARDEN_SHIFT}};
 if (typeof module !== 'undefined') module.exports = api; else window.BaseLayout = api;
})();
