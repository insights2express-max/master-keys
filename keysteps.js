/* Master Keys — KeySteps (v16, Game Plan C01; JM CD-184: "1" = the Phase A plan's recommended answers).
   A word ladder: change ONE letter per step to climb from the start word to the goal word.
   🗝️ Clue Ladder (the default): every rung has a clue from our Lexicon. Tap the letter that changes, type the new one; the
      word is checked at once. Work up from the start or down from the goal. 3 points a rung (2 after one wrong word, then 1).
      A game is 3 ladders (Auto). Letters that make no word cost nothing.
   🪜 Open Ladder: no clues, any real word (ENABLE). Reach the goal in as few steps as you can. Par = the shortest ladder of
      everyday words. ↩ Undo and ⟲ Restart are free. A game is 1 ladder (Auto).
   ⌨️ Typing (v17b, JM CD-189 add. 3.1): type the whole next word, or pick the letter and type only the new one.
   Fading marks (v17b, add. 3.2): the mark stays at levels 1–3, shows for 1 s at 4–7 and for 0.25 s at 8–10.
   🔥 Burning ladder (v17b, add. 3.3; off at first, Clue Ladder): a fire climbs from the start; a rung it reaches unsolved burns.
   Solo (calm, no Bot; the default) or Duel. Clue Duel: the Bot climbs DOWN from the goal on the same ladder (+2 a rung), more
   points win. Open Duel: both sides build their own ladder; fewest steps win, a tie goes to the first to finish.
   Data: clues from lexicon.js (ACTIVE clue sets; no codes, no reverse clues, never a clue that gives the word away, and never
   one that also fits another Lexicon word the same rung could be). Everyday words = the Lexicon + keyrings.js 'every' (SCOWL
   10–35); real words = lockwords.js (4–5 letters) + keyrings.js 'three'; the block list applies everywhere.
   Storage: settings 'cd.ks.settings', stats 'cd.ks.stats', the unfinished game 'cd.ks.save', recent words 'cd.ks.recent'. */
