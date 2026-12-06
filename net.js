/* Korunáři – hra spolu (až 4 hráči v jedné místnosti).
   Zakladatel místnosti (host) drží svět: stavby, úkoly, víčka, nepřátele, pomocníky, den a noc.
   Ostatní hrají v jeho světě s vlastním batohem; jejich vlastní uložená hra zůstane nedotčená.
   Host posílá snímek světa 5× za sekundu, hráči posílají jen svou polohu.
   Když zakladatel odejde, svět převezme další hráč v pořadí.
   Potřebuje server.py (WebSocket na /ws). */
(()=>{
const K=window.KOR;if(!K)return;
const {THREE,scene,P,labels}=K;
const $=s=>document.querySelector(s);
const canWS=location.protocol.startsWith('http')&&'WebSocket' in window;
const WS_URL=(location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws';
const MAX=4,SEND_HZ=10,SNAP_HZ=5;
// barvy podle čísla hráče v místnosti (0 = zakladatel)
const LOOK=[{body:0xff3d8b,accent:0xffd23a,pants:0x3a2a5a,skin:0xffc69a,hair:0x2a1a12,hat:'beanie',hatC:0xffd23a,acc:['scarf'],accC:0x46c8ff},
 {body:0x46c8ff,accent:0xff8a2a,pants:0x2a3a5a,skin:0xd9a07a,hair:0x5a3a22,hat:'cap',hatC:0xff8a2a,acc:['goggles']},
 {body:0x5dff8a,accent:0xff3d8b,pants:0x2a4a3a,skin:0xc9a27a,hair:0x1b1030,hat:'bandana',hatC:0xff3d8b,acc:['scarf'],accC:0xffd23a},
 {body:0xffd23a,accent:0x6a5acd,pants:0x4a3a2a,skin:0xffc69a,hair:0xb04a2a,hat:'helmet',hatC:0x6a5acd,acc:['goggles']}];
const COL=['#ff3d8b','#46c8ff','#5dff8a','#ffd23a'];

const css=document.createElement('style');css.textContent=`
#bNet{position:fixed;left:10px;bottom:56px;font-size:17px;padding:4px 10px;min-height:36px;opacity:.85;z-index:2}
#bNet.on{opacity:1;background:#5dff8a;color:#1b1030}
#netList{display:flex;flex-direction:column;gap:6px;margin:0 0 14px}
#netList .slot i{width:14px;height:14px;display:inline-block;box-shadow:0 0 0 2px #1b1030;margin-right:6px}
#netCode{font:700 34px 'Silkscreen',monospace;color:var(--y);letter-spacing:4px}
#netErr{color:#ff8a8a;min-height:1.2em}
#chat{position:fixed;left:50%;bottom:60px;transform:translateX(-50%);width:min(420px,90vw);display:none;z-index:6}
#chat input{width:100%;font:inherit;font-size:20px;min-height:44px;padding:4px 10px;background:#0f0a20;color:var(--ink);border:2px solid #46c8ff}
.bub.net{border-color:var(--nc);box-shadow:2px 2px 0 var(--nc)}
.bub.net small{display:block;font-size:14px;color:#3a2a5a}`;
document.head.append(css);

const btn=document.createElement('button');btn.className='btn alt';btn.id='bNet';btn.textContent='Spolu';document.body.append(btn);
if(!canWS)btn.style.display='none';
const ov=document.createElement('div');ov.className='ov hide';ov.id='netOv';ov.innerHTML='<div class="box" id="netBox"></div>';document.body.append(ov);
const chat=document.createElement('div');chat.id='chat';chat.innerHTML='<input maxlength="80" placeholder="Zpráva pro ostatní, Enter odešle" aria-label="Zpráva do chatu">';document.body.append(chat);
const chatIn=chat.querySelector('input');

let ws=null,me=null,room=null,host=null,mySlot=0,wantRoom=null,retry=0,sendT=0,snapT=0,lastX=P.x,lastZ=P.z,err='';
const isHost=()=>!!me&&host===me;
function setCoop(v){try{if(v)sessionStorage.setItem('kor_coop',JSON.stringify(v));else sessionStorage.removeItem('kor_coop');}catch(e){}}
function reload(){location.reload();}
const R={};// id -> vzdálený hráč

function avatar(p){const g=K.person2(LOOK[p.slot%MAX]);g.scale.setScalar(.95);g.userData.dyn=1;scene.add(g);
 const el=document.createElement('div');el.className='bub net';el.style.setProperty('--nc',COL[p.slot%MAX]);labels.append(el);
 const st=new THREE.Group();st.position.set(0,1.2,-.42);g.add(st);
 return {id:p.id,name:p.name,slot:p.slot,g,el,st,stSig:'',x:P.x,y:0,z:P.z,tx:null,ty:0,tz:0,f:0,m:0,w:0,say:'',sayT:0,txt:null,seen:0};}
function drop(id){const r=R[id];if(!r)return;if(r.g.parent)r.g.parent.remove(r.g);r.el.remove();delete R[id];}
function dropAll(){for(const id in R)drop(id);}

function send(o){if(ws&&ws.readyState===1)ws.send(JSON.stringify(o));}
// host → zakladatel (např. přesun ve skladu)
function toHost(o){if(host&&host!==me)send(Object.assign({t:'ev',to:host},o));}
function connect(code){
 wantRoom=code||null;err='';
 try{ws=new WebSocket(WS_URL);}catch(e){err='Nepodařilo se připojit k serveru.';draw();return;}
 const s=ws;
 s.onopen=()=>{send({t:'hello',name:(K.name()||'Hráč'),room:wantRoom});};
 s.onmessage=ev=>{let m;try{m=JSON.parse(ev.data);}catch(e){return;}
  if(m.t==='welcome'){
   // připojuju se do cizího světa z vlastní hry: přepnout stránku do režimu hosta a načíst znovu
   if(m.host!==m.id&&!K.GUEST){setCoop({guest:1,room:m.room});s.onclose=null;s.close();ws=null;K.toast('Načítám svět zakladatele…');setTimeout(reload,300);return;}
   me=m.id;room=m.room;mySlot=m.slot;host=m.host;retry=0;wantRoom=room;dropAll();for(const p of m.players)R[p.id]=avatar(p);
   K.setNet({id:me,host:isHost(),send,toHost});if(isHost())for(const p of m.players)K.coopJoin(p.id,p.name);
   K.toast(m.players.length?'Jsi v místnosti '+room+'. Hraje tu: '+m.players.map(p=>p.name).join(', ')+'.':'Místnost '+room+' je tvoje. Pošli kód ostatním.');
   try{history.replaceState(null,'','?room='+room);}catch(e){}draw();}
  else if(m.t==='error'){err=m.msg;wantRoom=null;s.onclose=null;s.close();ws=null;if(K.GUEST){setCoop(null);K.toast(m.msg+' Vracím tě do tvé hry.');setTimeout(reload,2500);}draw();}
  else if(m.t==='join'){R[m.p.id]=avatar(m.p);if(isHost())K.coopJoin(m.p.id,m.p.name);K.toast('Přidává se: '+m.p.name+'.');K.sfx('quest');draw();}
  else if(m.t==='leave'){const r=R[m.id];if(r)K.toast('Odchází: '+r.name+'.');if(isHost())K.coopLeave(m.id);drop(m.id);const was=host;host=m.host;
   if(was!==host&&isHost()&&K.GUEST){K.setNet({id:me,host:true,send,toHost});K.becomeHost(Object.values(R).map(q=>({id:q.id,name:q.name})));}draw();}
  else if(m.t==='st'){const r=R[m.id];if(!r)return;if(r.tx===null){r.x=m.x;r.y=m.y;r.z=m.z;}r.tx=m.x;r.ty=m.y;r.tz=m.z;r.lv=m.lv|0;r.f=m.f;r.m=m.m;r.w=m.w;r.seen=0;if(isHost())K.coopSt(m.id,m);}
  else if(m.t==='ev'){if(m.id===host&&!isHost())K.coopEv(m);else if(isHost()&&(m.k==='store'||m.k==='pc'||m.k==='pcs')&&K.coopReq)K.coopReq(m.id,m);}
  else if(m.t==='say'){const r=R[m.id];if(!r)return;r.say=m.txt;r.sayT=6;K.sfx('coin');}};
 s.onclose=()=>{if(ws!==s)return;ws=null;me=null;dropAll();
  if(wantRoom&&retry<5){retry++;K.toast('Spojení spadlo, zkouším znovu ('+retry+'/5)…');setTimeout(()=>{if(!ws&&wantRoom)connect(wantRoom);},1500*retry);}
  else{if(wantRoom&&room)K.toast('Spojení se serverem je pryč.');else if(!room)err='Server pro hru spolu není dostupný. Hraj přes adresu, kde běží server.py.';room=null;wantRoom=null;
   if(K.GUEST){setCoop(null);K.toast('Spojení je pryč, vracím tě do tvé hry.');setTimeout(reload,2500);}}draw();};
}
function leave(){if(K.GUEST){setCoop(null);wantRoom=null;if(ws){const s=ws;ws=null;s.close();}try{history.replaceState(null,'',location.pathname);}catch(e){}reload();return;}
 wantRoom=null;room=null;if(ws){const s=ws;ws=null;s.close();}me=null;dropAll();try{history.replaceState(null,'',location.pathname);}catch(e){}draw();}

function draw(){btn.classList.toggle('on',!!room);btn.textContent=room?'Spolu · '+room+' · '+(1+Object.keys(R).length)+'/'+MAX:'Spolu';
 if(ov.classList.contains('hide'))return;
 const box=$('#netBox'),h=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;};box.innerHTML='';
 box.append(h('h1',null,'SPOLU'),h('div','sub','Až 4 hráči v jednom lese'));
 if(room){box.append(h('p','muted','Kód místnosti:'),h('div',null,room));box.lastChild.id='netCode';
  box.append(h('p','muted','Ostatní zadají kód, nebo otevřou odkaz: '+location.origin+location.pathname+'?room='+room));
  const l=h('div');l.id='netList';const row=(name,slot,tag)=>{const c=h('div','slot'),i=h('div','info'),b=h('b'),sq=h('i');sq.style.background=COL[slot%MAX];b.append(sq,document.createTextNode(name));i.append(b);if(tag)i.append(h('small',null,tag));c.append(i);l.append(c);};
  row((K.name()||'Hráč')+' (ty)',mySlot,host===me?'zakladatel místnosti':'');for(const id in R)row(R[id].name,R[id].slot,host===id?'zakladatel místnosti':'');box.append(l);
  box.append(h('p','muted',(K.GUEST?'Hraješ ve světě zakladatele. Tvoje vlastní hra zůstala uložená, vrátíš se do ní po odchodu.':'Ostatní hrají ve tvém světě a ukládá se u tebe.')+' Víčka jsou společná, batoh má každý svůj. Chat: klávesa T nebo Enter.'));
  const r=h('div','row'),b1=h('button','btn alt','Zavřít'),b2=h('button','btn','Odejít z místnosti');b1.onclick=close;b2.onclick=()=>{leave();};r.append(b1,b2);box.append(r);}
 else{box.append(h('p',null,'Založ místnost a pošli kód kamarádům, nebo se připoj k jejich.'));
  const e=h('p');e.id='netErr';e.textContent=err;box.append(e);
  const r1=h('div','row');const nb=h('button','btn','Založit místnost');nb.onclick=()=>{connect(null);};r1.append(nb);box.append(r1);
  const nr=h('div','nrow');nr.style.marginTop='14px';const inp=h('input');inp.placeholder='Kód, třeba K7QX';inp.maxLength=4;inp.setAttribute('aria-label','Kód místnosti');inp.style.textTransform='uppercase';
  const q=new URLSearchParams(location.search).get('room');if(q)inp.value=q.toUpperCase();
  const jb=h('button','btn alt','Připojit');const go=()=>{const c=inp.value.trim().toUpperCase();if(c.length!==4){inp.focus();return;}connect(c);};jb.onclick=go;inp.onkeydown=ev=>{if(ev.key==='Enter')go();};nr.append(inp,jb);box.append(nr);
  if(ws)box.append(h('p','muted','Připojuji…'));
  const r2=h('div','row');r2.style.marginTop='14px';const cb=h('button','btn alt','Zavřít');cb.onclick=close;r2.append(cb);box.append(r2);}}
function open(){ov.classList.remove('hide');draw();}
function close(){ov.classList.add('hide');}
btn.addEventListener('click',open);
if(canWS&&K.GUEST&&K.COOP.room)connect(K.COOP.room);
else if(canWS&&new URLSearchParams(location.search).get('room'))open();

// chat
function openChat(){if(!room)return;chat.style.display='block';chatIn.value='';chatIn.focus();}
addEventListener('keydown',e=>{if(e.target===chatIn||!room||!ov.classList.contains('hide'))return;if(e.target.tagName==='INPUT')return;if(e.code==='KeyT'||e.key==='Enter'){e.preventDefault();openChat();}});
chatIn.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){const t=chatIn.value.trim();if(t){send({t:'say',txt:t});mySay=t;mySayT=6;}chat.style.display='none';chatIn.blur();}if(e.key==='Escape'){chat.style.display='none';chatIn.blur();}});
chatIn.addEventListener('keyup',e=>e.stopPropagation());
// vlastní bublina s poslední zprávou
const myEl=document.createElement('div');myEl.className='bub';myEl.style.display='none';labels.append(myEl);let mySay='',mySayT=0;

