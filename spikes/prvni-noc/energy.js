'use strict';
// Výpočet oddělených elektrických ostrovů; zatím není připojen ke hře ani k editoru drátů.
(() => {
 function summarize(nodes, edges) {
  if (!Array.isArray(nodes) || !Array.isArray(edges)) throw new TypeError('Uzly a dráty musí být pole.');
  const map=new Map(),adj=new Map();
  for(const n of nodes){
   if(!n||typeof n.id!=='string'||!n.id.trim()||map.has(n.id))throw new Error('Neplatné nebo duplicitní ID uzlu.');
   if(!['source','load','battery'].includes(n.kind)||!Number.isFinite(n.power)||n.power<0)throw new Error('Neplatný druh nebo výkon uzlu.');
   map.set(n.id,n);adj.set(n.id,new Set());
  }
  for(const e of edges){
   if(!e||!map.has(e.a)||!map.has(e.b)||e.a===e.b)throw new Error('Neplatný drát nebo koncový uzel.');
   adj.get(e.a).add(e.b);adj.get(e.b).add(e.a);
  }
  const seen=new Set(),out=[];
  for(const start of [...map.keys()].sort()){
   if(seen.has(start))continue;const stack=[start],ids=[];
   while(stack.length){const id=stack.pop();if(seen.has(id))continue;seen.add(id);ids.push(id);for(const next of adj.get(id))if(!seen.has(next))stack.push(next);}
   ids.sort();let production=0,demand=0;
   for(const id of ids){const n=map.get(id);if(n.kind==='source')production+=n.power;else if(n.kind==='load')demand+=n.power;}
   if(!Number.isFinite(production)||!Number.isFinite(demand))throw new Error('Součet výkonů je příliš veliký.');
   out.push({ids,production,demand,deficit:Math.max(0,demand-production)});
  }
  return out;
 }
 // Poměrné dělení výroby ostrova mezi spotřebiče: level 1 = plný výkon, 0 = nic. Zdroj má level 1, pokud vůbec něco dodává. Žádná baterie ani zásoba – jen okamžitý stav.
 function levels(nodes, edges) {
  const islands = summarize(nodes, edges), out = {};
  islands.forEach((isl, i) => { const ratio = isl.demand <= 0 ? 1 : Math.min(1, isl.production / isl.demand);
   for (const id of isl.ids) { const n = nodes.find(x => x.id === id); out[id] = {island: i, level: n.kind === 'source' ? (isl.production > 0 ? 1 : 0) : (n.power <= 0 ? 1 : ratio)}; } });
  return out;
 }
 // step(nodes,edges,dt): jeden krok času (herní sekundy). Baterie {capacity,charge,maxRate}: přebytek ostrova ji nabíjí (limit maxRate, strop capacity),
 // deficit vybíjí (limit maxRate a skutečný náboj). Nic se nevytváří: nabití +=/-= přesně to, co tok dodal. Vrací {levels,batteries:{id:{charge}},islands:[{ids,production,demand,supplied,state}]}.
 function step(nodes, edges, dt) {
  if (!Number.isFinite(dt) || dt < 0) throw new RangeError('Čas kroku musí být nezáporný.');
  for (const n of nodes) if (n && n.kind === 'battery') { if (!(n.capacity > 0) || !Number.isFinite(n.maxRate) || n.maxRate < 0 || !Number.isFinite(n.charge) || n.charge < 0) throw new RangeError('Neplatná baterie.'); if (n.charge > n.capacity + 1e-9) throw new RangeError('Baterie je nabitá nad kapacitu.'); }
  const islands = summarize(nodes, edges), byId = new Map(nodes.map(n => [n.id, n])), levels = {}, batteries = {}, outIsl = [];
  for (const n of nodes) if (n.kind === 'battery') batteries[n.id] = {charge: n.charge};
  islands.forEach((isl, i) => {
   const bats = isl.ids.map(id => byId.get(id)).filter(n => n.kind === 'battery'), P = isl.production, D = isl.demand; let supplied = Math.min(P, D), state;
   if (P >= D) { let surplus = P - D; const rest = bats.filter(b => batteries[b.id].charge < b.capacity - 1e-12).sort((a, b) => (a.capacity - batteries[a.id].charge) - (b.capacity - batteries[b.id].charge));
    let left = rest.length; for (const b of rest) { const share = surplus / left, room = (b.capacity - batteries[b.id].charge) / (dt || 1), take = dt ? Math.min(share, b.maxRate, room) : 0; batteries[b.id].charge = Math.min(b.capacity, batteries[b.id].charge + take * dt); surplus -= take; left--; }
    const charged = bats.length && P - D - surplus > 1e-12; state = bats.length && bats.every(b => batteries[b.id].charge >= b.capacity - 1e-9) ? 'full' : charged ? 'charging' : 'ok'; }
   else { let need = D - P; const avail = bats.filter(b => batteries[b.id].charge > 1e-12).sort((a, b) => batteries[a.id].charge - batteries[b.id].charge); let left = avail.length, got = 0;
    for (const b of avail) { const share = need / left, can = dt ? Math.min(share, b.maxRate, batteries[b.id].charge / dt) : 0; batteries[b.id].charge = Math.max(0, batteries[b.id].charge - can * dt); need -= can; got += can; left--; }
    supplied = P + got; state = got > 1e-12 ? 'discharging' : bats.length ? 'empty' : P <= 0 ? 'no-source' : 'deficit'; }
   const ratio = D <= 0 ? 1 : Math.min(1, supplied / D);
   for (const id of isl.ids) { const n = byId.get(id); levels[id] = {island: i, level: n.kind === 'source' ? (P > 0 ? 1 : 0) : n.kind === 'battery' ? 1 : (n.power <= 0 ? 1 : ratio)}; }
   outIsl.push({ids: isl.ids, production: P, demand: D, supplied, state});
  });
  return {levels, batteries, islands: outIsl};
 }
 const api={summarize,levels,step};if(typeof module!=='undefined')module.exports=api;else window.Energy=api;
})();
