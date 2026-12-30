'use strict';
// Komunita přeživších: kandidáti, příchody, rozhodnutí hráče, lůžka, strop 10 osob. Čisté pravidla bez DOM a Three.js
// (v Node přes require). Stav je s.d2.community = {members:[{id,bed,…actor}], visitor, declined:{id:denNávratu}, nextArrival, arrivals, morningMsg}.
// Osoby: hráč + Marta + členové ≤ MAX. Kapacita = hráčova a Martina postel + lůžka z vyrobených paland (nábytek 'bed', každá má 2 lůžka
 // = sloty 'fN#0' a 'fN#1'; plošiny jsou těsné, samotné úzké lůžko by do nich nevyšlo), nejvýš MAX.
// Schopnosti: status 'active' = má účinek ve hře (ráno, viz morning); 'future' = jen popis, zatím BEZ účinku.
(() => {
 const MAX = 10, MAX_MEMBERS = MAX - 2, FIRST_DAY = 4, RETURN_AFTER = 2;
 const person = (id, name, age, role, look, personality, intro, skills, lines) => ({id, name, age, role, look, personality, intro, skills, lines});
 const CANDIDATES = [
  person('jirka', 'Jirka', 34, 'dřevorubec', {tint: 0x6a7a52, hair: 0x4a3a2a, scale: .98, ponytail: false},
   'Mlčenlivý silák, který raději pracuje, než vypráví. Za každou větou si chvíli rozmýšlí, jestli ji má říct.',
   'Říkají mi Jirka. Do města jsem chodil kácet, teď kácím jen to, co spadlo samo. Viděl jsem kouř z vašeho smrku. Nechci nic zadarmo – klády dokážu nosit od rána do večera.',
   [{id: 'logs', label: 'Nosí klády', status: 'active', text: 'V roli Dřevo chodí k padlým kmenům a nosí klády k Martině pile (nejvýš 6 denně).'}],
   {admit: 'Díky. Neudělám ti ostudu. Ráno budu venku pro dřevo.', refuse: 'Chápu. Dřevo si seženu sám. Kdyby se to změnilo, jdu kolem.', back: 'Jsem to zase já, Jirka. Našel jsem nový suchý kmen – a pořád nemám kam složit hlavu.'}),
  person('vera', 'Věra', 71, 'bývalá kuchařka', {tint: 0x8a5a6a, hair: 0xb8b2a8, scale: .9, ponytail: true},
   'Drobná, hlasitá babička, která má na všechno poznámku a na všechny dobré slovo. Bojí se hlavně ticha.',
   'Jsem Věra, vařila jsem čtyřicet let v jedné školní jídelně. Ruce mi sice třesou, ale polévku z ničeho ještě uvařím. A když mi dáš hrnec, ráno vás všechny nasytím.',
   [{id: 'soup', label: 'Vaří polévku', status: 'active', text: 'Každé ráno ti dopřeje teplou snídani: doplní ti část sytosti.'}],
   {admit: 'Ach, děkuju, zlatíčko. Zítra ráno to tu bude voní jako doma.', refuse: 'No což, mladí mají své starosti. Ale já se ještě zastavím, jo?', back: 'Tak jsem tu zas, Věra. Jen jsem chtěla vědět, jestli se místo nenašlo.'}),
  person('hruby', 'doktor Hrubý', 58, 'lékař', {tint: 0xc9c6bb, hair: 0x7a7468, scale: 1.0, ponytail: false},
   'Vyčerpaný, ale velmi klidný muž. Mluví tiše a přesně. Lidem se dívá do očí, i když se mu to nechce.',
   'Doktor Hrubý, praktický lékař. Léky mi došly, ruce a rozum ne. Nabízím vám ošetření: obvazy, klid a dohled. Za střechu nad hlavou a kus jídla vás nenechám zhoršit.',
   [{id: 'heal', label: 'Ošetřuje', status: 'active', text: 'Každé ráno ti ošetří rány a doplní zdraví.'}],
   {admit: 'Děkuji. Začnu u každého, kdo se nechá vyšetřit. Bez řečí.', refuse: 'Rozumím. Nechci být přítěží. Zkusím štěstí jinde, ale kolem se zastavím.', back: 'Zase Hrubý. Za těch pár dní jsem viděl víc, než je zdrávo. Stále bych se hodil.'}),
  person('bohous', 'Bohouš', 49, 'tesař', {tint: 0x8a6a3a, hair: 0x5a4a38, scale: 1.0, ponytail: false},
   'Rozvážný řemeslník s tužkou za uchem. Všechno měří dvakrát a nahlas komentuje, co by se dalo udělat líp.',
   'Bohouš, tesař. Slyšel jsem pilu, tak jsem šel po zvuku. Vidím u vás kozlík a ruční pilku – dobře. Já z odřezků udělám prkno, které zbude, a to si vemte.',
   [{id: 'plank', label: 'Dělá prkna z odřezků', status: 'active', text: 'Každé ráno nařeže jedno prkno z odřezků.'}],
   {admit: 'Platí. Zítra to tu pořádně vyměřím a něco vám přidám.', refuse: 'Dobře, dobře. Mám pilu, nedám se. Přijdu zas.', back: 'Bohouš. Jen mrknu, jestli už nemáte k pilce volný kout.'}),
  person('ruzena', 'Růžena', 63, 'zahradnice', {tint: 0x5f7a4a, hair: 0x8a7a66, scale: .92, ponytail: true},
   'Trpělivá a tvrdohlavá. S rostlinami mluví šeptem, s lidmi jen tehdy, když musí.',
   'Růžena. Měla jsem zahradu za městem, než ji vzal les. Hlína tu je dobrá, jen potřebuje péči. Dej mi konev a záhonek se mi odvděčí.',
   [{id: 'water', label: 'Zalévá záhonek', status: 'active', text: 'Každé ráno zalije osázený záhonek.'}],
   {admit: 'Děkuju. Zítra se podívám na tu vaši hlínu. Zalévat budu já.', refuse: 'Dobře. Záhon bez péče ale nevydrží. Vrátím se.', back: 'Růžena. Přemýšlela jsem o vašem záhonku. Pořád bych se mohla starat.'}),
  person('ota', 'Ota', 41, 'bývalý hlídač', {tint: 0x4f5a66, hair: 0x2a2a2a, scale: 1.02, ponytail: false},
   'Podezíravý, ostražitý, ale věrný. Spí napůl vzhůru a všechno si zapisuje do hlavy.',
   'Ota. Hlídal jsem sklad na kraji města, dokud tam nezačalo být ticho. Vím, jak se brání plot. Za střechu bych ti hlídal vchod.',
   [{id: 'guard', label: 'Hlídka v noci', status: 'active', text: 'Na hlídce přidá k obraně 2 body místo jednoho.'}],
   {admit: 'Hlídat budu tak jako tak. Ať máte klid.', refuse: 'Chápu. Co nevidíš, to tě nezná. Nejsem daleko.', back: 'Ota. Prošel jsem okolí. Nikdo za vámi nejde, ale nechci, abyste to museli zkoušet.'}),
  person('lenka', 'Lenka', 29, 'stopařka', {tint: 0x7a6040, hair: 0x6a3a2a, scale: .95, ponytail: true},
   'Rychlá a drzá, ráda se vysmívá strachu. Pod vtipy skrývá, že v noci nespí.',
   'Lenka. Sbírala jsem stopy v lese pro výzkumný ústav, než jsme přestali dostávat výplatu. Poznám, kde se dá projít, a kde ne. Mapa v hlavě je můj kompas.',
   [{id: 'tracks', label: 'Čte stopy v lese', status: 'active', text: 'Pozná, kdo se blíží: na hlídce přidá k obraně 2 body místo jednoho.'}],
   {admit: 'Super! Slibuju, že v noci budu hlídat aspoň napůl.', refuse: 'No tak nic. Vzkaz si nechám v hlavě. Uvidíme se.', back: 'Lenka! Našla jsem další cestu mezi stromy. A pořád bych se vešla.'}),
  person('tomas', 'Tomáš', 22, 'student elektrotechniky', {tint: 0x6a7a8a, hair: 0x3a3028, scale: .97, ponytail: false},
   'Zvědavý a trochu vyděšený kluk, který se stydí za to, že neumí nic užitečného. Zato se ptá na všechno.',
   'Tomáš, studoval jsem elektrotechniku. Nemám ani šroubovák, ale poznám, jak se dá z baterie z auta udělat světlo. Zatím jenom v hlavě. Můžu aspoň něco nosit?',
   [{id: 'light', label: 'Světlo z baterií', status: 'future', text: 'Zatím bez účinku: elektrika a rádio se teprve připravují.'}],
   {admit: 'Děkuju! Zkusím být užitečný, i když to zatím neumím.', refuse: 'Jasně, rozumím. Zkusím se naučit něco užitečného a přijít znovu.', back: 'Tomáš. Cvičil jsem se v zavazování uzlů. Poslední šance?'}),
  person('kaja', 'Kája', 12, 'dítě z autobusu', {tint: 0xb07a4a, hair: 0x6a4a2a, scale: .72, ponytail: true},
   'Malá a tichá. Drží se u země a rychle se učí. Všechno, co řekne dospělý, bere vážně.',
   'Jmenuju se Kája. Dospělí z autobusu šli pryč a já ne. Umím se schovat a umím být potichu. Nechci být na obtíž.',
   [{id: 'cheer', label: 'Dělá společnost', status: 'future', text: 'Zatím bez účinku: nálada v komunitě se teprve připravuje.'}],
   {admit: 'Opravdu? Díky! Budu hodná. Slibuju.', refuse: 'Dobře. Počkám venku. Já se vrátím.', back: 'Kája. Jestli bude místo, schovám se kamkoli.'})
 ];
 const byId = id => CANDIDATES.find(c => c.id === id) || null;
 const countOf = (n, d = 0) => Number.isFinite(n) ? n : d;
 const phase = s => /(day|night|rest)$/.exec(s.stage2 || '')?.[1];
 const SLOTS = 2, bedItems = s => (s.d2?.furnishing?.items || []).filter(i => i.type === 'bed');
 const bedSlots = s => bedItems(s).flatMap(i => Array.from({length: SLOTS}, (_, k) => ({id: i.id + '#' + k, item: i.id, deck: i.deck, slot: k})));
 const holderOfItem = (s, itemId) => ensure(s).members.find(m => typeof m.bed === 'string' && m.bed.split('#')[0] === itemId) || null;
 function fresh() { return {members: [], visitor: null, declined: {}, nextArrival: FIRST_DAY, arrivals: 0, morningMsg: []}; }
 function ensure(s) { if (!s?.d2) return null; if (!s.d2.community || typeof s.d2.community !== 'object') s.d2.community = fresh(); return s.d2.community; }
 const holder = (s, bedId) => ensure(s).members.find(m => m.bed === bedId) || null;
 const bedOf = (s, id) => ensure(s).members.find(m => m.id === id)?.bed ?? null;
 const freeBeds = s => bedSlots(s).filter(b => !holder(s, b.id));
 function status(s) { const c = ensure(s), d = s.d2, count = 2 + c.members.length, cap = d.beds ? Math.min(MAX, 2 + bedSlots(s).length) : 0;
  const free = Math.max(0, Math.min(freeBeds(s).length, MAX - count)), full = count >= MAX;
  const hint = full ? 'Komunita je plná: víc než 10 lidí se na základnu nevejde.'
   : !d.beds ? 'Zatím nemáte postele. Nejdřív je postaví Marta.'
   : free > 0 ? 'Máte volné lůžko, můžeš přijmout dalšího člověka.'
   : 'Nové místo: požádej Martu o výrobu „Palandy“ (5 prken, 2 lůžka) a postav ji v „Navrhnout plošinu“ (ne na pěstební).';
  return {count, capacity: cap, max: MAX, free, full, members: c.members.length, hint}; }
 // Hunger counts consecutive unfed days; mood is a 0–100 score, initially 50.
 const moodOf = (s,id) => {const n=s.d2?.community?.foodMood?.[id];return Number.isFinite(n)?Math.max(0,Math.min(100,n)):50;};
 // Průměrná nálada Marty a přijatých lidí; hráč náladu nemá, bez obyvatel null.
 const averageMood = s => {const ids=[...(s?.d2?.marta?.here?['marta']:[]),...(s?.d2?.community?.members||[]).map(m=>m.id)];return ids.length?Math.round(ids.reduce((n,id)=>n+moodOf(s,id),0)/ids.length):null;};
 function overview(s) { const d=s.d2,c=ensure(s),martaPresent=!!d.marta?.here,slots=bedSlots(s),st=status(s),inv=s.inv||{};
  const members=c.members.map(m=>{const slot=slots.find(b=>b.id===m.bed),deck=slot?.deck||null;
   return {id:m.id,name:byId(m.id)?.name||m.id,role:byId(m.id)?.role||'',bed:m.bed||null,deck,roofed:deck?(deck==='workshop'?!!d.cover:!!d.roofs?.[deck]):null,hungryDays:c.foodHunger?.[m.id]||0,mood:moodOf(s,m.id),servedToday:c.foodServed?.[m.id]===s.day};});
  const supplies=Object.fromEntries(['klady','prkna','konzervy','brambory','voda'].map(k=>[k,Math.max(0,countOf(inv[k]))]));
  return {count:1+(martaPresent?1:0)+members.length,capacity:st.capacity,freeBeds:st.free,martaPresent,members,supplies,
   marta:martaPresent?{hungryDays:c.foodHunger?.marta||0,mood:moodOf(s,'marta'),servedToday:c.foodServed?.marta===s.day}:null,
  player:{sytost:Number.isFinite(s.sytost)?s.sytost:null,zdravi:Number.isFinite(s.zdravi)?s.zdravi:null}}; }
 function canAdmit(s) { const st = status(s);
  if (!s.d2.beds) return {ok: false, reason: 'Zatím nemáte postele. Nejdřív je postaví Marta.'};
  if (st.count >= MAX) return {ok: false, reason: 'Komunita je plná: víc než 10 lidí se na základnu nevejde.'};
  if (!st.free) return {ok: false, reason: 'Nemáme volné lůžko. Požádej Martu o výrobu palandy (2 lůžka) a postav ji na plošině (ne na pěstební).'};
  return {ok: true}; }
 // Rada k růstu osady: přijmout příchozího na volné lůžko, jinak při přebytku prken a jídla přidat palandu. food = porce v batohu i regálech.
 const GROW_PLANKS = 13, GROW_GOAL = 6; // 5 prken na palandu a 8 zbude na další stavbu; šest lidí chce „Přístav v korunách“
 function growth(s, food, limit = GROW_GOAL) { const d = s?.d2, c = d?.community; if (!c || !d.beds || !d.marta?.here || phase(s) !== 'day') return null; const st = status(s), v = c?.visitor;
  if (v?.stage === 'waiting' && st.free > 0) return {key: 'visitor', text: `U žebříku čeká ${byId(v.id)?.name || 'někdo'} a máte volné lůžko. Slez dolů a promluvte si.`};
  if (st.free > 0 || st.full || st.count >= limit) return null;
  if ((d.furnishing?.stock?.bed || 0) > 0 && !(d.furnishing.orders || []).some(o => o.type === 'bed')) return {key: null, text: 'Palanda je hotová. Umísti ji přes „Navrhnout plošinu“, ne na pěstební plošinu.'};
  if ((d.queue || []).includes('make:bed') || d.job?.key === 'make:bed' || (d.furnishing?.orders || []).some(o => o.type === 'bed')) return null;
  if (countOf(s.inv?.prkna) < GROW_PLANKS || food < 2 * (st.count + 1)) return null;
  return {key: null, text: `Zásob je dost, ale lůžka jen pro ${st.count}. Promluv s Martou, „Co umíš vyrobit?“, a zadej palandu (5 prken, 2 lůžka). Další lidé pak mohou vařit, sázet i hlídat.`}; }
 function pickNext(s) { const c = ensure(s); if (c.members.length >= MAX_MEMBERS) return null;
  return CANDIDATES.find(k => !c.members.some(m => m.id === k.id) && !c.foodAbsent?.includes(k.id) && c.visitor?.id !== k.id && !(c.declined[k.id] > s.day))?.id ?? null; }
 function arrivalDue(s, fast) { const d = s.d2, c = d && ensure(s); if (!c || c.visitor || !d.beds || !d.deck2 || s.day < FIRST_DAY || phase(s) !== 'day') return false;
  const len = fast ? 170 : 260; return s.day >= c.nextArrival && d.clock >= 5 && d.clock < len * .55 && !!pickNext(s); }
 function spawnVisitor(s, id, at = {}) { const c = ensure(s), k = byId(id);
  if (!k) return {ok: false, reason: 'Takového člověka neznám.'};
  if (c.visitor) return {ok: false, reason: 'Někdo už čeká.'};
  if (c.members.some(m => m.id === id)) return {ok: false, reason: 'Ten už je v komunitě.'};
  if (c.foodAbsent?.includes(id)) return {ok: false, reason: 'Ten odešel kvůli hladu.'};
  c.visitor = {id, stage: 'arriving', x: countOf(at.x), y: countOf(at.y), z: countOf(at.z), level: 0, heading: 0, moving: false, pose: 'idle', day: s.day, met: false};
  c.arrivals++; return {ok: true}; }
 function admit(s, id) { const c = ensure(s), v = c.visitor;
  if (!v || v.id !== id) return {ok: false, reason: 'Nikdo takový nečeká.'};
  if (c.foodAbsent?.includes(id) || c.members.some(m => m.id === id)) return {ok: false, reason: 'Ten už patří do komunity.'};
  const ok = canAdmit(s); if (!ok.ok) return ok;
  const bed = freeBeds(s)[0].id;
  c.members.push({id, bed, joined: s.day, x: v.x, y: v.y, z: v.z, level: v.level || 0, heading: v.heading || 0, moving: false, pose: 'idle', link: null});
  c.visitor = null; delete c.declined[id]; c.nextArrival = s.day + (Number.isInteger(s.d2.beacon?.doneDay) ? 1 : 2); return {ok: true, bed}; }
 function decline(s, id) { const c = ensure(s), v = c.visitor;
  if (!v || v.id !== id) return {ok: false, reason: 'Nikdo takový nečeká.'};
  c.visitor = null; c.declined[id] = s.day + RETURN_AFTER; c.nextArrival = s.day + 1; return {ok: true, returnDay: c.declined[id]}; }
 function nightfall(s) { const c = s?.d2 && ensure(s); if (!c) return; if (c.visitor) { c.visitor = null; c.nextArrival = Math.max(c.nextArrival, s.day + 1); } }
 function assignBed(s, bedId, personId) { const c = ensure(s), bed = bedSlots(s).find(b => b.id === bedId);
  if (!bed) return {ok: false, reason: 'Takové lůžko není.'};
  const h = holder(s, bedId);
  if (personId == null) { if (h) h.bed = null; return {ok: true}; }
  const m = c.members.find(x => x.id === personId); if (!m) return {ok: false, reason: 'Ten člověk není v komunitě.'};
  if (h && h !== m) return {ok: false, reason: `Lůžko je obsazené (${byId(h.id).name}).`};
  m.bed = bedId; return {ok: true}; }
 // Vztah je nenucené přátelství, získává se při předání dřeva k Martině pile, nejvýš jednou denně.
 function relationship(s) { const r=s?.d2?.community?.jirkaMarta; const score=Number.isFinite(r?.score)?Math.max(0,Math.min(5,Math.floor(r.score))):0;
  return {score,label:score>=4?'Blízcí přátelé':score>=2?'Přátelé':score>=1?'Poznávají se':'Zatím se neznají'}; }
 function collaborate(s) { const c=ensure(s);if(!s.d2.marta?.here||!c.members.some(m=>m.id==='jirka')||c.jirkaMarta?.day===s.day)return false;
  c.jirkaMarta={score:Math.min(5,relationship(s).score+1),day:s.day};return true; }
 // Ráno po noci: jen schopnosti se statusem 'active' mají účinek; vrací české věty pro hráče.
 // Atomicky jednou za den: c.morningDay = den, za který už bonus proběhl (uloží se se hrou, takže ani načtení savu ho nezopakuje).
 function morning(s) { const c = ensure(s), msgs = [], inv = s.inv || {};
  if (c.morningDay === s.day) return msgs; c.morningDay = s.day;
  const Dep = typeof module !== 'undefined' ? require('./depot.js') : window.Depot; // nemocný odpočívá
  for (const m of c.members) if (!Dep?.sick(s, m.id)) switch (m.id) {
   case 'hruby': if (s.zdravi < 100) { s.zdravi = Math.min(100, s.zdravi + 15); msgs.push('Doktor Hrubý ti ošetřil rány.'); } break;
   case 'vera': if (s.sytost < 100) { s.sytost = Math.min(100, s.sytost + 10); msgs.push('Věra ti připravila teplou snídani.'); } break;
   // Jirka už nepřičítá „virtuální“ klády: skutečně chodí pro dřevo (member-work.js) a nosí je Martě; tady nic.
   case 'bohous': inv.prkna = (inv.prkna || 0) + 1; msgs.push('Bohouš z odřezků nařezal prkno.'); break;
   case 'ruzena': if (s.d2.garden && s.d2.planted && !s.d2.harvested && !s.d2.watered) { s.d2.watered = true; msgs.push('Růžena zalila záhonek.'); } break;
  }
  return msgs; }
 // The physical food system calls foodServe only when a bowl is handed over.
 const FOOD_LEAVE_DAYS=3;
 // A valid carried bowl is already deducted by the host; never restart at bowl.
 function savedMeal(m) {if(!m||typeof m!=='object'||!['bowl','table','eat','done'].includes(m.phase))return null;
  if((m.phase==='bowl'&&m.carrying!==false)||(['table','eat'].includes(m.phase)&&m.carrying!==true)||(m.phase==='done'&&m.carrying!==false))return null;
  const result={phase:m.phase,carrying:m.carrying,t:Number.isFinite(m.t)?Math.max(0,Math.min(m.t,8)):0};if(typeof m.standing==='boolean')result.standing=m.standing;return result;}
 function releaseHaul(d,actor) {const f=d.furnishing,h=actor.haul,o=f?.orders?.find(x=>x.id===h?.id&&x.haul===1);
  if(o&&!(d.community?.members||[]).some(m=>m!==actor&&m.haul?.id===o.id)){f.stock ||= {};f.stock[o.type]=(f.stock[o.type]||0)+1;o.haul=0;}delete actor.haul;}
 // A departing worker leaves food in the workshop shelf, or with the player if no shelf exists.
 function releaseFood(s,id) {const w=s.d2.foodWork?.[id],cargo=w?.cargo;
  if(!cargo||!['brambory','korinky','maso'].includes(cargo.item)||!Number.isSafeInteger(cargo.count)||cargo.count<1)return;
  const C=typeof module!=='undefined'?require('./campaign.js'):window.Campaign;
  const sh=C?.shelves(s).find(q=>q.deck==='workshop');
  const box=sh?((s.d2.store ||= {})[sh.id] ||= {}):(s.inv ||= {}),n=box[cargo.item]??0;
  if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(n+cargo.count))return;
  box[cargo.item]=n+cargo.count;delete w.cargo;w.phase='idle';
 }
 function foodServe(s,id) { const c=ensure(s);if(!c||c.foodEndDay===s.day||!(id==='marta'?s.d2.marta?.here:c.members.some(m=>m.id===id)))return false;
  c.foodServed ||= {};if(c.foodServed[id]===s.day)return false;c.foodServed[id]=s.day;return true; }
 function foodEndDay(s) { const c=ensure(s),d=s.d2;if(c.foodEndDay===s.day)return {departed:[],already:true};c.foodEndDay=s.day;c.foodHunger ||= {};c.foodAbsent ||= [];const departed=[];
  const people=[...(d.marta?.here?[{id:'marta',actor:d.marta}]:[]),...c.members.map(actor=>({id:actor.id,actor}))];
  for(const {id,actor} of people){const served=c.foodServed?.[id]===s.day;c.foodHunger[id]=served?0:(c.foodHunger[id]||0)+1;
   c.foodMood ||= {};c.foodMood[id]=Math.max(0,Math.min(100,moodOf(s,id)+(served?5:-10)));
   if(c.foodHunger[id]>=FOOD_LEAVE_DAYS){releaseFood(s,id);departed.push(id);if(!c.foodAbsent.includes(id))c.foodAbsent.push(id);if(id==='marta'){d.marta.here=false;if(d.job?.actor==='marta')d.job=null;}else {if(Number.isInteger(actor.carry)&&actor.carry>0)d.stock=(d.stock||0)+actor.carry;releaseHaul(d,actor);const meal=savedMeal(actor.meal);if(meal?.carrying){c.foodPending ||= {};c.foodPending[id]=meal;}c.members.splice(c.members.indexOf(actor),1);}}
  }return {departed}; }
 // available is a forecast of physically available portions, not a consumption.
 function foodReturn(s,available) {const c=ensure(s),d=s.d2,returned=[];if(!Number.isFinite(available)||available<0)return {returned};
  for(const id of [...(c.foodAbsent||[])]){if(available<c.members.length+(d.marta?.here?1:0)+1)break;
   if(id==='marta'){if(!d.marta)continue;d.marta.here=true;}
   else {const bed=freeBeds(s)[0];if(!d.beds||!bed||c.members.length>=MAX_MEMBERS)continue;c.members.push({id,bed:bed.id,joined:s.day,x:0,y:0,z:0,level:0,heading:0,moving:false,pose:'idle',link:null});}
   if(id!=='marta'&&c.foodPending?.[id]){c.members.find(m=>m.id===id).meal=c.foodPending[id];delete c.foodPending[id];}
  c.foodAbsent.splice(c.foodAbsent.indexOf(id),1);c.foodHunger[id]=0;returned.push(id);
  }return {returned}; }
 // Migrace uložené hry: neznámá id, duplicity, přesah 8, neplatná lůžka a souřadnice se vyčistí.
 function migrate(s) { const d = s?.d2; if (!d) return s; const raw = d.community && typeof d.community === 'object' ? d.community : null, c = fresh();
  const beds = new Set(bedSlots(s).map(b => b.id)), used = new Set();
  for (const m of Array.isArray(raw?.members) ? raw.members : []) { if (!m || !byId(m.id) || c.members.some(x => x.id === m.id) || c.members.length >= MAX_MEMBERS) continue;
   const bed = typeof m.bed === 'string' && beds.has(m.bed) && !used.has(m.bed) ? m.bed : null; if (bed) used.add(bed);
   const member={id: m.id, bed, joined: countOf(m.joined, 0), x: countOf(m.x), y: countOf(m.y), z: countOf(m.z), level: Number.isInteger(m.level) ? m.level : 0, heading: countOf(m.heading), moving: false, pose: 'idle', link: null};
  // Souřadnice konců a průvěs obnoví TreeDecks až po kontrole uložených palub.
  const link=m.link;
  if(/^tree:p[1-9]\d*$/.test(link?.bridge)&&Number.isFinite(link.t)&&link.t>=0&&link.t<=1&&Number.isInteger(link.level))
   member.link={bridge:link.bridge,level:link.level,t:link.t,duration:link.duration};
  const R=typeof module!=='undefined'?require('./npc-bridge-routes.js'):window.NpcBridgeRoutes;
  if(m.bridge!=null){if(R?.validState(m.bridge)){const b=m.bridge;member.bridge={v:b.v,id:b.id,dir:b.dir,d:b.d,len:b.len,a:{level:b.a.level,pos:b.a.pos.slice()},b:{level:b.b.level,pos:b.b.pos.slice()}};}else member.bridgeDamaged=true;}
  if(Number.isInteger(m.bridgeDay)&&m.bridgeDay>=0&&m.bridgeDay<=s.day)member.bridgeDay=m.bridgeDay;
  const v=m.bridgeVisit;if(v&&typeof v.id==='string'&&Number.isInteger(v.home)&&['approach','out','wait','back'].includes(v.phase)&&Number.isInteger(v.day)&&v.day>=0&&v.day<=s.day)member.bridgeVisit={id:v.id,home:v.home,phase:v.phase,day:v.day,wait:Number.isFinite(v.wait)?Math.max(0,Math.min(v.wait,2)):0};
  if(Number.isInteger(m.carry)&&m.carry>=0&&m.carry<=2&&m.carry>0)member.carry=m.carry; // náklad klád v rukou (member-work.js)
  const meal=savedMeal(m.meal);if(meal)member.meal=meal;
  const hl=m.haul;if(hl&&typeof hl==='object'&&typeof hl.id==='string'&&/^o\d{1,6}$/.test(hl.id)&&typeof hl.type==='string'&&hl.type.length<=24)member.haul={id:hl.id,type:hl.type}; // nesený hotový kus nábytku (campaign.js haulReconcile ho po načtení ověří)
  const w=m.work;if(w&&typeof w==='object'&&!Array.isArray(w)&&['idle','out','cut','drop','home','fetch','carry','back'].includes(w.ph)&&(w.pile==null||(Number.isInteger(w.pile)&&w.pile>=0&&w.pile<32))&&Number.isInteger(w.today)&&w.today>=0&&w.today<=6&&Number.isInteger(w.day)&&w.day>=0&&w.day<=s.day)member.work={ph:w.ph,pile:w.pile==null?null:w.pile,today:w.today,day:w.day,t:Number.isFinite(w.t)?Math.max(0,Math.min(w.t,30)):0};
  c.members.push(member); }
  if (raw?.visitor && byId(raw.visitor.id) && !c.members.some(m => m.id === raw.visitor.id)) { const v = raw.visitor;
   c.visitor = {id: v.id, stage: ['arriving', 'waiting'].includes(v.stage) ? v.stage : 'waiting', x: countOf(v.x), y: 0, z: countOf(v.z), level: 0, heading: countOf(v.heading), moving: false, pose: 'idle', day: countOf(v.day, s.day), met: !!v.met}; }
  for (const [k, v] of Object.entries(raw?.declined && typeof raw.declined === 'object' ? raw.declined : {})) if (byId(k) && Number.isFinite(v)) c.declined[k] = v;
  c.nextArrival = Number.isFinite(raw?.nextArrival) ? raw.nextArrival : FIRST_DAY; c.arrivals = countOf(raw?.arrivals, 0); c.morningMsg = Array.isArray(raw?.morningMsg) ? raw.morningMsg.filter(x => typeof x === 'string').slice(0, 8) : [];
  if (Number.isInteger(raw?.morningDay)) c.morningDay = raw.morningDay;
  // Rozpracované vaření se po načtení zahodí (nic dosud neubylo); dokončený den musí zůstat.
  if (Number.isInteger(raw?.veraCookDay) && raw.veraCookDay >= 1 && raw.veraCookDay <= s.day) c.veraCookDay = raw.veraCookDay;
  if(raw?.jirkaMarta&&Number.isFinite(raw.jirkaMarta.score)) c.jirkaMarta={score:Math.max(0,Math.min(5,Math.floor(raw.jirkaMarta.score))),day:Number.isInteger(raw.jirkaMarta.day)?raw.jirkaMarta.day:-1};
  if(Number.isInteger(raw?.foodEndDay)&&raw.foodEndDay>=0&&raw.foodEndDay<=s.day)c.foodEndDay=raw.foodEndDay;
  for(const field of ['foodHunger','foodServed']){c[field]={};for(const [id,n] of Object.entries(raw?.[field]||{}))if((id==='marta'||byId(id))&&Number.isInteger(n)&&n>=0&&(field!=='foodServed'||n<=s.day))c[field][id]=field==='foodHunger'?Math.min(n,FOOD_LEAVE_DAYS):n;}
  c.foodAbsent=[...new Set(Array.isArray(raw?.foodAbsent)?raw.foodAbsent.filter(id=>(id==='marta'?!d.marta?.here:!!byId(id)&&!c.members.some(m=>m.id===id))):[])];
  if(c.visitor && c.foodAbsent.includes(c.visitor.id)) c.visitor=null;
  c.foodMood={};for(const [id,n] of Object.entries(raw?.foodMood||{}))if((id==='marta'||byId(id))&&Number.isFinite(n))c.foodMood[id]=Math.max(0,Math.min(100,n));
  c.foodPending={};for(const [id,m] of Object.entries(raw?.foodPending||{})){const meal=savedMeal(m);if(c.foodAbsent.includes(id)&&id!=='marta'&&meal?.carrying)c.foodPending[id]=meal;}
  d.community = c; for(const id of c.foodAbsent)releaseFood(s,id); return s; }
 const api = {foodServe, foodEndDay, foodReturn, moodOf, averageMood, FOOD_LEAVE_DAYS, MAX, MAX_MEMBERS, FIRST_DAY, CANDIDATES, byId, fresh, ensure, status, overview, canAdmit, growth, pickNext, arrivalDue, spawnVisitor, admit, decline, nightfall, assignBed, bedOf, holder, freeBeds, bedItems, bedSlots, holderOfItem, morning, migrate, relationship, collaborate};
 if (typeof module !== 'undefined') module.exports = api; else window.Community = api;
})();
