// Selektivní kamerový fade (forest.js): kontrola zdrojového kódu bez prohlížeče – co se smí a nesmí měnit. Vizuál a restaurace za běhu: camera-occlusion-smoke.cjs.
// node --test spikes/prvni-noc/camera-occlusion.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const fs=require('fs');
const src=fs.readFileSync(__dirname+'/forest.js','utf8');
test('Kmeny GLB smrků mají vlastní klon kůry s fade; sdílený barkMat (procedurální stromy, day2) se nemění',()=>{
 a.match(src,/const barkGlb = barkMat\.clone\(\)/);a.match(src,/\/trunk\/\.test\(m\.name\) \? barkGlb : barkPlain/);
 a.doesNotMatch(src,/nearFade\(barkMat\)/);a.doesNotMatch(src,/barkMat\.(transparent|opacity|visible)\s*=/);
});
test('Rozpouštění v pruhu kamera→hráč platí pro kmen, větve i jehličí; je čistě shaderové (žádné transparent/opacity na materiálech stromů)',()=>{
 for(const m of ['barkPlain','glbNeedles','barkGlb','twigMat'])a.match(src,new RegExp('nearFade\\('+m+'\\)'),m);
 for(const m of ['barkGlb','barkPlain','glbNeedles','twigMat'])a.doesNotMatch(src,new RegExp(m+'\\.(transparent|opacity)\\s*='),m);
 a.match(src,/discard/);
});
test('Subjekt fade sleduje aktuální kameru a celé skupiny stromů se na mostě neskrývají',()=>{
 a.match(src,/fadeU\.uPV\.value\.copy\(sub\)\.applyMatrix4\(cam\.matrixWorldInverse\)/);
 a.doesNotMatch(src,/t\.object\.visible\s*=/);
 const fade=src.slice(src.indexOf('const nearFade'),src.indexOf("m.customProgramCacheKey = () => 'nearFade3'"));
 a.doesNotMatch(fade,/\.618|\.786/,'shader fade nesmí mít pevný směr kamery');
});
test('Odběr směru otočné kamery je v rdir (úhel stavového stroje), ne pevný',()=>{
 a.match(src,/rdir\.set\(\(\.618\*cs-\.786\*sn\)/);a.match(src,/cameraTurn\.angle\(\)\*\(1-dK\)/);
});
test('Otočená kamera: lokální plný průhled s měkkým okrajem řízený uniformem uTurn (0 = původní chování 0°); žádná mutace sdílených materiálů',()=>{
 a.match(src,/uTurn: \{value: 0\}/);a.match(src,/fadeU\.uTurn\.value=Math\.min\(1,Math\.abs\(ca\)\/\(Math\.PI\/2\)\)/);
 a.match(src,/if\(uTurn>\.001\)/);a.match(src,/smoothstep\(rIn,rIn\+\.4,off2\)/);a.match(src,/if\(keep<\.02\) discard/);
 a.doesNotMatch(src,/\.(transparent|opacity)\s*=\s*(true|false|[0-9.]+)\s*;[^\n]*(barkGlb|twigMat)/);
});
