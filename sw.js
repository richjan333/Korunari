/* Service worker Korunářů: hra jde spustit i offline (multiplayer samozřejmě ne).
   Síť má přednost, cache je jen záloha, takže nové verze se načtou hned. */
const CACHE='korunari-v12',CORE=['./','index.html','world.js','light.js','build.js','power.js','audio.js',...['wood_planks','wood_wall','wood_beam','bark','ground_grass','ground_dirt','metal_rust','concrete','stone'].map(n=>'textures/'+n+'.png'),'net.js','vendor/three.min.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(self.clients.claim());});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
 const network=fetch(r);
 e.waitUntil(network.then(res=>{if(!res.ok)return;const copy=res.clone();return caches.open(CACHE).then(c=>c.put(r,copy));}).catch(()=>{}));
 e.respondWith(network.catch(()=>caches.open(CACHE).then(c=>c.match(r)).then(res=>res||Response.error())));});
