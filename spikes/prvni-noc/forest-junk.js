'use strict';
// Šrot v lese: zlobiví zahrádkáři z osady za lesem sem pořád vyhazují rezavé harampádí. Od 3. dne leží každý den na 2 místech v lese
// (z pevných kandidátů, vybraných podle dne a toho, kam se dá dojít) 1–2 kusy šrotu. Ze 3 kusů vyrobí Marta nebo Jirka ohniště.
// Čistá pravidla bez scény: hostitel dodá ok(x,z) = místo na zemi je volné a dostupné. Stav s.d2.junk (ukládá se se hrou).
(() => {
 const DAY = 3, PER_DAY = 2, W = .5;
 const SPOTS = [[4.5, -6], [9.5, 1.5], [-9, 4], [-5, 9.5], [2.5, 10.5], [-12, -3], [7.5, 13], [-3, -10.5], [12.5, 6], [-14, 10], [0, 15.5], [10.5, -8], [-8, -8.5], [15, -2]];
 const TEXTS = ['Rezavý gril bez nožiček. Zlobiví zahrádkáři z osady za lesem sem zase něco vyhodili.',
  'Kus plechu z kůlny a zohýbaná ráfková kola. Zahrádkáři tu mají asi soukromou skládku.',
  'Starý kbelík, drátěné pletivo a plechová stříška. Někdo to sem tahal hodně daleko, jen aby to nemusel odvézt.',
  'Pocínovaný kotlík s dírou a kus okapu. Zahrádkáři se zbavují všeho, co jim překáží mezi záhony.'];
 const hash = n => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); return (n ^ (n >>> 15)) >>> 0; };
 // Stav dne: když je nový den, vybere PER_DAY míst (pořadí podle hashe dne, přeskočí nedostupná) a kolik na nich leží.
 function ensure(s, ok = () => true) { const d = s && s.d2; if (!d || !(s.day >= DAY)) return null;
  if (d.junk && d.junk.day === s.day && Array.isArray(d.junk.spots)) return d.junk;
  const order = SPOTS.map((p, i) => ({i, k: hash(s.day * 131 + i * 17)})).sort((a, b) => a.k - b.k), spots = [];
  for (const {i} of order) { if (spots.length >= PER_DAY) break; let p = SPOTS[i];
   for (const [dx, dz] of [[0, 0], [.8, 0], [-.8, 0], [0, .8], [0, -.8], [1.3, 1.3], [-1.3, -1.3]]) { const q = [p[0] + dx, p[1] + dz]; if (ok(q[0], q[1])) { spots.push({id: 'j' + i, x: q[0], z: q[1], n: 1 + (hash(s.day + i) % 3 === 0 ? 1 : 0), taken: false}); break; } } }
  return d.junk = {day: s.day, spots}; }
 const list = s => (s.d2 && s.d2.junk && s.d2.junk.day === s.day ? s.d2.junk.spots : []).filter(x => !x.taken);
 function take(s, id, packLoad, cap) { const x = list(s).find(q => q.id === id); if (!x) return {ok: false, reason: 'Tady už nic není.'};
  const inv = s.inv || (s.inv = {}); if (packLoad && packLoad({...inv, srot: (inv.srot || 0) + x.n}) > cap + 1e-9) return {ok: false, reason: 'Batoh je plný. Šrot je těžký, nejdřív něco ulož do regálu.'};
  inv.srot = (inv.srot || 0) + x.n; x.taken = true; const t = TEXTS[hash(s.day * 7 + id.length + x.n + Number(id.slice(1))) % TEXTS.length];
  return {ok: true, n: x.n, text: `${t} Beru ${x.n === 1 ? 'jeden kus šrotu' : 'dva kusy šrotu'}. Máš ${inv.srot}. Ze tří kusů je ohniště, hodí se i na solární panel a turbínu.`}; }
 function migrate(d, day) { const j = d && d.junk; if (!j) return; if (!(Number.isInteger(j.day) && j.day <= day && Array.isArray(j.spots))) { delete d.junk; return; }
  j.spots = j.spots.filter(x => x && typeof x.id === 'string' && Number.isFinite(x.x) && Number.isFinite(x.z) && (x.n === 1 || x.n === 2)).map(x => ({id: x.id, x: x.x, z: x.z, n: x.n, taken: x.taken === true})); }
 const api = {DAY, PER_DAY, W, SPOTS, ensure, list, take, migrate};
 if (typeof module !== 'undefined') module.exports = api; else window.ForestJunk = api;
})();
