/* Master Keys — ReKey (v18; JM CD-191: 5.1–5.5 Y, "Go, build ReKey"; plan: planning/rekey-plan.md): KeyRing's "Rapid Rounds"
   mode. One clue, one scrambled word on the Ring; solve it and the next round starts at once. Solo.
   - Two ways to play: Ten Rounds (10 words, 3 / 2 / 1 points each; untimed, or one clock for the game) and Survival (60 s to
     start, every solved word adds time: 1 s less after every 5 words, never under 2 s; Skip takes 5 s; v18a, JM CD-192: AP2–AP3).
   - False flags: from Challenge Level 4 the Ring also holds 1–2 letters that are not in the answer.
   - The clue shows from the start at levels 1–6; at 7–10 it is hidden and 💡 Clue buys it (Auto; or Always / As a hint).
   - It lives inside KeyRing's screen (#keyring): the same header, corner buttons and looks. keyring.js owns the Setup window and
     the ⭕ Rings | 🔄 ReKey switch, and lends the word lists through window.KeyRing._x.
   Saved on this device: settings 'cd.rk.settings', stats 'cd.rk.stats', the unfinished game 'cd.rk.save', recent words 'cd.rk.recent'.
   KeyRing's own items ('cd.kr.…') are never touched here, but for the shared looks. */