'use strict';
(function () {
  const UI = window.CDUI, E = window.Engine, K = window.KR_DATA || {};
  if (!UI || !E || !document.getElementById('keysteps')) return;
  const { $, esc, store, openModal, closeModal } = UI;
  const NM = Object.assign({ suite: 'Master Keys', steps: 'KeySteps' }, window.MK_NAMES || {});
  const snd = n => { if (UI.sound) UI.sound.play(n); };
  const $$ = s => [...document.querySelectorAll(s)];
  const SEC = $('#keysteps'), bd = $('#ksBd'), boardEl = $('#ksBoard');
  const night = () => document.documentElement.dataset.screen === 'night';
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- settings and stats ----------
  const DEF = { mode: 'clue', play: 'solo', lv: 3, timer: 0, bs: 'b', ts: 'steel', len: 'auto', steps: 'auto', lads: 'auto', mark: 'auto', togo: 'auto', sHint: 'free', fire: 'off' };
  const ks = Object.assign({}, DEF, store.get('cd.ks.settings', {}));
  const saveKs = () => store.set('cd.ks.settings', ks);
  const blankSt = () => ({ games: 0, matches: 0, won: 0, drawn: 0, bestClue: 0, rungs: 0, openDone: 0, onPar: 0, clean: 0, sb: {} });
  const st = Object.assign(blankSt(), store.get('cd.ks.stats', {}));
  const saveSt = () => store.set('cd.ks.stats', st);
  const SAVE_KEY = 'cd.ks.save', RECENT_KEY = 'cd.ks.recent', RECENT_N = 90;
  const TIMERS = [[0, 'Untimed'], [60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min']];
  const timerName = t => (TIMERS.find(x => x[0] === +t) || TIMERS[0])[1];
  const MODES = { clue: ['🗝️', 'Clue Ladder'], open: ['🪜', 'Open Ladder'] };
  // the Challenge Level table (Phase A plan § 5; the play test tunes it)
  const LV_LEN = [[3], [3], [4], [4], [4], [4], [4], [4, 5], [4, 5], [4, 5]]; // Clue Ladder word lengths (Open Ladder: 4, and 5 at times from level 8)
  const LV_STEPS = [[4], [4], [4], [5], [5], [6], [6], [6, 7], [6, 7], [6, 7]];
  const LV_PAR = [4, 4, 4, 5, 5, 5, 5, 6, 6, 6];
  const FIVE = 0.35; // the share of 5-letter ladders at levels 8–10 (they reuse a small set of words)
  const LV_CAP = [1, 1, 2, 2, 2, 3, 3, 4, 4, 5]; // the hardest Lexicon word level on a Clue Ladder
  const LV_IND = [0, 0, 0, 0, 0, 0.3, 0.4, 0.75, 0.85, 0.95]; // the share of Indirect clues
  const LV_KIND = ['Literal clues', 'Literal clues', 'Literal clues', 'Literal clues', 'Literal clues', 'some Indirect clues', 'some Indirect clues', 'mostly Indirect clues', 'mostly Indirect clues', 'Indirect clues'];
  const BOT_CLUE = [35, 30, 26, 23, 20, 17, 15, 13, 11, 9]; // the Bot takes a rung about every … seconds
  const BOT_OPEN = [30, 27, 24, 22, 20, 18, 16, 14, 12, 10]; // the Bot makes a step about every … seconds
  const BOT_OVER = [3, 3, 3, 2, 2, 2, 1, 1, 1, 0]; // the most steps over par the Bot needs (Open)
  const MARK_TO = 3, TOGO_TO = 5; // Auto: the letter to change is marked up to level 3; "steps to go" shows up to level 5
  const fadeMs = lv => lv <= 3 ? 0 : lv <= 7 ? 1000 : 250; // Fading marks: how long the mark shows (0 = it stays)
  const FIRE = [27, 24, 21, 20, 19, 17, 16, 15, 13, 12], FIRE_BONUS = 3; // the burning ladder: seconds per rung (half as much again for the first one); Solo points for an unburned ladder
  const LV_NAMES = { 1: '1 · Apprentice', 10: '10 · Master' };
  const lvName = l => LV_NAMES[l] || String(l);
  const rival = lv => (UI.OPP && UI.OPP[(lv || 3) - 1]) || { n: 'The Bot', a: '🤖' };
  const botNm = () => rival(M.lv).n, botAv = () => rival(M.lv).a, botFirst = () => botNm().split(' ')[0];
  const HINT_CAP_DUEL = 3, WIN = 10, DRAW = 5, SOLO_BEST = 10, SPEED_PER_MIN = 10, BOT_PTS = 2, MAX_STEPS = 14;
  const PRICE = { spot: 1, c2: 1, rung: 2, step: 2 };
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const plural = (n, w) => `${UI.fmtN(n)} ${w}${n === 1 ? '' : 's'}`;
  const tries = n => `${n} ${n === 1 ? 'try' : 'tries'}`;
  const ladsOf = s => s.lads === 'auto' ? (s.mode === 'open' ? 1 : 3) : +s.lads;
  const range = a => a.length > 1 ? `${a[0]}–${a[a.length - 1]}` : String(a[0]);
  const lensOf = s => s.len !== 'auto' ? [+s.len] : s.mode === 'open' ? (s.lv >= 8 ? [4, 5] : [4]) : LV_LEN[s.lv - 1];
  const stepsOf = s => s.steps !== 'auto' ? [+s.steps] : s.mode === 'open' ? [LV_PAR[s.lv - 1]] : LV_STEPS[s.lv - 1];
  const fireOn = s => s.fire === 'on' && (s.kind || s.mode) === 'clue';
  const lastLine = () => `${fireOn(ks) ? '🔥 ' : ''}${MODES[ks.mode][1]} · ${ks.play === 'solo' ? 'Solo' : 'Duel'} · Challenge Level ${ks.lv} · ${timerName(ks.timer)} · ${plural(ladsOf(ks), 'ladder')}`;

  // ---------- small tools ----------
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffled = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  // every word of the set (or map) one letter away; remembered per set, as every ladder asks again
  const NB = new WeakMap();
  function nbrs(w, set) {
    let m = NB.get(set); if (!m) NB.set(set, m = new Map());
    let o = m.get(w); if (o) return o;
    o = []; for (let i = 0; i < w.length; i++) { const a = w.slice(0, i), z = w.slice(i + 1); for (const c of AZ) if (c !== w[i]) { const x = a + c + z; if (set.has(x)) o.push(x); } }
    m.set(w, o); return o;
  }
  const diffAt = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return i; return -1; };
  // steps from every reachable word to w (breadth first)
  const distTo = (w, set) => { const d = new Map([[w, 0]]), q = [w]; for (let i = 0; i < q.length; i++) for (const x of nbrs(q[i], set)) if (!d.has(x)) { d.set(x, d.get(q[i]) + 1); q.push(x); } return d; };
  // one shortest way from a to the word D was measured from (random among equals)
  const wayDown = (a, D, set) => { const p = [a]; while (D.get(p[p.length - 1]) > 0) { const u = p[p.length - 1]; p.push(pick(nbrs(u, set).filter(x => D.get(x) === D.get(u) - 1))); } return p; };

  // ---------- words: real words, everyday words, and the Lexicon words with usable clues ----------
  const BLOCK = new Set(String(K.block || '').split(' ').filter(Boolean));
  const REAL = {}, EVERY = {}, CLUED = {};
  const LENS = [3, 4, 5];
  function real(n) {
    if (REAL[n]) return REAL[n];
    const s = n === 3 ? String(K.three || '') : String((window.VAULT_GUESS || {})[n] || ''), o = new Set();
    for (let i = 0; i + n <= s.length; i += n) { const w = s.slice(i, i + n); if (!BLOCK.has(w)) o.add(w); }
    return (REAL[n] = o);
  }
  function every(n) {
    if (EVERY[n]) return EVERY[n];
    const R0 = real(n), o = new Set(), ev = K.every || {};
    for (const e of E.lexicon()) if (e.w.length === n && R0.has(e.w)) o.add(e.w);
    for (const t in ev) for (const w of String(ev[t]).split(' ')) if (w.length === n && R0.has(w)) o.add(w);
    return (EVERY[n] = o);
  }
  // the clue filters are KeyMates': no clue set for a code, nothing that gives the word away
  const CODE_SET = /\bairport\b|\bcurrency\b|\babbr\b|abbreviation|acronym\b/i;
  const splitC = t => String(t || '').split(';').map(s => s.trim()).filter(Boolean);
  const norm = c => String(c).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/_+/g, '___').trim();
  const toks = U => U.split(/[^A-Z]+/).filter(Boolean);
  function gives(U, w) {
    for (const x of toks(U)) {
      if (x === w) return true;
      if (x.length >= 4 && w.length >= 4 && x.slice(0, 4) === w.slice(0, 4)) return true;
      if (x.length >= 3 && (w.startsWith(x) || x.startsWith(w))) return true;
    }
    return false;
  }
  const CLUE_MAX = 24;
  function clueOk(n, w) {
    if (!n || n.length > CLUE_MAX || !/^[A-Za-z0-9 '"&.,!?:%$+()/_-]+$/.test(n) || !/[A-Za-z]{2}/.test(n)) return false;
    const U = n.toUpperCase();
    return !toks(U).some(x => BLOCK.has(x)) && !gives(U, w);
  }
  // w → { w, l, L (Literal clues), I (Indirect clues), all (every clue in capitals, for "does it also fit?") }
  function clued(n) {
    if (CLUED[n]) return CLUED[n];
    const o = new Map(), R0 = real(n);
    for (const e of E.lexicon()) {
      if (e.w.length !== n || !R0.has(e.w) || o.has(e.w)) continue;
      const L = [], I = [], all = new Set();
      for (const s of [e].concat(e.alts || [])) {
        const code = CODE_SET.test(s.e) || (n === 3 && /\bcode$/i.test(s.e));
        for (const [t, to] of [[s.e, L], [s.h, I]]) for (const c0 of splitC(t)) {
          const c = norm(c0); all.add(c.toUpperCase());
          if (!code && !L.includes(c) && !I.includes(c) && clueOk(c, e.w)) to.push(c);
        }
      }
      if (L.length + I.length >= 2) o.set(e.w, { w: e.w, l: e.l, L, I, all }); // two clues at least, so 💬 Clue 2 always has one to show
      else o.set(e.w, { w: e.w, l: 9, L: [], I: [], all }); // never on a ladder, but still checked for "does this clue fit it too?"
    }
    return (CLUED[n] = o);
  }

  // ---------- making a ladder ----------
  const recentSet = () => new Set(store.get(RECENT_KEY, []) || []);
  function remember(ws) { store.set(RECENT_KEY, (store.get(RECENT_KEY, []) || []).concat(ws).slice(-RECENT_N)); }
  // linked pairs: the goal is itself a clue for the start, or the other way around (BOAT / SHIP, HOPE / WISH)
  const LINKS = {};
  function links(n) {
    if (LINKS[n]) return LINKS[n];
    const C = clued(n), o = [], seen = new Set();
    for (const e of C.values()) if (e.l <= 5) for (const c of e.L.concat(e.I)) {
      const x = c.toUpperCase(), k = [e.w, x].sort().join();
      if (x.length === n && C.has(x) && C.get(x).l <= 5 && !seen.has(k)) { seen.add(k); o.push([e.w, x]); }
    }
    return (LINKS[n] = o);
  }
  const linked = (a, b) => links(a.length).some(p => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a));
  // the clued words up to a word level
  const UPTO = {};
  const upTo = (n, cap) => UPTO[n + '/' + cap] || (UPTO[n + '/' + cap] = new Map([...clued(n)].filter(([, e]) => e.l <= cap)));
  // two clues for one rung: the main one by Challenge Level, then another. A clue is dropped when it also fits another Lexicon
  // word the rung could be (a neighbor of the word below or above), when it names another word of the ladder, or when it is taken
  function clueFor(W, r, lv, used) {
    const C = clued(W[r].length), e = C.get(W[r]);
    const rival2 = new Set([...nbrs(W[r - 1], C), ...nbrs(W[r + 1], C)]); rival2.delete(W[r]);
    const ok = c => {
      const U = c.toUpperCase(); if (used.has(U)) return false;
      for (const x of rival2) if (C.get(x).all.has(U)) return false;
      const T = toks(U); return !W.some(w => T.includes(w));
    };
    const L = shuffled(e.L.filter(ok)), I = shuffled(e.I.filter(ok));
    let main = null, ind = false;
    if (I.length && Math.random() < LV_IND[lv - 1]) { main = I.shift(); ind = true; }
    else if (L.length) main = L.shift();
    else return null; // a Literal rung with no Literal clue left
    const two = L.length ? L[0] : I.length ? I[0] : null;
    if (!two) return null;
    used.add(main.toUpperCase()); used.add(two.toUpperCase());
    return [main, two, ind];
  }
  function cluesFor(W, lv) {
    const used = new Set(), out = [null];
    for (let r = 1; r < W.length - 1; r++) { const c = clueFor(W, r, lv, used); if (!c) return null; out.push(c); }
    out.push(null); return out;
  }
  // a Clue Ladder: a random start, a goal exactly `steps` away along clued words, the least-used of several tries
  function buildClue(lv, n, steps) {
    const C = clued(n), rec = recentSet();
    for (let cap = LV_CAP[lv - 1]; cap <= 5; cap++) {
      const S = upTo(n, cap), names = [...S.keys()];
      if (names.length < 12) continue;
      const best = { W: null, C: null, sc: 1e9 };
      const consider = (a, b, D) => { // D = steps from every word to b
        const W = wayDown(a, D, S), cl = cluesFor(W, lv); if (!cl) return false;
        const sc = W.filter(w => rec.has(w)).length + (rec.has(a) ? 2 : 0) + (rec.has(b) ? 2 : 0) + Math.random() * 0.5;
        if (sc < best.sc) { best.W = W; best.C = cl; best.sc = sc; }
        return true;
      };
      if (Math.random() < (n === 3 ? 0.12 : 0.35)) { // sometimes a linked pair (few of them have 3 letters), when one fits the level and the length
        for (const p of shuffled(links(n).filter(q => S.has(q[0]) && S.has(q[1]) && !rec.has(q[0]) && !rec.has(q[1]))).slice(0, 14)) {
          const [a, b] = Math.random() < 0.5 ? p : [p[1], p[0]], D = distTo(b, S);
          if (D.get(a) === steps) for (let t = 0; t < 4; t++) if (consider(a, b, D)) return { W: best.W, C: best.C };
        }
      }
      for (let t = 0, good = 0; t < 40 && good < 6; t++) {
        const b = pick(names), D = distTo(b, S), far = names.filter(x => D.get(x) === steps);
        if (far.length) { for (let u = 0; u < 3; u++) if (consider(pick(far), b, D)) { good++; break; } }
      }
      if (best.W) return { W: best.W, C: best.C };
    }
    return null;
  }
  // an Open Ladder: Lexicon words at both ends, everyday words between, the shortest way exactly `par` steps
  function buildOpen(lv, n, par) {
    const V = every(n), C = clued(n), rec = recentSet(), cap = Math.min(3, Math.max(2, LV_CAP[lv - 1]));
    const names = [...C.values()].filter(e => e.l <= cap).map(e => e.w);
    if (Math.random() < 0.4) for (const p of shuffled(links(n).filter(q => q.every(w => C.get(w).l <= cap && !rec.has(w)))).slice(0, 12)) {
      const [a, b] = Math.random() < 0.5 ? p : [p[1], p[0]]; if (distTo(b, V).get(a) === par) return { s: a, g: b, par };
    }
    let best = null, sc0 = 9;
    for (let t = 0; t < 14; t++) {
      const b = pick(names), D = distTo(b, V), far = names.filter(x => D.get(x) === par); if (!far.length) continue;
      const a = pick(far), sc = (rec.has(a) ? 1 : 0) + (rec.has(b) ? 1 : 0) + Math.random() * 0.5;
      if (sc < sc0) { sc0 = sc; best = { s: a, g: b, par }; if (sc < 1) break; }
    }
    return best;
  }
  // the Bot's own ladder (Open Duel): a real one of exactly k steps, everyday words only, no word twice
  function wayOf(s, k, D, V) {
    let left = 4000; const p = [s];
    const go = () => {
      const u = p[p.length - 1], rem = k - (p.length - 1);
      if (!rem) return D.get(u) === 0;
      if (D.get(u) === 0 || --left < 0) return false;
      for (const x of shuffled(nbrs(u, V))) if (D.get(x) <= rem - 1 && !p.includes(x)) { p.push(x); if (go()) return true; p.pop(); }
      return false;
    };
    return go() ? p : null;
  }
  const lenPick = a => a.length > 1 ? (Math.random() < FIVE ? 5 : 4) : a[0];

  // ---------- the game (M) and the ladder being climbed (R) ----------
  let M = null, R = null, DM = null; // DM: the steps-to-goal map of the Open Ladder (worked out again after a reload)
  (function load() {
    const s = store.get(SAVE_KEY, null);
    if (s && s.M && s.R && (Array.isArray(s.R.W) || Array.isArray(s.R.path))) { M = s.M; R = s.R; R.paused = false; }
  })();
  const unfinished = () => !!(M && !M.done);
  function save() { if (!M || M.done) { store.set(SAVE_KEY, null); return; } store.set(SAVE_KEY, { M, R }); }
  const D = () => { if (!DM || DM.g !== R.g) { DM = distTo(R.g, every(R.g.length)); DM.g = R.g; } return DM; };
  // Clue Ladder: W[0] = the start (bottom) … W[n-1] = the goal (top)
  const nR = () => R.W.length, left = () => R.by.filter(x => !x).length, rungs = () => nR() - 2;
  const lo = () => { let i = 0; while (R.by[i + 1]) i++; return i + 1; };       // the lowest empty rung
  const hi = () => { let i = nR() - 1; while (R.by[i - 1]) i--; return i - 1; }; // the highest empty rung
  const byMe = () => R.by.filter(x => x === 'me' || x === 'hint').length;
  const baseOf = i => R.dir === 'up' ? R.W[i - 1] : R.W[i + 1];
  const topW = () => R.path[R.path.length - 1];
  const baseWord = () => R.kind === 'clue' ? baseOf(R.act) : topW();
  const stepsN = () => R.path.length - 1;
  const markOn = () => M.mark === 'on' || (M.mark === 'auto' && M.lv <= MARK_TO) || (M.mark === 'fade' && !fadeMs(M.lv));
  const burned = () => R.kind === 'clue' ? R.by.filter(x => x === 'burn').length : 0;
  const togoOn = () => M.togo === 'on' || (M.togo === 'auto' && M.lv <= TOGO_TO);
  // the rung to climb next; its letter is marked when the level, the setting or a 🔦 Spot says so
  function aim() {
    if (!left()) { R.act = -1; R.sel = R.mark = -1; return; }
    R.act = R.dir === 'up' ? lo() : hi();
    R.mark = markOn() || R.spot[R.act] ? diffAt(baseOf(R.act), R.W[R.act]) : -1; R.sel = R.mark;
  }
  // Open Ladder: steps still needed from w, along everyday words (99 = no everyday way up)
  function toGo(w) { const d = D(); if (d.has(w)) return d.get(w); const m = nbrs(w, every(w.length)).map(x => d.has(x) ? d.get(x) + 1 : 99); return m.length ? Math.min(...m) : 99; }
  function nextStep(w) { const d = D(); return nbrs(w, every(w.length)).filter(x => d.has(x) && !R.path.includes(x)).sort((a, b) => d.get(a) - d.get(b))[0]; }

  const progTxt = () => R.kind === 'clue' ? `${rungs() - left()} of ${plural(rungs(), 'rung')}` : `${R.s} → ${R.g} · ${plural(stepsN(), 'step')}`;
  const ladTxt = () => M.rounds > 1 ? ` · ladder ${M.no} of ${M.rounds}` : '';
  const unfText = () => M.mode === 'solo' ? `Unfinished ${MODES[M.kind][1]}${ladTxt()} · ${progTxt()}`
    : M.kind === 'clue' ? `Unfinished Duel${ladTxt()} · You ${UI.fmtN(M.me + (R.over ? 0 : R.me))} – ${botFirst()} ${UI.fmtN(M.bot + (R.over ? 0 : R.bot))}`
      : `Unfinished Duel${ladTxt()} · ${progTxt()}`;
  function newMatch() {
    M = { kind: ks.mode, mode: ks.play, lv: ks.lv, timer: +ks.timer, len: ks.len, steps: ks.steps, lens: lensOf(ks), stepsR: stepsOf(ks), mark: ks.mark, togo: ks.togo, sHint: ks.sHint, fire: ks.fire,
      rounds: ladsOf(ks), no: 0, me: 0, bot: 0, hints: 0, time: 0, list2: [], done: false, histT: 0, coins: 0 };
  }
  const blankRound = () => ({ el: 0, over: false, paused: false, started: false, hints: 0, hintCoins: 0, me: 0, bot: 0, botNext: 0, botFrom: 0, sel: -1, mark: -1 });
  function newRound() {
    M.no++; DM = null;
    const n = lenPick(M.lens), k = pick(M.stepsR);
    if (M.kind === 'clue') {
      const src = buildClue(M.lv, n, k) || buildClue(M.lv, 4, k) || buildClue(3, 4, 4), m = src.W.length;
      R = Object.assign(blankRound(), { kind: 'clue', W: src.W, C: src.C, by: src.W.map((_, i) => i === 0 || i === m - 1 ? 'end' : null), pts: Array(m).fill(0), bad: src.W.map(() => []), c2: Array(m).fill(false), spot: Array(m).fill(false), dir: 'up', act: 1, link: linked(src.W[0], src.W[m - 1]) });
      if (fireOn(M)) { R.fire = 0; R.fireFrom = 0; R.fireAt = FIRE[M.lv - 1] * 1.5; }
      aim(); remember(R.W);
    } else {
      const src = buildOpen(M.lv, n, k) || buildOpen(M.lv, 4, k) || buildOpen(3, 4, 4);
      R = Object.assign(blankRound(), { kind: 'open', s: src.s, g: src.g, par: src.par, path: [src.s], back: null, link: linked(src.s, src.g) });
      const V = every(R.g.length); R.parP = wayDown(R.s, D(), V);
      if (M.mode === 'duel') {
        let over = Math.floor(Math.random() * (BOT_OVER[M.lv - 1] + 1)), way = null;
        while (over > 0 && !(way = wayOf(R.s, R.par + over, D(), V))) over--;
        R.botP = way || wayDown(R.s, D(), V); R.botGoal = R.botP.length - 1; R.botN = 0; R.botEnd = 0;
      }
      remember([R.s, R.g]);
    }
    if (M.mode === 'duel') botSchedule();
  }
  // a step that waits a moment (the results) belongs to this ladder only
  function later(fn, ms) { const r = R; setTimeout(() => { if (R === r) fn(); }, ms); }

  // ---------- typing a letter: the whole move ----------
  const canPlay = () => !!(R && !R.over && !R.paused);
  function pickAt(i, quiet) { if (!canPlay()) return; clearBuf(); eat = null; R.sel = i; render(); if (!quiet) msg(''); }
  // v17b (JM CD-189 add. 3.1): the whole word can be typed. BUF holds the letters typed so far; with a letter picked, one letter is
  // still enough. With an automatic mark, a word's own first letter starts the whole word (alone, it counts as the marked letter
  // after a moment), and when the marked letter comes first, the rest of the word typed after it is let go (EAT)
  let buf = '', bufFor = '', bufT = 0, eat = null;
  const EAT_MS = 900, ALONE_MS = 900;
  const spotKey = () => R.kind === 'clue' ? `${M.no}/${R.act}/${R.dir}` : `${M.no}/${R.path.length}`;
  function clearBuf() { clearTimeout(bufT); buf = ''; }
  const typing = () => { if (buf && bufFor !== spotKey()) clearBuf(); return buf; }; // a new rung (or the Bot's move) starts afresh
  const tryW = w => { if (R.kind === 'clue') tryClue(w); else tryOpen(w); };
  function oneLetter(c) {
    const b = baseWord();
    if (b[R.sel] === c) { nudge(`It is already ${c}: pick a new letter`, 1500, 'dup'); return; }
    const w = b.slice(0, R.sel) + c + b.slice(R.sel + 1);
    if (R.sel === 0 && R.sel === R.mark) eat = { w, i: 1, t: Date.now() };
    tryW(w);
  }
  function typeL(c) {
    if (!canPlay()) return;
    if (eat) { const on = Date.now() - eat.t < EAT_MS && eat.w[eat.i] === c; if (on) { eat.t = Date.now(); if (++eat.i >= eat.w.length) eat = null; return; } eat = null; }
    const b = baseWord(), auto = R.sel >= 0 && R.sel === R.mark;
    if (!typing()) {
      if (R.sel >= 0 && !(auto && R.sel > 0 && c === b[0])) { oneLetter(c); return; }
      bufFor = spotKey();
    }
    clearTimeout(bufT); buf += c;
    if (buf.length < b.length) {
      render(); if (R.sel < 0) msg('');
      if (auto && buf.length === 1) bufT = setTimeout(() => { if (canPlay() && typing() === c && R.sel >= 0) { clearBuf(); oneLetter(c); } }, ALONE_MS);
      return;
    }
    const w = buf, n = [...w].filter((x, i) => x !== b[i]).length; clearBuf();
    if (n === 1) { tryW(w); if (R && !R.over) render(); return; }
    render(); shakeRow();
    nudge(n ? `${w} changes ${n} letters of ${b}: only one may change (no penalty)` : `${w} is the same word: change one letter`, 2400, 'dup');
  }
  function backspace() {
    if (!canPlay()) return;
    if (typing()) { clearTimeout(bufT); buf = buf.slice(0, -1); render(); msg(''); return; }
    if (R.kind === 'open') undo();
  }
  // Fading marks: the letter lights up once per rung and direction, a moment after the rung shows, for 1 s or 0.25 s
  let flashI = -1, flashFor = '', flashSince = 0;
  function fadeTick() {
    if (!R || !M || R.kind !== 'clue' || M.mark !== 'fade' || markOn() || !left() || R.over || R.paused || modalOpen() || document.hidden || R.spot[R.act]) { flashFor = ''; return; }
    const k = spotKey(); if ((R.lit || (R.lit = [])).includes(k)) return;
    if (flashFor !== k) { flashFor = k; flashSince = Date.now(); return; }
    if (Date.now() - flashSince < 400) return;
    R.lit.push(k); flashFor = ''; flashI = diffAt(baseOf(R.act), R.W[R.act]);
    const el = () => bd.querySelector('.ks-r.ks-on .ks-l.fade'), t = bd.querySelectorAll('.ks-r.ks-on .ks-l')[flashI]; if (t) t.classList.add('fade');
    setTimeout(() => { flashI = -1; const x = el(); if (x) x.classList.remove('fade'); }, fadeMs(M.lv));
  }
  // the burning ladder: the fire reaches the next rung; solved rungs hold, an empty one burns (its word shows, no points)
  function fireStep() {
    const r = R.fire + 1, T = FIRE[M.lv - 1]; R.fire = r; R.fireFrom = R.fireAt; R.fireAt = r < rungs() ? R.fireAt + T : 0;
    if (R.by[r]) { render(); return; }
    const a = R.act, d = baseWord(), s = R.sel; R.by[r] = 'burn'; R.pts[r] = 0; snd('bounce');
    if (left()) { aim(); if (R.act === a && baseWord() === d) R.sel = s; } else aim();
    render(r); msg(`🔥 ${R.W[r]} burned`, 'bad', 2400); save();
    if (!left()) endRound('done');
  }
  function paintFire() {
    const i = bd.querySelector('.ks-fire i'); if (!i || !R.fireAt) return;
    const s = R.el / 1000, f = Math.max(0, Math.min(1, (s - R.fireFrom) / (R.fireAt - R.fireFrom)));
    i.style.width = (f * 100).toFixed(1) + '%'; i.parentNode.classList.toggle('near', R.fireAt - s <= 5);
  }
  function tryClue(w) {
    const r = R.act;
    if (w === R.W[r]) {
      const p = [3, 2, 1][Math.min(R.bad[r].length, 2)]; R.by[r] = 'me'; R.pts[r] = p; R.me += p; snd('word'); plus('#ksMePlus', '+' + p);
      aim(); render(r); msg(`✔ ${w} · +${p}`, 'good', 1600); save();
      if (!left()) endRound('done'); return;
    }
    shakeRow();
    if (!real(w.length).has(w)) { nudge(`${w} isn't in our word list (no penalty)`, 2000, 'dup'); return; } // a slip of the thumb costs nothing
    if (R.bad[r].includes(w)) { nudge(`${w} doesn't fit: you tried it already (no penalty)`, 2200, 'dup'); return; }
    R.bad[r].push(w); nudge(`${w} is a word, but it doesn't fit the clue`, 2400); save();
  }
  function tryOpen(w, hint) {
    if (!real(w.length).has(w)) { shakeRow(); nudge(`${w} isn't in our word list`, 2000, 'dup'); return; }
    if (R.path.includes(w)) { shakeRow(); nudge(`${w} is already on your ladder`, 1800, 'dup'); return; }
    if (stepsN() >= MAX_STEPS) { nudge(`${MAX_STEPS} steps is the limit: ↩ Undo a few`, 2200); return; }
    R.path.push(w); R.sel = R.mark = -1; R.back = null; snd('word'); const n = stepsN();
    render(n);
    if (w === R.g) { msg(`✔ ${w}! You reached the goal in ${plural(n, 'step')}`, 'good'); save(); endRound('done'); return; }
    const t = toGo(w);
    msg(t > 90 ? `${w} · no everyday way up from here: ↩ Undo` : hint ? `🔑 ${w} placed` : `${w} · step ${n}`, t > 90 ? 'dup' : hint ? 'clue' : 'good', t > 90 ? 2600 : 1500); save();
  }
  function undo() {
    if (!canPlay() || R.kind !== 'open') return;
    if (stepsN() < 1) {
      if (R.back) { R.path = R.back; R.back = null; R.sel = R.mark = -1; snd('key'); render(); msg('↩ Your ladder is back', 'info', 1600); save(); return; }
      nudge('Nothing to undo', 1200, 'dup'); return;
    }
    const w = R.path.pop(); R.sel = R.mark = -1; snd('key'); render(); msg(`↩ ${w} removed`, 'info', 1400); save();
  }
  function restart() {
    if (!canPlay() || R.kind !== 'open' || stepsN() < 1) return;
    R.back = R.path; R.path = [R.s]; R.sel = R.mark = -1; snd('key'); render(); msg('⟲ Back to the start (↩ Undo brings your ladder back)', 'info', 2600); save();
  }
  function flip(dir) { // Clue Ladder: work from the bottom ('up') or from the goal ('down')
    if (!canPlay() || R.kind !== 'clue' || !left()) return; eat = null;
    R.dir = dir; aim(); render(); msg(dir === 'up' ? 'Climbing up from the start' : 'Climbing down from the goal', 'info', 1600); save();
  }

  // ---------- the Bot (Duel) ----------
  const botPace = () => R.kind === 'clue' ? BOT_CLUE[M.lv - 1] : BOT_OPEN[M.lv - 1];
  function botSchedule() { const s = R.el / 1000; R.botFrom = s; R.botNext = s + botPace() * (0.75 + Math.random() * 0.5); }
  function botMove() {
    if (R.kind === 'clue') { // climbs down from the goal, on the same ladder
      if (!left()) return;
      const r = hi(), a = R.act, s = R.sel, b = baseWord(); R.by[r] = 'bot'; R.pts[r] = BOT_PTS; R.bot += BOT_PTS;
      snd('oppword'); plus('#ksBotPlus', '+' + BOT_PTS);
      if (left()) { aim(); if (R.act === a && baseWord() === b) R.sel = s; } else aim(); // the picked letter stays picked
      render(r); msg(`${botAv()} ${esc(botFirst())} took ${R.W[r]} · +${BOT_PTS}`, 'botm', 2200); save();
      if (!left()) endRound('done');
      return;
    }
    if (R.botEnd) return;
    R.botN++; // its own hidden ladder: only the number of steps shows
    if (R.botN >= R.botGoal) { R.botEnd = Math.max(1, Math.floor(R.el / 1000)); snd('oppword'); msg(`${botAv()} ${esc(botFirst())} reached the goal in ${plural(R.botGoal, 'step')}. Finish in fewer to win!`, 'botm', 4200); }
    paintScores(); save();
  }

  // ---------- screens ----------
  const screenOn = () => !SEC.hidden;
  const playOn = () => screenOn() && !$('#ksPlay').hidden;
  const modalOpen = () => { const m = $('#modal'); return m && !m.hidden; };
  const wide = () => UI.low() || (innerWidth >= 700 && innerWidth > innerHeight);
  function setHead(sub) { $('#ksSub').textContent = sub; document.title = `${NM.steps} · ${NM.suite} ${UI.APP_VER}`; }
  function part(id) { for (const p of ['ksSetup', 'ksPlay', 'ksRes']) $('#' + p).hidden = p !== id; }
  function showSetup() { UI.showScreen('keysteps'); part('ksSetup'); setHead('Setup'); paintSetup(); $('#ksSetup').scrollTop = 0; }
  function showPlay() {
    if (!R) return;
    if (R.over) { showRes(); return; }
    UI.showScreen('keysteps'); part('ksPlay');
    setHead(`${R.kind === 'clue' ? 'Clue' : 'Open'} · ${M.mode === 'solo' ? 'Solo' : 'Duel'}${M.rounds > 1 ? ` · ${M.no} of ${M.rounds}` : ''}`);
    buildBtns(); paintGame(); render(); tick(0);
    fit(); requestAnimationFrame(fit);
    R.started = true; msg('');
  }
  function goLobby() { save(); document.title = `${NM.suite} · ${UI.APP_VER}`; UI.goHome(); }
  function start() {
    openModal('<div class="loading">Building the ladder…</div>', '', { close: false });
    setTimeout(() => { closeModal(); newMatch(); newRound(); save(); UI.lobby(); showPlay(); }, 30);
  }
  function newGame() {
    if (!unfinished()) { start(); return; }
    openModal(`<h2>Start a new ${NM.steps} game?</h2><p>Your unfinished ${M.mode === 'solo' ? 'game' : 'Duel'} will end${M.mode === 'duel' ? ' and count as a Duel lost' : ''}.</p>
      <div class="row"><button class="btn" data-a="no">Cancel</button><button class="btn primary" data-a="yes">Start new</button></div>`);
    $('#sheet').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; closeModal(); if (b.dataset.a === 'yes') { abandon(); start(); } };
  }
  function abandon() {
    if (!unfinished()) return;
    if (M.mode === 'duel') st.matches++;
    st.games++;
    M.done = true; saveSt(); store.set(SAVE_KEY, null);
  }

  // ---------- Setup ----------
  $('#ksLv').innerHTML = Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}">${lvName(i + 1)}</option>`).join('');
  $('#ksTm').innerHTML = TIMERS.map(([v, l]) => `<option value="${v}">${l}${v === 0 ? ' (default)' : ' per ladder'}</option>`).join('');
  if (UI.btnOpts) $('#ksBs').innerHTML = UI.btnOpts();
  $('#ksTs').innerHTML = UI.tileOpts('', 'steel');
  function paintLooks() { if (UI.setLook) UI.setLook(SEC, ks.bs); UI.setTiles(SEC, ks.ts); }
  const bestKey = s => s.len === 'auto' && s.steps === 'auto' ? `${s.kind || s.mode}${fireOn(s) ? 'F' : ''}${s.lv}x${s.rounds || ladsOf(s)}` : ''; // Solo bests: the level's own ladders only
  const bestTxt = b => !b ? '–' : b.over === undefined ? plural(b.pts, 'pt') : overTxt(b.over);
  const overTxt = d => d < 0 ? `${-d} under par` : d === 0 ? 'on par' : `${d} over par`;
  function paintSetup() {
    const seg = (id, v) => { for (const b of document.querySelectorAll(`#${id} button`)) { const on = b.dataset.v === String(v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
    seg('ksMode', ks.mode); seg('ksPlayS', ks.play);
    const duel = ks.play === 'duel', clue = ks.mode === 'clue', auto = f => f(Object.assign({}, ks, { len: 'auto', steps: 'auto', lads: 'auto' }));
    $('#ksTm').value = String(ks.timer); $('#ksLv').value = String(ks.lv); $('#ksBs').value = ks.bs; $('#ksTs').value = ks.ts;
    $('#ksLen').innerHTML = `<option value="auto">Auto: ${range(auto(lensOf))} letters</option>` + [3, 4, 5].map(v => `<option value="${v}">${v} letters</option>`).join('');
    $('#ksStp').innerHTML = `<option value="auto">Auto: ${range(auto(stepsOf))} steps</option>` + [4, 5, 6, 7].map(v => `<option value="${v}">${v} steps</option>`).join('');
    $('#ksLad').innerHTML = `<option value="auto">Auto: ${plural(auto(ladsOf), 'ladder')}</option>` + [1, 3, 5].map(v => `<option value="${v}">${plural(v, 'ladder')}</option>`).join('');
    const fm = fadeMs(ks.lv);
    $('#ksMk').innerHTML = `<option value="auto">Auto: ${ks.lv <= MARK_TO ? 'on' : 'off'}</option><option value="on">On</option><option value="fade">Fading marks: ${fm ? (fm === 1000 ? '1 sec' : '0.25 sec') : 'stay on'} at level ${ks.lv}</option><option value="off">Off</option>`;
    $('#ksFr').innerHTML = `<option value="off">Off (default)</option><option value="on">On: a rung every ${FIRE[ks.lv - 1]} sec</option>`; $('#ksFr').value = ks.fire; $('#ksFrF').hidden = !clue;
    $('#ksTg').innerHTML = `<option value="auto">Auto: ${ks.lv <= TOGO_TO ? 'on' : 'off'}</option><option value="on">On</option><option value="off">Off</option>`;
    $('#ksLen').value = String(ks.len); $('#ksStp').value = String(ks.steps); $('#ksLad').value = String(ks.lads); $('#ksMk').value = ks.mark; $('#ksTg').value = ks.togo; $('#ksSh').value = ks.sHint;
    $('#ksMkF').hidden = !clue; $('#ksTgF').hidden = clue; $('#ksShF').hidden = duel;
    $('#ksStpL').textContent = clue ? 'Steps per ladder' : 'Par (steps)';
    const o = rival(ks.lv), size = `${range(lensOf(ks))} letters · ${clue ? '' : 'par '}${range(stepsOf(ks))}${clue ? ' steps' : ''}`;
    const what = `${size}${clue ? ` · ${LV_KIND[ks.lv - 1]}` : ''} · ${plural(ladsOf(ks), 'ladder')}${fireOn(ks) ? ` · 🔥 the fire climbs a rung every ${FIRE[ks.lv - 1]} sec` : ''}`;
    const pace = clue ? `climbs down from the goal, a rung about every ${BOT_CLUE[ks.lv - 1]} sec (+${BOT_PTS} each)` : `makes a step about every ${BOT_OPEN[ks.lv - 1]} sec and ${BOT_OVER[ks.lv - 1] ? `needs up to ${BOT_OVER[ks.lv - 1]} over par` : 'always makes par'}`;
    $('#ksDesc').innerHTML = duel
      ? `<span class="km-rv">${o.a}</span> Challenge Level ${ks.lv}: <b>${esc(o.n)}</b> ${pace}. ${what}.`
      : `<span class="km-rv">🧩</span> Solo: no Bot, at your own pace. ${what}. Hints ${ks.sHint === 'free' ? 'are free' : `cost coins (a new best pays 🪙${SOLO_BEST})`}.`;
    $('#ksOptsSum').textContent = `${size} · ${plural(ladsOf(ks), 'ladder')}` + (clue && ks.mark === 'fade' ? ' · Fading marks' : '') + (duel ? '' : ' · Hints: ' + (ks.sHint === 'free' ? 'Free' : 'Paid'));
    const unf = unfinished();
    $('#ksSetUnf').hidden = !unf; if (unf) $('#ksSetUnfTxt').textContent = unfText();
    $('#ksStart').textContent = unf ? '🆕 New Game' : `▶ Start ${NM.steps}`;
    $('#ksStart').classList.toggle('primary', !unf);
    const pct = st.matches ? Math.round(100 * st.won / st.matches) + '%' : '–', bk = bestKey(ks);
    $('#ksStats').innerHTML = st.games
      ? [[UI.fmtN(st.games), 'Games'], [pct, 'Duels won'], [st.bestClue ? UI.fmtN(st.bestClue) : '–', 'Best Clue score'], [UI.fmtN(st.onPar), 'Ladders on par'], [bk ? bestTxt(st.sb[bk]) : '–', `Solo best, ${clue ? 'Clue' : 'Open'} ${ks.lv}`]].map(([v, l]) => `<div class="vt-st"><b>${v}</b><span>${l}</span></div>`).join('')
      : '<p class="vt-none">No games played yet. Pick your settings and start.</p>';
    paintLooks();
  }
  const segPick = (id, f) => $(id).addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; f(b.dataset.v); saveKs(); paintSetup(); UI.lobby(); });
  segPick('#ksMode', v => { ks.mode = v; });
  segPick('#ksPlayS', v => { ks.play = v; });
  const onCh = (id, f) => $(id).addEventListener('change', e => { f(e.target.value); saveKs(); paintSetup(); UI.lobby(); });
  const numOr = v => v === 'auto' ? v : +v;
  onCh('#ksTm', v => { ks.timer = +v; });
  onCh('#ksLv', v => { ks.lv = +v; });
  onCh('#ksBs', v => { ks.bs = v; });
  onCh('#ksTs', v => { ks.ts = v; });
  onCh('#ksLen', v => { ks.len = numOr(v); });
  onCh('#ksStp', v => { ks.steps = numOr(v); });
  onCh('#ksLad', v => { ks.lads = numOr(v); });
  onCh('#ksMk', v => { ks.mark = v; });
  onCh('#ksTg', v => { ks.togo = v; });
  onCh('#ksFr', v => { ks.fire = v; });
  onCh('#ksSh', v => { ks.sHint = v; });
  $('#ksStart').addEventListener('click', newGame);
  $('#ksSetResume').addEventListener('click', () => { if (unfinished()) showPlay(); });
  paintLooks();

  // ---------- drawing the ladder ----------
  const clueT = t => esc(t).replace(/_+/g, '<span class="bl">___</span>');
  function tiles(w, o) {
    const tag = o.act ? 'button' : 'span', b = o.act && !R.over ? typing() : '';
    return [...w].map((c0, i) => [i < b.length ? b[i] : c0, i, i < b.length]).map(([c, i, ty]) => `<${tag}${o.act ? ` type="button" tabindex="-1" aria-label="Letter ${i + 1}, ${c}"` : ''} class="ks-l${o.ch === i ? ' ch' : ''}${b ? (ty ? (c === w[i] ? ' ty' : ' ty new') : i === b.length ? ' car' : ' dim') : ''}${o.act && flashI === i ? ' fade' : ''}${o.act && R.sel === i && !b ? ' sel' : ''}${o.act && R.mark === i ? ' mark' : ''}${o.hit && w[i] === R.g[i] ? ' hit' : ''}" data-i="${i}" style="${UI.tileSt(ks.ts, c)}">${c === ' ' ? '&nbsp;' : c}</${tag}>`).join('');
  }
  function render(pop) {
    const row = (cls, w, o, c) => `<div class="ks-r ${cls}${o.r === pop && pop !== undefined ? ' pop' : ''}" data-r="${o.r}"><div class="ks-t">${tiles(w, o)}</div><div class="ks-c">${c}</div></div>`;
    let h = '';
    if (R.kind === 'clue') {
      for (let r = nR() - 1; r >= 0; r--) {
        const w = R.W[r], b = R.by[r];
        const heat = R.fire !== undefined ? (r <= R.fire ? ' hot' : r === R.fire + 1 && R.fireAt ? ' heat' : '') : '', fl = heat === ' heat' && !R.over ? '<span class="ks-fire" aria-hidden="true"><i></i><b>🔥</b></span>' : '';
        if (b === 'end') { h += row('end' + (R.fire !== undefined && !r ? ' hot' : ''), w, { r }, `<span class="t">${r ? 'Goal' : 'Start'}</span>`); continue; }
        const t = `<span class="t">${clueT(R.C[r][0])}${R.c2[r] ? `<small>or: ${clueT(R.C[r][1])}</small>` : ''}</span>`;
        if (b) h += row(b + heat, w, { r, ch: diffAt(R.W[r - 1], w) }, `${t}<span class="pts">${b === 'burn' ? '<span class="e">🔥</span> burned' : `${b === 'bot' ? `<span class="e">${botAv()}</span> ` : b === 'hint' ? '🔑 ' : ''}+${R.pts[r]}`}</span>${fl}`);
        else if (r === R.act && !R.over) h += row('ks-on' + heat, baseOf(r), { r, act: 1 }, t + fl);
        else h += row('shut' + (r === lo() || r === hi() ? ' next' : '') + heat, ' '.repeat(w.length), { r }, t + fl);
      }
    } else {
      const n = stepsN(), done = topW() === R.g, t = toGo(topW());
      if (!done) {
        h += row('end', R.g, { r: 99 }, `<span class="t">Goal<small>Par ${R.par} steps</small></span>`);
        h += `<div class="ks-gap"><i style="width:calc(${R.g.length} * (var(--tw) + 3px) + 25px)"></i><span>${t > 90 ? 'no everyday way up: ↩ Undo' : togoOn() ? `${t} to go` : ''}</span></div>`;
        if (!R.over) h += row('ks-on', topW(), { r: 98, act: 1, hit: 1 }, `<span class="t">Step ${n + 1}<small>Change one letter</small></span>`);
      }
      for (let r = n; r >= 0; r--) h += row(r === 0 || (r === n && done) ? 'end' : 'me', R.path[r], { r, ch: r ? diffAt(R.path[r - 1], R.path[r]) : -1, hit: r && r !== n }, `<span class="t">${r === 0 ? 'Start' : done && r === n ? `Goal · step ${r}` : `Step ${r}`}</span>`);
    }
    bd.innerHTML = `<div class="ks-lad">${h}</div>`;
    paintScores(); paintBtns(); paintFire();
    if (playOn()) { fitLad(); keepInView(); requestAnimationFrame(() => { if (playOn() && R) { fitLad(); keepInView(); } }); }
  }
  function keepInView() { const a = bd.querySelector('.ks-r.ks-on'); if (a && bd.scrollHeight > bd.clientHeight + 2) bd.scrollTop = Math.max(0, a.offsetTop - bd.clientHeight / 2); }
  function shakeRow() { const r = bd.querySelector('.ks-r.ks-on'); if (r) { r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); } }
  bd.addEventListener('click', e => {
    if (!canPlay()) return; const r = e.target.closest('.ks-r'); if (!r) return;
    if (r.classList.contains('ks-on')) { const t = e.target.closest('.ks-l'); if (t) pickAt(+t.dataset.i); return; }
    if (r.classList.contains('next')) flip(+r.dataset.r === lo() ? 'up' : 'down');
  });

  // ---------- the buttons (coin buttons: two taps to buy, as in every game) and the drawn keyboard ----------
  const CB = (id, ic, nm) => `<button class="btn coinbtn" type="button" data-h="${id}"><span class="ic">${ic}</span><span class="nm">${nm}</span><span class="cp"></span></button>`;
  function buildBtns() {
    $('#ksBtns').classList.toggle('three', R.kind === 'clue');
    $('#ksBtns').innerHTML = R.kind === 'clue' ? CB('spot', '🔦', 'Spot') + CB('c2', '💬', 'Clue 2') + CB('rung', '🔑', 'Rung')
      : CB('spot', '🔦', 'Spot') + CB('step', '🔑', 'Step') + CB('undo', '↩', 'Undo') + CB('again', '⟲', 'Restart');
    $('#ksTip').innerHTML = R.kind === 'clue' ? '<kbd>←</kbd><kbd>→</kbd> pick the letter · <kbd>↑</kbd><kbd>↓</kbd> top or bottom rung · <kbd>Space</kbd> pause'
      : '<kbd>←</kbd><kbd>→</kbd> pick the letter · <kbd>Backspace</kbd> undo · <kbd>Space</kbd> pause';
    $('#ksTip').innerHTML = 'Type the <b>whole word</b>, or ' + $('#ksTip').innerHTML;
  }
  $('#ksKb').innerHTML = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM⌫'].map(r => `<div class="kd-kr">${[...r].map(c => `<button class="kd-k${c === '⌫' ? ' wide' : ''}" type="button" tabindex="-1" data-k="${c}"${c === '⌫' ? ' aria-label="Backspace"' : ''}>${c}</button>`).join('')}</div>`).join('');
  $('#ksKb').addEventListener('click', e => { const k = e.target.closest('[data-k]'); if (k) { if (k.dataset.k === '⌫') backspace(); else typeL(k.dataset.k); } });
  const paid = () => M.mode === 'duel' || M.sHint === 'paid';
  const capLeft = () => M.mode === 'duel' ? HINT_CAP_DUEL - R.hints : Infinity;
  const price = id => paid() ? PRICE[id] : 0;
  function paintBtns() {
    if (!R || !M) return;
    const cl = capLeft();
    $$('#ksBtns [data-h]').forEach(b => {
      const id = b.dataset.h, cp = b.querySelector('.cp');
      if (id === 'undo') { cp.textContent = 'free'; b.disabled = R.over || (stepsN() < 1 && !R.back); return; }
      if (id === 'again') { cp.textContent = 'free'; b.disabled = R.over || stepsN() < 1; return; }
      if (b.classList.contains('armed')) return;
      const p = price(id);
      cp.textContent = p ? `🪙${p}${cl === Infinity ? '' : ` · ${cl} left`}` : 'free';
      b.disabled = R.over || cl <= 0 || (id === 'spot' && R.mark >= 0) || (id === 'c2' && R.act >= 0 && R.c2[R.act]);
    });
  }
  const doHint = {
    spot() {
      if (R.kind === 'clue') return () => { R.spot[R.act] = true; aim(); render(); msg('🔦 The orange ring marks the letter to change', 'clue', 2400); };
      const x = nextStep(topW()); if (!x) { nudge('No everyday way up from here: ↩ Undo first', 2200, 'dup'); return null; }
      return () => { R.mark = R.sel = diffAt(topW(), x); render(); msg('🔦 The orange ring marks a good letter to change', 'clue', 2400); };
    },
    c2() { return () => { R.c2[R.act] = true; render(); msg(`💬 Second clue: ${clueT(R.C[R.act][1])}`, 'clue', 2600); }; },
    rung() {
      return () => {
        const r = R.act; R.by[r] = 'hint'; R.pts[r] = 1; R.me++; snd('key'); plus('#ksMePlus', '+1'); aim(); render(r); msg(`🔑 ${R.W[r]} placed · +1`, 'clue', 2000);
        if (!left()) endRound('done');
      };
    },
    step() {
      const x = nextStep(topW()); if (!x) { nudge('No everyday way up from here: ↩ Undo first', 2200, 'dup'); return null; }
      if (stepsN() >= MAX_STEPS) { nudge(`${MAX_STEPS} steps is the limit: ↩ Undo a few`, 2200); return null; }
      return () => tryOpen(x, true);
    }
  };
  const HINT_TXT = { spot: '🔦 Spot: mark the letter to change', c2: '💬 Clue 2: a second clue for this rung', rung: '🔑 Rung: place this word (scores 1)', step: '🔑 Step: make the next good step' };
  $('#ksBtns').addEventListener('click', e => {
    const b = e.target.closest('[data-h]'); if (!b || !canPlay()) return;
    const id = b.dataset.h;
    if (id === 'undo') { undo(); return; }
    if (id === 'again') { restart(); return; }
    if (capLeft() <= 0) { nudge(`No hints left (${HINT_CAP_DUEL} per ladder in a Duel)`, 2000, 'dup'); return; }
    const run = doHint[id](); if (!run) { if (b.classList.contains('armed')) UI.armTap(b, 0); paintBtns(); return; }
    const p = price(id);
    if (!b.classList.contains('armed')) {
      if (p && UI.coins && UI.coins.bal < p) { UI.coins.spend(p, `${NM.steps} hint`); return; }
      UI.armTap(b, p);
      if (!p) { const lab = b.querySelector('.arm-lab .al'); if (lab) lab.textContent = 'Tap again\nfree'; }
      msg(`${HINT_TXT[id]}: tap again${p ? ` to buy (🪙${p})` : ' (free)'}`, 'clue', 2600);
      return;
    }
    UI.armTap(b, 0);
    if (p && UI.coins && !UI.coins.spend(p, `${NM.steps} ${{ spot: 'Spot', c2: 'Clue 2', rung: 'Rung', step: 'Step' }[id]} hint`)) return;
    R.hints++; R.hintCoins += p; M.coins -= p;
    run(); paintBtns(); if (!R.over) save();
  });

  // ---------- the bar and the message strip ----------
  function paintGame() {
    const solo = M.mode === 'solo';
    $('#ksBot').classList.toggle('solo', solo);
    $('#ksBotAv').innerHTML = UI.avC(solo ? MODES[R.kind][0] : botAv());
    $('#ksBotNm').innerHTML = solo ? `<span class="t">${R.kind === 'clue' ? 'Rungs' : 'Par'}</span>` : `<span class="t">${esc(botNm())}</span><span class="lvl-pill" title="Challenge Level">${M.lv}</span>`;
    $('#ksBotNm').title = solo ? '' : `${botNm()}, Challenge Level ${M.lv}`;
    $('#ksMeAv').innerHTML = UI.meWin().av || '🙂';
    $('#ksMeNm').textContent = (UI.settings().name || '').trim() || 'You';
    $('#ksBotBp').hidden = solo;
    for (const p of ['#ksMePlus', '#ksBotPlus']) $(p).classList.remove('go'); // an old +points bubble must not replay
    paintPause();
  }
  function paintScores() {
    if (!R || !M) return;
    const duel = M.mode === 'duel', multi = M.rounds > 1, stp = n => `${n}<small>step${n === 1 ? '' : 's'}</small>`;
    if (R.kind === 'clue') {
      $('#ksMeSc').innerHTML = `${UI.fmtN(multi ? M.me + (R.over ? 0 : R.me) : R.me)}<small>pts</small>`;
      $('#ksBotSc').innerHTML = duel ? `${UI.fmtN(multi ? M.bot + (R.over ? 0 : R.bot) : R.bot)}<small>pts</small>` : `${byMe()}<small>of ${rungs()}</small>`;
      $('#ksMeRd').textContent = multi ? `Ladder ${M.no}: ${UI.fmtN(R.me)}` : '';
      $('#ksBotRd').textContent = multi && duel ? `Ladder ${M.no}: ${UI.fmtN(R.bot)}` : '';
    } else {
      $('#ksMeSc').innerHTML = stp(stepsN());
      $('#ksBotSc').innerHTML = duel ? `${R.botEnd ? '🏁 ' : ''}${stp(R.botN)}` : `${R.par}<small>steps</small>`;
      $('#ksMeRd').textContent = multi && duel ? `Won: ${M.me}` : '';
      $('#ksBotRd').textContent = multi && duel ? `Won: ${M.bot}` : '';
    }
    $('#ksBar').classList.toggle('multi', multi);
    paintBotBar();
  }
  function paintBotBar() {
    const i = $('#ksBotBp i'); if (!i || !R || M.mode !== 'duel') return;
    const s = R.el / 1000, f = R.botNext > R.botFrom ? Math.max(0, Math.min(1, (s - R.botFrom) / (R.botNext - R.botFrom))) : 0;
    i.style.width = (R.over || R.botEnd ? 0 : f * 100).toFixed(1) + '%';
  }
  function defMsg() {
    if (!R || R.over) return '';
    const b = baseWord();
    if (typing()) return `${b.length - buf.length === 1 ? 'One letter' : `${b.length - buf.length} letters`} to go · ⌫ takes one back`;
    if (R.sel >= 0) return `Now type the new letter for ${b[R.sel]}`;
    return `Type the next word, or tap the letter of ${b} that changes`;
  }
  function msg(html, kind, ms) {
    const m = $('#ksMsg'), h = html || defMsg();
    m.innerHTML = h ? `<span class="kc-mt ${html ? kind || '' : 'info'}">${h}</span>` : '';
    clearTimeout(msg.t);
    if (ms) msg.t = setTimeout(() => { if (R && !R.over && playOn()) msg(''); }, ms);
  }
  function nudge(t, ms, kind) { msg(t, kind || 'bad', ms || 1600); snd('bounce'); const m = $('#ksMsg'); m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake'); }
  function plus(sel, t) { const e = $(sel); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }

  // ---------- ⏸ Pause (in the clock, as in every game) ----------
  function setPause(on) {
    if (!R || R.over) return;
    R.paused = !!on;
    if (on) document.querySelectorAll('#keysteps .btn.armed').forEach(b => UI.armTap(b, 0));
    paintPause();
  }
  function paintPause() {
    const p = !!(R && R.paused);
    boardEl.classList.toggle('paused', p); $('#ksPz').hidden = !p;
    $('#ksClkIco').textContent = p ? '▶️' : '⏸️';
    const b = $('#ksClock'); b.title = p ? 'Resume' : 'Pause: tap the clock (the clock stops and the ladder is hidden)'; b.setAttribute('aria-label', (p ? 'Resume, ' : 'Pause, ') + 'clock');
  }
  $('#ksClock').addEventListener('click', () => setPause(!(R && R.paused)));
  $('#ksPz').addEventListener('click', () => setPause(false));

  // ---------- the clock; the Bot ----------
  let lastT = performance.now(), lastSec = -1, flashSec = 0;
  function tick(dt) {
    if (!R || !M) return;
    if (dt && playOn() && !R.over && !R.paused && !modalOpen() && !document.hidden) R.el += dt;
    const sec = Math.floor(R.el / 1000), T = M.timer, rem = T ? Math.max(0, T - sec) : sec;
    if (!playOn()) return;
    if (R.fireAt && !R.over && !R.paused) { if (R.el / 1000 >= R.fireAt) { fireStep(); if (R.over) return; } paintFire(); }
    $('#ksClk').textContent = fmt(rem);
    const c = $('#ksClock'); c.classList.toggle('y', !!T && rem <= 15 && rem > 10 && !R.over); c.classList.toggle('r', !!T && rem <= 10 && !R.over);
    if (M.mode === 'duel' && !R.over && !R.paused && !R.botEnd && R.botNext && R.el / 1000 >= R.botNext) { botMove(); if (!R.over && !R.botEnd) botSchedule(); }
    if (T && !R.over && rem !== lastSec && rem > 0 && rem <= 15 && dt && !R.paused) snd(rem <= 10 ? 'tock' : 'tick');
    setFlash(T && !R.over && !R.paused ? rem : 0);
    lastSec = rem;
    paintBotBar();
    if (T && rem <= 0 && !R.over) { setFlash(0); msg("⏱ Time's up", 'bad'); endRound('time'); }
  }
  function setFlash(s) {
    if (s === flashSec) return;
    flashSec = s;
    boardEl.classList.remove('tf-y', 'tf-r', 'tf-a', 'tf-b');
    if (s >= 1 && s <= 15) { void boardEl.offsetWidth; boardEl.classList.add(s > 10 ? 'tf-y' : 'tf-r', s % 2 ? 'tf-a' : 'tf-b'); }
  }
  setInterval(() => { const now = performance.now(); tick(Math.min(1000, now - lastT)); lastT = now; if (playOn()) fadeTick(); }, 250);
  let saveT = 0;
  setInterval(() => { if (R && !R.over && playOn() && Date.now() - saveT > 4000) { saveT = Date.now(); save(); } }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && unfinished()) save(); });

  // ---------- the end of a ladder (and of the game) ----------
  function endRound(why) {
    if (!R || R.over) return;
    R.over = true; R.why = why; R.paused = false; R.sel = R.mark = -1; setFlash(0); clearBuf(); eat = null;
    document.querySelectorAll('#keysteps .btn.armed').forEach(b => UI.armTap(b, 0));
    const duel = M.mode === 'duel', clue = R.kind === 'clue', T = M.timer, sec = Math.floor(R.el / 1000), rem = T ? Math.max(0, T - sec) : 0;
    if (clue) {
      R.burnN = burned(); R.all = !left() && !R.burnN; R.bonus = fireOn(M) && !duel && R.all ? FIRE_BONUS : 0;
      if (R.bonus) { R.me += R.bonus; plus('#ksMePlus', '+' + R.bonus); msg(`🔥 Fire beaten! +${R.bonus}`, 'good'); }
      R.win = Math.sign(R.me - R.bot);
    }
    else { // fewest steps win; with the same number, the first to get there; time out with nobody there = a draw
      R.steps = stepsN(); R.all = why === 'done';
      R.win = !duel ? 0 : R.all ? (R.steps < R.botGoal ? 1 : R.steps > R.botGoal ? -1 : R.botEnd ? -1 : 1) : R.botEnd ? -1 : 0;
      if (duel) { R.me = R.win > 0 ? 1 : 0; R.bot = R.win < 0 ? 1 : 0; } // an Open game counts ladders won
    }
    M.me += R.me; M.bot += R.bot; M.hints += R.hints; M.time += sec;
    M.list2.push(clue ? { me: R.me, bot: R.bot, mine: byMe(), all: rungs(), ok: R.all, burn: R.burnN, nm: `${R.W[0]} → ${R.W[nR() - 1]}` }
      : { me: R.me, bot: R.bot, st: R.all ? R.steps : null, par: R.par, bs: duel ? R.botGoal : null, ok: R.all, nm: `${R.s} → ${R.g}` });
    R.earn = 0; R.speed = 0; R.newBest = false; R.time = sec;
    if (T && R.all && rem > 0 && (duel ? R.win > 0 : M.sHint === 'paid')) R.speed = Math.min(rem, Math.floor(SPEED_PER_MIN * T / 60));
    if (M.no >= M.rounds) M.done = true;
    // stats
    if (clue) st.rungs += byMe(); else if (R.all) { st.openDone++; if (R.steps <= R.par && !R.hints) st.onPar++; }
    if (M.done) {
      st.games++;
      if (clue && !M.hints && !fireOn(M)) st.bestClue = Math.max(st.bestClue, M.me);
      if (duel) {
        st.matches++; if (M.me > M.bot) st.won++; else if (M.me === M.bot) st.drawn++;
        R.earn = M.me > M.bot ? WIN : M.me === M.bot ? DRAW : 0;
        if (R.earn && UI.coins) UI.coins.add(R.earn, `${NM.steps}: Duel ${R.earn === WIN ? 'won' : 'drawn'}`);
      } else {
        if (!M.hints) st.clean++;
        const key = bestKey(M), old = st.sb[key], whole = M.list2.every(r => r.ok);
        const now = clue ? { pts: M.me, t: M.time } : { over: M.list2.reduce((a, r) => a + (r.st || 0) - r.par, 0), t: M.time };
        const better = !old || (clue ? now.pts > old.pts || (now.pts === old.pts && now.t < old.t) : now.over < old.over || (now.over === old.over && now.t < old.t));
        if (key && !M.hints && whole && better) { st.sb[key] = now; R.newBest = true; }
        if (R.newBest && M.sHint === 'paid') { R.earn = SOLO_BEST; if (UI.coins) UI.coins.add(SOLO_BEST, `${NM.steps}: Solo new best`); }
      }
    }
    if (R.speed && UI.coins) UI.coins.add(R.speed, `${NM.steps}: speed (${rem} sec left)`);
    M.coins += R.earn + R.speed;
    saveSt(); history(); save(); UI.lobby();
    const won = duel ? (M.done ? M.me > M.bot : R.win > 0) : R.all;
    if (!M.done) snd('word');
    else snd(won ? 'win' : duel && M.me === M.bot ? 'draw' : 'lose');
    render();
    if (won && M.done && !night() && !reduceMotion()) confetti();
    later(() => { if (playOn()) showRes(); }, 1300);
  }
  function confetti() {
    const c = document.createElement('div'); c.className = 'kr-confetti';
    c.innerHTML = Array.from({ length: 40 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:${['#f5b300', '#2c6bd8', '#1e9e4a', '#e0457b', '#7b4fc4'][k % 5]};animation-delay:${(Math.random() * 0.5).toFixed(2)}s"></i>`).join('');
    document.body.appendChild(c); setTimeout(() => c.remove(), 2600);
  }
  const midGame = () => !M.done && M.rounds > 1;
  const overAll = () => M.list2.reduce((a, r) => a + (r.st || 0) - r.par, 0);
  function leadHtml() {
    const a = M.me, b = M.bot, duel = M.mode === 'duel', clue = M.kind === 'clue', lab = `<span class="r">Ladder ${M.no} of ${M.rounds}</span>`;
    if (!duel) return `<span class="kc-lead" role="status">${lab}<b>So far: ${clue ? plural(a, 'point') : M.list2.every(r => r.ok) ? overTxt(overAll()) : `${M.list2.filter(r => r.ok).length} of ${M.list2.length} finished`}</b></span>`;
    const s = a >= b ? `${UI.fmtN(a)} – ${UI.fmtN(b)}` : `${UI.fmtN(b)} – ${UI.fmtN(a)}`;
    return `<span class="kc-lead" role="status">${lab}<b>${a > b ? 'You lead' : a < b ? `${esc(botNm())} leads` : 'Tied'}: ${s}</b></span>`;
  }
  function winHtml() {
    if (midGame()) return leadHtml();
    const clue = M.kind === 'clue', one = M.rounds === 1;
    if (M.mode === 'duel') {
      const a = M.me, b = M.bot, you = a > b;
      if (a === b) return UI.winLine({ draw: true, score: clue || !one ? `${UI.fmtN(a)}–${UI.fmtN(b)}` : 'nobody there' });
      let sc = you ? `${UI.fmtN(a)}–${UI.fmtN(b)}` : `${UI.fmtN(b)}–${UI.fmtN(a)}`;
      if (!clue && one) sc = !R.all ? `${R.botGoal} steps` : R.steps === R.botGoal ? `${R.steps} steps, first!` : you ? `${R.steps} v ${R.botGoal} steps` : `${R.botGoal} v ${R.steps} steps`;
      return UI.winLine(you ? Object.assign(UI.meWin(), { score: sc }) : { av: botAv(), who: esc(botNm()), score: sc });
    }
    const whole = M.list2.every(r => r.ok), n = M.list2.length;
    let big, sc;
    const bn = M.list2.reduce((a, r) => a + (r.burn || 0), 0);
    if (clue) { big = R.newBest ? 'NEW BEST!' : whole ? (fireOn(M) ? 'FIRE BEATEN!' : n > 1 ? 'ALL LADDERS CLIMBED!' : 'LADDER CLIMBED!') : R.why === 'time' || !bn ? "TIME'S UP" : `${plural(bn, 'RUNG')} BURNED`.toUpperCase(); sc = `${UI.fmtN(M.me)} pts`; }
    else {
      const d = overAll();
      big = !whole ? 'GOAL NOT REACHED' : d < 0 ? `${-d} UNDER PAR!` : d === 0 ? 'ON PAR!' : `${d} OVER PAR`;
      sc = whole ? plural(M.list2.reduce((a, r) => a + r.st, 0), 'step') : n > 1 ? `${M.list2.filter(r => r.ok).length} of ${n}` : `par ${R.par}`;
    }
    return `<span class="ob-h" role="status" aria-label="${big}, ${sc}"><span class="ob-line" aria-hidden="true"><span class="ob-av">${UI.meWin().av || ''}</span><b class="ob-v">${big}</b><span class="ob-sym">${R.newBest ? '🏆' : MODES[M.kind][0]}</span><span class="ob-sc">${sc}</span></span></span>`;
  }
  const line = p => p.join('<span class="ar">→</span>');
  function history() {
    if (!UI.history) return;
    const duel = M.mode === 'duel', clue = M.kind === 'clue';
    const cells = r => clue ? `<td>${UI.fmtN(r.me)}</td>${duel ? `<td>${UI.fmtN(r.bot)}</td>` : ''}<td>${r.mine} of ${r.all}</td>` : `<td>${r.st === null ? '–' : r.st}</td>${duel ? `<td>${r.bs}</td>` : ''}<td>${r.par}</td>`;
    const rows = M.list2.map(r => `<tr><td>${r.nm}</td>${cells(r)}</tr>`).join('');
    const lastL = clue ? R.W.map((w, r) => r === 0 || r === nR() - 1 ? `<b>${w}</b>` : `${w} (${clueT(R.C[r][0])}${R.by[r] === 'bot' ? ' ' + botAv() : R.by[r] === 'hint' ? ' 🔑' : R.by[r] === 'burn' ? ' 🔥' : R.by[r] ? '' : ' ✗'})`).join(' → ') : `${R.path.join(' → ')}${R.all ? '' : ' …'} · par: ${R.parP.join(' → ')}`;
    const body = `<div class="${midGame() ? 'kc-hist-over' : 'overbar kc-hist-over'}">${winHtml()}</div>
      <table class="score-table kc-hist-t"><tr><th>Ladder</th><th>You</th>${duel ? `<th>${esc(botFirst())}</th>` : ''}<th>${clue ? 'Your rungs' : 'Par'}</th></tr>${rows}
      ${M.rounds > 1 && (clue || duel) ? `<tr class="total"><td>${clue ? 'Game' : 'Ladders won'}</td><td>${UI.fmtN(M.me)}</td>${duel ? `<td>${UI.fmtN(M.bot)}</td>` : ''}<td></td></tr>` : ''}</table>
      <p class="help-note">${M.rounds > 1 ? 'Last ladder' : 'The ladder'}: ${lastL}${M.hints ? ` · 💡 ${plural(M.hints, 'hint')}` : ''}</p>`;
    const res = duel ? (M.me > M.bot ? 'won' : M.me === M.bot ? 'drawn' : 'lost') : '', no = `Ladder ${M.no} of ${M.rounds}`, okN = M.list2.filter(r => r.ok).length;
    const entry = {
      g: 'steps', win: duel ? (M.done ? M.me > M.bot : M.me >= M.bot) : M.list2.every(r => r.ok),
      title: `${NM.steps} · ${MODES[M.kind][1]} · ${duel ? (M.done ? 'Duel ' + res : no) : M.done ? 'Solo' : no}`,
      sub: [duel ? `vs ${botNm()} · Challenge Level ${M.lv}` : `Solo · Challenge Level ${M.lv}`, plural(M.rounds, 'ladder'), timerName(M.timer), fireOn(M) ? '🔥 Burning' : ''].filter(Boolean).join(' · '),
      score: (clue ? (duel ? `${UI.fmtN(M.me)}–${UI.fmtN(M.bot)}` : plural(M.me, 'point')) : duel ? (M.rounds > 1 ? `${M.me}–${M.bot} ladders` : `${R.all ? R.steps : '–'} v ${R.botGoal} steps`) : okN === M.list2.length ? overTxt(overAll()) : `${okN} of ${M.list2.length} finished`) + (!duel && M.hints ? ` · ${plural(M.hints, 'hint')}` : ''),
      coins: M.coins, html: body, pts: clue ? M.me : 0, res: duel && M.done && M.me === M.bot ? 'tie' : undefined
    };
    if (!M.histT || !UI.history.put) M.histT = UI.history.add(entry) || 0;
    else UI.history.put(M.histT, entry);
  }

  // ---------- results ----------
  function showRes() {
    if (!R || !R.over) return;
    UI.showScreen('keysteps'); part('ksRes');
    const duel = M.mode === 'duel', clue = R.kind === 'clue';
    setHead(M.rounds > 1 ? `Results · ${M.no} of ${M.rounds}` : `${clue ? 'Clue' : 'Open'} · results`);
    $('#ksWin').classList.toggle('overbar', !midGame());
    $('#ksWin').innerHTML = winHtml();
    $('#ksScore').hidden = M.rounds < 2 && !(duel && clue); if (!$('#ksScore').hidden) $('#ksScore').innerHTML = scoreCard();
    const coinsTxt = [R.earn ? (duel ? `Duel ${R.earn === WIN ? 'win' : 'draw'} +${R.earn}` : `New best +${R.earn}`) : duel && M.done ? 'No win coins' : '', R.speed ? `Speed +${R.speed}` : '', R.hintCoins ? `Hints −${R.hintCoins}` : ''].filter(Boolean).join(' · ')
      || (duel ? 'Win coins come at the end of the game' : M.sHint === 'paid' ? 'No coins this ladder' : 'Solo with free hints: no coins');
    const bk = bestKey(M), pill = (e, t, mk) => `<span class="kc-pill${mk ? ' mk' : ''}"><span class="e">${e}</span> ${t}</span>`;
    $('#ksSum').innerHTML = pill('⏱', fmt(R.time) + (M.timer ? ' of ' + fmt(M.timer) : ''))
      + (clue ? pill('🗝️', `${byMe()} of ${plural(rungs(), 'rung')}`) + pill('✔', `${R.pts.filter((p, r) => p === 3 && R.by[r] === 'me').length} on the first try`) : pill('🪜', `${R.all ? plural(R.steps, 'step') : 'not finished'} · par ${R.par}`))
      + (duel ? pill(botAv(), clue ? plural(R.by.filter(x => x === 'bot').length, 'rung') : `${plural(R.botGoal, 'step')}${R.botEnd ? '' : ' (not there yet)'}`) : bk ? pill('🏆', `Best, level ${M.lv} (no hints): ${bestTxt(st.sb[bk])}`, R.newBest) : '')
      + (clue && fireOn(M) ? pill('🔥', R.burnN ? `${plural(R.burnN, 'rung')} burned` : R.bonus ? `Fire beaten +${R.bonus}` : R.all ? 'Nothing burned' : 'Not climbed') : '')
      + pill('💡', plural(R.hints, 'hint')) + `<span class="kc-pill">🪙 ${coinsTxt}</span>` + UI.coinBal();
    const a = clue ? R.W[0] : R.s, z = clue ? R.W[nR() - 1] : R.g;
    $('#ksRL').innerHTML = `${clue ? 'The ladder' : 'The ladders'}: ${a} → ${z}${R.link ? ' <small>· 🔗 one is a clue for the other</small>' : ''}`;
    if (clue) {
      const who = b => b === 'burn' ? '<span class="e">🔥</span> Burned' : b === 'bot' ? `<span class="e">${botAv()}</span> ${esc(botFirst())}` : b ? `<span class="e">${UI.meWin().av || '🙂'}</span> You` : 'Nobody';
      $('#ksRList').innerHTML = R.W.map((w, r) => {
        const b = R.by[r]; if (b === 'end') return '';
        const nt = b === 'hint' ? ' · 🔑 Rung' : R.bad[r].length ? ` · ${b === 'me' ? tries(R.bad[r].length + 1) : 'tried'}: ${R.bad[r].join(', ')}` : '';
        return `<div class="km-rp ks-rp ${b === 'hint' ? 'me' : b || 'none'}"><span class="wh"><b>${R.pts[r]}</b>${who(b)}</span><span class="an">${R.W[r - 1]}<span class="ar">→</span>${w}</span><span class="cl">${clueT(R.C[r][0])}${R.c2[r] ? ` · or: ${clueT(R.C[r][1])}` : ''}${nt}</span></div>`;
      }).join('');
    } else {
      const d = R.steps - R.par;
      $('#ksRList').innerHTML = `<div class="ks-path me"><small><span class="e">${UI.meWin().av || '🙂'}</span> Yours: ${plural(R.steps, 'step')}${R.all ? ` · ${overTxt(d)}` : ', goal not reached'}</small>${line(R.path)}${R.all ? '' : ' …'}</div>`
        + (duel ? `<div class="ks-path bot"><small><span class="e">${botAv()}</span> ${esc(botNm())}: ${plural(R.botGoal, 'step')}${R.botEnd ? (R.all && R.steps <= R.botGoal ? ', got there first' : ', got there') : `, on step ${R.botN} when the ladder ended`}</small>${line(R.botP)}</div>` : '')
        + `<div class="ks-path"><small>A par ladder: ${plural(R.par, 'step')}, everyday words only</small>${line(R.parP)}</div>`;
    }
    $('#ksNext').textContent = M.done ? '🆕 New Game' : '▶ Next ladder';
    requestAnimationFrame(() => UI.fitOver($('#ksWin')));
    $('#ksRMain').scrollTop = 0;
  }
  function scoreCard() {
    const multi = M.rounds > 1, duel = M.mode === 'duel', clue = M.kind === 'clue', me = multi ? M.me : R.me, bot = multi ? M.bot : R.bot;
    const lab = clue ? (multi ? (M.done ? 'Final game total' : 'Game total') : 'Final score') : 'Ladders won';
    const big = duel ? `<div class="kc-big"><div class="me"><span>You</span><b>${UI.fmtN(me)}</b></div><span class="lab">${lab}</span><div class="them"><b>${UI.fmtN(bot)}</b><span>${esc(botFirst())}</span></div></div>` : '';
    if (!multi) return big;
    let a = 0, b = 0, rowsH = '';
    for (let k = 0; k < M.rounds; k++) {
      const r = M.list2[k], g = on => duel && on ? ' class="rb"' : '';
      if (!r) { rowsH += `<tr class="todo"><td>Ladder ${k + 1}</td><td>–</td>${duel ? '<td>–</td>' : ''}<td></td></tr>`; continue; }
      a += r.me; b += r.bot;
      const mine = clue ? UI.fmtN(r.me) : r.st === null ? '–' : r.st, his = clue ? UI.fmtN(r.bot) : r.bs;
      rowsH += `<tr class="${k === M.list2.length - 1 ? 'now' : ''}"><td>${r.nm}</td><td${g(clue ? r.me > 0 && r.me >= r.bot : r.me)}>${mine}</td>${duel ? `<td${g(clue ? r.bot > 0 && r.bot >= r.me : r.bot)}>${his}</td><td>${UI.fmtN(a)}–${UI.fmtN(b)}</td>` : `<td>${clue ? `${r.mine} of ${r.all}` : r.par}</td>`}</tr>`;
    }
    const tot = clue || duel ? `<tr class="total"><td>${clue ? 'Game total' : 'Ladders won'}</td><td>${UI.fmtN(M.me)}</td>${duel ? `<td>${UI.fmtN(M.bot)}</td>` : ''}<td></td></tr>` : '';
    return big + `<table class="score-table kc-rtab"><tr><th>Ladder</th><th>${clue ? 'You' : 'Steps'}</th>${duel ? `<th>${esc(botFirst())}</th><th>Running</th>` : `<th>${clue ? 'Rungs' : 'Par'}</th>`}</tr>${rowsH}${tot}</table>`;
  }
  $('#ksNext').addEventListener('click', () => { if (M && !M.done) { newRound(); save(); showPlay(); } else start(); });
  $('#ksResLobby').addEventListener('click', goLobby);
  $('#ksResSetup').addEventListener('click', showSetup);

  // ---------- keys (computers) ----------
  const inField = e => e.target && e.target.closest && e.target.closest('input, select, textarea');
  document.addEventListener('keydown', e => { // on the results, Enter twice = ▶ Next ladder (or 🆕 New Game), the suite standard
    if (e.key !== 'Enter' || !screenOn() || $('#ksRes').hidden || modalOpen() || e.repeat || inField(e)) return;
    e.preventDefault();
    if (UI.armEnter) UI.armEnter($('#ksNext')); else $('#ksNext').click();
  });
  document.addEventListener('keydown', e => { if (screenOn() && !$('#ksRes').hidden && !modalOpen() && UI.scrollList) UI.scrollList(e, $('#ksRList')); });
  document.addEventListener('keydown', e => {
    if (!playOn() || !R || R.over || modalOpen() || e.ctrlKey || e.metaKey || e.altKey || inField(e)) return;
    const k = e.key;
    if (k === ' ') { e.preventDefault(); if (!e.repeat) setPause(!R.paused); return; }
    if (R.paused) return;
    if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); const n = baseWord().length, d = k === 'ArrowLeft' ? -1 : 1; pickAt(R.sel < 0 ? (d > 0 ? 0 : n - 1) : (R.sel + d + n) % n); return; }
    if (R.kind === 'clue' && (k === 'ArrowUp' || k === 'ArrowDown')) { e.preventDefault(); flip(k === 'ArrowUp' ? 'down' : 'up'); return; }
    if (k === 'Backspace') { e.preventDefault(); backspace(); return; }
    if (k === 'Escape' && typing()) { e.preventDefault(); clearBuf(); render(); msg(''); return; }
    if (/^[a-z]$/i.test(k) && !e.repeat) {
      e.preventDefault(); const c = k.toUpperCase(), b = $(`#ksKb [data-k="${c}"]`);
      if (b) { b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 120); }
      typeL(c);
    }
  });

  // ---------- layout: rungs as tall as the board allows ----------
  function fitLad() {
    if (!R) return;
    const W = innerWidth, clue = R.kind === 'clue', n = clue ? nR() : Math.max(R.par + 2, R.path.length + 2), len = clue ? R.W[0].length : R.g.length;
    const bh = bd.clientHeight - 16 - (clue ? 0 : 22);
    const rh = Math.max(30, Math.min(W >= 700 ? 62 : 50, Math.floor(bh / n))), tw = Math.min(rh + 2, Math.floor((bd.clientWidth * (W < 500 ? 0.52 : 0.5) - 28) / len));
    bd.style.setProperty('--rh', rh + 'px'); bd.style.setProperty('--tw', tw + 'px');
  }
  function fit() {
    if (!screenOn()) return;
    SEC.classList.toggle('km-wide', wide()); SEC.classList.toggle('km-phone', innerWidth < 500); SEC.classList.toggle('ks-short', innerHeight < 640); SEC.classList.toggle('kc-slim', UI.low());
    if (!$('#ksPlay').hidden && R) { fitLad(); keepInView(); }
    if (!$('#ksRes').hidden && R && R.over) UI.fitOver($('#ksWin'));
  }
  window.addEventListener('resize', fit);

  // ---------- header and Lobby ----------
  $('#ksMenu').addEventListener('click', goLobby);
  $('#ksNewG').addEventListener('click', newGame);
  $('#ksSet').addEventListener('click', () => { save(); showSetup(); });
  $('#ksHelp').addEventListener('click', help);
  $('#ksCard').addEventListener('click', e => { if (!e.target.closest('button')) showSetup(); });
  $('#ksResumeBtn').addEventListener('click', () => { if (unfinished()) showPlay(); });
  $('#ksNewBtn').addEventListener('click', newGame);
  $('#ksSetupBtn').addEventListener('click', showSetup);

  // ---------- How To Play ----------
  function help() {
    const sec = UI.helpSec;
    openModal(`<h2 class="mk-title">How To Play ${NM.steps} <span class="chip">${UI.APP_VER}</span></h2>
      <p>Climb from the start word (bottom) to the goal word (top). Every step changes exactly <b>one letter</b>, and every rung is a real word: LAKE → LANE → LAND → BAND …</p>
      <p class="help-note">Tap a heading to open it.</p>
      ${sec('The Basics', `
        <li>Open ${NM.steps} from its card in the ${NM.suite} Lobby: <b>🆕 New Game</b> starts at once with your last settings, <b>⚙ Setup</b> (or a tap on the card) shows the settings first, and <b>▶ Resume</b> appears while a game is unfinished.</li>
        <li>Pick the <b>Mode</b> in Setup: <b>🗝️ Clue Ladder</b> (the default) or <b>🪜 Open Ladder</b>.</li>
        <li><b>Making a step:</b> type the <b>whole next word</b>, or tap the letter that changes and type only the new one. The word is checked at once.</li>
        <li>A word that changes no letter, or more than one, costs nothing. <b>⌫</b> takes back a letter you typed.</li>`)}
      ${sec('🗝️ Clue Ladder', `
        <li>Every rung has a <b>clue</b>. Its answer is one letter away from the word next to it.</li>
        <li><b>Work from both ends:</b> climb up from the start, or tap the top empty rung and climb down from the goal. Stuck at one end? Try the other.</li>
        <li>A game is <b>3 ladders</b> (Setup › More options: 1 or 5), each with fresh words. In some, the start and the goal are linked: one is a clue for the other, like BOAT and SHIP.</li>`)}
      ${sec('🔥 Burning ladder', `
        <li>An extra challenge for the Clue Ladder (Setup, Off by default): a <b>fire climbs from the start</b>, one rung at a time. The orange line under a rung fills as the fire comes closer.</li>
        <li>A solved rung is <b>fireproof</b>: the fire just passes it. An empty rung it reaches <b>burns</b>: its word shows, and it scores nothing.</li>
        <li>The first rung gets half as much time again. The higher the Challenge Level, the faster the fire: a rung every ${FIRE[0]} sec at level 1, ${FIRE[4]} sec at level 5, ${FIRE[9]} sec at level 10. Pause stops it.</li>
        <li>Solo: a ladder with nothing burned pays <b>+${FIRE_BONUS} points</b> (Fire beaten!), and burning games have their own Solo bests. In a Duel, the Bot's rungs hold the fire too.</li>`)}
      ${sec('🪜 Open Ladder', `
        <li>No clues: <b>any real word</b> is a step, but no word twice on one ladder. Reach the goal in as few steps as you can (${MAX_STEPS} at most).</li>
        <li><b>Par</b> is the shortest ladder of everyday words. A rare word may get you <b>under par</b>.</li>
        <li><b>↩ Undo</b> takes back a step and <b>⟲ Restart</b> goes back to the start: both are free, as often as you like. An Undo right after a Restart brings your ladder back.</li>
        <li>A <b>green dot</b> marks each letter that already matches the goal. At Challenge Levels 1–${TOGO_TO} the ladder also shows how many steps are still needed.</li>
        <li>A game is <b>1 ladder</b> (Setup › More options: 3 or 5).</li>`)}
      ${sec('Solo and Duel', `
        <li><b>🧩 Solo</b>, the calm default: no Bot, at your own pace (Untimed unless you pick a timer). Your best at each Challenge Level is kept, for games with no hints.</li>
        <li><b>⚔ Duel, Clue Ladder:</b> the Bot climbs <b>down</b> from the goal while you climb up. Each rung it takes turns purple and scores ${BOT_PTS} for the Bot. More points at the end of the game win.</li>
        <li><b>⚔ Duel, Open Ladder:</b> both sides build their own ladder; you see only how many steps the Bot has made. <b>Fewest steps win</b>, and with the same number, the first to finish wins. In a game of 3 or 5, the side with more ladders won wins.</li>
        <li>Each Challenge Level has its own rival (Benny Bear at 1 … Professor Hoot at 10); the thin purple line under it fills toward its next move.</li>`)}
      ${sec('Challenge Levels', `
        <li><b>1 · Apprentice</b> to <b>10 · Master</b> (3 is the standard). The level sets the word length (3 letters at 1–2, 4 letters from 3, some 5-letter ladders at 8–10), the number of steps (4 at first, up to 7), how hard the words and clues are, and the Bot's pace.</li>
        <li>At levels 1–${MARK_TO} an <b>orange ring</b> marks the letter that changes in a Clue Ladder, so you only find the new letter.</li>
        <li><b>Fading marks</b> (Setup › More options › Mark the letter): the ring stays at levels 1–3, shows for <b>1 second</b> at 4–7 and for <b>a quarter of a second</b> at 8–10, once for each rung.</li>
        <li>Setup › More options can set the word length, the steps, the ladders per game and the marks yourself. Solo bests count only with Auto length and steps.</li>`)}
      ${sec('Points', `
        <li><b>Clue Ladder:</b> a rung solved on the first try scores <b>3</b>, after one wrong word <b>2</b>, then <b>1</b>. Letters that make no word cost nothing, and neither does the same wrong word twice.</li>
        <li>A rung placed with 🔑 scores 1. The Bot scores ${BOT_PTS} a rung.</li>
        <li><b>Open Ladder:</b> your steps against par: ON PAR!, 1 OVER PAR, or 1 UNDER PAR!</li>`)}
      ${sec('Hints', `
        <li>Hint buttons take <b>two taps</b>, as every coin button does: the first shows the price, the second uses it.</li>
        <li><b>🔦 Spot</b> (🪙${PRICE.spot}) marks the letter to change.</li>
        <li><b>💬 Clue 2</b> (🪙${PRICE.c2}, Clue Ladder) shows a second clue for the rung.</li>
        <li><b>🔑 Rung</b> (🪙${PRICE.rung}, Clue Ladder) places the word. <b>🔑 Step</b> (🪙${PRICE.step}, Open Ladder) makes the next good step.</li>
        <li>A Duel allows <b>${HINT_CAP_DUEL} hints per ladder</b>. In Solo, hints are <b>free</b> (Setup › More options › Solo Hints: Paid makes them cost coins).</li>`)}
      ${sec('Timer and Pause', `
        <li><b>Untimed</b> by default (the clock counts up). Pick 1, 2, 3 or 5 minutes per ladder for a challenge: in the last 15 seconds the board flashes <b>yellow</b> (15 to 11), then <b>red</b> (10 to 1), with a tick each second. When time runs out, the ladder ends.</li>
        <li><b>⏸ Pause lives in the clock</b>: tap the clock (or press <b>Space</b>) to stop it (and the Bot) and hide the ladder. Tap anywhere on the board to resume.</li>`)}
      ${sec('Coins', `
        <li>In a Duel: a game won pays <b>🪙${WIN}</b>, a draw <b>🪙${DRAW}</b>.</li>
        <li><b>Speed coins</b>: finish a timed ladder early (and ahead of the Bot in a Duel), and every second left pays <b>🪙1</b> (never more than ${SPEED_PER_MIN} per minute of the clock).</li>
        <li>Solo: with free hints, no coins. With <b>Paid</b> hints, a new best pays <b>🪙${SOLO_BEST}</b>, and a timed ladder finished early pays speed coins.</li>`)}
      ${sec('Setup', `
        <li><b>Mode</b> (Clue Ladder or Open Ladder), <b>Play</b> (Solo or Duel), <b>Challenge Level</b>, <b>Timer</b>, <b>Tile Colors</b> (nine looks for the Start and Goal words; your own rungs stay green, the Bot's purple), <b>Button Colors</b> and <b>🔥 Burning ladder</b> (Clue Ladder).</li>
        <li>Under <b>▸ More options</b>: Word length, Steps, Ladders per game, Mark the letter (Clue Ladder: the ring on the letter to change), "Steps to go" (Open Ladder), and Solo Hints (Free / Paid).</li>
        <li>Every ladder is made fresh from our Lexicon, and the words of your last few games don't come back soon.</li>`)}
      ${sec('Keys (computers)', `
        <li><b>Type the whole word</b>; it is checked at its last letter. Or <b>←</b> / <b>→</b> pick a letter and type the new one · <b>↑</b> / <b>↓</b> switch between the top and the bottom rung (Clue Ladder) · <b>Backspace</b> takes back a typed letter, then Undo (Open Ladder) · <b>Esc</b> clears what you typed · <b>Space</b> pause · on the results, <b>Enter twice</b> = the next ladder or a New Game.</li>`)}
      ${sec('Results and Your Stats', `
        <li>The results show the one-row win report, the score card (a Clue Duel, or a game of ladders), your time, hints and coins, and the whole ladder: each rung with its clue and who got it, or your ladder beside a par ladder (and the Bot's).</li>
        <li>Games, Duels won, your best Clue score, ladders on par (without hints) and your Solo bests are kept on this device. Every game also goes into <b>📜 Game History</b>.</li>`)}
      <div class="row"><button class="btn primary" data-a="close">OK</button></div>`);
    $('#sheet').onclick = e => { if (UI.helpClick && UI.helpClick(e)) return; if (e.target.closest('[data-a="close"]')) closeModal(); };
  }

  window.KeySteps = {
    setup: showSetup,
    newGame,
    help,
    lobby: () => ({
      games: st.games, played: st.matches, pct: st.matches ? Math.round(100 * st.won / st.matches) : 0, bestClue: st.bestClue,
      unf: unfinished() ? unfText() : '', last: lastLine(), fresh: !st.games
    }),
    _M: () => M, _R: () => R, _clue: buildClue, _open: buildOpen, _way: wayOf, _sets: { real, every, clued, links, distTo, nbrs, diffAt }, _bot: () => botMove(), _end: w => endRound(w), // for checks only
    _lv: { LV_LEN, LV_STEPS, LV_PAR, LV_CAP, LV_IND }
  };
  if (UI.lobby) UI.lobby();
})();