window.KOR_TICK=dt=>{
 if(room&&ws&&ws.readyState===1){sendT-=dt;if(sendT<=0){sendT=1/SEND_HZ;const mv=Math.hypot(P.x-lastX,P.z-lastZ)>.02;lastX=P.x;lastZ=P.z;
  send({t:'st',x:+P.x.toFixed(2),y:+P.y.toFixed(2),z:+P.z.toFixed(2),f:+P.face.toFixed(2),lv:P.lv|0,c:P.climb?1:0,r:P.ride?1:0,m:mv||P.climb?1:0,w:P.work>0||P.swing>0?1:0});}
  if(isHost()&&K.hasGuests()){snapT-=dt;if(snapT<=0){snapT=1/SNAP_HZ;send(Object.assign({t:'ev'},K.snap()));}}}
 const t=K.time;
 for(const id in R){const r=R[id],ud=r.g.userData;r.seen+=dt;if(r.tx===null){r.g.visible=false;r.el.style.display='none';continue;}
  r.g.visible=r.seen<10&&(r.lv|0)<=K.viewLv;// hráč na vyšším patře je skrytý (na minimapě zůstává)
 const k=Math.min(1,dt*10);r.x+=(r.tx-r.x)*k;r.y+=(r.ty-r.y)*k;r.z+=(r.tz-r.z)*k;
  let da=r.f-r.g.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));r.g.rotation.y+=da*Math.min(1,dt*12);
  r.g.position.set(r.x,r.y+(r.m?Math.abs(Math.sin(t*12))*.08:0),r.z);
  ud.legL.rotation.x=r.m?Math.sin(t*12)*.7:0;ud.legR.rotation.x=-ud.legL.rotation.x;
  const cw=K.coopW(id);if(cw!==undefined)r.w=cw;const its=K.coopItems(id);if(its){const sg=its.join(',');if(sg!==r.stSig){r.stSig=sg;K.fillStack(r.st,its);}}
  ud.arm.rotation.x=r.w?-1.2+Math.sin(t*22)*1.1:(r.m?-Math.sin(t*12)*.5:0);ud.armL.rotation.x=r.m?Math.sin(t*12)*.5:0;
  r.sayT-=dt;const txt=r.name+(r.sayT>0?'|'+r.say:'');if(txt!==r.txt){r.txt=txt;r.el.textContent=r.name;if(r.sayT>0){const s=document.createElement('small');s.textContent=r.say;r.el.append(s);}}
  r.el.style.display=r.g.visible?'':'none';const s=K.scr(r.x,r.y+2.1,r.z);r.el.style.transform='translate('+Math.round(s[0])+'px,'+Math.round(s[1])+'px) translate(-50%,-100%)';}
 mySayT-=dt;if(mySayT>0){myEl.style.display='';myEl.textContent=mySay;const s=K.scr(P.x,P.y+2.3,P.z);myEl.style.transform='translate('+Math.round(s[0])+'px,'+Math.round(s[1])+'px) translate(-50%,-100%)';}else myEl.style.display='none';
};
// parťáci pro sjednocený výhled (E3)
window.KOR_PEERS=()=>{const o=[];for(const id in R){const r=R[id];if(r.tx!==null&&r.seen<10)o.push({x:r.x,z:r.z,lv:r.lv|0});}return o;};
window.KOR_MAP=dot=>{for(const id in R){const r=R[id];if(r.tx!==null&&r.seen<10)dot(r.x,r.z,2,COL[r.slot%MAX],'#1b1030');}};
})();
