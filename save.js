/* Master Keys — the automatic second copy of everything this device remembers (v13k; JM CD-155 add. 1, CD-158: 2.1.1–2.1.2).
   Loaded FIRST, before any game. Every saved item ('cd.…' in localStorage) is also kept in two other places in the browser:
   IndexedDB and Cache Storage. 'cd.at' stamps each copy. At start-up, if the main memory is gone (or is older than the copy),
   the newest copy is put back and the page reloads once, with nothing for the player to do.
   Never: a brand-new (empty) memory must not replace a good copy, so nothing is copied until the check has finished; and if a
   copy could not be READ while something is missing, this visit makes no copies at all.
   v13l (JM CD-160: 1.1–1.2): each main item (CORE: coins, name / icon, stats, History, each game's settings) is also covered on its
   own: if only that one is missing or garbled at start-up, only that one is put back. Pictures and History are copied at once.
   Limit: deleting the app's icon on an iPad / iPhone deletes all three places. */
'use strict';
(() => {
  const DB = 'master-keys', ST = 'save', KEY = 'copy', CACHE = 'mk-save', URL_ = './__mk_save.json';
  const ls = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const CORE = ['cd.coins', 'cd.settings', 'cd.stats', 'cd.history', 'cd.vault.settings', 'cd.vault.stats', 'cd.kr.settings', 'cd.kr.stats',
    'cd.kc.settings', 'cd.kc.stats', 'cd.hk.settings', 'cd.hk.stats', 'cd.kd.settings', 'cd.kd.stats', 'cd.km.settings', 'cd.km.stats',
    'cd.ks.settings', 'cd.ks.stats', 'cd.xl.settings', 'cd.xl.stats', 'cd.rk.settings', 'cd.rk.stats',
    'cd.cl.settings', 'cd.cl.stats']; // no game ever deletes these (v19: + Key Clues; v18: + ReKey; v14: + KeyCode; v15: + KeyMates; v16: + KeySteps; v17: + CrossLock)
  const bad = k => { const v = ls(k); if (v === null) return true; try { JSON.parse(v); return false; } catch (e) { return true; } };
  // both read before any game writes anything
  const at0 = Number(ls('cd.at')) || 0, miss = CORE.filter(bad);
  let ready = false, off = false, timer = 0, last = '', reads = 0, fails = 0, tried = false, had = [];
  try { tried = sessionStorage.getItem('mk.back') === '1'; } catch (e) { /* ignore */ } // read now: the app clears it (restored())

  function snap() {
    const o = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('cd.') && k !== 'cd.at') o[k] = localStorage.getItem(k); }
    return o;
  }
  const open = () => new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST);
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
  });
  async function idbGet() {
    const db = await open();
    try { return await new Promise((ok, no) => { const q = db.transaction(ST).objectStore(ST).get(KEY); q.onsuccess = () => ok(q.result || null); q.onerror = () => no(q.error); }); } finally { db.close(); }
  }
  async function idbPut(v) {
    const db = await open();
    try { await new Promise((ok, no) => { const t = db.transaction(ST, 'readwrite'); t.objectStore(ST).put(v, KEY); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); }
  }
  async function cacheGet() { const c = await caches.open(CACHE), r = await c.match(URL_); return r ? r.json() : null; }
  async function cachePut(v) { const c = await caches.open(CACHE); await c.put(URL_, new Response(JSON.stringify(v), { headers: { 'Content-Type': 'application/json' } })); }
  const tryGet = f => { reads++; return f().catch(() => { fails++; return null; }); };
  const within = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(ok, ms))]);

  // copy now (if anything changed); resolves when both copies are written
  async function flush() {
    clearTimeout(timer); timer = 0;
    if (!ready || off) return;
    let o, s;
    try { o = snap(); s = JSON.stringify(o); } catch (e) { return; }
    if (s === last || !Object.keys(o).length) return;
    if (had.some(k => !o[k])) return; // a main item vanished while the app was open: keep the good copy
    had = CORE.filter(k => o[k]);
    const at = Date.now(), v = { at, data: o };
    try { localStorage.setItem('cd.at', String(at)); } catch (e) { return; } // memory full: a copy newer than its stamp would undo later changes
    const r = await Promise.allSettled([window.indexedDB ? idbPut(v) : Promise.reject(), window.caches ? cachePut(v) : Promise.reject()]);
    if (r.some(x => x.status === 'fulfilled')) last = s;
  }
  function touch() { if (ready && !off && !timer) timer = setTimeout(flush, 1500); }

  const check = (async () => {
    const got = await within(Promise.all([window.indexedDB ? tryGet(idbGet) : null, window.caches ? tryGet(cacheGet) : null]), 4000);
    if (!got) { off = miss.length > 0; ready = true; return; } // no answer in time: never copy over it while something is missing
    const best = got.filter(v => v && v.at && v.data && Object.keys(v.data).length).sort((a, b) => b.at - a.at)[0];
    had = best ? CORE.filter(k => best.data[k]) : [];
    const back = miss.filter(k => had.includes(k)), older = !!best && best.at > at0;
    if (best && (older || back.length) && !tried) {
      off = true;
      try {
        // an older memory takes the whole copy; otherwise only the missing items, so nothing newer is undone
        for (const [k, v] of Object.entries(best.data)) if (older || back.includes(k)) localStorage.setItem(k, v);
        if (older) localStorage.setItem('cd.at', String(best.at));
        try { sessionStorage.setItem('mk.back', '1'); } catch (e) { /* ignore */ }
        Storage.prototype.setItem = function () { /* the page is about to reload: nothing may overwrite what was put back */ };
        location.reload();
        return;
      } catch (e) { return; } // could not write: leave the copies alone this visit
    }
    off = back.length > 0 || (miss.length > 0 && reads > 0 && fails === reads); // never replace a copy that has more, or that could not be read
    ready = true;
    touch();
  })();
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.addEventListener('pagehide', () => { flush(); });

  window.MKSave = {
    touch, flush, check,
    // 1 = this page load follows an automatic restore (so the app can say so, once)
    restored() { try { if (sessionStorage.getItem('mk.back') === '1') { sessionStorage.removeItem('mk.back'); return true; } } catch (e) { /* ignore */ } return false; }
  };
})();
