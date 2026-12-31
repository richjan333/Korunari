'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dir=__dirname, release='/home/rich/.local/share/korunari/releases/p18-20261227-baseline2116-v1/spikes/prvni-noc';
// Every changed referenced runtime asset must get a new URL compared to the deployed baseline.
if(fs.existsSync(release)){
 const html=fs.readFileSync(path.join(dir,'index.html'),'utf8'),old=fs.readFileSync(path.join(release,'index.html'),'utf8');
 for(const [,url] of html.matchAll(/(?:src|href)="([^"#]+\.(?:js|css)(?:\?[^"#]*)?)"/g)){
  const name=url.split('?')[0];if(name.includes('/')||!fs.existsSync(path.join(release,name)))continue;
  if(!fs.readFileSync(path.join(dir,name)).equals(fs.readFileSync(path.join(release,name)))){
   assert.ok(url.includes('?'),name+' needs a version');
   assert.ok(!old.includes('"'+url+'"'),name+' still uses its deployed URL');
  }
 }
}
// Exercise the real service-worker offline handler: an old query must never satisfy a new one.
const events={},worker=fs.readFileSync(path.join(dir,'../../sw.js'),'utf8');let matchOptions;
const ctx={URL,Response,location:{origin:'https://example.test'},self:{addEventListener:(n,f)=>events[n]=f},fetch:()=>Promise.reject(Error('offline')),caches:{open:()=>Promise.resolve({match:(r,opts)=>{matchOptions=opts;return Promise.resolve(undefined)}})}};vm.runInNewContext(worker,ctx);
let response;events.fetch({request:{method:'GET',url:'https://example.test/spikes/prvni-noc/campaign.js?v=new'},respondWith:p=>response=p,waitUntil:()=>{}});
response.then(()=>{assert.ok(!matchOptions?.ignoreSearch,'offline fallback must respect version query');console.log('release asset versions and SW query isolation ok');}).catch(e=>{console.error(e);process.exitCode=1;});