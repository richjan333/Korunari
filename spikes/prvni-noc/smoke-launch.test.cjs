// Společný start Chromia pro browser smoke: výchozí GPU příznaky, respektování CHROME_ARGS, odmítnutí softwarového vykreslování.
// node --test spikes/prvni-noc/smoke-launch.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const L=require('./smoke-launch.cjs');
test('Bez CHROME_ARGS se použijí GPU příznaky; explicitní CHROME_ARGS (i prázdné) mají přednost',()=>{
 a.ok(L.defaultArgs({}).includes('--use-angle=vulkan'));a.ok(L.defaultArgs({}).includes('--ignore-gpu-blocklist'));
 a.deepEqual(L.defaultArgs({CHROME_ARGS:'--foo --bar'}),['--foo','--bar']);a.deepEqual(L.defaultArgs({CHROME_ARGS:''}),[]);
});
test('Softwarový renderer se pozná (SwiftShader, llvmpipe), GPU ne',()=>{
 a.equal(L.isSoftware('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)'),true);
 a.equal(L.isSoftware('llvmpipe (LLVM 17)'),true);a.equal(L.isSoftware('ANGLE (AMD, Vulkan 1.4 (AMD Radeon RX 9060 XT (RADV GFX1200)), radv)'),false);a.equal(L.isSoftware(''),false);
});
test('Zpráva o softwarovém vykreslování říká příčinu i únik',()=>{
 const m=L.softwareMessage('SwiftShader');a.match(m,/softwar/i);a.match(m,/CHROME_ARGS/);a.match(m,/SMOKE_ALLOW_SOFTWARE/);
});
