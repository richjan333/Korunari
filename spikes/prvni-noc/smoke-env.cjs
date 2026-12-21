'use strict';
// Společné nastavení browser smoke této kopie: adresa z env SMOKE_URL (výchozí server merged na 18324), screenshoty do SHOTS
// (výchozí merged/evidence) a OVĚŘENÍ, že server skutečně servíruje soubory TÉTO kopie (sha256) – smoke nikdy nesmí běžet proti jiné kopii.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const DEFAULT='http://127.0.0.1:18324/spikes/prvni-noc/';
const base=(process.env.SMOKE_URL||process.argv.find(a=>/^https?:/.test(a))||DEFAULT).split('?')[0].replace(/[^/]*$/,m=>m&&!m.includes('.')?m+'/':m).replace(/\/\/$/,'/');
const shotsDir=process.env.SHOTS||path.join(__dirname,'..','..','evidence');
const url=(query='')=>base+(query?'?'+query.replace(/^\?/,''):'');
const shot=name=>{fs.mkdirSync(shotsDir,{recursive:true});return path.join(shotsDir,name);};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
async function verify(files=['index.html','campaign.js','platform.js','npc-chat.js']){
 for(const f of files){const r=await fetch(base+f);if(!r.ok)throw new Error(`Server ${base} nevrací ${f} (${r.status})`);
  const served=sha(Buffer.from(await r.arrayBuffer())),local=sha(fs.readFileSync(path.join(__dirname,f)));
  if(served!==local)throw new Error(`Server ${base} neservíruje tuto kopii: ${f} se liší (served ${served.slice(0,12)} ≠ local ${local.slice(0,12)})`);}
 return base;}
module.exports={base,url,shot,shotsDir,verify,DEFAULT};
