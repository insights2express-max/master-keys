/* Master Keys — AlphaKeys (v20, Game Plan G7; JM CD-202: "2", Go with comments; v20a: CD-204, CD-205). Plan: planning/alphakeys-plan.md.
   Ten words, ten first letters in alphabetical order (levels 1–7: ten in a row). Each word opens with one one-word clue; five clues a word, worth 10, 8, 6,
   4 and 2 points. The right word counts as soon as its last letter is typed.
   Play: 🧩 Solo (easier clues turn up by themselves) · 🎯 One Guess (one guess per clue: a new clue comes only after a wrong word or
   💬 Next clue; JM CD-202: 1.1.1) · ⚔ Duel (the Player and the Bot race for the same ten letters, each with clues of their own).
   Timer: one clock for the game (1, 2, 3, 5 min), a clock per clue (2 to 30 s; JM CD-202: 1.3.1), or Untimed.
   Data: keyclues-data.js, the PassKeys words (new words there, X included, need no change here). Real words = lockwords.js; block list = KR_DATA.block.
   Storage: settings 'cd.ak.settings', stats 'cd.ak.stats', the unfinished game 'cd.ak.save', words played 'cd.ak.recent' (PassKeys reads it too). */
'use strict';
(function () {
  const UI = window.CDUI;
  if (!UI || !document.getElementById('alphakeys')) return;
  const { $, esc, store, openModal, closeModal } = UI;
  const NM = Object.assign({ suite: 'Master Keys', alpha: 'AlphaKeys', clues: 'PassKeys' }, window.MK_NAMES || {});
  const snd = n => { if (UI.sound) UI.sound.play(n); };
  const $$ = s => [...document.querySelectorAll(s)];
  const SEC = $('#alphakeys'), boardEl = $('#akBoard');
  const night = () => document.documentElement.dataset.screen === 'night';
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = n => Math.floor(Math.random() * n), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const shuffled = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const plural = (n, w) => `${UI.fmtN(n)} ${w}${n === 1 ? '' : 's'}`;

  // ---------- settings and stats ----------
  const DEF = { play: 'solo', lv: 3, timer: 'g120', wb: 'l', bs: 'b', ts: 'cream' };
  const cs = Object.assign({}, DEF, store.get('cd.ak.settings', {}));
  const saveCs = () => store.set('cd.ak.settings', cs);
  const st = Object.assign({ games: 0, matches: 0, won: 0, drawn: 0, best: 0, ten: 0, solved: 0, first: 0, sb: {} }, store.get('cd.ak.stats', {}));
  const saveSt = () => store.set('cd.ak.stats', st);
  const SAVE_KEY = 'cd.ak.save', RECENT_KEY = 'cd.ak.recent', PASS_RECENT = 'cd.cl.recent';
  const PLAYS = { solo: 'Solo', one: 'One Guess', duel: 'Duel' };
  if (!PLAYS[cs.play]) cs.play = 'solo';
  // the timers: g… = one clock for the whole game (seconds), c… = a clock per clue, 0 = Untimed; then the seconds between two clues
  const TIMERS = [['g60', '1 min per GAME', 3], ['g120', '2 min per GAME', 4], ['g180', '3 min per GAME', 5], ['g300', '5 min per GAME', 7],
    ['c2', '2 sec per CLUE', 2], ['c5', '5 sec per CLUE', 5], ['c10', '10 sec per CLUE', 10], ['c15', '15 sec per CLUE', 15], ['c20', '20 sec per CLUE', 20], ['c30', '30 sec per CLUE', 30], ['0', 'Untimed', 6]];
  const timerOf = t => TIMERS.find(x => x[0] === t) || TIMERS[1], timerName = t => timerOf(t)[1], perOf = t => timerOf(t)[2] * 1000;
  if (!TIMERS.some(t => t[0] === cs.timer)) cs.timer = DEF.timer;
  // the Challenge Level table (plan § 5): from = the first of the five clues used (of ten, the hardest first) · hid = hidden first letters · last = tries
  // on the last clue (Solo) · cap = hardest words used (1 everyday, 2 common, 3 hard) · the Bot: pace = seconds a word at one clue every 4 s, vary = how
  // much that changes from word to word, grace = seconds it waits while the Player types
  const LV = [null,
    { from: 6, hid: 0, last: 3, cap: 1, pace: 22, vary: 0.3, grace: 3 }, { from: 6, hid: 0, last: 3, cap: 1, pace: 20, vary: 0.3, grace: 3 },
    { from: 5, hid: 0, last: 3, cap: 1, pace: 18, vary: 0.3, grace: 3 }, { from: 5, hid: 0, last: 2, cap: 1, pace: 16, vary: 0.35, grace: 3 },
    { from: 5, hid: 0, last: 2, cap: 2, pace: 14.5, vary: 0.35, grace: 2 }, { from: 4, hid: 0, last: 2, cap: 2, pace: 13, vary: 0.4, grace: 2 },
    { from: 4, hid: 0, last: 1, cap: 2, pace: 11.5, vary: 0.6, grace: 2 }, { from: 3, hid: 3, last: 1, cap: 3, pace: 11, vary: 0.6, grace: 1 },
    { from: 3, hid: 4, last: 1, cap: 3, pace: 10.5, vary: 0.65, grace: 1 }, { from: 2, hid: 5, last: 1, cap: 3, pace: 10, vary: 0.7, grace: 1 }];
  const N = 10, NC = 5, STEP = 2, worth = k => 10 - STEP * (k - 1); // ten words, five clues each: 10, 8, 6, 4, 2 points
  // a wrong word in a Duel locks that word (JM CD-202: 2.3.1): not at levels 1–3, then evenly up to 5.0 s at level 10
  const lockS = lv => lv < 4 ? 0 : Math.round((lv - 3) * 50 / 7) / 10;
  const lvName = l => ({ 1: '1 · Apprentice', 10: '10 · Master' })[l] || String(l);
  const rival = lv => (UI.OPP && UI.OPP[(lv || 3) - 1]) || { n: 'The Bot', a: '🤖' };
  const botNm = () => rival(M.lv).n, botAv = () => rival(M.lv).a, botFirst = () => botNm().split(' ')[0], botE = () => `<span class="e">${botAv()}</span> `;
  const WIN = 30, DRAW = 10, SOLO_MAX = 25, PER_COIN = 4, SPEED_MAX = 10, SPEED_PER_MIN = 10; // JM CD-202: 4.1.1 (a win pays 30), 4.2 (a 0–0 draw pays nothing)
  const HINT_MIN = 10, HINT_MAX = 50; // PassKeys' own price rule: the clue now 50%, letters in place 20%, a short word 15%, the level 15%; +25% per Letter bought
  function price(r, lv) {
    const n = r.a.length, b = HINT_MIN + (HINT_MAX - HINT_MIN) * (0.5 * (r.k - 1) / (NC - 1) + 0.2 * Math.min(1, r.shown.length / (n - 2)) + 0.15 * (8 - n) / 4 + 0.15 * (lv - 1) / 9);
    return clamp(Math.round(b * (1 + 0.25 * r.letters)), HINT_MIN, HINT_MAX);
  }
  const lastLine = () => `${PLAYS[cs.play]} · Challenge Level ${cs.lv} · ${timerName(cs.timer)}`;

  // =====================================================================
  // THE WORDS (made on first use, never before keyrings.js is in: no block list, no game)
  // =====================================================================
  let B = null;
  function builder() {
    if (B) return B;
    const K = window.KR_DATA, BLOCK = new Set(String((K && K.block) || '').split(' ').filter(Boolean));
    if (BLOCK.size < 100 || !window.VAULT_GUESS || !window.KC_DATA) throw new Error('AlphaKeys: the word data is not loaded');
    const WORDS = new Set(), LAD = {}, UP = {}, LVL = {};
    for (let n = 4; n <= 8; n++) { const s = String(window.VAULT_GUESS[n] || ''); for (let i = 0; i + n <= s.length; i += n) { const w = s.slice(i, i + n); if (!BLOCK.has(w)) WORDS.add(w); } }
    for (const l of window.KC_DATA.split('\n')) { const [a, c, , lv] = l.trim().split('|'); if (!a || !c || BLOCK.has(a)) continue; const t = c.split(' '); if (t.length !== 10) continue; LAD[a] = t; UP[a] = t.map(x => x.toUpperCase()); LVL[a] = +lv || 1; WORDS.add(a); }
    const ALL = Object.keys(LAD);
    return (B = { WORDS, LAD, UP, LVL, ALL, ABC: [...new Set(ALL.map(w => w[0]))].sort().join('') }); // ABC: the letters that have words (X joins by itself once it has one)
  }
  const pool = lv => { const b = builder(); return b.ALL.filter(w => b.LVL[w] <= LV[lv].cap); };
  const clash = (a, b) => B.UP[a].includes(b) || B.UP[b].includes(a); // one word is a clue of the other: never in the same game
  // THE LETTER CHOICE. Levels 1 to RUN_TO: ten letters in a row (JM CD-204: 1.1 = 1b). The levels above it: letters spread over the alphabet,
  // some of them hidden (in a straight run a hidden letter gives itself away: F, ?, H). RUN_TO = 10 is the whole switch: every level gets
  // the straight run, and no letter is hidden
  const RUN_TO = 7, straight = lv => lv <= RUN_TO, hidN = lv => straight(lv) ? 0 : LV[lv].hid;
  // the straight run: Q, U, X, Y and Z are skipped (JM CD-202, edit 1.1; X has no words), and W is the end, so there are twelve runs, from A–J
  // to L–W. The next run starts at least three letters away from the last one
  const RUN_SKIP = 'QUXYZ', RUN_AWAY = 3;
  function pickRun(by, last) {
    const abc = Object.keys(by).filter(l => !RUN_SKIP.includes(l)).sort(), all = Array.from({ length: Math.max(0, abc.length - N + 1) }, (_, i) => i), was = abc.indexOf(last);
    const far = all.filter(i => was < 0 || Math.abs(i - was) >= RUN_AWAY), s = far.length ? far : all;
    return s.length ? abc.slice(s[rnd(s.length)]).slice(0, N) : [];
  }
  // the spread letters: by = { letter: words that are free now } → ten letters, A to Z.
  // Three from A–H, three from I–P, three from Q–Z and one from anywhere, so a game climbs the whole alphabet; within a part, a letter's
  // chance grows with the root of its words, so the thin letters come up now and then and S and C don't take over
  function pickLetters(by) {
    const parts = [[], [], []], n = [3, 3, 3]; n[rnd(3)]++; for (const l in by) parts[l < 'I' ? 0 : l < 'Q' ? 1 : 2].push(l);
    const out = [];
    parts.forEach((c, x) => { for (let i = 0; i < n[x] && c.length; i++) { const w = c.map(l => Math.sqrt(by[l].length)); let q = Math.random() * w.reduce((a, b) => a + b, 0), j = 0; while (j < c.length - 1 && (q -= w[j]) > 0) j++; out.push(c.splice(j, 1)[0]); } });
    return out.sort();
  }
  const between = (lo, hi) => [...B.ABC].filter(c => c.charCodeAt(0) > lo && c.charCodeAt(0) < hi).join('');
  const choices = (ls, i) => between(i ? ls[i - 1].charCodeAt(0) : 64, i < ls.length - 1 ? ls[i + 1].charCodeAt(0) : 91);
  const listOf = k => { const u = store.get(k, []); return Array.isArray(u) ? u.filter(w => B.LAD[w]) : []; };
  // STRAIGHT RUN: the memory works per letter. A letter's words are all used once before one of them returns: first the words never played
  // (in any order), then the one played longest ago. Words of the last 60 in PassKeys come after those. Letters with few words choose first
  function drawRun(lv, used, pass) {
    const by = {}, at = new Map(used.map((w, i) => [w, i + 1])), seen = new Set(pass); for (const w of pool(lv)) (by[w[0]] = by[w[0]] || []).push(w);
    const age = w => (seen.has(w) ? 1e6 : 0) + (at.get(w) || 0), last = used.length >= N ? used[used.length - N][0] : '';
    for (let t = 0; t < 60; t++) {
      const ls = pickRun(by, last), got = {};
      for (const l of ls.slice().sort((a, b) => by[a].length - by[b].length)) {
        const w = shuffled(by[l]).sort((a, b) => age(a) - age(b)).find(w => !Object.values(got).some(o => clash(o, w))); if (!w) break; got[l] = w;
      }
      if (Object.keys(got).length === N) return ls.map(l => got[l]);
    }
    return null;
  }
  // SPREAD LETTERS: the latest half of the level's words stays out, and so do the last 60 words seen in PassKeys; less of them only if a part of the
  // alphabet would run dry. A hidden letter always has three possible letters or more, even with both its neighbors known
  function draw(lv) {
    const P = pool(lv), inP = new Set(P), hid = hidN(lv), used = listOf(RECENT_KEY), mine = used.filter(w => inP.has(w)), pass = listOf(PASS_RECENT).slice(-60); let ls = [], can = [], ws = [];
    const run = straight(lv) && drawRun(lv, used, pass); if (run) ws = run; else
    for (const part of [0.5, 0.4, 0.3, 0.15, 0]) {
      const n = Math.floor(P.length * part), late = new Set(n ? mine.slice(-n).concat(pass) : []), by = {}; for (const w of P) if (!late.has(w)) (by[w[0]] = by[w[0]] || []).push(w);
      const ok = () => ls.length === N && can.length >= hid && ws.length === N;
      for (let t = 0; t < 60 && !ok(); t++) {
        ls = pickLetters(by); can = ls.map((_, i) => i).filter(i => choices(ls, i).length >= 3); ws = [];
        for (const l of ls) { const c = by[l].filter(w => !ws.some(o => clash(o, w))); if (!c.length) break; ws.push(c[rnd(c.length)]); }
      }
      if (ok()) break;
    }
    const hs = new Set(shuffled(can).slice(0, hid)); store.set(RECENT_KEY, used.filter(w => !ws.includes(w)).concat(ws));
    return ws.map((a, i) => ({ a, hid: hs.has(i), c: B.LAD[a].slice(LV[lv].from - 1, LV[lv].from - 1 + NC), k: 1, t: 0, shown: hs.has(i) ? [] : [0], raw: [], tries: [], last: 1, letters: 0, lock: 0, done: false, by: '', pts: 0, bt: 0, need: 0 }));
  }

  // =====================================================================
  // THE GAME (M) AND THE WORD BEING WORKED ON (M.rs[M.i])
  // =====================================================================
  let M = null, paused = false, ghost = null, resT = 0, doneAt = 0;
  const R = () => M.rs[M.i], L = () => LV[M.lv];
  (function load() {
    const s = store.get(SAVE_KEY, null), g = s && s.M;
    if (g && LV[g.lv] && PLAYS[g.mode] && g.b && Array.isArray(g.rs) && g.rs.length === N && g.rs[g.i] && g.rs.every(r => r && typeof r.a === 'string' && Array.isArray(r.c) && Array.isArray(r.shown) && Array.isArray(r.raw))) M = g;
  })();
  const duel = () => M.mode === 'duel', perClue = () => M.T[0] === 'c', perGame = () => M.T[0] === 'g';
  const autoClue = () => duel() || perClue() || (M.mode === 'solo' && perGame()); // easier clues turn up by themselves
  const calm = () => M.T === '0' && !duel(); // Untimed without the Bot: the next word waits for the Player
  const byPts = () => duel() && M.wb === 'p';
  const open = () => M.rs.map((r, i) => i).filter(i => !M.rs[i].done);
  const unfinished = () => !!(M && !M.done);
  function save() { store.set(SAVE_KEY, unfinished() ? { M } : null); }
  const unfText = () => `Unfinished ${duel() ? 'Duel' : 'game'} · ${N - open().length} of ${N} letters done · ` + (duel() ? `You ${mainMe()} – ${botFirst()} ${mainBot()}` : plural(M.pm, 'point'));
  const mainMe = () => duel() && !byPts() ? M.lm : M.pm, mainBot = () => byPts() ? M.pb : M.lb;
  const screenOn = () => !SEC.hidden, playOn = () => screenOn() && !$('#akPlay').hidden;
  const modalOpen = () => { const m = $('#modal'); return m && !m.hidden; };
  const live = () => !!M && !M.done && !paused && playOn() && !modalOpen() && !document.hidden;

  function newMatch() {
    const per = perOf(cs.timer), hard = cs.lv > 6;
    M = { mode: cs.play, lv: cs.lv, T: cs.timer, wb: cs.wb, per, left: cs.timer[0] === 'g' ? +cs.timer.slice(1) * 1000 : 0, el: 0, i: 0, pm: 0, pb: 0, lm: 0, lb: 0, sp: 0, hints: 0, spent: 0, coins: 0, hold: 0, key: -9999, done: false,
      b: { at: -1, was: -1, stay: 0, gap: 1200, grace: 0, form: hard ? 0.75 + Math.random() * 0.55 : 0.85 + Math.random() * 0.3 }, rs: draw(cs.lv) };
    for (const r of M.rs) { r.last = M.mode === 'one' ? 1 : L().last; r.need = botNeed(r); }
  }

  // ---------- typing: only the missing letters, or the whole word; the right word counts at its last letter ----------
  const known = (r, j) => r.done || r.shown.includes(j), openN = r => r.a.length - r.shown.length, isHid = r => r.hid && !r.done && !r.shown.includes(0);
  function read(r) { // two readings: a1 = only the missing letters, a2 = the whole word
    const all = [...r.a], raw = r.raw; let k = 0; const a1 = all.map((c, j) => known(r, j) ? c : raw[k++] || ''), a2 = all.map((c, j) => known(r, j) ? c : raw[j] || '');
    const whole = r.shown.length > 0 && raw.some((c, j) => known(r, j)) && raw.every((c, j) => !known(r, j) || c === all[j]);
    return { a: whole ? a2 : a1, hit: a1.join('') === r.a || (whole && a2.join('') === r.a), full: whole ? raw.length >= all.length : a1.every(Boolean) };
  }
  const canType = () => live() && !R().done && !ghost && !M.hold && R().lock <= 0;
  function typeL(c) {
    if (live() && ghost && !R().done && R().lock <= 0) { ghost = null; paintBoxes(); } // a new letter ends the red flash at once
    if (!canType()) return; const r = R(); r.raw.push(c); M.key = M.el; if (!/info|botm/.test(msgKind)) say('');
    const v = read(r); if (v.hit) { solve('me'); return; } snd('key'); paintBoxes(); if (v.full) judge(v.a.join(''));
  }
  function back() { if (!canType()) return; const r = R(); if (r.raw.length) { r.raw.pop(); M.key = M.el; paintBoxes(); } }
  function clearTyped() { if (!canType() || !R().raw.length) return; R().raw = []; snd('key'); paintBoxes(); }
  $('#akX').addEventListener('click', clearTyped);
  // ---------- all the boxes are full, and it is not the word ----------
  function judge(w) {
    const r = R(), free = t => { flashW(w, 'fr', 450); say(t, 'dup', 2400); };
    if (!builder().WORDS.has(w)) { free(`${w} isn't in our word list (free)`); return; }
    if (r.tries.includes(w)) { free(`${w} was tried already (free)`); return; }
    if (r.c.slice(0, r.k).some(c => c.toUpperCase() === w)) { free(`${w} is one of the clues (free)`); return; }
    r.tries.push(w); const bad = (t, ms) => { flashW(w, 'no', 600); say(t, 'bad', ms || 2600); save(); };
    if (duel()) {
      const s = lockS(M.lv); if (!s) { bad(`${w} isn't it`); return; }
      r.lock = r.lockN = s * 1000; bad(`🔒 ${w} isn't it. Wait ${s.toFixed(1)} sec, or try another letter`, Math.max(r.lock, 2200)); paintLock(); return;
    }
    if (r.k < NC) { flashW(w, 'no', 600); nextClue(); say(`${w} isn't it · −${STEP} points, new clue`, 'bad', 2600); save(); return; }
    r.last--; if (r.last < 1) { lose(`${w} isn't it`); return; }
    bad(`${w} isn't it · ${r.last === 1 ? '1 try' : r.last + ' tries'} left`);
  }
  function flashW(w, cls, ms) { R().raw = []; ghost = { w: [...w], cls, ms }; paintBoxes(); shake(); snd('bounce'); }
  function nextClue() { const r = R(); if (r.done || r.k >= NC) return; r.k++; r.t = 0; render('clue'); }
  function askClue() { // 💬 Next clue (Solo and One Guess)
    if (!live() || M.hold || R().done) return; if (duel()) { say('In a Duel the clues turn up by themselves', 'dup', 1800); return; }
    if (R().k >= NC) { say(M.mode === 'one' ? 'That was the last clue: one guess, or pass' : 'That was the last clue for this word', 'dup', 2200); snd('bounce'); return; }
    ghost = null; snd('key'); nextClue(); say(''); save();
  }

  // ---------- moving between the letters ----------
  function go(i) { if (i === M.i || M.rs[i].done) return; R().raw = []; ghost = null; M.i = i; disarmAll(); render('clue'); say(''); }
  function pass(d) { // ⏭ Pass: free, the word keeps its clues and comes back later
    if (!live() || M.hold || R().done) return; if (open().length < 2) { say('This is the last open letter', 'dup', 1800); return; }
    let i = M.i; do i = (i + d + N) % N; while (M.rs[i].done); snd('key'); go(i);
  }
  function goNext() { // after a word: the next open letter, and round again to the first
    if (!M || M.done) return; M.hold = 0; ghost = null; const o = open(); if (!o.length) { endGame('done'); return; }
    const i = o.find(x => x > M.i); M.i = i === undefined ? o[0] : i; render('clue'); save(); if (msgKind !== 'botm') say('');
  }

  // ---------- the end of a word ----------
  function shut(r, by, pts) { r.done = true; r.by = by; r.pts = pts; r.raw = []; r.lock = 0; if (r === R()) { ghost = null; doneAt = Date.now(); disarmAll(); } }
  function after(ms) { M.hold = calm() ? 0 : ms; if (!open().length) endGame('done'); render('pop'); save(); } // while a finished word shows, every clock stands still
  function solve(who) {
    const r = R(), me = who === 'me'; if (r.done) return; const p = worth(me ? r.k : botK(r)); if (me && perClue()) M.sp += Math.max(0, Math.floor((M.per - r.t) / 1000)); shut(r, who, p);
    if (me) {
      M.lm++; M.pm += p; st.solved++; if (r.k === 1) st.first++; plus('#akMePlus', duel() && !byPts() ? '+1' : '+' + p);
      say(duel() ? `✔ ${r.a}: the ${r.a[0]} is yours` + (byPts() ? ` · +${p}` : '') : `✔ ${r.a}: +${p}`, 'good', 1800);
    }
    after(me ? 900 : 1500); if (!M.done) snd(me ? 'word' : 'oppword');
  }
  function lose(why) { const r = R(); if (r.done) return; shut(r, 'none', 0); say(`${why}. The word was ${r.a}.`, 'bad', 2600); after(1700); if (!M.done) snd('lose'); }

  // =====================================================================
  // THE BOT (Duel). It works on one open letter at a time, with its own clues. Each word needs a time drawn at random around the level's
  // pace; at levels 7–10 that varies most, so some words go fast and some hang, and the Bot itself has good and bad days ("form")
  // =====================================================================
  // JM CD-205: 3.4.1: with a very short time per CLUE the Bot was about 50% too fast, so there everything it does takes longer
  const BOT_SLOW = { c2: 1.5, c5: 1.5, c10: 1.25 }, botSlow = () => BOT_SLOW[M.T] || 1;
  const botMean = () => L().pace * 1000 * (M.per / 4000) * M.b.form; // the time a typical word takes it, before botSlow
  function botNeed(r) { const l = L(), v = 1 + (Math.random() + Math.random() - 1) * 1.5 * l.vary; return botSlow() * Math.max(1500 + 250 * r.a.length, botMean() * v); }
  // how long it stays on a word before it gives up and comes back later: the time of its five clues. With a clock per CLUE never less than
  // 1.35 typical words (v20b), or it drops word after word just before solving them, and then solves several in a burst
  const botLimit = () => { const t = M.per * NC + 1500; return perClue() ? botSlow() * Math.max(t, 1.35 * botMean()) : t; };
  const botK = r => Math.min(NC, 1 + Math.floor(r.bt / M.per));
  function botTick(dt) {
    const b = M.b; if (b.gap > 0) { b.gap -= dt; return; }
    if (b.at < 0 || M.rs[b.at].done) { // choose a letter: at levels 1–6 not the Player's, while there is another
      const o = open(), far = i => M.lv > 6 || i !== M.i; let c = o.filter(i => i !== b.was && far(i)); if (!c.length) c = o.filter(far); if (!c.length) c = o;
      b.at = c[rnd(c.length)]; b.stay = 0; b.grace = 0; paintSteps(); return;
    }
    const r = M.rs[b.at]; r.bt += dt; b.stay += dt;
    if (r.bt >= r.need) {
      if (b.at === M.i && R().raw.length && M.el - M.key < 1200 && b.grace < L().grace * 1000) { b.grace += dt; return; } // the Player is typing: it waits a moment
      const i = b.at, mine = i === M.i, p = worth(botK(r)); b.was = i; b.at = -1; b.gap = botSlow() * (700 + rnd(900)); M.lb++; M.pb += p; plus('#akBotPlus', byPts() ? '+' + p : '+1');
      say(`${botE()}${esc(botFirst())} got ${r.a} and keeps the ${r.a[0]}`, 'botm', 2600);
      if (mine) { solve('bot'); return; }
      shut(r, 'bot', p); snd('oppword'); if (!open().length) endGame('done'); render(); paintSteps(i); save();
    } else if (b.stay > botLimit() && open().length > 1) { b.was = b.at; b.at = -1; b.gap = 500; } // stuck: it passes and comes back later
  }

  // =====================================================================
  // DRAWING
  // =====================================================================
  // what the Player can work out about a hidden first letter from the letters known now
  function guessL(i) {
    const kn = j => !isHid(M.rs[j]), code = j => M.rs[j].a.charCodeAt(0); let a = i - 1, b = i + 1; while (a >= 0 && !kn(a)) a--; while (b < N && !kn(b)) b++;
    return between(a >= 0 ? code(a) + (i - a - 1) : 64 + i - a - 1, b < N ? code(b) - (b - i - 1) : 91 - (b - i - 1));
  }
  const orList = s => s.length > 4 ? `${s[0]} to ${s[s.length - 1]}` : s.length > 1 ? `${[...s].slice(0, -1).join(', ')} or ${s[s.length - 1]}` : s;
  function paintSteps(popI) {
    $('#akSteps').innerHTML = M.rs.map((r, i) => {
      const h = isHid(r), on = duel() && M.b.at === i && !r.done, who = { me: 'yours', bot: `${botFirst()}'s`, none: 'not solved' }[r.by];
      return `<button type="button" class="ak-st${r.done ? ` ${r.by} done` : ''}${h ? ' hid' : ''}${i === M.i && !M.done ? ' cur' : ''}${popI === i ? ' pop' : ''}" style="--i:${i}" data-i="${i}" tabindex="-1" title="${r.done ? `${r.a}, ${esc(who)}` : h ? 'Hidden letter: ' + orList(guessL(i)) : 'Go to ' + r.a[0]}">${on ? `<span class="bt" aria-hidden="true">${botAv()}</span>` : ''}<b>${h ? '?' : r.a[0]}</b><small>${r.done ? r.pts : worth(r.k)}</small></button>`;
    }).join('');
  }
  $('#akSteps').addEventListener('click', e => { const b = e.target.closest('.ak-st'); if (b && live() && !M.hold && !R().done) go(+b.dataset.i); });
  function render(why) {
    const r = R(), cw = $('#akCw'); r.seen = 1; paintSteps(why === 'pop' ? M.i : -1);
    $('#akInL').textContent = `Step ${M.i + 1}${innerWidth < 500 ? '/' : ' of '}${N} · ${r.a.length} letters`;
    $('#akInR').innerHTML = isHid(r) ? `<span class="hid">Starts with ${orList(guessL(M.i))}</span>` : `Clue ${r.k} of ${NC}`;
    cw.textContent = r.done ? r.a : r.c[r.k - 1]; cw.className = 'clu-cw' + (r.done ? (r.by === 'me' ? ' ans' : r.by === 'none' ? ' lost' : '') : ''); if (why === 'clue') { void cw.offsetWidth; cw.classList.add('pop'); }
    $('#akWd').innerHTML = `${r.done ? r.pts : worth(r.k)}<small>pts</small>`;
    $('#akOld').innerHTML = [0, 1, 2, 3].map(i => { const on = i < r.k - 1 || (r.done && i < r.k); return `<span class="${on ? '' : 'shut'}">${on ? esc(r.c[i]) : '· · ·'}</span>`; }).join('');
    paintNx(); paintBoxes(why); paintBtns(); paintBar(); paintLock(); if (playOn()) fitBoard();
  }
  function paintNx() { const r = R(); $('#akNx').classList.toggle('off', !autoClue() || r.done || (r.k >= NC && !perClue())); $('#akNx i').style.width = clamp(r.t / M.per * 100, 0, 100) + '%'; }
  function paintBoxes(why) {
    const r = R(), v = read(r).a, me = !r.done && !ghost, cu = me && r.lock <= 0 ? v.findIndex(x => !x) : -1, pop = why === 'pop';
    $('#akBoxes').innerHTML = [...r.a].map((c, j) => {
      let t = v[j], cls = '';
      if (ghost) { t = ghost.w[j]; cls = ghost.cls === 'fr' ? 'ty' : ghost.cls; } else if (r.done) { t = c; cls = r.by === 'me' ? 'ok' : r.by === 'bot' ? 'bt' : 'no'; } else if (known(r, j)) cls = 'kn'; else if (t) cls = 'ty'; else if (j === cu) cls = 'cu';
      if (!t && !j && r.hid && !r.done) { cls += ' hd'; t = '?'; }
      return `<span class="clu-b ${cls}${pop ? ' pop' : ''}" style="${cls === 'ty' ? UI.tileSt(cs.ts, t) : ''}${pop ? `;animation-delay:${j * 40}ms` : ''}">${t || ''}</span>`;
    }).join('');
    $('#akBoxes').classList.toggle('lock', r.lock > 0 && !ghost); $('#akX').hidden = !(me && r.raw.length); $('#akKb').classList.toggle('wait', r.done || r.lock > 0);
  }
  // the lock after a wrong word in a Duel: a ring beside the boxes runs down with the seconds left (JM CD-202: 2.3.2.1)
  function paintLock() { const r = R(), e = $('#akLk'), on = r.lock > 0 && !r.done; e.hidden = !on; if (on) { e.style.setProperty('--p', clamp(r.lock / (r.lockN || 1) * 100, 0, 100)); e.firstElementChild.textContent = (Math.ceil(r.lock / 100) / 10).toFixed(1); } }
  const shake = () => { const e = $('#akBoxes'); e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); };

  // ---------- the buttons (coin buttons: two taps to buy, as in every game) and the drawn keyboard ----------
  const CB = (h, ic, nm, x) => `<button class="btn coinbtn${x ? ' next' : ''}" type="button" data-h="${h}"><span class="ic">${ic}</span><span class="nm">${nm}</span><span class="cp"></span></button>`;
  $('#akKb').innerHTML = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM⌫'].map(r => `<div class="kd-kr">${[...r].map(c => `<button class="kd-k${c === '⌫' ? ' wide' : ''}" type="button" tabindex="-1" data-k="${c}"${c === '⌫' ? ' aria-label="Backspace"' : ''}>${c}</button>`).join('')}</div>`).join('');
  $('#akKb').addEventListener('click', e => { const k = e.target.closest('[data-k]'); if (!k) return; if (k.dataset.k === '⌫') back(); else typeL(k.dataset.k); });
  const disarmAll = () => $$('#alphakeys .btn.armed').forEach(b => UI.armTap(b, 0));
  let btnKey = '';
  function paintBtns() {
    const r = R(), box = $('#akBtns'), key = r.done && calm() && !M.done ? 'go' : M.mode;
    if (key !== btnKey) {
      btnKey = key; box.className = 'clu-btns ' + (key === 'go' ? 'n1' : duel() ? 'n2' : 'n3');
      box.innerHTML = key === 'go' ? '<button class="btn primary go" type="button" id="akGo" data-h="go">▶ Next word</button>' : CB('pass', '⏭', 'Pass', M.mode !== 'one') + (duel() ? '' : CB('next', '💬', 'Next clue', M.mode === 'one')) + CB('let', '🔤', 'Letter');
    }
    if (key === 'go') return;
    const set = (h, t, off) => { const b = $(`#akBtns [data-h=${h}]`); if (!b) return; if (t !== null) b.querySelector('.cp').innerHTML = t; b.classList.toggle('off', !!off); };
    const lb = $('#akBtns [data-h=let]'), hold = lb.classList.contains('armed') && openN(r) > 1; if (!hold) lb.dataset.p = price(r, M.lv); // after the first tap the price stays as shown, even if a new clue turns up
    set('pass', 'free', r.done || open().length < 2); set('next', r.k < NC ? `−${STEP} pts` : 'none', r.done || r.k >= NC); set('let', openN(r) < 2 ? 'none' : hold ? null : '🪙' + lb.dataset.p, r.done || openN(r) < 2);
  }
  $('#akBtns').addEventListener('click', e => {
    const b = e.target.closest('[data-h]'); if (!b) return; const h = b.dataset.h; if (h === 'go') { goNext(); return; }
    if (!live() || M.hold || R().done) return; const r = R();
    if (h === 'pass') { pass(1); return; } if (h === 'next') { askClue(); return; }
    if (openN(r) < 2) { say('The last letter is yours to find', 'dup', 2200); snd('bounce'); return; }
    const p = +b.dataset.p;
    if (UI.coins && UI.coins.bal < p) { disarmAll(); say(`Not enough coins: Letter costs 🪙${p}, you have 🪙${UI.fmtN(UI.coins.bal)}`, 'dup', 2800); snd('bounce'); return; }
    if (!UI.armTap(b, p)) { say(`🔤 Opens one letter · tap again (🪙${p})`, 'info', 2600); return; }
    if (UI.coins && !UI.coins.spend(p, `${NM.alpha} Letter hint`)) return;
    M.hints++; M.spent += p; M.coins -= p; const o = [...r.a].map((c, j) => j).filter(j => !r.shown.includes(j)), j = o.includes(0) ? 0 : o[rnd(o.length)]; // a hidden first letter comes first
    r.shown.push(j); r.letters++; r.raw = []; ghost = null; render(); say(`🔤 ${r.a[j]} is in place`, 'info', 1800); save();
  });

  // ---------- the bar and the notices (they have their own line, so they never cover a clue) ----------
  function paintGame() {
    const d = duel(); $('#akBot').classList.toggle('solo', !d); $('#akBotAv').innerHTML = UI.avC(d ? botAv() : '🔑');
    $('#akBotNm').innerHTML = d ? `<span class="t">${esc(botNm())}</span><span class="lvl-pill" title="Challenge Level">${M.lv}</span>` : '<span class="t">Letters</span>'; $('#akBotNm').title = d ? `${botNm()}, Challenge Level ${M.lv}` : '';
    $('#akMeAv').innerHTML = UI.meWin().av || '🙂'; $('#akMeNm').textContent = (UI.settings().name || '').trim() || 'You';
    for (const p of ['#akMePlus', '#akBotPlus']) $(p).classList.remove('go');
    paintPause();
  }
  let barKey = '';
  function paintBar() {
    const d = duel(), pts = !d || byPts(), u = n => pts ? 'pts' : n === 1 ? 'letter' : 'letters', a = mainMe(), b = mainBot(), k = [a, b, d, pts, M.lm].join();
    if (k !== barKey) { barKey = k; $('#akMeSc').innerHTML = `${UI.fmtN(a)}<small>${u(a)}</small>`; $('#akBotSc').innerHTML = d ? `${UI.fmtN(b)}<small>${u(b)}</small>` : `${M.lm}<small>of ${N}</small>`; }
    const x = M.b.at; $('#akBp').style.width = (d && x >= 0 && !M.done ? clamp(M.rs[x].bt / M.rs[x].need * 100, 0, 100) : 0) + '%'; $('#akBot').classList.toggle('hot', d && x === M.i && !R().done && !M.done);
  }
  let msgKind = '', msgT = 0;
  function say(html, kind, ms) {
    clearTimeout(msgT); msgKind = html ? kind : ''; const m = $('#akMsg'), idle = !html;
    if (idle) html = SEC.classList.contains('km-wide') && M ? `${duel() ? '' : '<kbd>Tab</kbd> or <kbd>→</kbd> next clue · '}<kbd>↓</kbd> pass · <kbd>Esc</kbd> clear · <kbd>Space</kbd> pause` : '';
    m.innerHTML = html ? `<span class="kc-mt ${idle ? 'idle' : kind}">${html}</span>` : ''; const t = m.firstChild;
    if (t) { let f = parseFloat(getComputedStyle(t).fontSize); while ((m.scrollHeight > m.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1) && f > 10) { f -= 0.5; t.style.fontSize = f + 'px'; } }
    if (!idle && ms) msgT = setTimeout(() => say(''), ms);
  }
  function plus(sel, t) { const e = $(sel); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }

  // ---------- ⏸ Pause (in the clock, as in every game), the clocks and the last-15-seconds flash ----------
  function setPause(on) { if (!M || M.done) return; paused = !!on; if (on) { disarmAll(); setFlash(0); save(); } paintPause(); }
  function paintPause() {
    boardEl.classList.toggle('paused', paused); $('#akPz').hidden = !paused; $('#akClkIco').textContent = paused ? '▶️' : '⏸️';
    const b = $('#akClock'); b.title = paused ? 'Resume' : 'Pause: tap the clock (the clock stops and the game is hidden)'; b.setAttribute('aria-label', (paused ? 'Resume, ' : 'Pause, ') + 'clock');
  }
  $('#akClock').addEventListener('click', () => setPause(!paused));
  $('#akPz').addEventListener('click', () => setPause(false));
  // the seconds that flash: the last 10 of the game clock; on a clock per clue PassKeys' rule (c5: 3, c10 and c15: 5, else 10), none on 2 s
  const hotOf = T => ({ c2: 0, c5: 3, c10: 5, c15: 5, c20: 10 })[T] ?? 15;
  let lastT = performance.now(), lastSec = -1, flashSec = 0;
  function tick(dt) {
    if (!M || !playOn()) return; const on = live(), run = on && !M.hold && !R().done;
    if (dt && on) {
      if (ghost && (ghost.ms -= dt) <= 0) { ghost = null; paintBoxes(); }
      if (M.hold > 0) { M.hold -= dt; if (M.hold <= 0) { goNext(); return; } }
    }
    if (dt && run) {
      const r = R(); M.el += dt; if (perGame()) M.left = Math.max(0, M.left - dt);
      if (perGame() && M.left <= 0) { paintClock(true); setFlash(0); endGame('time'); return; }
      for (const x of M.rs) if (x.lock > 0 && (x.lock -= dt) <= 0) { x.lock = 0; if (x === r) paintBoxes(); } paintLock();
      if (autoClue() && (r.k < NC || perClue()) && (r.t += dt) >= M.per) {
        if (r.k < NC) nextClue(); else if (!duel()) { lose("⏱ Time's up"); return; } // the last clue's time is up: the word is lost …
        else { r.t = 0; if (open().length > 1) { pass(1); say('⏱ Time: on to the next letter', 'dup', 1800); } } // … in a Duel it stays open for both sides, and comes back later
      }
      if (duel()) { botTick(dt); if (M.done) return; }
      paintNx(); paintBar();
    }
    paintClock(run && !!dt && !R().done);
  }
  function paintClock(run) {
    const r = R(), T = M.T !== '0', rem = Math.ceil((perGame() ? M.left : perClue() ? Math.max(0, M.per - r.t) : 0) / 1000) || (T ? 0 : Math.floor(M.el / 1000)), hot = hotOf(M.T), c = $('#akClock'), h = run && T && rem <= hot;
    $('#akClk').textContent = fmt(rem); c.classList.toggle('y', h && rem > 10); c.classList.toggle('r', h && rem <= 10);
    if (h && rem !== lastSec && rem > 0) snd(rem <= 10 ? 'tock' : 'tick'); setFlash(h ? rem : 0); lastSec = rem;
  }
  function setFlash(s) {
    if (s === flashSec) return; flashSec = s; boardEl.classList.remove('tf-y', 'tf-r', 'tf-a', 'tf-b');
    if (s >= 1) { void boardEl.offsetWidth; boardEl.classList.add(s > 10 ? 'tf-y' : 'tf-r', s % 2 ? 'tf-a' : 'tf-b'); }
  }
  let hush = false; // for checks only: stops the real clock
  setInterval(() => { const now = performance.now(), d = Math.min(1000, now - lastT); lastT = now; if (!hush) tick(d); }, 100);
  let saveT = 0;
  setInterval(() => { if (unfinished() && playOn() && Date.now() - saveT > 4000) { saveT = Date.now(); save(); } }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && unfinished()) save(); });

  // =====================================================================
  // THE END OF A GAME (settled at once; the results open by themselves a moment later)
  // =====================================================================
  const bestKey = g => `${g.mode || g.play}${g.lv}${g.T || g.timer}`; // Solo and One Guess bests: per Challenge Level and timer
  function endGame(why) {
    if (!M || M.done) return; M.done = true; M.why = why; M.hold = 0; ghost = null; setFlash(0); disarmAll(); const d = duel(); M.n = M.lm; M.all = M.n === N; M.time = Math.round(M.el / 1000); st.games++;
    const a = byPts() ? [M.pm, M.pb, M.lm, M.lb] : [M.lm, M.lb, M.pm, M.pb]; M.win = d ? Math.sign(a[0] - a[1]) || Math.sign(a[2] - a[3]) : 0; M.tie = d && a[0] === a[1] && !!M.win; M.best = false;
    if (d) { st.matches++; if (M.win > 0) st.won++; else if (!M.win) st.drawn++; } else {
      if (M.all) st.ten++; if (!M.hints) st.best = Math.max(st.best, M.pm);
      const k = bestKey(M), o = st.sb[k]; if (!M.hints && M.pm > 0 && (!o || M.pm > o.pts || (M.pm === o.pts && M.time < o.t))) { st.sb[k] = { pts: M.pm, t: M.time }; M.best = true; }
    }
    M.earn = d ? (M.win > 0 ? WIN : M.win || !(M.pm + M.pb) ? 0 : DRAW) : Math.min(SOLO_MAX, Math.floor(M.pm / PER_COIN));
    M.speed = d || !M.all || M.T === '0' ? 0 : perGame() ? Math.min(SPEED_MAX, Math.floor(M.left / 1000)) : Math.min(SPEED_MAX, M.sp, Math.floor(SPEED_PER_MIN * +M.T.slice(1) * N / 60));
    if (UI.coins) { if (M.earn) UI.coins.add(M.earn, `${NM.alpha}: ${d ? 'Duel ' + (M.win > 0 ? 'won' : 'drawn') : plural(M.pm, 'point')}`); if (M.speed) UI.coins.add(M.speed, `${NM.alpha}: speed`); }
    M.coins += M.earn + M.speed; saveSt(); save(); history(); UI.lobby();
    const good = d ? M.win > 0 : M.all; snd(good ? 'win' : d ? (M.win ? 'lose' : 'draw') : M.n ? 'word' : 'lose');
    if (why === 'time') { say("⏱ Time's up", 'bad'); render(); $('#akKb').classList.add('wait'); }
    const g = M; clearTimeout(resT); resT = setTimeout(() => { if (M !== g || !playOn()) return; showRes(); if (good && !night() && !reduceMotion()) confetti(); }, why === 'time' ? 1500 : 1300);
  }
  function confetti() {
    const c = document.createElement('div'); c.className = 'kr-confetti';
    c.innerHTML = Array.from({ length: 40 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:${['#f5b300', '#2c6bd8', '#1e9e4a', '#e0457b', '#7b4fc4'][k % 5]};animation-delay:${(Math.random() * 0.5).toFixed(2)}s"></i>`).join('');
    document.body.appendChild(c); setTimeout(() => c.remove(), 2600);
  }
  function winHtml() {
    if (duel()) { const a = mainMe(), b = mainBot(), hi = M.win < 0 ? `${b}–${a}` : `${a}–${b}`; return M.win ? UI.winLine(M.win > 0 ? Object.assign(UI.meWin(), { score: hi }) : { av: botAv(), who: esc(botNm()), score: hi }) : UI.winLine({ draw: true, score: hi }); }
    const big = M.best && M.pm ? 'NEW BEST!' : M.all ? 'ALL TEN!' : `${M.n} OF ${N} LETTERS`, sc = plural(M.pm, 'pt');
    return `<span class="ob-h" role="status" aria-label="${big}, ${sc}"><span class="ob-line" aria-hidden="true"><span class="ob-av">${UI.meWin().av || ''}</span><b class="ob-v">${big}</b><span class="ob-sym">${M.best ? '🏆' : '🔑'}</span><span class="ob-sc">${sc}</span></span></span>`;
  }
  const kOf = r => r.by === 'bot' ? botK(r) : r.k;
  function history() {
    if (!UI.history) return; const d = duel();
    const rows = M.rs.map(r => `<tr><td><b>${r.a}</b></td><td>${r.by === 'me' ? r.pts : 0}</td>${d ? `<td>${r.by === 'bot' ? r.pts : 0}</td>` : ''}<td>${/me|bot/.test(r.by) ? 'clue ' + kOf(r) : '✗'}</td></tr>`).join('');
    const html = `<div class="overbar kc-hist-over">${winHtml()}</div>
      <table class="score-table kc-hist-t"><tr><th>Word</th><th>You</th>${d ? `<th>${esc(botFirst())}</th>` : ''}<th>Solved on</th></tr>${rows}<tr class="total"><td>Points</td><td>${M.pm}</td>${d ? `<td>${M.pb}</td>` : ''}<td></td></tr>${d ? `<tr class="total"><td>Letters</td><td>${M.lm}</td><td>${M.lb}</td><td></td></tr>` : ''}</table>
      <p class="help-note">⏱ ${fmt(M.time)}${M.hints ? ` · 💡 ${plural(M.hints, 'hint')}` : ''}${d ? ` · ${winRule()}` : ''}</p>`;
    const res = M.win > 0 ? 'won' : M.win ? 'lost' : 'drawn';
    UI.history.add({ g: 'alpha', win: d ? M.win > 0 : M.all, title: `${NM.alpha} · ${d ? 'Duel ' + res : PLAYS[M.mode]}`, sub: [d ? `vs ${botNm()}` : PLAYS[M.mode], `Challenge Level ${M.lv}`, timerName(M.T)].join(' · '),
      score: d ? `${mainMe()}–${mainBot()}` : `${plural(M.pm, 'point')} · ${M.n} of ${N} letters`, coins: M.coins, html, pts: M.pm, res: d && !M.win ? 'tie' : undefined });
  }
  const winRule = () => M.wb === 'p' ? 'most points win' : 'most letters win';
  function showRes() {
    if (!M || !M.done) return; const d = duel(); try { builder(); } catch (e) { /* the clues on view are still shown */ }
    UI.showScreen('alphakeys'); part('akRes'); setHead(innerWidth < 420 ? 'Results' : `${PLAYS[M.mode]} · results`); $('#akWin').innerHTML = winHtml();
    const pill = (e, t, mk) => `<span class="kc-pill${mk ? ' mk' : ''}"><span class="e">${e}</span> ${t}</span>`, b = !d && st.sb[bestKey(M)], other = byPts() ? `Letters ${M.lm}–${M.lb}` : `Points ${M.pm}–${M.pb}`;
    const coins = [d ? (M.earn ? `Duel ${M.win > 0 ? 'win' : 'draw'} +${M.earn}` : 'No win coins') : `Points +${M.earn}`, M.speed ? `Speed +${M.speed}` : '', M.spent ? `Hints −${M.spent}` : ''].filter(Boolean).join(' · ');
    $('#akSum').innerHTML = pill('⏱', fmt(M.time)) + (d ? pill('⚖️', (M.tie ? 'Tie on ' + (byPts() ? 'points' : 'letters') + '. ' + other : other), M.tie) : pill('🔤', `${M.n} of ${N} letters`)) + (b ? pill('🏆', `Best, level ${M.lv}: ${plural(b.pts, 'pt')}`, M.best) : '') + pill('💡', plural(M.hints, 'hint')) + `<span class="kc-pill">🪙 ${coins}</span>` + UI.coinBal();
    const f = L().from - 1;
    $('#akRList').innerHTML = M.rs.map(r => {
      const all = (B && B.LAD[r.a]) || r.c, off = all === r.c ? 0 : f, ok = /me|bot/.test(r.by), seen = r.seen ? r.k : 0;
      return `<details class="clu-rw ${r.by || 'none'}"><summary><span class="cv" aria-hidden="true"></span><span class="an"><span class="ak-lt">${r.a[0]}</span>${r.a}<small>${ok ? `${r.by === 'bot' ? esc(botFirst()) + ' ' : ''}solved on clue ${kOf(r)}` : 'not solved'}${r.hid ? ' · hidden letter' : ''}${r.tries.length ? ` · ${r.tries.join(', ')}` : ''}</small></span><span class="pt"><b>${r.pts}</b>${r.by === 'bot' ? `${botE()}${esc(botFirst())}` : r.by === 'me' ? `<span class="e">${UI.meWin().av || '🙂'}</span> You` : 'Nobody'}</span></summary>
        <div class="all">${all.map((c, i) => i >= off && i < off + seen ? `<b>${esc(c)}</b>` : `<span class="un">${esc(c)}</span>`).join(' · ')}</div></details>`;
    }).join('');
    requestAnimationFrame(() => UI.fitOver($('#akWin'))); $('#akRMain').scrollTop = 0; fit();
  }

  // =====================================================================
  // SCREENS, SETUP AND THE LOBBY
  // =====================================================================
  function setHead(sub) { $('#akSub').textContent = sub; document.title = `${NM.alpha} · ${NM.suite} ${UI.APP_VER}`; }
  function part(id) { for (const p of ['akSetup', 'akPlay', 'akRes']) $('#' + p).hidden = p !== id; }
  function notReady() { openModal(`<h2>${NM.alpha} isn't ready</h2><p>Its word data didn't load. Close the app, open it again and try once more.</p><div class="row"><button class="btn primary" data-a="close">OK</button></div>`); $('#sheet').onclick = ev => { if (ev.target.closest('[data-a="close"]')) closeModal(); }; }
  function showSetup() { UI.showScreen('alphakeys'); part('akSetup'); setHead('Setup'); paintSetup(); $('#akSetup').scrollTop = 0; fit(); }
  function showPlay() {
    if (!M) return; if (M.done) { showRes(); return; }
    try { builder(); } catch (e) { notReady(); return; }
    ghost = null; paused = false; doneAt = Date.now(); btnKey = ''; barKey = ''; lastSec = -1;
    UI.showScreen('alphakeys'); part('akPlay'); setHead(`${PLAYS[M.mode]} · ${innerWidth < 340 ? M.lv : innerWidth < 500 ? 'Level ' + M.lv : lvName(M.lv)}`);
    fit(); paintGame(); if (R().done && !calm()) goNext(); else render(); say(''); tick(0); requestAnimationFrame(fit);
  }
  function goLobby() { setFlash(0); save(); document.title = `${NM.suite} · ${UI.APP_VER}`; UI.goHome(); }
  function start() {
    openModal('<div class="loading">Picking the words…</div>', '', { close: false });
    setTimeout(() => {
      closeModal(); try { builder(); } catch (e) { notReady(); return; }
      clearTimeout(resT); newMatch(); save(); UI.lobby(); showPlay(); render('clue');
      say(duel() ? `Solve a word first and its ${byPts() ? 'points are' : 'letter is'} yours` : M.mode === 'one' ? 'One guess per clue. 💬 brings an easier one' : autoClue() ? 'Easier clues turn up by themselves' : 'No hurry: tap 💬 for an easier clue', 'info', 4000);
    }, 30);
  }
  function newGame() {
    if (!unfinished()) { start(); return; }
    openModal(`<h2>Start a new ${NM.alpha} game?</h2><p>Your unfinished ${duel() ? 'Duel will end and count as a Duel lost' : 'game will end'}.</p>
      <div class="row"><button class="btn" data-a="no">Cancel</button><button class="btn primary" data-a="yes">Start new</button></div>`);
    $('#sheet').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; closeModal(); if (b.dataset.a === 'yes') { abandon(); start(); } };
  }
  function abandon() { if (!unfinished()) return; if (duel()) st.matches++; st.games++; M.done = true; saveSt(); store.set(SAVE_KEY, null); }

  $('#akLv').innerHTML = Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}">${lvName(i + 1)}</option>`).join('');
  const optT = (p, f) => TIMERS.filter(t => t[0][0] === p).map(([v, l]) => `<option value="${v}">${f(l)}${v === DEF.timer ? ' (default)' : ''}</option>`).join('');
  $('#akTm').innerHTML = `<optgroup label="One clock for the GAME">${optT('g', l => l.replace(' per GAME', ''))}</optgroup><optgroup label="A clock per CLUE">${optT('c', l => l)}</optgroup><optgroup label="No clock">${optT('0', l => l)}</optgroup>`;
  if (UI.btnOpts) $('#akBs').innerHTML = UI.btnOpts();
  $('#akTs').innerHTML = UI.tileOpts();
  function paintLooks() { if (UI.setLook) UI.setLook(SEC, cs.bs); UI.setTiles(SEC, cs.ts); }
  const CAPS = ['', 'everyday words', 'everyday and common words', 'words, hard ones too'];
  function paintSetup() {
    for (const b of $$('#akPlayS button')) { const on = b.dataset.v === cs.play; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    if (!B) setTimeout(() => { if (B) return; try { builder(); } catch (e) { return; } if (screenOn() && !$('#akSetup').hidden) paintSetup(); }, 60); // the screen first, then the words and their count
    $('#akTm').value = cs.timer; $('#akLv').value = String(cs.lv); $('#akBs').value = cs.bs; $('#akTs').value = cs.ts; $('#akWb').value = cs.wb;
    const l = LV[cs.lv], o = rival(cs.lv), T = cs.timer, s = perOf(T) / 1000, pc = T[0] === 'c';
    const pace = pc ? `${s} sec for each clue.` : cs.play === 'one' || (cs.play === 'solo' && T === '0') ? 'New clues only when you ask, or after a wrong word.' : `A new clue every ${s} sec.`;
    const what = `${B ? UI.fmtN(pool(cs.lv).length) + ' ' + CAPS[l.cap] : 'Ten words'}. ${hidN(cs.lv) ? `${hidN(cs.lv)} first letters hidden.` : straight(cs.lv) ? 'Ten letters in a row.' : 'All first letters shown.'} ${pace}`;
    $('#akDesc').innerHTML = cs.play === 'duel' ? `<span class="km-rv">${o.a}</span> Challenge Level ${cs.lv}: <b>${esc(o.n)}</b> races you for the ten letters. ${what}` : cs.play === 'one' ? `<span class="km-rv">🎯</span> One Guess: one guess for every clue. ${what}` : `<span class="km-rv">🧩</span> Solo: ten letters for as many points as you can. ${what}`;
    $('#akOptsSum').textContent = `Duel: most ${cs.wb === 'p' ? 'points' : 'letters'} win`;
    const unf = unfinished(); $('#akSetUnf').hidden = !unf; if (unf) $('#akSetUnfTxt').textContent = unfText();
    $('#akStart').textContent = unf ? '🆕 New Game' : `▶ Start ${NM.alpha}`; $('#akStart').classList.toggle('primary', !unf);
    const pct = st.matches ? Math.round(100 * st.won / st.matches) + '%' : '–', b = cs.play !== 'duel' && st.sb[bestKey(cs)];
    $('#akStats').innerHTML = st.games
      ? [[UI.fmtN(st.games), 'Games'], [pct, 'Duels won'], [st.best ? UI.fmtN(st.best) : '–', 'Best score'], [UI.fmtN(st.ten), 'All ten solved'], [UI.fmtN(st.first), 'Solved on clue 1'], ...(cs.play === 'duel' ? [] : [[b ? plural(b.pts, 'pt') : '–', `Best: ${PLAYS[cs.play]}, level ${cs.lv}`]])].map(([v, t]) => `<div class="vt-st"><b>${v}</b><span>${t}</span></div>`).join('')
      : '<p class="vt-none">No games played yet. Pick your settings and start.</p>';
    paintLooks();
  }
  $('#akPlayS').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; cs.play = b.dataset.v; saveCs(); paintSetup(); UI.lobby(); });
  const onCh = (id, f) => $(id).addEventListener('change', e => { f(e.target.value); saveCs(); paintSetup(); UI.lobby(); });
  onCh('#akTm', v => { cs.timer = v; }); onCh('#akLv', v => { cs.lv = +v; }); onCh('#akBs', v => { cs.bs = v; }); onCh('#akTs', v => { cs.ts = v; }); onCh('#akWb', v => { cs.wb = v; });
  $('#akStart').addEventListener('click', newGame);
  $('#akSetResume').addEventListener('click', () => { if (unfinished()) showPlay(); });
  $('#akNext').addEventListener('click', start);
  $('#akResLobby').addEventListener('click', goLobby);
  $('#akResSetup').addEventListener('click', showSetup);
  $('#akMenu').addEventListener('click', goLobby);
  $('#akNewG').addEventListener('click', newGame);
  $('#akSet').addEventListener('click', () => { setFlash(0); save(); showSetup(); });
  $('#akHelp').addEventListener('click', help);
  $('#akCard').addEventListener('click', e => { if (!e.target.closest('button')) showSetup(); });
  $('#akResumeBtn').addEventListener('click', () => { if (unfinished()) showPlay(); });
  $('#akNewBtn').addEventListener('click', newGame);
  $('#akSetupBtn').addEventListener('click', showSetup);
  paintLooks();

  // ---------- keys (computers) ----------
  const inField = e => e.target && e.target.closest && e.target.closest('input, select, textarea');
  document.addEventListener('keydown', e => { // on the results, Enter twice = 🆕 New Game, the suite standard
    if (!screenOn() || $('#akRes').hidden || modalOpen()) return;
    if (e.key === 'Enter' && !e.repeat && !inField(e)) { e.preventDefault(); if (UI.armEnter) UI.armEnter($('#akNext')); else $('#akNext').click(); return; }
    if (UI.scrollList) UI.scrollList(e, $('#akRList'));
  });
  document.addEventListener('keydown', e => {
    if (!playOn() || !M || M.done || modalOpen() || e.ctrlKey || e.metaKey || e.altKey || inField(e)) return; const k = e.key;
    if (k === ' ') { e.preventDefault(); if (!e.repeat) setPause(!paused); return; }
    if (paused) return; // Tab works the menus again while the game is paused
    if (k === 'Enter') { e.preventDefault(); if (!e.repeat && R().done && calm() && Date.now() - doneAt > 500) { if (UI.armEnter) UI.armEnter($('#akGo')); else goNext(); } return; }
    if ((k === 'Tab' && !e.shiftKey) || k === 'ArrowRight') { e.preventDefault(); if (!e.repeat) askClue(); return; } // JM CD-202: 1.1.1.1.1.1
    if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); if (!e.repeat) pass(k === 'ArrowDown' ? 1 : -1); return; }
    if (k === 'Backspace') { e.preventDefault(); back(); return; }
    if (k === 'Escape' && R().raw.length) { e.preventDefault(); clearTyped(); return; }
    if (/^[a-z]$/i.test(k) && !e.repeat) {
      e.preventDefault(); const c = k.toUpperCase(), b = $(`#akKb [data-k="${c}"]`);
      if (b) { b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 120); }
      typeL(c);
    }
  });

  // ---------- layout ----------
  const side = () => innerHeight < 560 && innerWidth > innerHeight && innerWidth >= 540; // a phone on its side: the clues left, the keys right
  const shrink = (e, min) => { e.style.fontSize = ''; let f = parseFloat(getComputedStyle(e).fontSize); while (e.scrollWidth > e.clientWidth && f > min) { f -= 0.5; e.style.fontSize = f + 'px'; } };
  function fitBoard() {
    if (!M) return; const n = R().a.length, big = innerWidth >= 700 && !side(), short = SEC.classList.contains('clu-short');
    // the boxes, and to their right one place for the ✕ or the lock's ring; that place is always kept, so nothing moves (as in PassKeys)
    const bxs = $('#akBoxes'), W = bxs.parentNode.clientWidth, top = side() ? 36 : short ? 38 : SEC.classList.contains('clu-low') ? 46 : big ? 58 : 48, xw = W < 330 ? 36 : 42, size = (w, g) => clamp(Math.floor((w - g * (n - 1)) / n), 24, top);
    let g = 5, bw = size(W, g), pad = 0; if ((W - bw * n - g * (n - 1)) / 2 < xw + 8) { pad = xw + 8; if (size(W - pad, g) < 34) g = 3; bw = size(W - pad, g); }
    bxs.style.setProperty('--bx', bw + 'px'); bxs.style.gap = g + 'px'; bxs.style.paddingRight = pad + 'px';
    const bh = bw * 1.08, xh = clamp(bh, 34, 44), x0 = (W - pad + bw * n + g * (n - 1)) / 2 + 8;
    for (const [e, w, h] of [[$('#akX'), xw, xh], [$('#akLk'), xw, xw]]) { e.style.width = w + 'px'; e.style.height = h + 'px'; e.style.left = x0 + 'px'; e.style.top = 2 + (bh - h) / 2 + 'px'; }
    shrink($('#akCw'), 14); $$('#akOld span').forEach(s => shrink(s, 9)); shrink($('#akInR'), 9);
  }
  function fit() {
    if (!screenOn()) return; const w = innerWidth, h = innerHeight, sd = side(), wide = w >= 700 && w > h && !sd, t = (c, on) => SEC.classList.toggle(c, on);
    t('km-wide', wide); t('km-phone', w < 500); t('clu-side', sd); t('clu-big', w >= 700 && !sd); t('clu-low', wide && h < 820); t('clu-tab', w >= 700 && !wide && !sd); t('clu-short', h < 700 && !sd); t('clu-xs', h < 600); t('clu-tiny', w < 340);
    if (!$('#akPlay').hidden && M) fitBoard();
    if (!$('#akRes').hidden && M && M.done) UI.fitOver($('#akWin'));
  }
  window.addEventListener('resize', fit);

  // ---------- How To Play ----------
  function help() {
    const sec = UI.helpSec, locks = [4, 5, 6, 7, 8, 9, 10].map(l => `${lockS(l).toFixed(1)}`).join(', ');
    openModal(`<h2 class="mk-title">How To Play ${NM.alpha} <span class="chip">${UI.APP_VER}</span></h2>
      <p>Ten words, ten different first letters, always in <b>alphabetical order</b>. At levels 1–${RUN_TO} they are ten letters in a row. Every word opens with a one-word clue, and easier clues follow. Solve it on the first clue for <b>10 points</b>, then 8, 6, 4 and 2.</p>
      <p class="help-note">Tap a heading to open it.</p>
      ${sec('The Basics', `
        <li>Open ${NM.alpha} from its card in the ${NM.suite} Lobby: <b>🆕 New Game</b> starts at once with your last settings, <b>⚙ Setup</b> (or a tap on the card) shows the settings first, and <b>▶ Resume</b> appears while a game is unfinished.</li>
        <li>The ten <b>steps</b> show the first letters. The small number is what a letter is worth now. A gold edge marks where you are. Green = yours, purple = the Bot's, red = not solved.</li>
        <li><b>The letters:</b> at levels 1–${RUN_TO} every game is a straight run, such as F, G, H, I, J and so on, from a new starting letter each time. Q, U, X, Y and Z are left out: too few words start with them.${RUN_TO < 10 ? ` From level ${RUN_TO + 1} the letters are spread over the whole alphabet, and some are hidden.` : ''}</li>
        <li>The newest clue is large, the earlier ones stay below it. Each word has <b>five clues</b>, the hardest first.</li>
        <li><b>Typing:</b> type the missing letters, or simply the whole word. The right word counts <b>at its last letter</b>, without Enter. <b>⌫</b> takes back one letter, the <b>✕</b> beside the boxes takes back all of them.</li>
        <li><b>⏭ Pass</b> is free: it moves to the next open letter, and the word comes back later with its clues as you left them. You can also tap any open step.</li>`)}
      ${sec('Solo, One Guess and Duel', `
        <li><b>🧩 Solo:</b> easier clues turn up by themselves; a thin blue line shows when the next one is due. In an Untimed game they come only when you ask.</li>
        <li><b>🎯 One Guess:</b> you get <b>one guess for every clue</b>. A new clue comes only after a wrong word or when you press <b>💬 Next clue</b>, so there is no rush. A wrong word on the fifth clue loses the word.</li>
        <li><b>⚔ Duel:</b> you and the Bot race for the same ten letters. Whoever solves a word first keeps its letter.</li>`)}
      ${sec('Wrong words', `
        <li><b>Solo and One Guess:</b> the next clue turns up, so the word is worth ${STEP} points less.</li>
        <li><b>On the last clue</b> Solo gives 3 tries at levels 1–3, 2 at levels 4–6 and 1 at levels 7–10. One Guess gives one, at every level.</li>
        <li><b>Duel:</b> the word is <b>locked for you</b> for a moment, on purpose. A small ring beside the boxes counts down, and you can work on another letter meanwhile. No lock at levels 1–3; then ${locks} seconds at levels 4 to 10.</li>
        <li><b>Free, nothing happens:</b> a word that isn't in our list, a word already tried, and a word that is a clue on view.</li>`)}
      ${sec('⚔ The Duel', `
        <li><b>Most letters win</b>; if both sides have the same number, points decide. Setup › More options can turn that around: <b>most points win</b>, and letters break the tie.</li>
        <li>Each side has its own clues. The Bot's picture stands on the step it is working on, and the thin line in its box shows how far it is. The box pulses when the Bot is on your word.</li>
        <li>At levels 1–6 the Bot stays off your word while another one is open. If you are typing when it finds your word, it waits for you: 3 seconds at levels 1–4, 2 at levels 5–7, 1 at levels 8–10.</li>
        <li>Each Challenge Level has its own rival (Benny Bear at 1 … Professor Hoot at 10). It has good and bad days like anyone, above all from level 7.</li>`)}
      ${RUN_TO > 9 ? '' : sec('Hidden letters', `
        <li>From level 8 some steps show a <b>?</b> instead of their letter: 3 at level 8, 4 at level 9 and 5 at level 10. Work it out from its neighbors: between F and K it is G, H, I or J. The yellow line says which letters are possible.</li>
        <li>There are always at least three possible letters.</li>`)}
      ${sec('Timer and Pause', `
        <li><b>Per GAME</b> (1, 2, 3 or 5 min; 2 is the default): one clock for all ten words. New clues come every 3, 4, 5 or 7 seconds. It stands still while a finished word shows.</li>
        <li><b>Per CLUE</b> (2, 5, 10, 15, 20 or 30 sec): when a clue's time is up, the next clue turns up. After the last clue the word is lost; in a Duel you move on instead, and the word stays open for both sides. In One Guess it works the same way.</li>
        <li><b>Untimed:</b> no clock. After each word, <b>▶ Next word</b> goes on. In a Duel a new clue still comes every ${perOf('0') / 1000} seconds.</li>
        <li>In the last 15 seconds the board flashes <b>yellow</b> (15 to 11), then <b>red</b> (10 to 1); with 20 seconds per clue only the last 10 flash, with 10 or 15 seconds the last 5, with 5 seconds the last 3, with 2 seconds none.</li>
        <li><b>⏸ Pause lives in the clock</b>: tap the clock (or press <b>Space</b>) to stop it (and the Bot) and hide the game. Tap anywhere on the board to resume.</li>`)}
      ${sec('Challenge Levels', `
        <li><b>1 · Apprentice</b> to <b>10 · Master</b> (3 is the standard). Higher levels start with harder clues, leave the easiest ones out, hide some first letters and bring a quicker Bot.</li>
        <li><b>The words:</b> everyday words at levels 1–4, common words as well at levels 5–7, and the hard ones only from level 8.</li>
        <li>The words are the same as in ${NM.clues}. A word you have just seen, here or there, stays away for a good while. At levels 1–${RUN_TO} a letter's words are all used once before one of them returns.</li>`)}
      ${sec('Hints', `
        <li><b>🔤 Letter</b> opens one letter (a hidden first letter comes first) and takes <b>two taps</b>: the first shows the price, the second buys it. The last letter is always yours to find.</li>
        <li><b>What it costs:</b> 🪙${HINT_MIN} to 🪙${HINT_MAX}. The price goes up with every clue, with every letter already in place, for shorter words and at higher Challenge Levels, and by a quarter for each Letter you bought for the same word.</li>`)}
      ${sec('Coins', `
        <li><b>Solo and One Guess</b> pay <b>🪙1 for every ${PER_COIN} points</b>, ${SOLO_MAX} a game at most.</li>
        <li><b>Duel:</b> a win pays <b>🪙${WIN}</b>, a draw <b>🪙${DRAW}</b> (nothing if nobody solved a word).</li>
        <li><b>Speed coins:</b> solve all ten in a timed Solo or One Guess game, and the seconds left pay 🪙1 each (${SPEED_MAX} a game at most, and never more than ${SPEED_PER_MIN} per minute of the clock).</li>`)}
      ${sec('Keys (computers)', `
        <li>Type the letters · <b>Tab</b> or <b>→</b> next clue · <b>↓</b> pass (<b>↑</b> goes back) · <b>Backspace</b> deletes · <b>Esc</b> clears what you typed · <b>Space</b> pause · in an Untimed game, <b>Enter twice</b> = next word · on the results, <b>Enter twice</b> = New Game.</li>`)}
      ${sec('Setup, results and Your Stats', `
        <li><b>Setup:</b> Play, Tile Colors (nine looks for the letters you type), Button Colors, Timer and Challenge Level. Under <b>▸ More options</b>: who wins a Duel.</li>
        <li>Tap a word in the results to see all ten of its clues (the ones you saw are bold).</li>
        <li>Games, Duels won, your best scores (without bought hints), games with all ten solved and words solved on clue 1 are kept on this device. Every game also goes into <b>📜 Game History</b>.</li>`)}
      <div class="row"><button class="btn primary" data-a="close">OK</button></div>`);
    $('#sheet').onclick = e => { if (UI.helpClick && UI.helpClick(e)) return; if (e.target.closest('[data-a="close"]')) closeModal(); };
  }

  window.AlphaKeys = {
    setup: showSetup, newGame, help,
    lobby: () => ({ games: st.games, played: st.matches, pct: st.matches ? Math.round(100 * st.won / st.matches) : 0, best: st.best, unf: unfinished() ? unfText() : '', last: lastLine(), fresh: !st.games }),
    _t: { M: () => M, R, cs, st, LV, TIMERS, builder, pool, draw, pickLetters, pickRun, hidN, botNeed, botSlow, botLimit, choices, guessL, clash, price, lockS, tick, typeL, pass, askClue, go, goNext, start, abandon, newMatch, endGame, showPlay, showRes, render, open, read, setPause, say, hush: v => { hush = v; } } // for checks only
  };
  if (UI.lobby) UI.lobby();
})();
