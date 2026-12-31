'use strict';
// Přestavba plošin, etapa 4: most mezi hrou (campaign.js, platform.js) a jednotnými plošinami (platforms.js).
// V novém světě (s.world) je JEDINÝM zdrojem pravdy o plošinách, nábytku, objednávkách a střechách s.world.
// Pevné vybavení příběhu (ohniště, kozlík, původní regály) je obyčejný nábytek se značkou fix ('fire' | 'saw' | 'shelf1' | 'shelf2'):
// vznikne na dílně ve chvíli, kdy ho příběh postaví (d.firePit, d.saw, d.shelf1, d.shelf2), a pak jde v designéru přesunout jako každý kus.
(() => {
 const isNode = typeof module !== 'undefined';
 const P = isNode ? require('./platforms.js') : window.Platforms;
 const CELL = P.CELL;
 const on = s => !!(s && s.world);
 const isId = id => typeof id === 'string' && /^pl\d+$/.test(id);
 // Postele: Martina (kde stojí, tam má Marta domov) a hráčova; záhonek vzniká na místě vybraném v designéru (rezervace = objednávka garden).
 const FIX = {fire: 'fire', saw: 'saw', shelf1: 'shelf', shelf2: 'shelf', martaBed: 'martaCot', playerBed: 'playerCot', garden: 'planter', collector: 'barrel'};
 const TO_STOCK = new Set(['martaBed', 'playerBed']); // tyhle kusy příběh dá do skladu, postaví je hráč v designéru
 const FIX_FLAG = {fire: 'firePit', saw: 'saw', shelf1: 'shelf1', shelf2: 'shelf2', martaBed: d => d.marta && d.marta.here, playerBed: 'beds', garden: 'garden', collector: 'collector'};
 const FIX_NAME = {fire: 'Ohniště', saw: 'Kozlík s pilou', shelf1: 'Regál', shelf2: 'Regál u Marty', martaBed: 'Martina postel', playerBed: 'Tvoje postel', garden: 'Záhonek', collector: 'Sud na dešťovou vodu'};
 const home = s => P.all(s)[0] || null; // dílna = první plošina světa

 // ---------- geometrie kusu ----------
 function box(v, it) { const [w, d] = P.dims(it.type, it.rot | 0); return [v.rect[0] + it.col * CELL, v.rect[1] + it.row * CELL, v.rect[0] + (it.col + w) * CELL, v.rect[1] + (it.row + d) * CELL]; }
 const cellBox = (v, [c, r]) => [v.rect[0] + c * CELL, v.rect[1] + r * CELL, v.rect[0] + (c + 1) * CELL, v.rect[1] + (r + 1) * CELL];
 const rects = (v, it) => P.cellsOf(it).map(cell => cellBox(v, cell));
 const centre = (v, it) => { const b = box(v, it); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
 // Kde se u kusu stojí: volná buňka sousedící s kusem, dosažitelná od nástupu, nejblíž středu kusu.
 function site(v, it) {
  const g = P.grid(v), free = (c, r) => c >= 0 && r >= 0 && c < v.cols && r < v.rows && (!g[c][r] || g[c][r] === 'access');
  const seen = new Set(), k = (c, r) => c * 1000 + r, q = v.access.length ? [v.access[0].cell] : [];
  if (q.length) seen.add(k(...q[0]));
  while (q.length) { const [c, r] = q.shift(); for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = c + dc, b = r + dr; if (free(a, b) && !seen.has(k(a, b))) { seen.add(k(a, b)); q.push([a, b]); } } }
  const [cx, cz] = centre(v, it); let best = null, bd = 1e9;
  for (const [c, r] of P.cellsOf(it)) for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = c + dc, b = r + dr;
   if (!seen.has(k(a, b))) continue; const x = v.rect[0] + (a + .5) * CELL, z = v.rect[1] + (b + .5) * CELL, dd = Math.hypot(x - cx, z - cz);
   if (dd < bd) { bd = dd; best = [x, v.y, z]; } }
  return best || [cx, v.y, cz];
 }

 // ---------- pohled na plošinu ve tvaru, který zná stará hra ----------
 function deck(s, id) {
  const v = P.get(s, id); if (!v) return null;
  const a = v.access[0], at = a ? [v.rect[0] + (a.cell[0] + .5) * CELL, v.rect[1] + (a.cell[1] + .5) * CELL] : [(v.rect[0] + v.rect[2]) / 2, (v.rect[1] + v.rect[3]) / 2];
  return {id: v.id, name: v.name, level: v.n, y: v.y, rect: v.rect, editable: v.state === 'built', world: true, roofable: true, pinned: [],
   ladder: [[at[0], 0, at[1]], [at[0], v.y, at[1]]], built: v.state === 'built'};
 }
 const items = s => (s.world && s.world.items) || [];
 const item = (s, id) => items(s).find(i => i.id === id) || null;
 function view(s, pl) {
  const v = P.get(s, pl); if (!v) return [];
  return v.items.map(it => { const b = box(v, it), [x, z] = centre(v, it);
   return {id: it.id, type: it.type, fix: it.fix || null, deck: v.id, x, y: v.y, z, rot: it.rot | 0, aabb: b, aabbs: rects(v, it), site: site(v, it)}; });
 }

 // ---------- pevné vybavení příběhu ----------
 // Ohniště: první je z příběhu (fix), další se vyrábí ze šrotu; každé ohniště je stejný kus (lze uklidit i postavit jinde).
 const fixture = (s, key) => items(s).find(i => i.fix === key || ((TO_STOCK.has(key) || key === 'fire') && i.type === FIX[key])) || null;
 // Umístí kus na plošinu na nejbližší volné místo k pref [col,row] (mimo sklad: kus vzniká přímo na místě).
 function placeFree(s, pl, type, pref, extra) {
  const v = P.get(s, pl); if (!v) return null; const w = s.world; let best = null;
  w.stock[type] = (w.stock[type] || 0) + 1;
  for (let rot = 0; rot < 4; rot++) for (let col = 0; col < v.cols; col++) for (let row = 0; row < v.rows; row++) {
   const dd = Math.hypot(col - pref[0], row - pref[1]) + rot * .01; if (best && dd >= best.dd) continue;
   if (P.checkItem(s, {op: 'place', type, pl, col, row, rot, force: true}).ok) best = {col, row, rot, dd}; }
  if (!best) { w.stock[type]--; return null; }
  const r = P.applyItem(s, {op: 'place', type, pl, col: best.col, row: best.row, rot: best.rot, force: true});
  const it = item(s, r.id); if (it && extra) Object.assign(it, extra); return it;
 }
 // Výchozí místa na dílně (buňky 6×6; buňky 0–2 vzadu zabírá kmen): ohniště a regál u zadní hrany, kozlík uprostřed vpředu.
 const PREF = {fire: [3, 0], saw: [3, 3], shelf1: [4, 0], shelf2: [0, 4], martaBed: [0, 4], playerBed: [4, 4], garden: [2, 4], collector: [5, 2]};
 function ensureFixtures(s) {
  if (!on(s) || !s.d2) return; const d = s.d2, placedFix = d.fixPlaced || (d.fixPlaced = {});
  for (const [key, flag] of Object.entries(FIX_FLAG)) {
   if (!(typeof flag === 'function' ? flag(d) : d[flag]) || placedFix[key] || fixture(s, key)) continue;
   const pl = home(s); if (!pl) return;
   if (TO_STOCK.has(key)) { s.world.stock[FIX[key]] = (s.world.stock[FIX[key]] || 0) + 1; s.world.rev = (s.world.rev | 0) + 1; placedFix[key] = true; continue; }
   if (key === 'garden') { const o = orders(s).find(x => x.garden); // záhonek vzniká na vybraném místě; bez výběru (rozehraný příběh) na volném místě jako ostatní vybavení
    if (!o) { if (P.all(s).filter(v => v.state === 'built').some(v => placeFree(s, v.id, 'planter', v === pl ? PREF.garden : [0, 0], {fix: key}))) placedFix[key] = true; continue; }
    s.world.orders = s.world.orders.filter(x => x !== o); s.world.rev = (s.world.rev | 0) + 1;
    if (placeFree(s, o.pl, 'planter', [o.col, o.row], {fix: key})) placedFix[key] = true; continue; }
   // dílna první; když je plná, jiná postavená plošina; neúspěch se zkouší znovu nejdřív za 5 s (prohledání mřížky není zadarmo)
   const fail = d.fixFail || (d.fixFail = {}), now = d.clock || 0; if (fail[key] != null && Math.abs(now - fail[key]) < 5) continue;
   if (P.all(s).filter(v => v.state === 'built').some(v => placeFree(s, v.id, FIX[key], v === pl ? PREF[key] : [0, 0], {fix: key}))) { placedFix[key] = true; delete fail[key]; }
   else fail[key] = now;
  }
  // Příběhová střecha dílny (plachta z kraje lesa) a zastřešení dalších plošin Martou.
  const w = s.world; let dirty = false;
  const h = w.platforms[0]; if (d.cover && h && !h.roof) { h.roof = true; dirty = true; }
  for (const id of Object.keys(d.roofs || {})) { const rec = w.platforms.find(p => p.id === id); if (rec && !rec.roof) { rec.roof = true; dirty = true; } }
  if (dirty) w.rev = (w.rev | 0) + 1;
 }
 // Poloha pevného vybavení [x,z] (sawWork = kde u kozlíku stojí Marta) a výška jeho plošiny.
 function fixturePos(s, key) {
  const k = key === 'sawWork' ? 'saw' : key, it = fixture(s, k), v = it ? P.get(s, it.pl) : home(s);
  if (!v) return null;
  if (!it) { const [c, r] = PREF[k] || [2, 2]; return [v.rect[0] + (c + 1) * CELL, v.rect[1] + (r + .5) * CELL]; }
  if (key === 'sawWork') { const p = site(v, it); return [p[0], p[2]]; }
  return centre(v, it);
 }
 // Postel: kde leží (at), kde se k ní přichází (site), patro a natočení postavy v posteli.
 function bedOf(s, key) { const it = fixture(s, key), v = it && P.get(s, it.pl); if (!v) return null; const [x, z] = centre(v, it);
  return {at: [x, v.y, z], site: site(v, it), level: v.n, y: v.y, heading: (it.rot | 0) % 2 ? Math.PI / 2 : 0, pl: v.id}; }
 function fixtureY(s, key) { const k = key === 'sawWork' ? 'saw' : key, it = fixture(s, k), v = it ? P.get(s, it.pl) : home(s); return v ? v.y : 0; }

 // ---------- objednávky ----------
 const orders = s => (s.world && s.world.orders) || [];
 // Kde Marta při instalaci stojí: volné místo vedle rezervace (do rezervované buňky se nevstupuje).
 function orderSite(s, o) { const v = P.get(s, o.pl); if (!v) return null; const [x, , z] = site(v, o); return {deck: v.id, level: v.n, x, y: v.y, z}; }
 const orderSpace = (s, o) => P.checkItem(s, {op: 'place', type: o.type, pl: o.pl, col: o.col, row: o.row, rot: o.rot, ignoreOrder: o.id});
 const spaceOk = (s, o) => { const r = orderSpace(s, o); return r.ok || r.reason === 'Tento kus nemáš ve skladu.'; };

 // ---------- designér ----------
 function designer(s, pl) {
  const v = P.get(s, pl); if (!v) return null; const blocked = [], grid = P.grid(v);
  const ladders = ladderItems(s, v), lad = new Set(ladders.map(l => l.col + '_' + l.row));
  for (let c = 0; c < v.cols; c++) for (let r = 0; r < v.rows; r++) { const g = grid[c][r]; if (g === 'trunk' || (g === 'access' && !lad.has(c + '_' + r))) blocked.push({id: g + c + '_' + r, cells: [c, r, c + 1, r + 1]}); }
  return {deck: {id: v.id, name: v.name, cols: v.cols, rows: v.rows, blocked},
   stock: Object.entries(s.world.stock).filter(([, n]) => n > 0).map(([type, count]) => ({type, name: P.catalog[type].name, count})),
   items: [...v.items.map(i => ({id: i.id, type: i.type, col: i.col, row: i.row, rot: i.rot | 0, name: i.fix ? FIX_NAME[i.fix] : P.catalog[i.type].name, fixedKind: i.fix || null})), ...ladders],
   catalog: {...P.catalog, ladder: {name: 'Žebřík', cells: [1, 1]}}};
 }
 // Žebříky s koncem na plošině v jako kusy v návrháři (id 'link:<plošina, ke které žebřík patří>'); lávky zůstávají pevně.
 function ladderItems(s, v) {
  const out = [];
  for (const a of v.access || []) { if (a.kind !== 'ladder') continue; const child = P.get(s, a.link); if (!child) continue;
   const up = child.id !== v.id, other = up ? child : (child.parent === 'ground' ? null : P.get(s, child.parent));
   const name = !other ? 'Žebřík ze země' : other.y > v.y ? `Žebřík nahoru: ${other.name}` : `Žebřík dolů: ${other.name}`;
   out.push({id: 'link:' + child.id, type: 'ladder', col: a.cell[0], row: a.cell[1], rot: 0, name, ladder: true}); }
  return out;
 }
 function zones(s, pl, selId) {
  const v = P.get(s, pl); if (!v) return null; const g = P.grid(v), blocked = [], busy = [];
  for (let c = 0; c < v.cols; c++) for (let r = 0; r < v.rows; r++) { const x = g[c][r];
   if (x === 'trunk' || x === 'access') blocked.push(cellBox(v, [c, r])); else if (x && x !== selId) busy.push(cellBox(v, [c, r])); }
  return {blocked, busy, v};
 }

 const api = {on, isId, FIX, FIX_FLAG, FIX_NAME, home, box, rects, centre, site, deck, items, item, view, fixture, placeFree, ensureFixtures, fixturePos, fixtureY, bedOf,
  orders, orderSite, orderSpace, spaceOk, designer, zones, cellBox};
 if (isNode) module.exports = api; else window.WorldGame = api;
})();
