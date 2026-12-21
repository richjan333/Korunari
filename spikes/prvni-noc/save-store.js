'use strict';
// Ukládání hry – výhradně místní (localStorage tohoto prohlížeče), bez serveru. Ruční slot má původní klíč a formát
// ({version:1,state,morning3,focus}); autosave má vlastní klíče a ruční slot nikdy nezapíše, nesmaže ani nepřepíše.
// Autosave drží dvě generace (aktuální + předchozí), aby jeden poškozený zápis nepřišel o všechno.
// Profil (?hrac=jmeno) přidá příponu ke klíčům: víc hráčů na jednom zařízení má každý svou hru; bez profilu platí původní klíče.
(() => {
 const BASE = 'korunari.prvniNoc.';
 const WHERE_TEXT = 'Ukládá se jen v tomto prohlížeči na tomto zařízení. Na jiném zařízení ani na serveru hra uložená není.';
 const sanitizeProfile = v => String(v == null ? '' : v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
 const keys = profile => { const p = sanitizeProfile(profile), sfx = p ? '.' + p : ''; return {manual: BASE + 'save' + sfx, auto: BASE + 'autosave' + sfx, autoPrev: BASE + 'autosave.prev' + sfx}; };
 const KEYS = keys('');
 const parse = raw => { try { return JSON.parse(raw); } catch { return null; } };
 function create(storage, {now = Date.now, validate = () => true, profile = ''} = {}) {
  const K = keys(profile), day = p => p && p.state && p.state.day;
  const read = k => { let raw; try { raw = storage.getItem(k); } catch { return {ok: false, reason: 'Úložiště prohlížeče není dostupné.'}; } if (raw == null) return {ok: false, reason: 'Zatím nic uloženo.', empty: true};
   const v = parse(raw); return v ? {ok: true, value: v} : {ok: false, reason: 'Uložená pozice je poškozená.'}; };
  const readAuto = k => { const r = read(k); if (!r.ok) return r; const p = r.value.payload; return validate(p) ? {ok: true, payload: p, savedAt: r.value.savedAt} : {ok: false, reason: 'Uložená pozice je poškozená nebo nepodporovaná.'}; };
  return {
   keys: K,
   saveManual(payload) { if (!validate(payload)) return {ok: false, reason: 'Teď hru nelze uložit.'};
    try { storage.setItem(K.manual, JSON.stringify({...payload, savedAt: now()})); return {ok: true}; } catch { return {ok: false, reason: 'Hru nelze uložit. Úložiště prohlížeče není dostupné nebo je plné.'}; } },
   loadManual() { const r = read(K.manual); if (!r.ok) return r; if (!validate(r.value)) return {ok: false, reason: 'Poškozená nebo nepodporovaná uložená pozice.'}; return {ok: true, payload: r.value, savedAt: r.value.savedAt}; },
   autosave(payload) { if (!validate(payload)) return {ok: false, reason: 'Autosave: neplatný stav hry, nic se nezapsalo.'};
    try { const cur = readAuto(K.auto); if (cur.ok) storage.setItem(K.autoPrev, JSON.stringify({savedAt: cur.savedAt, payload: cur.payload}));
     storage.setItem(K.auto, JSON.stringify({savedAt: now(), payload})); return {ok: true}; }
    catch { return {ok: false, reason: 'Úložiště prohlížeče je plné nebo nedostupné – autosave nelze zapsat.'}; } },
   loadAuto() { const r = readAuto(K.auto); if (r.ok) return r; if (r.empty) return r; const b = readAuto(K.autoPrev); return b.ok ? {...b, fromBackup: true} : r.empty ? r : {ok: false, reason: r.reason}; },
   info() { const m = this.loadManual(), a = this.loadAuto(), pick = r => r.ok ? {day: day(r.payload), savedAt: r.savedAt == null ? null : r.savedAt} : null;
    return {where: 'local', manual: pick(m), auto: pick(a)}; }
  };
 }
 // Autosave v noci: stage2 d<N>night → klíč noci; ukládá se jednou za noc při přechodu, ne při načtení hry ani za mrtvého hráče.
 const nightKey = s => s && /^d\d+night$/.test(s.stage2 || '') ? String(s.day) : null;
 function autosaveTracker() { let seen = false, saved = null;
  return {shouldSave(s) { const k = nightKey(s); if (!seen) { seen = true; saved = k; return false; }
    if (k && k !== saved && !s.dead) { saved = k; return true; } return false; },
   reset(s) { seen = true; saved = nightKey(s); }}; }
 // Hráči sdílející jeden prohlížeč: registr jmen (jen seznam; savy mají vlastní klíče podle profilu). Výchozí „Hlavní hra“ = původní klíče,
 // takže staré savy zůstávají tam, kde byly. Profily se z UI nikdy nemažou ani nepřejmenovávají; registr doplní i savy z ručního ?hrac=.
 const REG = BASE + 'profiles', MAIN = {id: '', label: 'Hlavní hra'};
 const readReg = st => { try { const v = parse(st.getItem(REG)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };
 const profiles = {
  list(st) { const reg = readReg(st), ids = new Map(); for (const id of Object.keys(reg)) { const c = sanitizeProfile(id); if (c && c === id) ids.set(id, String(reg[id] || id).slice(0, 40)); }
   try { const n = st.length; if (Number.isInteger(n) && typeof st.key === 'function') for (let i = 0; i < n; i++) { const m = /^korunari\.prvniNoc\.(?:save|autosave|autosave\.prev)\.([a-z0-9-]{1,24})$/.exec(st.key(i) || ''); if (m && !ids.has(m[1])) ids.set(m[1], m[1]); } } catch {}
   return [MAIN, ...[...ids].map(([id, label]) => ({id, label})).sort((x, y) => x.label.localeCompare(y.label, 'cs'))]; },
  add(st, name) { const label = String(name == null ? '' : name).trim().slice(0, 24), raw = sanitizeProfile(label);
   if (/^hlavni-hra$/.test(raw)) return {ok: true, id: '', label: MAIN.label, existed: true};
   if (!raw) return {ok: false, reason: 'Napiš jméno hráče (písmena nebo číslice).'};
   const have = profiles.list(st).find(p => p.id === raw); if (have) return {ok: true, id: raw, label: have.label, existed: true};
   try { const reg = readReg(st); reg[raw] = label; st.setItem(REG, JSON.stringify(reg)); return {ok: true, id: raw, label}; } catch { return {ok: false, reason: 'Jméno hráče nelze uložit – úložiště prohlížeče není dostupné.'}; } },
  url(href, id) { const u = new URL(href), p = sanitizeProfile(id); if (p) u.searchParams.set('hrac', p); else u.searchParams.delete('hrac'); return u.toString(); }
 };
 const api = {create, keys, KEYS, profiles, WHERE_TEXT, sanitizeProfile, nightKey, autosaveTracker};
 if (typeof module !== 'undefined') module.exports = api; else window.SaveStore = api;
})();
