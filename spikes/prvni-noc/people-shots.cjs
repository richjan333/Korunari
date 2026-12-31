// Snímky postav zblízka: každý stav v několika fázích (zkušebna people-lab.html) a záběry ve hře s filtrem i bez.
// Použití: SHOTS=složka PW=.../playwright CHROME=/usr/sbin/chromium node people-shots.cjs http://127.0.0.1:PORT/spikes/prvni-noc/ [lab|hra|vse] [jen stavy oddělené čárkou]
// Vypíše i klouzání stojné nohy (medián a 90. percentil rychlosti chodidla v m/s).
const {defaultArgs} = require('./smoke-launch.cjs'), {chromium} = require(process.env.PW || 'playwright');
const base = process.argv[2], what = process.argv[3] || 'vse', only = (process.argv[4] || '').split(',').filter(Boolean), out = process.env.SHOTS || '.';
const SHEETS = {
 chuze: [{name: 'chuze 1.2', speed: 1.2, step: .1}, {name: 'chuze 1.65', speed: 1.65, step: .09, view: 1.5}, {name: 'klus 2.45', speed: 2.45, step: .08}, {name: 'beh 3.45', speed: 3.45, step: .08, view: 1.5}, {name: 'beh zezadu', speed: 3.45, step: .08, view: 3.6}],
 klid: [{name: 'klid', step: 1.7}, {name: 'rec', st: 'talking', step: .5}, {name: 'zabradli', st: 'rail', step: .7}, {name: 'odpocinek', st: 'rest', step: .7}, {name: 'hlidka', st: 'watch', step: .5}],
 prace: [{name: 'kladivo', st: 'work', step: .23}, {name: 'pila', st: 'saw', step: .12}, {name: 'sbirani', st: 'pick', step: .35}, {name: 'kaceni', st: 'chop', step: .16}, {name: 'zalevani', st: 'water', step: .5}, {name: 'vareni', st: 'cook', step: .35}],
 noseni: [{name: 'klada', st: 'shoulder', speed: 1.6, step: .12}, {name: 'nabytek', st: 'hold', speed: 1.6, step: .12}, {name: 'miska', st: 'bowl', speed: 1.4, step: .12}, {name: 'sezeni a jidlo', st: 'sit', step: .3}, {name: 'jidlo vestoje', st: 'eat', step: .3}],
 zebrik: [{name: 'zebrik bok', st: 'climb', step: .16, view: 1.5}, {name: 'zebrik zezadu', st: 'climb', step: .16, view: 3.5}, {name: 'strmy zebrik', st: 'climb2', step: .16, view: 2}, {name: 'rana klackem', st: 'swing', times: [1, 1.05, 1.15, 1.25, 1.4, 1.6]}, {name: 'rana za behu', st: 'swing', speed: 2.5, times: [1, 1.05, 1.15, 1.25, 1.4, 1.6]}],
 zombie: [{name: 'zombie chuze', st: 'zombie', speed: .75, step: .2}, {name: 'zombie bok', st: 'zombie', speed: .75, step: .2, view: 1.5}, {name: 'zombie stoji', st: 'zombie', step: .4}],
 prechody: [{name: 'rozjezd', st: 'start', times: [1, 1.08, 1.16, 1.25, 1.35, 1.5], view: 1.5}, {name: 'zastaveni', st: 'stop', times: [1, 1.08, 1.16, 1.25, 1.35, 1.6], view: 1.5}, {name: 'spanek', st: 'sleep', times: [1, 2, 3], h: .2, up: .6}],
};
(async () => {
 const b = await chromium.launch({executablePath: process.env.CHROME, args: defaultArgs(process.env)});
 try {
  if (what !== 'hra') for (const [name, rows] of Object.entries(SHEETS)) { if (only.length && !only.includes(name)) continue;
   const p = await b.newPage({viewport: {width: 1400, height: 900}}), errors = []; p.on('pageerror', e => errors.push(e.message)); await p.goto(base + 'people-lab.html'); await p.waitForFunction(() => window.labReady);
   const res = await p.evaluate(async rows => {
    const S = {talking: () => ({talking: true}), rail: () => ({chore: 'rail', chorePhase: .5}), rest: () => ({chore: 'rest', chorePhase: .5}), watch: t => ({chore: 'watch', chorePhase: (t % 6) / 6}), work: () => ({working: true}), saw: t => ({sawing: true, sawT: t}), pick: () => ({harvesting: true}), chop: () => ({harvesting: true, act: 'chop'}), water: () => ({working: true, act: 'water'}), cook: () => ({working: true, act: 'cook'}),
     shoulder: () => ({shoulder: 1}), hold: () => ({carrying: true, hold: [.25, .95, .34]}), bowl: () => ({meal: {phase: 'table', carrying: true}}), sit: () => ({meal: {phase: 'eat', carrying: true}}), eat: () => ({meal: {phase: 'eat', carrying: true, standing: true}}),
     climb: t => ({climbing: .5, climbPhase: t * .5, y: t * 1.5, ladder: {slope: .586, rung: .2842, base: .2842, ahead: .1}}), climb2: t => ({climbing: .5, climbPhase: t * .4, y: t * .9, ladder: {slope: .12, rung: .3, base: .3, ahead: .3}}), swing: t => ({swing: t > .95 && t < 1.3 ? .35 : 0, working: t > .95 && t < 1.3 ? .35 : 0}),
     zombie: () => ({zombie: true}), start: t => ({moving: t > 1}), stop: t => ({moving: t < 1}), sleep: () => ({asleep: true, pose: () => {}})};
    const list = rows.map(r => ({...r, state: r.st && S[r.st], ...(r.st === 'zombie' ? {scale: .97, model: 'people/nakazeny.glb', look: {zombie: [1, 1, 1]}} : {model: 'people/hrdina.glb'}),
     ...(r.st === 'climb' || r.st === 'climb2' ? {track: t => t * (r.st === 'climb' ? 1.5 : .9), props(T, G, body, ex) { const sl = r.st === 'climb' ? .586 : .12, rg = r.st === 'climb' ? .2842 : .3, a = r.st === 'climb' ? .1 : .3, m = new T.MeshStandardMaterial({color: 0x9a7a50}); for (let k = 1; k < 40; k++) { const c = new T.Mesh(new T.CylinderGeometry(.028, .028, .56, 8), m); c.rotation.z = Math.PI / 2; c.position.set(0, k * rg, a); c.userData.k = k; ex.add(c); } ex.userData.sl = sl; r.ex = ex; r.a = a; }, after(G, body, st) { r.ex.children.forEach(c => { c.position.z = r.a + (c.position.y - st.y) * r.ex.userData.sl; }); }} : {}),
     ...(r.st === 'start' || r.st === 'stop' ? {vel: 2.6} : {}),
     ...(r.st === 'shoulder' ? {props(T, G, body) { const l = new T.Mesh(new T.CylinderGeometry(.075, .085, 1.15, 10), new T.MeshStandardMaterial({color: 0x6a4a30})); l.rotation.x = Math.PI / 2; l.position.set(-.165, 1.33, .02); body.add(l); }} : {}),
     ...(r.st === 'hold' ? {props(T, G, body) { const l = new T.Mesh(new T.BoxGeometry(.42, .3, .34), new T.MeshStandardMaterial({color: 0xa8763e})); l.position.set(0, .84, .34); body.add(l); }} : {}),
     ...(r.st === 'sleep' ? {after(G, body) { body.rotation.x = -Math.PI / 2; body.position.set(0, .15, .7); }} : {})}));
    return sheet(list); }, rows);
   await p.locator('canvas').screenshot({path: `${out}/${name}.png`}); console.log(name, JSON.stringify(res.filter(r => r.slip).map(r => [r.name, r.slip])), 'chyby', JSON.stringify(errors)); await p.close(); }
  if (what !== 'lab') await require('./people-shots-game.cjs')(b, base, out);
 } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
