// Zvuky Korunářů (window.KA): efekty a ambient syntetizované přes WebAudio, bez zvukových souborů.
// KA.play(k, {d, dx}) zahraje efekt (d = vzdálenost v m pro ztišení, dx = posun do strany pro stereo),
// KA.tick(dt, st) ladí ambient podle stavu světa (noc, podzemí, výška, zóny, nepřátelé kolem),
// KA.setVol('m'|'s'|'a', 0..1) a KA.setMute(b) řídí hlasitost (ukládá se do kor_vol).
(function () {
  const KA = { vol: { m: .8, s: 1, a: .6 }, muted: false, played: {}, amb: {}, events: {} };
  try { Object.assign(KA.vol, JSON.parse(localStorage.getItem('kor_vol') || '{}')); } catch (e) { }
  let ac = null, master, sfxG, ambG, noise = null;
  const L = {}; // vrstvy ambientu: {g: GainNode, ...}
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);

  function init() {
    if (ac) return ac;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try { ac = new AC(); } catch (e) { return null; }
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master = ac.createGain(); sfxG = ac.createGain(); ambG = ac.createGain();
    sfxG.connect(master); ambG.connect(master); master.connect(comp); comp.connect(ac.destination);
    const n = ac.sampleRate * 2; noise = ac.createBuffer(1, n, ac.sampleRate); const d = noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // souvislé vrstvy: šum přes filtr do vlastního zesílení (startují potichu, hlasitost řídí tick)
    const layer = (name, type, f, q, lfo) => {
      const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = rnd(.9, 1.1);
      const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const g = ac.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(ambG); s.start();
      if (lfo) { const o = ac.createOscillator(), og = ac.createGain(); o.frequency.value = lfo[0]; og.gain.value = lfo[1]; o.connect(og); og.connect(fl.frequency); o.start(); }
      L[name] = { g, f: fl };
    };
    layer('wind', 'lowpass', 380, .7, [.07, 160]);
    layer('leaves', 'bandpass', 2600, .6, [.11, 900]);
    layer('water', 'bandpass', 650, .9, [.23, 250]);
    layer('swamp', 'lowpass', 220, 1.2, [.05, 60]);
    layer('under', 'lowpass', 90, 1.5, null);
    apply(); return ac;
  }
  function apply() {
    if (!ac) return; const t = ac.currentTime;
    master.gain.setTargetAtTime(KA.muted ? 0 : KA.vol.m, t, .05);
    sfxG.gain.setTargetAtTime(KA.vol.s, t, .05); ambG.gain.setTargetAtTime(KA.vol.a, t, .05);
  }
  const save = () => { try { localStorage.setItem('kor_vol', JSON.stringify(KA.vol)); } catch (e) { } };
  KA.setVol = (k, v) => { KA.vol[k] = cl(+v || 0, 0, 1); save(); apply(); };
  KA.setMute = m => { KA.muted = !!m; apply(); };
  KA.resume = () => { if (init() && ac.state === 'suspended') ac.resume().catch(() => { }); };
  KA.ctx = () => ac;
  // první dotyk nebo klávesa odemkne zvuk (prohlížeče nedovolí zvuk před interakcí)
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, KA.resume, { capture: true, passive: true });

  // --- stavební kameny ---
  // výstup s hlasitostí podle vzdálenosti a stereo podle strany
  function out(dest, o, t) {
    let n = dest || sfxG, vol = 1;
    if (o && o.d != null) vol = cl(1 - o.d / (o.far || 22), 0, 1) ** 1.6;
    const g = ac.createGain(); g.gain.value = vol; g.connect(n); n = g;
    if (o && o.dx != null && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = cl(o.dx / 8, -.9, .9); p.connect(n); n = p; }
    if (o && o.dur) setTimeout(() => { try { g.disconnect(); } catch (e) { } }, (o.dur + 1) * 1000);
    return n;
  }
  function tone(type, f0, f1, dur, vol, o) {
    const t = ac.currentTime + ((o && o.at) || 0), os = ac.createOscillator(), g = ac.createGain();
    os.type = type; os.frequency.setValueAtTime(f0, t); os.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const atk = (o && o.atk) || .004;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    os.connect(g); g.connect((o && o.to) || sfxG); os.start(t); os.stop(t + dur + .05);
    if (o && o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(os.frequency); l.start(t); l.stop(t + dur + .05); }
    return os;
  }
  function hiss(ftype, f0, f1, q, dur, vol, o) {
    const t = ac.currentTime + ((o && o.at) || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; s.playbackRate.value = rnd(.8, 1.2); f.type = ftype; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const atk = (o && o.atk) || .003;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect((o && o.to) || sfxG); s.start(t, Math.random()); s.stop(t + dur + .05);
  }

  // --- efekty ---
  const FX = {
    chop: o => { const v = rnd(.9, 1.1); hiss('bandpass', 1100 * v, 300, 1.2, .1, .5, o); tone('sine', 150 * v, 60, .12, .45, o); },
    clink: o => { const v = rnd(.92, 1.08); for (const [f, a] of [[1760, .16], [2640, .1], [4150, .06]]) tone('triangle', f * v, f * v * .98, .32, a, o); hiss('highpass', 5000, 3000, .7, .05, .2, o); },
    rock: o => { hiss('lowpass', 700, 200, .8, .14, .55, o); tone('sine', 95, 45, .14, .4, o); },
    dig: o => { hiss('lowpass', 420, 140, .9, .2, .55, o); tone('sine', 70, 40, .16, .3, o); },
    coin: o => { tone('square', 988, 988, .07, .07, o); tone('square', 1319, 1319, .14, .07, Object.assign({}, o, { at: .07 })); },
    build: o => { for (const at of [0, .13]) { hiss('bandpass', 1400, 600, 2, .07, .4, Object.assign({}, o, { at })); tone('sine', 210, 120, .09, .35, Object.assign({}, o, { at })); } tone('triangle', 330, 660, .3, .06, Object.assign({}, o, { at: .26 })); },
    hurt: o => { tone('sawtooth', 190, 60, .24, .16, o); hiss('lowpass', 900, 200, .7, .18, .35, o); },
    shoot: o => { tone('triangle', 560, 170, .16, .28, o); hiss('highpass', 2500, 6000, .6, .12, .18, Object.assign({}, o, { at: .02 })); },
    hit: o => { tone('sine', 130, 50, .13, .5, o); hiss('lowpass', 500, 150, .8, .1, .45, o); },
    kill: o => { hiss('bandpass', 420, 120, 1.5, .35, .5, o); tone('sawtooth', 110, 38, .38, .14, o); },
    splash: o => { hiss('bandpass', 1600, 350, .8, .3, .4, o); tone('sine', 420, 160, .12, .15, o); },
    quest: o => { [523, 659, 784].forEach((f, i) => tone('triangle', f, f, .22, .1, Object.assign({}, o, { at: i * .09 }))); },
    level: o => { [392, 523, 659, 988].forEach((f, i) => tone('triangle', f, f * 1.003, .45, .1, Object.assign({}, o, { at: i * .12 }))); },
    dusk: o => { tone('triangle', 196, 147, 1.4, .09, Object.assign({ atk: .2 }, o)); tone('sine', 98, 74, 1.6, .1, Object.assign({ atk: .3 }, o)); },
    groan: o => { const v = rnd(.85, 1.15), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 480; f.Q.value = 3; f.connect((o && o.to) || sfxG);
      tone('sawtooth', 92 * v, 66 * v, rnd(.8, 1.3), .22, Object.assign({}, o, { to: f, atk: .18, vib: [5.5, 4] })); hiss('bandpass', 600, 300, 4, .9, .12, Object.assign({}, o, { to: f, atk: .2 })); setTimeout(() => { try { f.disconnect(); } catch (e) { } }, 2500); },
    bark: o => { for (const at of [0, rnd(.16, .22)]) { tone('square', 420, 240, .1, .1, Object.assign({}, o, { at })); hiss('bandpass', 900, 500, 3, .09, .3, Object.assign({}, o, { at })); } },
    // ambientní drobnosti
    bird: o => { const b = rnd(2200, 3400), n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) tone('sine', b, b * rnd(1.15, 1.4), .07, .05, Object.assign({}, o, { at: i * rnd(.09, .13) })); },
    cricket: o => { const f = rnd(4100, 4600); for (let i = 0; i < 3; i++) tone('sine', f, f, .03, .025, Object.assign({}, o, { at: i * .055 })); },
    frog: o => { const f = rnd(140, 190); tone('sawtooth', f, f * .7, .16, .07, o); tone('sine', f * 2, f * 1.2, .1, .05, Object.assign({}, o, { at: .18 })); },
    drip: o => { const f = rnd(1400, 2200); tone('sine', f, f * .45, .07, .08, o); },
    howl: o => { tone('sine', 380, 520, .9, .04, Object.assign({ atk: .3 }, o)); tone('sine', 520, 330, 1.1, .04, Object.assign({ atk: .1, at: .9 }, o)); },
  };
  KA.keys = Object.keys(FX);
  KA.play = (k, o) => {
    if (!FX[k] || !init() || KA.muted) return false;
    if (ac.state === 'suspended') ac.resume().catch(() => { });
    try { const oo = Object.assign({}, o); if (oo.d != null || oo.dx != null) { oo.dur = 3; oo.to = out(oo.to, oo, 0); } FX[k](oo); } catch (e) { return false; }
    KA.played[k] = (KA.played[k] || 0) + 1; return true;
  };

  // --- ambient ---
  // st: {night 0..1, under, lv, wild, lake (m k vodě), swamp (m k bažině), hidden, en: [{t, d, dx, chase}]}
  const cd = {}; // odpočty náhodných událostí
  const due = (k, dt, perSec) => { cd[k] = (cd[k] == null ? rnd(0, 2 / Math.max(perSec, .01)) : cd[k]) - dt; if (cd[k] > 0) return false; cd[k] = rnd(.5, 1.5) / Math.max(perSec, .01); return true; };
  const ev = (k, o) => { if (KA.play(k, Object.assign({ to: ambG }, o))) KA.events[k] = (KA.events[k] || 0) + 1; };
  KA.tick = (dt, st) => {
    if (!ac || KA.muted || ac.state !== 'running') return;
    const t = ac.currentTime, n = cl(st.night || 0, 0, 1), day = 1 - n, up = st.under ? 1 : 0, sky = 1 - up;
    const lake = cl(1 - (st.lake == null ? 99 : st.lake) / 14, 0, 1), sw = cl(1 - (st.swamp == null ? 99 : st.swamp) / 10, 0, 1);
    const tgt = {
      wind: sky * (.05 + .05 * n + (st.lv > 0 ? .05 : 0) + (st.wild ? .03 : 0)),
      leaves: sky * (.012 + (st.wild ? .02 : 0) + (st.lv > 0 ? .012 : 0)),
      water: sky * .06 * lake,
      swamp: sky * .08 * sw,
      under: up * .18,
    };
    for (const k in tgt) { L[k].g.gain.setTargetAtTime(tgt[k], t, .8); KA.amb[k] = tgt[k]; }
    if (sky) {
      if (day > .5 && due('bird', dt, (st.wild ? .55 : .3) * day)) ev('bird', { dx: rnd(-8, 8), d: rnd(4, 14) });
      if (n > .5 && due('cricket', dt, 1.4 * n)) ev('cricket', { dx: rnd(-8, 8), d: rnd(3, 12) });
      if (sw > .05 && due('frog', dt, .7 * sw)) ev('frog', { dx: rnd(-8, 8), d: rnd(3, 10) });
      if (n > .7 && due('howl', dt, .03)) ev('howl', { dx: rnd(-8, 8), d: rnd(10, 18) });
    } else if (due('drip', dt, .5)) ev('drip', { dx: rnd(-6, 6), d: rnd(2, 9) });
    // nepřátelé: nejbližší mrtvolák občas zasténá, pes štěká (hlasitěji, když tě honí)
    let z = null, dg = null;
    for (const e of st.en || []) { if (e.t === 'dog') { if (!dg || e.d < dg.d) dg = e; } else if (e.t !== 'rat') { if (!z || e.d < z.d) z = e; } }
    if (z && z.d < 20 && due('groan', dt, (z.chase ? .45 : .2) * (1.3 - z.d / 20))) ev('groan', { d: z.d, dx: z.dx, far: 24 });
    if (dg && dg.d < 24 && due('bark', dt, dg.chase ? .6 : .12)) ev('bark', { d: dg.d, dx: dg.dx, far: 28 });
  };
  window.KA = KA;
})();
