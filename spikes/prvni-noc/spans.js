'use strict';
// Otevřený editor lávek: hráč volí dvojici stanic na hranách JIŽ stojících plošin (nebo postavené podlahy mezi stromy) a postaví visutou lávku.
// Čistá pravidla bez scény. Pohyb hráče po hotových lávkách řeší bridge-walk.js.
// Žádné výpočty nosnosti. Lávka nikdy nezačíná ani nekončí ve vzduchu: obě stanice leží na skutečné palubě (nebo podlaze), mimo rezervy a nábytek.
(() => {
 const isNode = typeof module !== 'undefined';
 const BL = isNode ? require('./base-layout.js') : window.BaseLayout, C = isNode ? require('./campaign.js') : window.Campaign, TR = isNode ? require('./tree-registry.js') : window.TreeRegistry;
 const BG = isNode ? require('./bridge-geometry.js') : window.BridgeGeometry, Bm = isNode ? require('./beams.js') : window.Beams, Fl = isNode ? require('./floors.js') : window.Floors, LB = isNode ? require('./long-bridge.js') : window.LongBridge;
 const ROOF_H = 2.14, POST_R = .55; // sloupky střechy podlahy (floors.js roofPostsOf): výška a poloměr kolizního koridoru lávky
const WING_BASE = 20, MAX_LEN = 16, MIN_LEN = 2, MAX_SLOPE = .45, MAX_SPANS = 6, UNLOCK_DAY = 4, WIDTH = .7, STEPS = 32, BOX = .7;
 const NOTE = 'Na lávku vstup chůzí od stanice. Směr ovládej šipkami, WASD nebo tažením; zábradlí tě drží na lávce. Lávka je jen spojení dvou plošin, hra nepočítá nosnost.';
 const POLICY = 'Rozebrání lávky vrátí polovinu prken (zaokrouhleno dolů); hřebíky se ohnou a nevrací se. Pod hráčem na lávce ji rozebrat nejde.';
 const fin = v => Number.isFinite(v), p3 = a => Array.isArray(a) && a.length === 3 && a.every(fin), int = v => Number.isInteger(v) && v >= 0;
 const SLOTS = [[1, [.1, .2, .3, .4]], [2, [.9, .8, .7, .6]]];
 const EDGES = {n: {name: 'severní', out: [0, -1]}, s: {name: 'jižní', out: [0, 1]}, w: {name: 'západní', out: [-1, 0]}, e: {name: 'východní', out: [1, 0]}};
 const word = (n, f) => `${n} ${f[n === 1 ? 0 : n < 5 && n > 0 ? 1 : 2]}`, pr = n => word(n, ['prkno', 'prkna', 'prken']), hr = n => word(n, ['hřebík', 'hřebíky', 'hřebíků']);
 const open = s => !!s && !!s.d2 && (s.day | 0) >= UNLOCK_DAY && !!s.inv;
 const spansOf = s => Array.isArray(s?.d2?.spans) ? s.d2.spans : [];
 const built = (s, d) => (!d.key || !!s.d2[d.key]) && (d.id !== 'marta' || s.day >= 3) && (d.id !== 'player' || !!s.d2.playerDeck);
 const box = (at, w) => [at[0] - w / 2, at[1] - w / 2, at[0] + w / 2, at[1] + w / 2], hit = (p, q) => p[0] < q[2] && p[2] > q[0] && p[1] < q[3] && p[3] > q[1];
 const dist3 = (p, a, b) => { const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], L = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2; let t = L ? (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] - a[0] - ab[0] * t, p[1] - a[1] - ab[1] * t, p[2] - a[2] - ab[2] * t); };
 // Kmeny: čtyři smrky plošin + pevné stromy z registru (tree-registry.js). Lávka musí mít od osy kmene aspoň poloměr + 0,45 m.
 const trees = () => [...['workshop', 'west', 'far', 'garden'].map(id => ({name: id === 'workshop' ? 'hlavní smrk' : BL.decks[id].name, x: BL.decks[id].tree[0], z: BL.decks[id].tree[1], r: id === 'workshop' ? .6 : .4})),
  ...(TR ? TR.fixed() : []).map((t, i) => ({name: `smrk na mýtině (${t.id})`, x: t.x, z: t.z, r: .4}))];
 // ---- stanice ----
 function freeAt(s, deck, pos) { const mine = box([pos[0], pos[2]], BOX), pins = C.pinnedView ? C.pinnedView(s, deck.id) : [];
  for (const t of trees()) if (Math.hypot(pos[0] - t.x, pos[2] - t.z) < t.r + .15) return 'kmen';
  for (const p of pins) { if (p.id === 'spanStation' || (p.until && s.d2[p.until])) continue; if (hit(mine, [p.at[0] - p.size[0] / 2, p.at[1] - p.size[1] / 2, p.at[0] + p.size[0] / 2, p.at[1] + p.size[1] / 2])) return p.id === 'trunk' ? 'kmen' : 'pevné vybavení nebo průchod'; }
  for (const it of (C.furnitureView ? C.furnitureView(s, deck.id) : [])) for (const q of it.aabbs || [it.aabb]) if (hit(mine, q)) return 'nábytek';
  return null; }
 function stations(s) {
  if (!open(s)) return []; const out = [], used = new Set(spansOf(s).flatMap(x => x && [x.a, x.b]));
  for (const d of BL.list) { if (!built(s, d)) continue; const [l, b, r, f] = d.rect;
   for (const [k, E] of Object.entries(EDGES)) for (const [slot, cands] of SLOTS) { let pick = null, why = null, fallback = null;
    for (const t of cands) { const pos = k === 'n' ? [l + (r - l) * t, d.y, b + .12] : k === 's' ? [l + (r - l) * t, d.y, f - .12] : k === 'w' ? [l + .12, d.y, b + (f - b) * t] : [r - .12, d.y, b + (f - b) * t];
     const w = freeAt(s, d, pos); if (!fallback) fallback = pos; if (!w) { pick = pos; break; } if (!why) why = w; }
    const id = `st:${d.id}:${k}${slot}`, part = k === 'n' || k === 's' ? (slot === 1 ? 'západní' : 'východní') : (slot === 1 ? 'severní' : 'jižní');
    out.push({id, label: `${d.name} – ${E.name} hrana (${part} část)`, deck: d.id, level: d.level, edge: k + slot, pos: pick || fallback, out: E.out.slice(), blocked: pick ? null : `Na této hraně není volné místo (${why}).`, used: used.has(id)}); } }
  const F = Fl && Fl.active ? Fl.active(s) : null;
  if (F) for (const sg of [-1, 1]) { const pos = F.world(F.L / 2, sg * (F.w / 2 - .1)), n = [F.n[0] * sg, F.n[1] * sg], id = `st:floor:${sg < 0 ? 'l' : 'r'}`;
   out.push({id, label: `Podlaha mezi stromy – ${n[1] > 0 ? 'jižní' : 'severní'} strana`, deck: 'floor', level: F.level, edge: sg < 0 ? 'l' : 'r', pos: [pos[0], F.y, pos[1]], out: n, blocked: null, used: used.has(id)}); }
  return out; }
 // Levný dotaz pro nabídku akcí v každém snímku: je vůbec odkud lávku vést? (celý seznam stanic je drahý)
 const anyStation = s => open(s) && (BL.list.some(d => built(s, d)) || !!(Fl && Fl.active && Fl.active(s)));
 const hz = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]);
 function arc(A, B, sag) { const g = BG.create(A, B, sag, WIDTH); const pts = Array.from({length: STEPS + 1}, (_, i) => g.point(i / STEPS)); pts[0] = A.slice(); pts[STEPS] = B.slice(); return pts; }
 const sagOf = len => Math.min(.5, .12 + .02 * len), costOf = len => ({prkna: Math.max(1, Math.ceil(len / 2)), hrebiky: 2 + Math.floor(len / 6)});
 function view(s) { const out = []; for (const x of spansOf(s)) { if (!x || typeof x !== 'object' || !/^s\d+$/.test(x.id) || !p3(x.from) || !p3(x.to) || !Number.isInteger(x.la) || !Number.isInteger(x.lb) || !fin(x.sag)) continue;
   out.push({id: x.id, wing: WING_BASE + (+x.id.slice(1)), a: x.a, b: x.b, from: x.from, to: x.to, sag: x.sag, len: x.len, parent: x.la, level: x.lb, cost: x.cost, names: x.names || [x.a, x.b]}); } return out; }
 function wingOf(s, wing) { if (!Number.isInteger(wing) || wing < WING_BASE) return null; const v = view(s).find(x => x.wing === wing); return v ? {level: v.level, parent: v.parent, ladder: [v.from, v.to], kind: 'bridge', sag: v.sag, span: v.id} : null; }
 function obstacle(s, A, B, pts, len) {
  const others = view(s), long = s.d2.longBridge && LB, F = Fl && Fl.active ? Fl.active(s) : null, bv = Bm && Bm.view ? Bm.view(s) : [], tr = trees();
  const ladders = Object.values(BL.decks).filter(d => d.ladder && built(s, d));
  for (let i = 0; i < pts.length; i++) { const p = pts[i], nearEnd = Math.min(hz(p, A.pos), hz(p, B.pos)) < 1.2;
   for (const t of tr) if (Math.hypot(p[0] - t.x, p[2] - t.z) < t.r + (nearEnd ? .15 : .45)) return `Lávka by vedla příliš blízko kmene (${t.name}).`;
   for (const d of BL.list) { if (!built(s, d) || d.level === A.level || d.level === B.level) continue; const [l, b, r, f] = d.rect;
    if (p[0] > l - .3 && p[0] < r + .3 && p[2] > b - .3 && p[2] < f + .3 && Math.abs(p[1] - d.y) < 1.9) return `Lávka by vedla přes plošinu (${d.name}) – nesmí překážet ani procházet palubou.`; }
   if (F && F.level !== A.level && F.level !== B.level && F.contains(p[0], p[2], -.3) && Math.abs(p[1] - F.y) < 1.9) return 'Lávka by vedla přes podlahu mezi stromy.';
   if (F && F.roof && F.roof.posts && p[1] > F.y - .3 && p[1] < F.y + ROOF_H + .3 && F.roof.posts.some(q => Math.hypot(p[0] - q[0], p[2] - q[1]) < POST_R)) return 'Lávka by vedla přes sloupek plátěné střechy nad podlahou mezi stromy – střecha by jí stála v cestě.';
   const q = [p[0], p[1] + .9, p[2]];
   for (const b of bv) if (dist3(q, b.from, b.to) < 1) return 'Lávka by vedla příliš blízko trámu – překážel by v průchodu.';
   if (!nearEnd) { for (const d of ladders) if (dist3([p[0], p[1] + .5, p[2]], d.ladder[0], d.ladder[1]) < 1) return 'Lávka by překážela žebříku nebo stávající lávce.';
    if (long && dist3(q, [LB.A[0], LB.A[1] + .9, LB.A[2]], [LB.B[0], LB.B[1] + .9, LB.B[2]]) < 1.2) return 'Lávka by křížila lávku k zahradě.';
    for (const o of others) if (dist3(q, [o.from[0], o.from[1] + .9, o.from[2]], [o.to[0], o.to[1] + .9, o.to[2]]) < 1.2) return 'Lávka by křížila jinou postavenou lávku.'; } }
  return null; }
 function check(s, cmd) {
  if (!open(s) || !cmd) return {ok: false, reason: 'Hra není připravená.'};
  if (cmd.op === 'remove') { const x = spansOf(s).find(q => q && q.id === cmd.id); if (!x) return {ok: false, reason: 'Tato lávka už nestojí.'};
   const wing = WING_BASE + (+String(x.id).slice(1)); if (s.upperClimb?.wing === wing || s.bridgeWalk?.id === x.id) return {ok: false, reason: 'Hráč je právě na lávce – počkej, až přejde.'};
  const R=isNode?require('./npc-bridge-routes.js'):window.NpcBridgeRoutes;if(R?.occupied(s).includes(x.id))return {ok:false,reason:'Po lávce právě někdo jde.'};
   const refund = {prkna: Math.floor((x.cost?.prkna | 0) / 2)}; return {ok: true, refund, text: `Vrátí se ${pr(refund.prkna)} (polovina z ${pr(x.cost?.prkna | 0)}); hřebíky se ohnou.`}; }
  if (cmd.op !== 'build') return {ok: false, reason: 'Tuto úpravu lávky nelze provést.'};
  if (s.d2.expedition) return {ok:false,reason:'Lávky v editoru zatím nelze kombinovat s lanovou výpravou.'};

  const all = stations(s), A = all.find(x => x.id === cmd.a), B = all.find(x => x.id === cmd.b);
  if (!A || !B) return {ok: false, reason: 'Vyber dvě stanice na okrajích plošin (označené body).'};
  if (A.id === B.id) return {ok: false, reason: 'Druhá stanice musí být jiná než první.'};
  const len = Math.hypot(B.pos[0] - A.pos[0], B.pos[1] - A.pos[1], B.pos[2] - A.pos[2]), L = hz(A.pos, B.pos), rise = B.pos[1] - A.pos[1], sag = sagOf(len), cost = costOf(len);
  const res = {ok: true, a: A.id, b: B.id, length: len, maxLength: MAX_LEN, rise, slope: L ? Math.abs(rise) / L : 9, cost, sag, names: [A.label, B.label], from: A.pos, to: B.pos, points: arc(A.pos, B.pos, sag)};
  const bad = r => ({...res, ok: false, reason: r});
  const WB=isNode?require('./west-build.js'):window.WestBuild;if(WB?.active(s)&&WB.intersects([res.from[0],res.from[1]+.9,res.from[2]],[res.to[0],res.to[1]+.9,res.to[2]],1))return bad('Lávka by křížila rozestavěné západní lano.');
  const U=isNode?require('./upper-build.js'):window.UpperBuild;if(U?.present(s)&&res.points.some(U.pointConflict))return bad('Lávka by křížila horní žebřík nebo jeho plošinu.');
  const fl=Fl?.active(s);if(fl?.annex&&Fl.annexPath(fl,res.points,.37,2.1,2.2))return bad('Lávka by křížila boční přístavbu nebo její průchod.');
  if (A.level === B.level) return bad('Obě stanice jsou na stejné plošině – lávka má spojit dvě různé plošiny.');
  for (const X of [A, B]) { if (X.blocked) return bad(`${X.label}: ${X.blocked}`); if (X.used) return bad(`${X.label}: tuto stanici už používá jiná lávka.`); }
  if (spansOf(s).some(x => x && ((x.a === A.id && x.b === B.id) || (x.a === B.id && x.b === A.id)))) return bad('Mezi těmito stanicemi už lávka stojí.');
  if (spansOf(s).length >= MAX_SPANS) return bad(`Nejvýš ${MAX_SPANS} lávek – nejdřív některou rozeber.`);
  if (len < MIN_LEN) return bad(`Lávka by byla kratší než ${MIN_LEN} m.`);
  if (len > MAX_LEN) return bad(`Lávka by byla delší než ${MAX_LEN} m (${len.toFixed(1)} m).`);
  if (res.slope > MAX_SLOPE) return bad(`Lávka by byla příliš strmá (sklon ${(res.slope * 100).toFixed(0)} %, nejvýš ${MAX_SLOPE * 100} %).`);
  const dx = B.pos[0] - A.pos[0], dz = B.pos[2] - A.pos[2];
  if (dx * A.out[0] + dz * A.out[1] <= 0.2 || -dx * B.out[0] - dz * B.out[1] <= 0.2) return bad('Lávka musí vycházet z okraje plošiny směrem ven a k druhé stanici přicházet zvenku – tahle by vedla přes palubu.');
  const ob = obstacle(s, A, B, res.points, len); if (ob) return bad(ob);
  const hp = s.inv.prkna | 0, hh = s.inv.hrebiky | 0, miss = []; if (hp < cost.prkna) miss.push(pr(cost.prkna - hp)); if (hh < cost.hrebiky) miss.push(hr(cost.hrebiky - hh));
  if (miss.length) return bad(`Chybí ${miss.join(' a ')} (potřeba ${pr(cost.prkna)} a ${hr(cost.hrebiky)}).`);
  return res; }
 function apply(s, cmd) { const r = check(s, cmd); if (!r.ok) return r; const d = s.d2;
  if (cmd.op === 'remove') { d.spans = spansOf(s).filter(x => x.id !== cmd.id); s.inv.prkna = (s.inv.prkna | 0) + r.refund.prkna; return r; }
  const all = stations(s), A = all.find(x => x.id === cmd.a), B = all.find(x => x.id === cmd.b);
  s.inv.prkna -= r.cost.prkna; s.inv.hrebiky -= r.cost.hrebiky; d.spanSerial = (d.spanSerial | 0) + 1; const id = 's' + d.spanSerial;
  (d.spans = spansOf(s).slice()).push({id, a: A.id, b: B.id, la: A.level, lb: B.level, from: A.pos.slice(), to: B.pos.slice(), sag: r.sag, len: +r.length.toFixed(3), cost: {...r.cost}, names: r.names.slice()}); return {...r, id}; }
 // Migrace: nic nepřidává; každé from/to musí ležet na hraně plošiny (nebo podlahy) z ID stanice a úroveň musí odpovídat ID; délka, sklon, sag a cena musí sedět
 // s pravidly (jinak záznam zmizí BEZ refundu – žádné razení prken z poškozených dat). Lávka, jejíž plošina/podlaha zmizela, vrátí kanonickou cenu jednou.
 // Hráč se nikdy neteleportuje kvůli platné lávce; teprve neplatná lávka pod rozjetým přechodem ho vrátí na plošinu.
 const parse = id => { const m = /^st:(workshop|marta|player|garden|west|far|floor):([nswelr])([12]?)$/.exec(String(id)); return m ? {deck: m[1], edge: m[2]} : null; };
 const levelOfDeck = id => id === 'floor' ? (Fl ? Fl.LEVEL : 8) : (BL.decks[id] ? BL.decks[id].level : null);
 function onEdge(s, ref, pos) { if (ref.deck === 'floor') { const F = Fl && Fl.active ? Fl.active(s) : null; if (!F) return null; return Math.abs(pos[1] - F.y) < 1e-6 && F.contains(pos[0], pos[2], 0); }
  const d = BL.decks[ref.deck]; if (!d || Math.abs(pos[1] - d.y) > 1e-6) return false; const [l, b, r, f] = d.rect; if (pos[0] < l - 1e-6 || pos[0] > r + 1e-6 || pos[2] < b - 1e-6 || pos[2] > f + 1e-6) return false;
  const gap = ref.edge === 'n' ? pos[2] - b : ref.edge === 's' ? f - pos[2] : ref.edge === 'w' ? pos[0] - l : r - pos[0]; return gap >= -1e-6 && gap <= .2; }
 function migrate(s) { const d = s?.d2; if (!d) return; const raw = Array.isArray(d.spans) ? d.spans : [], keep = [], ids = new Set(), used = new Set(); let refund = 0, ser = 0;
  const supportOk = lv => { if (lv === (Fl ? Fl.LEVEL : 8)) return !!(Fl && Fl.active && open(s) && Fl.active(s)); const dk = BL.byLevel[lv]; return !!dk && built(s, dk); };
  const tr = trees();
  for (const x of raw) { if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !/^s\d+$/.test(x.id) || ids.has(x.id)) continue;
   const pa = parse(x.a), pb = parse(x.b); if (!pa || !pb || x.a === x.b || pa.deck === pb.deck) continue;
   if (!p3(x.from) || !p3(x.to) || !fin(x.sag) || !fin(x.len) || !x.cost || !int(x.cost.prkna) || !int(x.cost.hrebiky)) continue;
   if (x.la !== levelOfDeck(pa.deck) || x.lb !== levelOfDeck(pb.deck) || x.la === x.lb) continue;
   const len = Math.hypot(x.to[0] - x.from[0], x.to[1] - x.from[1], x.to[2] - x.from[2]), L = Math.hypot(x.to[0] - x.from[0], x.to[2] - x.from[2]);
   if (Math.abs(len - x.len) > .02 || len < MIN_LEN || len > MAX_LEN || !L || Math.abs(x.to[1] - x.from[1]) / L > MAX_SLOPE + 1e-6 || Math.abs(x.sag - sagOf(len)) > .01) continue;
   const c0 = costOf(len - .004), c1 = costOf(len + .004); if (!((x.cost.prkna === c0.prkna && x.cost.hrebiky === c0.hrebiky) || (x.cost.prkna === c1.prkna && x.cost.hrebiky === c1.hrebiky))) continue;
   const ea = onEdge(s, pa, x.from), eb = onEdge(s, pb, x.to); if (ea === false || eb === false) continue;
   ids.add(x.id); const supported = supportOk(x.la) && supportOk(x.lb);
   if (!supported) { refund += costOf(len).prkna; continue; }
   if (used.has(x.a) || used.has(x.b) || keep.length >= MAX_SPANS) continue;
   if (arc(x.from, x.to, x.sag).some(p => tr.some(t => Math.hypot(p[0] - t.x, p[2] - t.z) < t.r + .1))) continue;
   used.add(x.a); used.add(x.b); ser = Math.max(ser, +x.id.slice(1)); keep.push({id: x.id, a: x.a, b: x.b, la: x.la, lb: x.lb, from: x.from.slice(), to: x.to.slice(), sag: x.sag, len: x.len, cost: {prkna: x.cost.prkna, hrebiky: x.cost.hrebiky}, names: Array.isArray(x.names) ? x.names.map(String).slice(0, 2) : [x.a, x.b]}); }
  d.spans = keep; if (ser && (!Number.isInteger(d.spanSerial) || d.spanSerial < ser)) d.spanSerial = ser;
  if (refund) { s.inv = s.inv || {}; s.inv.prkna = (s.inv.prkna | 0) + refund; }
  const u = s.upperClimb; if (u && Number.isInteger(u.wing) && u.wing >= WING_BASE && !keep.some(x => WING_BASE + +x.id.slice(1) === u.wing)) { s.upperClimb = null;
   const dk = BL.byLevel[s.level]; if (dk && built(s, dk)) { [s.x, s.y, s.z] = dk.ladder[1].slice(); } else if (s.level !== (Fl ? Fl.LEVEL : 8)) { s.level = 1; [s.x, s.y, s.z] = BL.decks.workshop.ladder[1].slice(); } } }
 // Rezerva vstupu na stanici pro nábytek (hook v campaign.pinnedView)
 if (C && C.setPinExtra) C.setPinExtra((s, deckId) => { if (!s?.d2) return []; const out = []; for (const v of view(s)) for (const [lv, p] of [[v.parent, v.from], [v.level, v.to]]) { const dk = BL.byLevel[lv]; if (dk && dk.id === deckId) out.push({id: 'spanStation', at: [p[0], p[2]], size: [BOX, BOX], path: true}); } return out; });
 const api = {WING_BASE, MAX_LEN, MIN_LEN, MAX_SLOPE, MAX_SPANS, NOTE, POLICY, stations, anyStation, check, apply, view, wingOf, migrate, plural: {pr, hr}};
 if (isNode) module.exports = api; else window.Spans = api;
})();
