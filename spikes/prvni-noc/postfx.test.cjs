'use strict';
const test = require('node:test'), assert = require('node:assert');
const T = require('../../vendor/three.min.js'), P = require('./postfx.js'), A = require('./atmosphere.js');

const mul = (m, v) => [0, 1, 2].map(r => m[r] * v[0] + m[3 + r] * v[1] + m[6 + r] * v[2]);
const aces = c => { const v = mul(P.ACES_IN, c.map(x => x / .6)).map(v => (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .432951) + .238081)); return mul(P.ACES_OUT, v); };
const inv = y => mul(P.inv3(P.ACES_IN), mul(P.inv3(P.ACES_OUT), y).map(y => { const a = 1 - .983729 * y, b = .0245786 - .432951 * y, c = -.000090537 - .238081 * y; return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a); })).map(v => v * .6);

test('inverzní tone mapping vrátí přesně barvu mlhy (den, soumrak i noc)', () => {
 for (const c of [[.21, .19, .11], [.2, .09, .07], [.02, .04, .1], [.004, .005, .006], [.6, .5, .4]]) aces(inv(c)).forEach((v, i) => assert.ok(Math.abs(v - c[i]) < 1e-4, `${v} ≠ ${c[i]}`));
});
test('chunky: HDR větev vedle staré, opakované volání nic nepřidá, mlha z atmosphere.js zůstává', () => {
 A.patchFog(T); P.patchChunks(T); const C = T.ShaderChunk, fog = C.fog_fragment, enc = C.encodings_pars_fragment;
 assert.match(C.tonemapping_fragment, /toneMapping\( gl_FragColor\.rgb \)/); assert.match(fog, /koInvTone/); assert.match(fog, /else gl_FragColor\.rgb = mix\( gl_FragColor\.rgb, \w+, fogFactor \)/); assert.match(T.ShaderLib.background.fragmentShader, /koInvTone/);
 P.patchChunks(T); assert.equal(C.fog_fragment, fog); assert.equal(C.encodings_pars_fragment, enc);
});
test('značky materiálů: průhledné a alphaToCoverage si nechají alfu, listy mají slabé stínění, svítící žádné', () => {
 const m = new T.MeshStandardMaterial(); P.tagMaterial(T, m); assert.ok(!('KEEP_ALPHA' in m.defines)); const v = m.version;
 P.tagMaterial(T, m); assert.equal(m.version, v, 'beze změny se nepřekládá'); m.transparent = true; P.tagMaterial(T, m); assert.ok('KEEP_ALPHA' in m.defines && m.version > v);
 const k = m.clone(); k.transparent = false; P.tagMaterial(T, k); assert.ok(!('KEEP_ALPHA' in k.defines));
 const leaf = new T.MeshStandardMaterial({side: T.DoubleSide}); P.tagMaterial(T, leaf); assert.ok('AO_THIN' in leaf.defines);
 const lamp = P.glow(new T.MeshBasicMaterial(), 2); P.tagMaterial(T, lamp); assert.ok('NO_AO' in lamp.defines && lamp.defines.HDR_BOOST === '2.00');
});