'use strict';
(function () {
  const UI = window.CDUI, X = window.KeyRing && window.KeyRing._x;
  if (!UI || !X) return;
  const { $, esc, store, toast, openModal, closeModal } = UI;
  const NM = Object.assign({ suite: 'Master Keys', ring: 'KeyRing', rekey: 'ReKey' }, window.MK_NAMES || {});
  const snd = (n, d) => { if (UI.sound) UI.sound.play(n, d); };
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const plural = (n, w) => `${UI.fmtN(n)} ${w}${n === 1 ? '' : 's'}`;
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const shuffled = X.shuffled;

  // ---------- settings and stats ----------
  const DEF = { way: 'ten', lv: 3, timer: 0, clue: 'auto', ff: 'auto' };
  const ks = Object.assign({}, DEF, store.get('cd.rk.settings', {}));
  const saveKs = () => store.set('cd.rk.settings', ks);
  // best results per Challenge Level: ten[lv] = { p: points, t: seconds }, surv[lv] = words
  const st = Object.assign({ ten: {}, surv: {}, nTen: 0, nSurv: 0, words: 0 }, store.get('cd.rk.stats', {}));
  const saveSt = () => store.set('cd.rk.stats', st);
  // v18b (JM CD-193: C1.1): Survival records start fresh under v18a's harder rules, once: the v18 ones go, and the bests v18a kept
  // on its own (sv2) take their place. rules: 2 = done. Everything else (Ten Rounds, games, words) stays.
  if (st.rules !== 2) { const had = st.nTen + st.nSurv; st.surv = st.sv2 || {}; delete st.sv2; st.rules = 2; if (had) saveSt(); }
  const SAVE_KEY = 'cd.rk.save', RECENT_KEY = 'cd.rk.recent';
  const WAYS = { ten: ['🔟', 'Ten Rounds'], surv: ['⏳', 'Survival'] };
  const TIMERS = [[0, 'Untimed'], [60, '1 min per game'], [120, '2 min per game'], [180, '3 min per game'], [300, '5 min per game']];
  const timerName = t => (TIMERS.find(x => x[0] === +t) || TIMERS[0])[1];
  const ROUNDS = 10, SPEED_PER_MIN = 10, SURV_MAX = 10, SURV_START = 60;
  const ADD = [12, 11, 10, 10, 9, 8, 7, 6, 6, 5]; // Survival: seconds a solved word adds, by Challenge Level …
  const STEP = 5, ADD_MIN = 2, SKIP_S = 5; // … 1 s less after every 5 words solved, never under 2 s; a Skip takes 5 s off the clock
  const addFor = (lv, n) => Math.max(ADD_MIN, ADD[lv - 1] - Math.floor(n / STEP)); // n = words solved before this one
  const CAP = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5]; // the hardest word level allowed (the same steps as KeyRing)
  // letters in the answer, and false-flag letters, by Challenge Level (plan section 3); never more than 8 tiles on Auto, 10 with 3 false flags
  const LENS = [[4], [4, 5], [5], [5], [5], [6], [6], [6], [6, 7], [6, 7]];
  const flagsAt = (lv, len) => lv < 4 ? 0 : lv < 8 ? 1 : lv === 8 ? 2 : 8 - len;
  const flagN = (ff, lv, len) => ff === 'off' ? 0 : +ff || flagsAt(lv, len); // v19a: Setup's own number (1, 2 or 3) goes for every level
  const hiddenClue = (clue, lv) => clue === 'hint' || (clue !== 'always' && lv >= 7);
  // a record needs the standard help: False flags on Auto, and no clue shown where the level hides it
  const fair = g => g.ff === 'auto' && !(g.clue === 'always' && g.lv >= 7);

  // ---------- picking a word ----------
  const parts = t => String(t || '').split(';').map(s => s.trim()).filter(Boolean);
  const cluesOf = (x, lv) => { const a = lv >= 6 ? parts(x.h) : []; return (a.length ? a : parts(x.e).length ? parts(x.e) : parts(x.h)).filter(c => !c.toUpperCase().replace(/[^A-Z]+/g, ' ').split(' ').includes(x.w)); };
  const POOLS = {};
  // every answer a level can use, for one length
  function pool(lv, len) {
    const k = lv + '.' + len; if (POOLS[k]) return POOLS[k];
    return (POOLS[k] = X.lex().filter(x => x.w.length === len && x.l <= CAP[lv - 1] && X.inSk(x.wsk, lv) && cluesOf(x, lv).length));
  }
  const FREQ = 'EEEEAAAAIIIOOONNNRRRTTTLLLSSSUUDDGGBBCCMMPPFHVWYK';
  const sameClue = (a, b) => { const s = new Set(parts(a.e).concat(parts(a.h)).map(c => c.toLowerCase())); return parts(b.e).concat(parts(b.h)).some(c => s.has(c.toLowerCase())); };
  // would another Lexicon word on these letters answer the very same clue (GRAY / GREY)? Then the letters are not used
  function twin(x, letters) {
    const c = X.counts(letters), m = ~X.maskOf(letters);
    return X.lex().some(y => y.w !== x.w && y.w.length === x.w.length && !(y.m & m) && X.fits(y.cc, c) && sameClue(x, y));
  }
  // the false flags: letters that are not in the answer but do make other real words with it, so they look useful
  function flagsFor(x, n, lv) {
    if (!n) return twin(x, x.w) ? null : '';
    const free = [...FREQ].filter(c => !x.w.includes(c)), tries = {};
    for (let i = 0; i < 40 && Object.keys(tries).length < 9; i++) {
      let f = ''; while (f.length < n) { const c = free[Math.floor(Math.random() * free.length)]; if (!f.includes(c)) f += c; }
      f = [...f].sort().join(''); if (tries[f] != null) continue;
      if (twin(x, x.w + f)) continue;
      const c = X.counts(x.w + f), m = ~X.maskOf(x.w + f); let k = 0;
      for (const e of X.pool()) if (e.w.length === x.w.length && e.l <= 3 && !(e.m & m) && [...f].some(q => e.w.includes(q)) && X.fits(e.cc, c)) k++;
      tries[f] = k;
    }
    const a = Object.entries(tries).sort((p, q) => q[1] - p[1]).map(p => p[0]); if (!a.length) return null;
    return a[Math.floor(Math.random() * Math.min(lv >= 7 ? 2 : 4, a.length))];
  }
  // the letters' places: the answer can't be read around the Ring, clockwise or back
  function scramble(w, f) {
    const back = [...w].reverse().join(''); let a;
    for (let i = 0; i < 60; i++) { a = shuffled([...(w + f)]); const s = a.join('') + a.join(''); if (!s.includes(w) && !s.includes(back)) break; }
    return a;
  }
  function deal(lv, ff) {
    const lens = shuffled(LENS[lv - 1]), recent = store.get(RECENT_KEY, []) || [], all = lens.reduce((n, l) => n + pool(lv, l).length, 0);
    const keep = Math.min(400, Math.floor(all * 0.8)), old = new Set(recent.slice(0, keep));
    for (const loose of [0, 1]) for (const len of lens) {
      let c = pool(lv, len).filter(x => loose || !old.has(x.w));
      // from level 5, about a third of the words are the level's rarer ones, while there are any fresh ones
      if (lv >= 5 && Math.random() < 0.35) { const hard = c.filter(x => x.l >= CAP[lv - 1] - 1); if (hard.length) c = hard; }
      for (const x of shuffled(c).slice(0, 20)) {
        const f = flagsFor(x, flagN(ff, lv, len), lv); if (f == null) continue;
        const cl = cluesOf(x, lv);
        store.set(RECENT_KEY, [x.w, ...recent.filter(w => w !== x.w)].slice(0, 400));
        return { w: x.w, c: cl[Math.floor(Math.random() * cl.length)], f, ls: scramble(x.w, f) };
      }
    }
    return null;
  }

  // ---------- the game in play ----------
  // R: way, lv, timer, clue, ff (the settings it started with), done = the rounds played [{ w, c, f, by, p, h }], q = the round now,
  // el = ms on the clock, lim = Survival's seconds so far
  let R = null;
  function newQ() {
    const d = deal(R.lv, R.ff); if (!d) return null;
    return { w: d.w, c: d.c, f: d.f, ls: d.ls, k: [], gone: [], shown: !hiddenClue(R.clue, R.lv), h: 0, end: '' }; // k = tiles locked by 🔑, gone = flags taken off
  }
  function save() {
    if (!R || R.over) { store.set(SAVE_KEY, null); return; }
    const o = {}; for (const k of ['way', 'lv', 'timer', 'clue', 'ff', 'done', 'q', 'lim', 'r2', 'hintCoins']) o[k] = R[k];
    o.el = Math.round(R.el); store.set(SAVE_KEY, o);
  }
  function load() {
    const s = store.get(SAVE_KEY, null);
    if (!s || !WAYS[s.way] || !Array.isArray(s.done) || !s.q || !s.q.w || !Array.isArray(s.q.ls)) return null;
    return Object.assign({ over: false, paused: false, wait: false }, s);
  }
  R = load();
  const unfinished = () => !!(R && !R.over);
  const progressed = () => !!(R && (R.done.length || R.hintCoins));
  const solved = () => R.done.filter(d => d.by === 'me').length;
  const points = () => R.done.reduce((a, d) => a + d.p, 0);
  const need = () => R.q.w.length - R.q.k.length; // letters still to place
  const limit = () => R.way === 'surv' ? R.lim : +R.timer;
  const canPlay = () => !!(R && !R.over && !R.paused && !R.wait);
  const later = (f, ms) => { const r = R; setTimeout(() => { if (R === r && R) f(); }, ms); };

  // ---------- screens ----------
  const playOn = () => !$('#keyring').hidden && !$('#rkPlay').hidden;
  const main = $('#rkMain'), ring = $('#rkRing');
  // the header line; where the long one doesn't fit, a short one (measured with the widest text, so it never flips mid-game)
  function paintSub() {
    const el = $('#krSub'), rg = document.createRange();
    el.textContent = R.way === 'surv' ? `${NM.rekey} · Survival` : `${NM.rekey} · Round ${ROUNDS} of ${ROUNDS}`; rg.selectNodeContents(el);
    el.textContent = headSub(rg.getBoundingClientRect().width > el.getBoundingClientRect().width);
  }
  function headSub(short) { if (short && R.over) return WAYS[R.way][1]; if (short) return R.way === 'surv' ? 'Survival' : `${NM.rekey} ${Math.min(ROUNDS, R.done.length + (R.q && !R.q.end ? 1 : 0))}/${ROUNDS}`; return R.over ? `${NM.rekey} · ${WAYS[R.way][1]}` : R.way === 'surv' ? `${NM.rekey} · Survival` : `${NM.rekey} · Round ${Math.min(ROUNDS, R.done.length + (R.q && !R.q.end ? 1 : 0))} of ${ROUNDS}`; }
  function showPlay() {
    UI.showScreen('keyring'); X.setMode('rekey');
    $('#krSetup').hidden = true; $('#krPlay').hidden = true; $('#rkPlay').hidden = false;
    setKf(-1); paintPause(); paintOver();
    if (R.q.end && !R.over) nextRound(); else { build(); tick(0); }
    fit(); requestAnimationFrame(fit);
    if (!R.over && !R.done.length && !R.q.h) msg(matchMedia('(pointer: coarse)').matches ? 'Swipe or tap the letters in order' : 'Drag across the letters, or type the answer', '', 4000);
    else if (!R.over) msg('');
  }
  function goLobby() { clearTrace(); save(); document.title = `${NM.suite} · ${UI.APP_VER}`; UI.goHome(); }
  function newGame(ok) {
    if (unfinished() && progressed() && ok !== true) {
      openModal(`<h2>Start a new game?</h2><p>Your unfinished ${NM.rekey} game (${unfShort()}) will be lost. It pays nothing and isn't recorded.</p>
        <div class="row"><button class="btn" data-a="keep">Cancel</button><button class="btn primary" data-a="new">Start new</button></div>`, '', { close: false });
      $('#sheet').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; closeModal(); if (b.dataset.a === 'new') newGame(true); };
      return;
    }
    R = { way: WAYS[ks.way] ? ks.way : 'ten', lv: ks.lv, timer: ks.way === 'surv' ? 0 : +ks.timer, clue: ks.clue, ff: ks.ff, done: [], q: null, el: 0, lim: SURV_START, r2: 1, hintCoins: 0, over: false, paused: false, wait: false };
    R.q = newQ();
    if (!R.q) { R = null; toast('Could not pick a word. Please try again.', 'bad'); return; }
    save(); showPlay();
  }
  const unfShort = () => R.way === 'surv' ? `Survival · ${plural(solved(), 'word')}` : `Ten Rounds · ${R.done.length} of ${ROUNDS} played`;

  // ---------- Setup (inside KeyRing's Setup window) ----------
  function paintSetup() {
    const seg = (id, v) => { for (const b of document.querySelectorAll(`#${id} button`)) { const on = b.dataset.v === String(v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
    seg('rkWay', ks.way); $('#rkLv').value = ks.lv; $('#rkTm').value = ks.timer; $('#rkCl').value = ks.clue; $('#rkFf').value = ks.ff;
    const surv = ks.way === 'surv', L = LENS[ks.lv - 1], len = L.length > 1 ? `${L[0]}–${L[1]}` : L[0], fl = flagN(ks.ff, ks.lv, L[0]), fl2 = flagN(ks.ff, ks.lv, L[L.length - 1]);
    $('#rkTmF').hidden = surv;
    $('#rkDesc').textContent = (surv ? `${SURV_START} seconds to start; each solved word adds ${ADD[ks.lv - 1]} sec, 1 sec less after every ${STEP} words (never under ${ADD_MIN} sec). A skip takes ${SKIP_S} sec. How many words can you last?` : `${ROUNDS} words, up to 3 points each: 3 with no help, 2 after one hint, 1 after more.`)
      + ` Level ${ks.lv}: answers of ${len} letters${fl ? `, plus ${fl === fl2 ? fl : `${Math.min(fl, fl2)}–${Math.max(fl, fl2)}`} false-flag letter${Math.max(fl, fl2) > 1 ? 's' : ''}` : ''}, ${hiddenClue(ks.clue, ks.lv) ? 'the clue hidden (💡 Clue shows it)' : 'the clue shown'}.`;
    $('#rkOptsSum').textContent = `Clue: ${{ auto: 'Auto', always: 'Always shown', hint: 'As a hint' }[ks.clue] || 'Auto'} · False flags: ${ks.ff === 'off' ? 'Off' : +ks.ff || 'Auto'}`;
    X.paintBsPrev();
    const u = unfinished(); $('#krSetUnf').hidden = !u; if (u) $('#krSetUnfTxt').textContent = unfText();
    $('#rkStart').textContent = u ? '🆕 New Game' : `▶ Start ${NM.rekey}`; $('#rkStart').classList.toggle('primary', !u);
    const b = st.ten[ks.lv], s = st.surv[ks.lv];
    $('#rkStats').innerHTML = st.nTen + st.nSurv
      ? [[st.nTen + st.nSurv, 'Games'], [st.words, 'Words solved'], [b ? `${b.p}/30` : '–', `Best Ten Rounds, level ${ks.lv}`], [s != null ? s : '–', `Best Survival, level ${ks.lv}`]].map(([v, l]) => `<div class="vt-st"><b>${typeof v === 'number' ? UI.fmtN(v) : v}</b><span>${l}</span></div>`).join('')
      : `<p class="vt-none">No ${NM.rekey} games yet. Pick your settings and start.</p>`;
  }
  const unfText = () => `Unfinished ${NM.rekey} · ${R.way === 'surv' ? `Survival, ${plural(solved(), 'word')}` : `round ${Math.min(ROUNDS, R.done.length + 1)} of ${ROUNDS}`}`;
  $('#rkLv').innerHTML = $('#krLv').innerHTML;
  $('#rkTm').innerHTML = TIMERS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  $('#rkWay').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; ks.way = b.dataset.v; saveKs(); paintSetup(); UI.lobby(); });
  for (const [id, k, num] of [['#rkLv', 'lv', 1], ['#rkTm', 'timer', 1], ['#rkCl', 'clue'], ['#rkFf', 'ff']]) $(id).addEventListener('change', e => { ks[k] = num ? +e.target.value : e.target.value; saveKs(); paintSetup(); UI.lobby(); });
  $('#rkStart').addEventListener('click', () => newGame());

  // ---------- sizes ----------
  let rs = 300, ts = 60, geo = null;
  const CORNERS = [['#rkSkip', 0, 0], ['#rkFlag', 1, 0], ['#rkClueB', 0, 1], ['#rkLet', 1, 1]];
  function fit() {
    if (!R || !playOn()) return;
    const W0 = main.clientWidth, H0 = main.clientHeight; if (!W0 || !H0) return;
    const big = W0 >= 700 && H0 >= 560, short = W0 >= 560 && W0 >= H0 * 1.3; // short: a phone on its side, or a computer: the clue on the left, the Ring on the right
    main.classList.toggle('rk-short', short); main.classList.toggle('rk-big', big);
    const infoH = $('#rkInfo').offsetHeight || 34, msgH = big ? 56 : 44, gap = 8, ob = $('#rkOver');
    main.style.setProperty('--mh', msgH + 'px');
    const tipH = !ob.hidden ? ob.offsetHeight : matchMedia('(pointer: coarse)').matches ? 0 : 22;
    const col = short ? Math.floor((W0 - 28) * 0.42) : W0 - 24;
    main.style.setProperty('--krcol', col + 'px');
    const slotMin = big ? 176 : 128;
    rs = Math.floor(short ? Math.max(120, Math.min(big ? col - 60 : col, 620, H0 - 14 - msgH - (big ? 24 : 10))) : Math.max(170, Math.min(col - 4, 560, H0 - 16 - infoH - msgH - tipH - gap * 4 - slotMin)));
    const n = R.q.ls.length, full = Math.round(Math.min(rs * (n <= 5 ? 0.235 : n === 6 ? 0.23 : n === 7 ? 0.21 : 0.19), 104));
    ts = n >= 7 ? Math.round(full * (n === 7 ? 0.88 : 0.84)) : full;
    const sw = Math.floor(Math.min(col, rs + 2 * Math.round(Math.min(110, Math.max(0, rs * 0.11)))));
    for (const [k, v] of [['--tf', Math.round(full * 0.56)], ['--rs', rs], ['--sw', sw], ['--ts', ts]]) main.style.setProperty(k, v + 'px');
    const boxW = $('#rkSlots').clientWidth - 24, len = R.q.w.length;
    main.style.setProperty('--cs', Math.floor(Math.max(24, Math.min(big ? (short ? 74 : 62) : short ? 40 : 48, boxW / (len * 1.12)))) + 'px');
    // the four corner pieces, shaped as in KeyRing
    const cx = sw / 2, cy = rs / 2, rho = rs / 2 + Math.max(5, rs * 0.018), s = Math.round(Math.min(cx, cy) - rho / Math.SQRT2 + rs * 0.14), rad = Math.max(10, s * 0.14), depth = Math.max(3, Math.round(s * 0.045));
    main.style.setProperty('--cps', s + 'px'); geo = { cx, cy, rho };
    for (const [sel, fx, fy] of CORNERS) {
      const d = X.cornerPath(s, cx, cy, rho, rad, fx, fy), svg = document.querySelector(sel + ' .kr-cps');
      svg.setAttribute('viewBox', `0 0 ${s} ${s}`);
      svg.innerHTML = `<path class="e" d="${d}" transform="translate(0 ${depth})"/><path class="b" d="${d}"/><path class="g" d="${d}"/><path class="r" d="${d}"/>`;
    }
    $('#rkLine').setAttribute('viewBox', `0 0 ${rs} ${rs}`);
    place(); fitCorners(); fitClue(); fitMsg(); paintSub();
  }
  function fitCorners() {
    if (!geo) return; const g = ring.parentNode.getBoundingClientRect();
    for (const [sel] of CORNERS) for (const el of document.querySelectorAll(sel + ' .kr-cpc > *')) {
      el.style.fontSize = '';
      for (let k = 0; k < 8; k++) {
        const r = el.getBoundingClientRect(); if (!r.width) break;
        const nx = Math.max(r.left - g.left, Math.min(geo.cx, r.right - g.left)), ny = Math.max(r.top - g.top, Math.min(geo.cy, r.bottom - g.top));
        if (Math.hypot(nx - geo.cx, ny - geo.cy) >= geo.rho + 2) break;
        el.style.fontSize = (parseFloat(getComputedStyle(el).fontSize) * 0.9).toFixed(1) + 'px';
      }
    }
  }
  function fitClue() { // the clue shrinks until it fits above the answer boxes
    const c = $('#rkClue'), p = $('#rkSlots'); const big = main.classList.contains('rk-big'); let f = big ? (main.classList.contains('rk-short') ? 44 : 34) : 26;
    do { c.style.fontSize = f + 'px'; f--; } while (f >= 13 && (p.scrollHeight > p.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1));
  }
  window.addEventListener('resize', () => { if (playOn()) fit(); });
  if (window.ResizeObserver) new ResizeObserver(() => { if (playOn()) fit(); }).observe(main);

  // ---------- the Ring and the answer boxes ----------
  let T = [], trace = [], tapMode = false, dragging = false, ptr = null, typed = '', spinning = 0; // T = the tiles { ch, ang, el }
  function build() {
    for (const t of ring.querySelectorAll('.kr-t')) t.remove();
    const n = R.q.ls.length;
    T = R.q.ls.map((ch, i) => { const el = document.createElement('div'); el.className = 'kr-t'; el.textContent = ch; el.dataset.i = i; ring.appendChild(el); return { ch, ang: -90 + i * 360 / n, el }; });
    ring.classList.remove('rk-in'); void ring.offsetWidth; ring.classList.add('rk-in'); // the new letters drop in
    trace = []; tapMode = false; typed = ''; X.paintTs(); paintQ();
  }
  const pos = t => { const a = t.ang * Math.PI / 180, r = rs * 0.38; return [rs / 2 + r * Math.cos(a), rs / 2 + r * Math.sin(a)]; };
  function place() { T.forEach(t => { const [x, y] = pos(t); t.el.style.left = x + 'px'; t.el.style.top = y + 'px'; }); }
  const off = i => R.q.k.includes(i) || R.q.gone.includes(i); // a tile that can't be used: locked in its box, or a flag taken off
  function paintQ() {
    const q = R.q, w = q.w, end = q.end;
    T.forEach((t, i) => { t.el.classList.toggle('on', trace.includes(i)); t.el.classList.toggle('used', q.k.includes(i)); t.el.classList.toggle('gone', q.gone.includes(i) || (!!end && i >= 0 && isFlag(i))); });
    let h = '';
    for (let p = 0; p < w.length; p++) {
      const lock = p < q.k.length, tr = trace[p - q.k.length];
      h += end ? `<span class="kr-c ${end === 'me' ? 'f ok' : 'd'} pop">${w[p]}</span>` : lock ? `<span class="kr-c d">${w[p]}</span>` : tr != null ? `<span class="kr-c f">${T[tr].ch}</span>` : '<span class="kr-c"></span>';
    }
    $('#rkBoxes').innerHTML = h; $('#rkBoxes').setAttribute('aria-label', `The answer has ${w.length} letters`);
    const c = $('#rkClue'), show = q.shown || end;
    c.classList.toggle('hid', !show);
    c.innerHTML = show ? UI.clueIcons(esc(q.c)) : '💡 Clue hidden';
    $('#rkSub2').textContent = `${w.length} letters${q.f.length > q.gone.length && !end ? ` · 🚩 ${plural(q.f.length - q.gone.length, 'false flag')} on the Ring` : ''}`;
    paintSub(); document.title = `${NM.rekey} · ${NM.suite} ${UI.APP_VER}`;
    $('#rkProg').innerHTML = R.way === 'surv' ? `<span class="e">🔑</span> ${plural(solved(), 'word')}` : `<span class="e">🔑</span> ${points()} pts`;
    paintBtns(); drawLine(); fitClue();
  }
  // which tiles are the false flags: their letters are never in the answer
  const isFlag = i => !!R.q.f && R.q.f.includes(T[i].ch);
  function paintBtns() {
    const q = R.q, live = !R.over;
    $('#rkFlag').hidden = !live || !q.f || q.gone.length >= q.f.length;
    $('#rkClueB').hidden = !live || q.shown || !!q.end;
    $('#rkLet').hidden = !live; $('#rkSkip').hidden = !live;
    const surv = R.way === 'surv', sk = $('#rkSkip'); sk.querySelector('.cost').textContent = skipCost(surv);
    sk.title = `Skip: show the answer and go on (${surv ? `takes ${SKIP_S} seconds off the clock` : 'free'})`; sk.setAttribute('aria-label', surv ? `Skip this word: ${SKIP_S} seconds off the clock` : 'Skip this word');
    if (kf >= 0 && $(CYC[kf]).hidden) setKf(-1);
  }
  const skipCost = surv => surv ? `−${SKIP_S} sec` : 'free';
  function drawLine() {
    const pl = document.querySelector('#rkLine polyline'); if (!pl) return;
    const p = trace.map(i => pos(T[i])); if (dragging && ptr && trace.length) p.push(ptr);
    pl.setAttribute('points', p.map(v => v.map(z => z.toFixed(1)).join(',')).join(' '));
  }
  function clearTrace() { trace = []; tapMode = false; dragging = false; ptr = null; typed = ''; if (R && R.q && T.length) paintQ(); }
  function add(i) { trace.push(i); snd('key'); if (UI.buzz) UI.buzz(); paintQ(); }
  function shuffle() {
    if (!canPlay() || spinning) return; clearTrace();
    const n = T.length, slot = T.map(t => Math.round((t.ang + 90) * n / 360) % n); let to;
    const bad = o => { const a = []; o.forEach((s, i) => { a[s] = T[i].ch; }); const z = a.join('') + a.join(''); return o.every((s, i) => s === slot[i]) || z.includes(R.q.w) || z.includes([...R.q.w].reverse().join('')); };
    for (let k = 0; k < 60; k++) { to = shuffled([...Array(n).keys()]); if (!bad(to)) break; }
    const from = T.map(t => t.ang), end = T.map((t, i) => t.ang + ((-90 + to[i] * 360 / n - t.ang) % 360 + 360) % 360 + 360), t0 = performance.now(), dur = reduceMotion() ? 1 : 500, me = T;
    spinning = 1; snd('row');
    (function step(now) {
      const p = Math.min(1, Math.max(0, (now - t0) / dur)), e = 1 - Math.pow(1 - p, 3);
      if (T === me) { T.forEach((t, i) => { t.ang = from[i] + (end[i] - from[i]) * e; }); place(); }
      if (p < 1) requestAnimationFrame(step); else { spinning = 0; if (T === me) T.forEach(t => { t.ang = ((t.ang + 90) % 360 + 360) % 360 - 90; }); }
    })(t0);
  }
  $('#rkHub').addEventListener('pointerdown', e => e.stopPropagation());
  $('#rkHub').addEventListener('click', e => { e.stopPropagation(); shuffle(); });
  function hit(x, y) { let b = null, bd = 1e9; T.forEach((t, i) => { const [tx, ty] = pos(t), d = Math.hypot(tx - x, ty - y); if (d < bd) { bd = d; b = i; } }); return bd < ts * 0.62 && !off(b) ? b : null; }
  const local = e => { const r = ring.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  ring.addEventListener('pointerdown', e => {
    if (!canPlay() || spinning) return;
    const [x, y] = local(e), i = hit(x, y);
    if (i == null) { if (trace.length) { clearTrace(); msg(''); } return; }
    e.preventDefault(); try { ring.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic pointer */ }
    typed = '';
    if (tapMode && trace.length) {
      if (i === trace[trace.length - 1]) { trace.pop(); if (!trace.length) tapMode = false; paintQ(); return; } // the last letter again: take it back
      if (trace.includes(i)) return;
      add(i);
    } else { trace = []; add(i); }
    dragging = true; ptr = [x, y];
  });
  ring.addEventListener('pointermove', e => {
    if (!dragging || !R) return; ptr = local(e);
    const i = hit(ptr[0], ptr[1]);
    if (i != null && i !== trace[trace.length - 1]) {
      if (trace.length > 1 && i === trace[trace.length - 2]) { trace.pop(); paintQ(); }
      else if (!trace.includes(i) && trace.length < need()) add(i);
    }
    drawLine();
  });
  ring.addEventListener('pointerup', () => {
    if (!dragging) return; dragging = false; ptr = null;
    if (trace.length >= need()) { submit(); return; }
    if (tapMode || trace.length === 1) { tapMode = true; drawLine(); return; }
    clearTrace(); msg(`The answer has ${R.q.w.length} letters: ${need() === R.q.w.length ? 'swipe them all' : `swipe the last ${need()}`}`, '', 2200); // a swipe that stopped early costs nothing
  });
  ring.addEventListener('pointercancel', () => { clearTrace(); });

  // typing: the letters left, or the whole answer again (letters a 🔑 already placed are read as typed over)
  function type(c) {
    if (!trace.length) typed = typed && R.q.w.startsWith(typed) && typed.length <= R.q.k.length ? typed : '';
    typed += c;
    const got = R.q.w.slice(0, R.q.k.length), whole = got && got.startsWith(typed) ? '' : got && typed.startsWith(got) ? typed.slice(got.length) : null;
    const rest = R.q.w.slice(got.length);
    let want = whole != null && !(typed === rest) ? whole : typed;
    const tiles = [];
    for (const ch of want) { const i = T.findIndex((t, j) => t.ch === ch && !tiles.includes(j) && !off(j)); if (i < 0) { typed = typed.slice(0, -1); nudge(`No free ${ch} on the Ring`); return; } tiles.push(i); }
    if (tiles.length > need()) { typed = typed.slice(0, -1); return; }
    trace = tiles; tapMode = true; snd('key'); paintQ(); if (trace.length === need()) submit();
  }
  const CYC = ['#rkSkip', '#rkClueB', '#rkLet', '#rkFlag']; let kf = -1;
  function setKf(i) { document.querySelectorAll('#rkPlay .kr-kf').forEach(b => b.classList.remove('kr-kf')); kf = i; if (i >= 0) $(CYC[i]).classList.add('kr-kf'); }
  document.addEventListener('pointerdown', () => { if (kf >= 0) setKf(-1); }, true);
  document.addEventListener('keydown', e => {
    if (!playOn() || !R || !$('#modal').hidden || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName || '')) return;
    if (e.key === 'Tab') {
      e.preventDefault(); if (!canPlay()) return; let k = kf;
      for (let i = 0; i < CYC.length; i++) { k = k < 0 ? (e.shiftKey ? CYC.length - 1 : 0) : (k + (e.shiftKey ? -1 : 1) + CYC.length) % CYC.length; if (!$(CYC[k]).hidden) break; }
      setKf(k); return;
    }
    if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); if (canPlay() && !spinning) type(e.key.toUpperCase()); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!canPlay()) return; if (trace.length) msg(`The answer has ${R.q.w.length} letters`, '', 1800); else if (kf >= 0) $(CYC[kf]).click(); }
    else if (e.key === 'Backspace') { e.preventDefault(); if (!trace.length) typed = ''; if (canPlay() && trace.length) { trace.pop(); typed = trace.map(i => T[i].ch).join(''); if (!trace.length) { tapMode = false; typed = ''; } paintQ(); } }
    else if (e.key === 'Escape') { clearTrace(); setKf(-1); msg(''); }
    else if (e.key === ' ') { e.preventDefault(); shuffle(); }
  });

  // ---------- messages (KeyRing's pills) ----------
  let msgT = 0;
  function msg(t, kind, ms) {
    clearTimeout(msgT); const m = $('#rkMsg'); m.className = 'kr-msg'; m.innerHTML = t ? `<span class="mt ${kind || ''}">${t}</span>` : '';
    fitMsg(); if (t && ms) msgT = setTimeout(() => msg(''), ms);
  }
  function fitMsg() {
    const m = $('#rkMsg'), s = m.firstChild; if (!s) return;
    const low = main.classList.contains('rk-short') && !main.classList.contains('rk-big'); // v23a: a phone on its side: the whole width of the column, so the line stays on one row above the Ring
    const maxW = Math.max(120, low ? m.clientWidth || rs : Math.min(rs + 40, m.clientWidth || rs)); let f = Math.round(Math.min(30, Math.max(17, rs * 0.066)));
    s.style.maxWidth = maxW + 'px'; s.style.whiteSpace = 'nowrap'; s.style.fontSize = f + 'px';
    if (s.scrollWidth > maxW) { f = Math.max(low ? 11 : 14, Math.floor(f * maxW / s.scrollWidth)); s.style.fontSize = f + 'px'; }
    if (s.scrollWidth > maxW) s.style.whiteSpace = 'normal';
  }
  function nudge(t, kind) { msg(t, kind || 'bad', 2400); snd('bounce'); for (const el of [$('#rkMsg'), $('#rkBoxes')]) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); } }

  // ---------- answering ----------
  function submit() {
    const w = R.q.w.slice(0, R.q.k.length) + trace.map(i => T[i].ch).join('');
    if (w === R.q.w) { endRound('me'); return; }
    clearTrace();
    if (X.isWord(w)) nudge(`${w}: a real word, but not this clue's answer`, 'dup'); else nudge(`${w} isn't a word`);
  }
  function endRound(by) { // by: 'me', 'skip' or 'time'
    const q = R.q, p = by !== 'me' ? 0 : R.way === 'surv' ? 1 : Math.max(1, 3 - q.h);
    q.end = by; trace = []; tapMode = false; typed = ''; dragging = false;

    R.done.push({ w: q.w, c: q.c, f: q.f, by, p, h: q.h });
    if (by === 'time') { paintQ(); return; }
    R.wait = true;
    if (by === 'me') {
      st.words++; saveSt(); snd('word');
      if (R.way === 'surv') { const a = addFor(R.lv, solved() - 1); R.lim += a; msg(`✓ ${q.w} · +${a} sec`, 'key'); } else msg(`✓ ${q.w} · +${p}`, 'key');
    } else {
      snd('draw'); if (R.way === 'surv') R.lim = Math.max(R.el / 1000, R.lim - SKIP_S); // at 0 the game ends once the answer has shown
      msg(`The answer was ${q.w}${R.way === 'surv' ? ` · −${SKIP_S} sec` : ''}`, 'clue');
    }
    paintQ(); tick(0); save();
    later(() => { if (!R.over) nextRound(); }, by === 'me' ? 950 : 1900);
  }
  function nextRound() {
    if (R.way === 'ten' && R.done.length >= ROUNDS) { endGame('done'); return; }
    if (R.way === 'surv' && R.el / 1000 >= R.lim) { endGame('time'); return; }
    const q = newQ(); if (!q) { endGame('done'); return; }
    R.q = q; R.wait = false; msg(''); build(); if (playOn()) fit(); tick(0); save();
  }

  // ---------- the corner buttons: ⏭ Skip (free), 💡 Clue, 🔑 Letter, 🚩 Flag (a coin each; two taps) ----------
  function buy(btn, why) { // true once the second tap has paid
    if (!btn.classList.contains('armed')) { if (UI.coins && UI.coins.bal < 1) { UI.coins.spend(1, why); return false; } UI.armTap(btn, 1); return false; }
    UI.armTap(btn, 1); // disarms
    if (UI.coins && !UI.coins.spend(1, why)) return false;
    R.hintCoins++; R.q.h++; return true;
  }
  $('#rkClueB').addEventListener('click', () => { if (canPlay() && !R.q.shown && buy($('#rkClueB'), `${NM.rekey} Clue`)) { R.q.shown = true; paintQ(); save(); } });
  $('#rkLet').addEventListener('click', () => {
    if (!canPlay()) return; const q = R.q;
    if (need() <= 1) { msg('Only the last letter is left: that one is yours', '', 2400); return; }
    if (!buy($('#rkLet'), `${NM.rekey} Letter`)) return;
    clearTrace(); const c = q.w[q.k.length], i = T.findIndex((t, j) => t.ch === c && !off(j)); q.k.push(i);
    snd('row'); paintQ(); msg(`🔑 ${c} goes in box ${q.k.length}`, '', 1800); save();
  });
  $('#rkFlag').addEventListener('click', () => {
    if (!canPlay() || !buy($('#rkFlag'), `${NM.rekey} False flag`)) return;
    clearTrace(); const i = shuffled(T.map((t, j) => j)).find(j => isFlag(j) && !R.q.gone.includes(j)); R.q.gone.push(i);
    snd('row'); paintQ(); msg(`🚩 ${T[i].ch} is a false flag`, '', 1800); save();
  });
  $('#rkSkip').addEventListener('click', () => {
    if (!canPlay()) return; const b = $('#rkSkip');
    if (UI.armTap(b, 0)) { endRound('skip'); return; }
    const l = b.querySelector('.arm-lab .al'); if (l) l.textContent = R.way === 'surv' ? `Tap again\n−${SKIP_S} sec` : 'Tap again\nto skip';
  });

  // ---------- pause and the clock ----------
  function setPause(on) { if (!R || (on && (R.over || R.wait))) return; if (on) { clearTrace(); setKf(-1); } R.paused = !!on; paintPause(); msg(''); }
  function paintPause() {
    const p = !!(R && R.paused); main.classList.toggle('paused', p); $('#rkPz').hidden = !p;
    const b = $('#rkPause'); b.textContent = p ? '▶️' : '⏸️'; b.title = p ? 'Resume' : 'Pause: the clock stops and the letters are hidden'; b.setAttribute('aria-label', b.title); b.disabled = !!(R && R.over);
  }
  for (const id of ['#rkPause', '#rkClock']) $(id).addEventListener('click', () => { if (R && !R.over) setPause(!R.paused); });
  $('#rkPz').addEventListener('click', () => setPause(false));
  let lastT = performance.now(), lastSec = -1, flashSec = 0, saveT = 0;
  function tick(dt) {
    if (!R) return; const on = playOn();
    if (dt && on && !R.over && !R.paused && !R.wait && $('#modal').hidden && !document.hidden) R.el += dt;
    if (!on) return;
    const L = limit(), sec = Math.floor(R.el / 1000), rem = L ? Math.max(0, Math.ceil(L - R.el / 1000)) : sec, run = !!L && !R.over;
    $('#rkClk').textContent = fmt(rem); $('#rkClock').classList.toggle('low', run && rem <= 10);
    if (run && dt && !R.paused && !R.wait && rem !== lastSec && rem > 0 && rem <= 15) snd(rem <= 10 ? 'tock' : 'tick');
    lastSec = rem; setFlash(run && !R.paused && !R.wait ? rem : 0);
    if (run && rem <= 0 && !R.wait) { endRound('time'); endGame('time'); }
  }
  function setFlash(s) {
    if (s === flashSec) return; flashSec = s; const b = ring.querySelector('.kr-plat');
    b.classList.remove('tf-y', 'tf-r', 'tf-a', 'tf-b'); if (s >= 1 && s <= 15) b.classList.add(s > 10 ? 'tf-y' : 'tf-r', s % 2 ? 'tf-a' : 'tf-b');
  }
  setInterval(() => { const now = performance.now(); tick(Math.min(1000, now - lastT)); lastT = now; }, 250);
  setInterval(() => { if (R && !R.over && playOn() && Date.now() - saveT > 4000) { saveT = Date.now(); save(); } }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && R && !R.over) save(); });

  // ---------- the end ----------
  function endGame(how) {
    R.over = true; R.wait = false; R.paused = false; setFlash(0);
    const surv = R.way === 'surv', n = solved(), pts = points(), sec = Math.floor(R.el / 1000), ok = fair(R), all = !surv && n === ROUNDS;
    const pay = surv ? Math.min(SURV_MAX, n) : Math.round(pts / 3);
    const speed = all && R.timer ? Math.min(Math.round(SPEED_PER_MIN * R.timer / 60), Math.max(0, R.timer - sec)) : 0;
    if (UI.coins && pay) UI.coins.add(pay, `${NM.rekey}: ${surv ? plural(n, 'word') : `${pts} of 30 points`}`);
    if (UI.coins && speed) UI.coins.add(speed, `${NM.rekey}: speed (${speed} sec)`);
    let best = false; const old = surv ? st.surv[R.lv] : st.ten[R.lv];
    if (surv) { st.nSurv++; if (ok && R.r2 && n && (old == null || n > old)) /* r2: started in v18a or later */ { st.surv[R.lv] = n; best = true; } }
    else { st.nTen++; if (ok && how === 'done' && pts && (!old || pts > old.p || (pts === old.p && sec < old.t))) { st.ten[R.lv] = { p: pts, t: sec }; best = true; } }
    saveSt(); store.set(SAVE_KEY, null);
    const net = pay + speed - R.hintCoins, row = (l, v) => `<tr><td>${l}</td><td class="${v < 0 ? 'neg' : 'pos'}">${v < 0 ? '−' + UI.fmtN(-v) : '+' + UI.fmtN(v)}</td></tr>`;
    const win = surv ? best : all, bs = surv ? st.surv[R.lv] : st.ten[R.lv];
    const head = surv ? plural(n, 'word') + ' solved' : how === 'time' ? "Time's up" : `${pts} of 30 points`;
    const list = R.done.map((d, i) => `<li class="${d.by}"><span class="n">${i + 1}</span><span class="w">${d.w}${d.f ? ` <i title="False flags">🚩${[...d.f].join(' ')}</i>` : ''}<small>${UI.clueIcons(esc(d.c))}</small></span><span class="p">${d.by === 'me' ? (surv ? '✓' : '+' + d.p) : d.by === 'skip' ? 'Skipped' : 'Time'}${d.h ? ` <i>💡${d.h}</i>` : ''}</span></li>`).join('');
    const bests = surv ? (bs != null ? plural(bs, 'word') : '–') : bs ? `${bs.p}/30` : '–';
    const body = `<div class="res-top kr-rtop"><span class="res-face">${win ? '🔑' : surv ? '⏳' : '🔟'}</span><span class="res-title">${head}</span><span class="kr-rtime">${fmt(sec)}</span></div>
      ${best ? `<p class="rk-best">🏅 New best at level ${R.lv}!</p>` : ''}
      <ol class="rk-list">${list}</ol>
      <div class="res-cols"><section>${UI.coinHead()}<table class="score-table coin-tbl kr-coins">${row(surv ? `🔑 1 coin per word (limit: ${SURV_MAX})` : `🔑 ${pts} of 30 points (1 coin per 3)`, pay)}${speed ? row(`⏱ Speed: 1 coin per unused second (limit: ${Math.round(SPEED_PER_MIN * R.timer / 60)})`, speed) : ''}${R.hintCoins ? row(`💡 Hint × ${R.hintCoins}`, -R.hintCoins) : ''}${UI.coinTotal("This game's total earned coins:", net)}</table></section>
      <section><h3 class="res-h">📊 Your stats</h3><div class="vt-res-stats"><div><b>${UI.fmtN(st.nTen + st.nSurv)}</b><span>Games</span></div><div><b>${UI.fmtN(st.words)}</b><span>Words solved</span></div><div><b>${bests}</b><span>Best, level ${R.lv}${!surv && bs ? ` (in ${fmt(bs.t)})` : ''}</span></div></div>${ok ? '' : '<p class="help-note">Records count only with False flags on Auto, and with no clue shown at levels 7–10.</p>'}</section></div>`;
    if (UI.history) UI.history.add({ g: 'ring', win, title: `${NM.rekey} · ${WAYS[R.way][1]}${best ? ' · new best' : ''}`, sub: [`Level ${R.lv}`, surv ? 'Survival' : timerName(R.timer)].join(' · '), score: surv ? plural(n, 'word') : `${pts} pts`, coins: net, html: body });
    R.html = body; R.winr = win && !surv ? Object.assign(UI.meWin(), { score: `${pts}/30` }) : { line: `${surv ? (best ? '🏅 New best:' : '⏳') : '🔟'} ${surv ? plural(n, 'word') + ' solved' : `${pts} of 30 points`}` };
    clearTrace(); setKf(-1); paintPause(); msg(''); paintOver(); if (playOn()) { fit(); tick(0); }
    UI.lobby(); snd(win ? 'win' : 'lose'); if (playOn()) openResult();
  }
  function openResult() {
    if (!R || !R.html) return;
    openModal(`${R.html}<div class="row res-bar"><button class="btn" data-a="setup">⚙ Setup</button><button class="btn" data-a="menu">☰ Lobby</button><button class="btn primary" data-a="next">🆕 New Game</button></div>`, 'res', {});
    $('#sheet').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; closeModal(); if (b.dataset.a === 'next') newGame(true); else if (b.dataset.a === 'setup') window.KeyRing.setup(); else goLobby(); };
  }
  function paintOver() {
    const bar = $('#rkOver'), over = !!(R && R.over && R.winr); main.classList.toggle('is-over', over); bar.hidden = !over;
    bar.innerHTML = over ? `${R.winr.line ? `<span class="ob-h"><span class="ob-line"><span class="ob-who">${R.winr.line}</span></span></span>` : UI.winLine(R.winr)}<span class="ob-btns"><button class="btn" type="button" data-ob="res">📊 Results</button><button class="btn" type="button" data-ob="menu">☰ Lobby</button><button class="btn primary" type="button" data-ob="next">🆕 New Game</button></span>` : '';
    if (over) UI.fitOver(bar);
  }
  $('#rkOver').addEventListener('click', e => { const b = e.target.closest('[data-ob]'); if (!b) return; if (b.dataset.ob === 'res') openResult(); else if (b.dataset.ob === 'next') newGame(true); else goLobby(); });
  $('#rkProg').addEventListener('click', () => { if (R && R.over) openResult(); });
  { const cp = document.querySelector('[data-rk-coins]'); if (cp && UI.coinPill) cp.outerHTML = UI.coinPill(); }

  // ---------- How To Play: one section inside KeyRing's window ----------
  const helpLis = () => `
        <li><b>${NM.rekey}</b> is ${NM.ring}'s fast mode: one clue, one scrambled word on the Ring. Put the letters in order and the next round starts at once. Switch between <b>⭕ Rings</b> and <b>🔄 ${NM.rekey}</b> at the top of ⚙ Setup. Each keeps its own unfinished game, so starting one never erases the other.</li>
        <li><b>Answer:</b> swipe the letters in order and let go; or tap them one by one (tap the last one again to take it back); or type them (<b>⌫</b> takes one back, <b>Esc</b> clears, <b>Space</b> shuffles). The boxes show how long the answer is. It is checked at its last letter. Wrong tries cost nothing.</li>
        <li><b>🔟 Ten Rounds:</b> ${ROUNDS} words, up to 30 points: <b>3</b> for a word with no help, <b>2</b> after one hint, <b>1</b> after more, 0 if you skip it. Untimed as standard, or one clock for the whole game.</li>
        <li><b>⏳ Survival:</b> ${SURV_START} seconds to start. A solved word adds time: ${ADD[0]} sec at level 1, down to ${ADD[9]} sec at level 10. After every ${STEP} words you solve, a word adds 1 sec less, but never under ${ADD_MIN} sec. The game ends when the clock runs out.</li>
        <li><b>🚩 False flags:</b> from level 4 the Ring also holds letters that are <b>not</b> in the answer: one at levels 4–7, two at level 8, one or two at 9–10. Under ▸ More options you can pick <b>1, 2 or 3</b> for every level, or switch them off.</li>
        <li><b>The clue</b> shows from the start at levels 1–6. At levels 7–10 it is hidden, and <b>💡 Clue</b> shows it. ▸ More options can keep it always shown, or always as a hint.</li>
        <li><b>The corner buttons</b> take two taps. <b>💡 Clue</b>, <b>🔑 Letter</b> (puts the next right letter in its box; never the last one) and <b>🚩 Flag</b> (takes one false flag off the Ring) cost 🪙1 each and count as hints. <b>⏭ Skip</b> shows the answer and pays 0. It is free in Ten Rounds and takes ${SKIP_S} seconds off the clock in Survival.</li>
        <li><b>Coins:</b> Ten Rounds pays 🪙1 for every 3 points (🪙10 for a perfect 30), plus up to 🪙${SPEED_PER_MIN} per minute on the clock for the seconds left when you solve all ${ROUNDS}. Survival pays 🪙1 a word, up to 🪙${SURV_MAX} a game.</li>
        <li><b>Records:</b> your best Ten Rounds and Survival are kept for each Challenge Level, apart from your Rings. They count with False flags on Auto, and at levels 7–10 only if the clue isn't set to Always.</li>`;

  window.ReKey = {
    unfinished, unfText, paintSetup, newGame: () => newGame(), resume: () => { if (unfinished()) showPlay(); }, on: () => !$('#rkPlay').hidden, over: () => !!(R && R.over), menu: goLobby, helpLis,
    leave: () => { clearTrace(); save(); },
    last: () => `${NM.rekey} · ${WAYS[ks.way] ? WAYS[ks.way][1] : 'Ten Rounds'} · Level ${ks.lv}${ks.way === 'surv' ? '' : ` · ${timerName(ks.timer)}`}`,
    sample: () => [$('#rkSkip .lab').outerHTML + `<span class="cost">${skipCost(ks.way === 'surv')}</span>`, $('#rkFlag .lab').outerHTML + '<span class="cost">🪙<b>1</b></span>'], // Setup's Ring Button Colors sample
    _add: addFor, _R: () => R, _deal: deal, _pool: pool, _lens: LENS, _flagsAt: flagsAt, _cap: CAP // for checks only
  };
  if (UI.lobby) UI.lobby();
})();
