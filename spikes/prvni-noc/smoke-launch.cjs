'use strict';
// Společný start Chromia pro browser smoke. Bez GPU (SwiftShader) hra běží ~0,5 fps a Playwright končí na timeoutech čekání na
// stabilní snímek (#gear, #campaign-menu, tlačítka akcí) – to není chyba hry. Proto: výchozí GPU příznaky, a při softwarovém
// vykreslování jasná chyba místo záhadného timeoutu (SMOKE_ALLOW_SOFTWARE=1 to povolí).
const GPU_ARGS=['--use-angle=vulkan','--enable-features=Vulkan','--ignore-gpu-blocklist'];
const defaultArgs=(env=process.env)=>env.CHROME_ARGS===undefined?GPU_ARGS.slice():env.CHROME_ARGS.split(' ').filter(Boolean);
const isSoftware=r=>/swiftshader|llvmpipe|software/i.test(String(r||''));
const softwareMessage=r=>`Chromium kreslí WebGL softwarově (${r}) – hra tak běží ~0,5 fps a testy končí na timeoutech, nikoli kvůli chybě hry. Spusť s GPU (CHROME_ARGS='${GPU_ARGS.join(' ')}') nebo vynuť SMOKE_ALLOW_SOFTWARE=1 (výsledky pak berou jako nespolehlivé).`;
async function launch(chromium,env=process.env){
 const browser=await chromium.launch({executablePath:env.CHROME||undefined,args:defaultArgs(env)});
 const page=await browser.newPage(),r=await page.evaluate(()=>{const c=document.createElement('canvas').getContext('webgl'),e=c&&c.getExtension('WEBGL_debug_renderer_info');return e?c.getParameter(e.UNMASKED_RENDERER_WEBGL):'neznámý';});await page.close();
 console.log('Renderer: '+r);
 if(isSoftware(r)&&!env.SMOKE_ALLOW_SOFTWARE){await browser.close();throw new Error(softwareMessage(r));}
 return browser;}
module.exports=launch;module.exports.defaultArgs=defaultArgs;module.exports.isSoftware=isSoftware;module.exports.softwareMessage=softwareMessage;
