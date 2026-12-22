/* Master Keys — KeyMates (v15, Game Plan G4; JM CD-179: "1" = the Phase A plan's recommended answers).
   Words have mates. Two modes in v15:
   🔗 Pairs (JM's design): gold LOCK tiles (Lexicon answers, fixed, left) and steel KEY tiles (their mates, right, shuffled).
      Drag a key onto another row, or tap two keys, and they SWAP. ✔ Check locks every right row (3 points on the 1st Check,
      2 on the 2nd, then 1). Checks are the lives. A game is 3 rounds (Auto).
   🎯 Meaning: a word and 4 meanings; tap the right one (1 point). A game is 10 words (Auto). The wrong meanings are other
      Lexicon words' mates of a similar word level, never one of the word's own clues.
   🗂️ Groups of 4 waits for its hand-made boards (24 reviewed Sets, KG batches): Setup shows "coming soon".
   Solo (calm, no Bot; the default) or Duel (race a Bot rival on the same board). Mates come from lexicon.js (ACTIVE clue sets
   only): short, plain clues (1 word at Challenge Levels 1–4, up to 2 after), no blanks, quotes, "?" or reverse clues, never
   containing the answer, and never a mate that fits two answers of the same round. The last 60 answers don't come back soon.
   Storage: settings 'cd.km.settings', stats 'cd.km.stats', the unfinished game 'cd.km.save', recent answers 'cd.km.recent'. */
'use strict';
(function () {
  const UI = window.CDUI, E = window.Engine, K = window.KR_DATA || {};
  if (!UI || !E || !document.getElementById('keymates')) return;
  const { $, esc, store, openModal, closeModal } = UI;
  const NM = Object.assign({ suite: 'Master Keys', mates: 'KeyMates' }, window.MK_NAMES || {});
  const snd = n => { if (UI.sound) UI.sound.play(n); };
  const $$ = s => [...document.querySelectorAll(s)];
  const SEC = $('#keymates'), bd = $('#kmBd'), boardEl = $('#kmBoard');
  const night = () => document.documentElement.dataset.screen === 'night';
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- settings and stats ----------
  const DEF = { mode: 'pairs', play: 'solo', lv: 3, timer: 0, bs: 'b', rounds: 'auto', pairs: 'auto', ck: 'auto', words: 'auto', sHint: 'free' };
  const ks = Object.assign({}, DEF, store.get('cd.km.settings', {}));
  // Groups of 4 opens once 24 reviewed Sets are live (CD-179: 2.3a); until keymates-groups.js ships, the count accepted so far
  // (KG01: 10 Sets, CD-180) shows in Setup
  const GROUPS_NEED = 24, GROUPS_ACCEPTED = 10, groupsReady = () => (Array.isArray(window.KM_GROUPS) ? window.KM_GROUPS.length : GROUPS_ACCEPTED);
  if (ks.mode === 'groups' && groupsReady() < GROUPS_NEED) ks.mode = 'pairs';
  const saveKs = () => store.set('cd.km.settings', ks);
  const blankSt = () => ({ games: 0, matches: 0, won: 0, drawn: 0, bestPairs: 0, pairsLocked: 0, meanRight: 0, clean: 0, sb: {} });
  const st = Object.assign(blankSt(), store.get('cd.km.stats', {}));
  const saveSt = () => store.set('cd.km.stats', st);
  const SAVE_KEY = 'cd.km.save', RECENT_KEY = 'cd.km.recent', RECENT_N = 60;
  const TIMERS = [[0, 'Untimed'], [60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min']];
  const timerName = t => (TIMERS.find(x => x[0] === +t) || TIMERS[0])[1];
  const MODES = { pairs: ['🔗', 'Pairs'], groups: ['🗂️', 'Groups of 4'], mean: ['🎯', 'Meaning'] };
  // the Challenge Level table (Phase A plan § 5; the play test tunes it)
  const LV_PAIRS = [4, 5, 5, 6, 6, 6, 7, 7, 8, 8];
  const LV_CHECKS = [5, 5, 5, 4, 4, 4, 4, 3, 3, 3];
  const LV_CAP = [1, 1, 2, 2, 2, 3, 3, 4, 4, 5]; // the hardest Lexicon word level at each Challenge Level
  const LV_IND = [0, 0, 0, 0, 0, 0, 0.25, 0.5, 0.75, 0.9]; // the share of Indirect mates
  const LV_MAXW = [1, 1, 1, 1, 2, 2, 2, 2, 2, 2]; // the most words in a mate
  const LV_KIND = ['1-word Literal mates', '1-word Literal mates', '1-word Literal mates', '1-word Literal mates', '1–2-word Literal mates', '1–2-word Literal mates', 'Literal + some Indirect mates', 'mixed mates', 'mostly Indirect mates', 'Indirect (figurative) mates'];
  const BOT_PAIR = [22, 20, 18, 16, 14, 12, 10, 9, 8, 7]; // the Bot claims a pair about every … seconds
  const BOT_MEAN = [7, 6.5, 6, 5.5, 5, 4.5, 4, 3.5, 3, 2.5]; // the Bot answers a Meaning word in about … seconds
  const BOT_RIGHT = [0.70, 0.72, 0.75, 0.78, 0.80, 0.83, 0.86, 0.90, 0.93, 0.96]; // … and is right this often
  const LV_NAMES = { 1: '1 · Apprentice', 10: '10 · Master' };
  const lvName = l => LV_NAMES[l] || String(l);
  const rival = lv => (UI.OPP && UI.OPP[(lv || 3) - 1]) || { n: 'The Bot', a: '🤖' };
  const botNm = () => rival(M.lv).n, botAv = () => rival(M.lv).a, botFirst = () => botNm().split(' ')[0];
  const HINT_CAP_DUEL = 3, WIN = 10, DRAW = 5, SOLO_BEST = 10, SPEED_PER_MIN = 10, P_KEY = 2, P_CHECK = 2, P_FIFTY = 1, BOT_PTS = 2;
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const plural = (n, w) => `${UI.fmtN(n)} ${w}${n === 1 ? '' : 's'}`;
  const pairsOf = s => s.pairs === 'auto' ? LV_PAIRS[s.lv - 1] : +s.pairs;
  const checksOf = s => s.ck === 'auto' ? LV_CHECKS[s.lv - 1] : +s.ck;
  const roundsOf = s => s.mode === 'mean' ? 1 : s.rounds === 'auto' ? 3 : +s.rounds;
  const wordsOf = s => s.words === 'auto' ? 10 : +s.words;
  const lastLine = () => `${MODES[ks.mode][1]} · ${ks.play === 'solo' ? 'Solo' : 'Duel'} · Challenge Level ${ks.lv} · ${timerName(ks.timer)}${ks.mode === 'pairs' ? ' · ' + plural(roundsOf(ks), 'round') : ' · ' + wordsOf(ks) + ' words'}`;

  // ---------- mates from our Lexicon ----------
  const BLOCK = new Set(String(K.block || '').split(' ').filter(Boolean));
  // codes and abbreviations are not words with mates: clue sets whose Literal clue names an airport, a currency or an
  // abbreviation are left out, and so are these answers (not in the ENABLE word list, with a plain-looking clue)
  const CODE_SET = /\bairport\b|\bcurrency\b|\babbr\b|abbreviation|acronym\b/i;
  const SKIP = new Set(['NACL', 'ZZZ', 'INC']);
  const splitC = t => String(t || '').split(';').map(s => s.trim()).filter(Boolean);
  const shuffled = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const norm = c => String(c).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').trim();
  const toks = U => U.split(/[^A-Z]+/).filter(Boolean);
  // does the text (capitals) give the word away: the word itself, or a word sharing its first 4 letters (DUSK / DUSKY)?
  function gives(U, w) {
    for (const x of toks(U)) {
      if (x === w) return true;
      if (x.length >= 4 && w.length >= 4 && x.slice(0, 4) === w.slice(0, 4)) return true;
      if (x.length >= 3 && (w.startsWith(x) || x.startsWith(w)) && Math.min(x.length, w.length) >= 3) return true;
    }
    return false;
  }
  // a mate a tile can show: plain letters (spaces, hyphens, apostrophes and & allowed), 1–2 words, short, not the answer
  function mateWords(c, w) {
    const n = norm(c);
    if (!/^[A-Za-z][A-Za-z '&-]*[A-Za-z]$/.test(n) || n.length > 16) return 0;
    const ws = n.split(/\s+/);
    if (ws.length > 2 || ws.some(x => BLOCK.has(x.toUpperCase().replace(/[^A-Z]/g, '')))) return 0;
    if (ws.some(x => x.length === 1 && x !== 'a' && x !== 'A' && x !== 'I')) return 0; // "Greek P": a lone letter reads badly on a tile
    if (gives(n.toUpperCase(), w)) return 0;
    return ws.length;
  }
  let POOL = null;
  function pool() {
    if (POOL) return POOL;
    POOL = [];
    for (const e of E.lexicon()) {
      if (!/^[A-Z]{3,11}$/.test(e.w) || BLOCK.has(e.w) || SKIP.has(e.w)) continue;
      const lit = [], ind = [], all = new Set();
      for (const s of [e].concat(e.alts || [])) {
        if (CODE_SET.test(s.e) || (e.w.length === 3 && /\bcode$/i.test(s.e))) continue; // a clue set for a code (MIA "Miami airport", EUR, …): its mates would make no sense on a tile
        for (const c of splitC(s.e)) { if (!lit.includes(c)) lit.push(c); all.add(norm(c).toUpperCase()); }
        for (const c of splitC(s.h)) { if (!lit.includes(c) && !ind.includes(c)) ind.push(c); all.add(norm(c).toUpperCase()); }
      }
      const L = [], I = [];
      for (const c of lit) { const n = mateWords(c, e.w); if (n) L.push({ c: norm(c), n }); }
      for (const c of ind) { const n = mateWords(c, e.w); if (n) I.push({ c: norm(c), n }); }
      if (L.length || I.length) POOL.push({ w: e.w, l: e.l, L, I, all });
    }
    return POOL;
  }
  const hasMate = (e, lv) => e.L.some(m => m.n <= LV_MAXW[lv - 1]) || (LV_IND[lv - 1] > 0 && e.I.some(m => m.n <= LV_MAXW[lv - 1]));
  // one mate for a word: Literal, or (by Challenge Level) Indirect
  function mateFor(e, lv) {
    const mx = LV_MAXW[lv - 1], L = e.L.filter(m => m.n <= mx), I = e.I.filter(m => m.n <= mx);
    if (I.length && Math.random() < LV_IND[lv - 1]) return { c: pick(I).c, ind: true };
    if (L.length) return { c: pick(L).c, ind: false };
    if (I.length && LV_IND[lv - 1] > 0) return { c: pick(I).c, ind: true };
    return null;
  }
  // the words to pick from: the right word levels for the Challenge Level, without the answers of recent games
  function cands(lv, need) {
    const P = pool(), cap = LV_CAP[lv - 1], recent = new Set(store.get(RECENT_KEY, []) || []);
    const ok = e => e.l <= cap && hasMate(e, lv);
    let c = P.filter(e => ok(e) && !recent.has(e.w) && e.l >= Math.max(1, cap - 1)); // mostly the top two levels allowed
    if (c.length < need * 25) c = P.filter(e => ok(e) && !recent.has(e.w));
    if (c.length < need * 6) c = P.filter(ok);
    return c;
  }
  // a Pairs round of n pairs: different answers, and no mate that also fits another answer of the round
  function buildPairs(lv, n) {
    const C = cands(lv, n);
    for (let attempt = 0; attempt < 40; attempt++) {
      const out = [];
      for (const e of shuffled(C).slice(0, 300)) {
        if (out.length >= n) break;
        if (out.some(o => o.a === e.w || o.a.includes(e.w) || e.w.includes(o.a))) continue;
        const m = mateFor(e, lv); if (!m) continue;
        const MU = m.c.toUpperCase();
        if (out.some(o => o.MU === MU || o.all.has(MU) || e.all.has(o.MU) || gives(MU, o.a) || gives(o.MU, e.w))) continue;
        out.push({ a: e.w, m: m.c, MU, ind: m.ind, all: e.all });
      }
      if (out.length >= n) return out.map(o => ({ a: o.a, m: o.m, ind: o.ind }));
    }
    return null;
  }
  // a Meaning game of n words: each with its mate and 3 wrong meanings (other words' Literal mates of a similar level)
  function buildMean(lv, n) {
    const C = shuffled(cands(lv, n)), P = pool(), out = [];
    const decoyFrom = P.filter(d => d.L.length);
    for (const e of C) {
      if (out.length >= n) break;
      if (out.some(o => o.w === e.w)) continue;
      const m = mateFor(e, lv); if (!m) continue;
      const RU = m.c.toUpperCase();
      if (out.some(o => gives(RU, o.w) || gives(o.ok.toUpperCase(), e.w))) continue; // no mirror words (CONFESS = Admit, ADMIT = Confess) in one game
      const near = decoyFrom.filter(d => Math.abs(d.l - e.l) <= 1 && d.w !== e.w);
      const bad = [];
      for (let t = 0; t < 120 && bad.length < 3; t++) {
        const d = pick(near), c = d && pick(d.L).c; if (!c) continue;
        const U = c.toUpperCase();
        if (U === RU || e.all.has(U) || d.all.has(RU) || gives(U, e.w) || gives(RU, d.w) || bad.some(b => b.toUpperCase() === U) || toks(U).some(x => toks(RU).includes(x))) continue;
        bad.push(c);
      }
      if (bad.length < 3) continue;
      out.push({ w: e.w, ok: m.c, ind: m.ind, ch: shuffled([m.c].concat(bad)), by: null, mine: null, botp: null, out: false, done: false, cut: [] });
    }
    return out.length >= Math.min(n, 4) ? out : null;
  }

  // ---------- the game (M) and the round (R) ----------
  let M = null, R = null;
  (function load() {
    const s = store.get(SAVE_KEY, null);
    if (s && s.M && s.R && (Array.isArray(s.R.P) || Array.isArray(s.R.Q))) { M = s.M; R = s.R; R.paused = false; R.wait = false; }
  })();
  const unfinished = () => !!(M && !M.done);
  const pLocked = who => R.lock.filter(x => who ? (who === 'me' ? x === 'me' || x === 'hint' : x === who) : x && x !== 'miss').length;
  const meanBy = who => R.Q.filter(q => who ? q.by === who : q.by).length;
  const progTxt = () => R.kind === 'pairs' ? `${pLocked()} of ${R.P.length} pairs locked` : `word ${Math.min(R.qi + 1, R.Q.length)} of ${R.Q.length}`;
  const unfText = () => M.mode === 'solo' ? `Unfinished ${MODES[M.kind][1]}${M.rounds > 1 ? ` · round ${M.no} of ${M.rounds}` : ''} · ${progTxt()}`
    : `Unfinished Duel${M.rounds > 1 ? ` · round ${M.no} of ${M.rounds}` : ''} · You ${UI.fmtN(M.me + (R.over ? 0 : R.me))} – ${esc(botFirst())} ${UI.fmtN(M.bot + (R.over ? 0 : R.bot))}`;
  function save() { if (!M || M.done) { store.set(SAVE_KEY, null); return; } store.set(SAVE_KEY, { M, R }); }
  function newMatch() {
    M = { kind: ks.mode === 'mean' ? 'mean' : 'pairs', mode: ks.play, lv: ks.lv, timer: +ks.timer, n: pairsOf(ks), checks: checksOf(ks), words: wordsOf(ks), sHint: ks.sHint,
      rounds: roundsOf(ks), no: 0, me: 0, bot: 0, hints: 0, time: 0, list2: [], done: false, histT: 0, coins: 0 };
  }
  const blankRound = () => ({ el: 0, over: false, paused: false, started: false, hints: 0, hintCoins: 0, me: 0, bot: 0, botNext: 0, botFrom: 0, sel: -1, cur: 0 });
  function newRound() {
    M.no++;
    if (M.kind === 'pairs') {
      const src = buildPairs(M.lv, M.n) || buildPairs(M.lv, Math.max(4, M.n - 1)) || buildPairs(Math.max(1, M.lv - 2), 4);
      const n = src.length;
      let o; do { o = shuffled([...Array(n).keys()]); } while (o.some((v, i) => v === i)); // no key starts in its own row
      R = Object.assign(blankRound(), { kind: 'pairs', P: src, order: o, lock: Array(n).fill(null), pts: Array(n).fill(0), max: M.checks, used: 0 });
      remember(src.map(p => p.a));
    } else {
      const Q = buildMean(M.lv, M.words) || buildMean(Math.max(1, M.lv - 2), M.words);
      R = Object.assign(blankRound(), { kind: 'mean', Q, qi: 0, streak: 0, best: 0, wait: false });
      remember(Q.map(q => q.w));
    }
    if (M.mode === 'duel') botSchedule();
  }
  // a step that waits a moment (the next word, the end of a round, the results) belongs to this round only
  function later(fn, ms) { const r = R; setTimeout(() => { if (R === r) fn(); }, ms); }
  function remember(ws) { store.set(RECENT_KEY, (store.get(RECENT_KEY, []) || []).concat(ws).slice(-RECENT_N)); }

  // ---------- the Bot (Duel): a race on the same board ----------
  const botPace = () => R.kind === 'pairs' ? BOT_PAIR[M.lv - 1] : BOT_MEAN[M.lv - 1];
  function botSchedule() { const s = R.el / 1000; R.botFrom = s; R.botNext = s + botPace() * (0.75 + Math.random() * 0.5); }
  function botMove() {
    if (R.kind === 'pairs') {
      const u = R.P.map((_, r) => r).filter(r => !R.lock[r]); if (!u.length) return;
      const p = pick(u), q = R.order.indexOf(p);
      if (q !== p) [R.order[q], R.order[p]] = [R.order[p], R.order[q]];
      R.lock[p] = 'bot'; R.pts[p] = BOT_PTS; R.bot += BOT_PTS; if (R.sel >= 0 && R.lock[R.sel]) R.sel = -1;
      snd('oppword'); plus('#kmBotPlus', '+' + BOT_PTS);
      renderPairs({ flash: p }); paintAll();
      msg(`${botAv()} ${esc(botFirst())} claimed ${R.P[p].a} ⟷ ${esc(R.P[p].m)} · +${BOT_PTS}`, 'botm', 2600);
      save();
      if (pLocked() === R.P.length) later(() => endRound('done'), 900);
      return;
    }
    const q = R.Q[R.qi]; if (!q || q.done || q.botp || R.wait) return;
    if (Math.random() < BOT_RIGHT[M.lv - 1]) {
      q.by = 'bot'; q.done = true; R.bot++; R.streak = 0; snd('oppword'); plus('#kmBotPlus', '+1');
      renderMean(); paintAll(); msg(`${botAv()} ${esc(botFirst())} got it: ${q.w} = ${esc(q.ok)}`, 'botm', 1600);
      waitNext(1500); return;
    }
    q.botp = pick(q.ch.filter(c => c !== q.ok && c !== q.mine && !q.cut.includes(c)));
    if (q.out) { q.done = true; renderMean(); paintAll(); msg(`Nobody: ${q.w} = ${esc(q.ok)}`, 'bad', 1600); waitNext(1600); return; }
    renderMean(); paintAll(); msg(`${botAv()} ${esc(botFirst())} picked ${esc(q.botp)}: wrong! Your turn`, 'botm', 2400); save();
  }

  // ---------- screens ----------
  const screenOn = () => !SEC.hidden;
  const playOn = () => screenOn() && !$('#kmPlay').hidden;
  const modalOpen = () => { const m = $('#modal'); return m && !m.hidden; };
  const wide = () => innerWidth >= 700 && innerWidth > innerHeight;
  function setHead(sub) { $('#kmSub').textContent = sub; document.title = `${NM.mates} · ${NM.suite} ${UI.APP_VER}`; }
  function part(id) { for (const p of ['kmSetup', 'kmPlay', 'kmRes']) $('#' + p).hidden = p !== id; }
  function showSetup() { UI.showScreen('keymates'); part('kmSetup'); setHead('Setup'); paintSetup(); $('#kmSetup').scrollTop = 0; }
  function showPlay() {
    if (!R) return;
    if (R.over) { showRes(); return; }
    if (R.kind === 'pairs' && R.lock.every(Boolean)) { endRound(R.lock.includes('miss') ? 'checks' : 'done'); return; } // saved just before the round ended
    UI.showScreen('keymates'); part('kmPlay');
    setHead(`${MODES[M.kind][1]} · ${M.mode === 'solo' ? 'Solo' : 'Duel'}${M.rounds > 1 ? ` · ${M.no} of ${M.rounds}` : ''}`);
    SEC.classList.toggle('km-solo', M.mode === 'solo');
    buildBtns(); paintGame(); render(); tick(0);
    fit(); requestAnimationFrame(fit);
    if (R.kind === 'mean' && R.Q[R.qi] && R.Q[R.qi].done) nextWord(); // left during the pause after an answer
    if (!R.started) { R.started = true; msg(defMsg(), 'info', 0); } else msg('');
  }
  function goLobby() { save(); document.title = `${NM.suite} · ${UI.APP_VER}`; UI.goHome(); }
  function start() {
    openModal('<div class="loading">Finding the mates…</div>', '', { close: false });
    setTimeout(() => { closeModal(); newMatch(); newRound(); save(); UI.lobby(); showPlay(); }, 30);
  }
  function newGame() {
    if (!unfinished()) { start(); return; }
    openModal(`<h2>Start a new ${NM.mates} game?</h2><p>Your unfinished ${M.mode === 'solo' ? 'game' : 'Duel'} will end${M.mode === 'duel' ? ' and count as a Duel lost' : ''}.</p>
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
  $('#kmLv').innerHTML = Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}">${lvName(i + 1)}</option>`).join('');
  $('#kmTm').innerHTML = TIMERS.map(([v, l]) => `<option value="${v}">${l}${v === 0 ? ' (default)' : ' per round'}</option>`).join('');
  if (UI.btnOpts) $('#kmBs').innerHTML = UI.btnOpts();
  function paintLooks() { if (UI.setLook) UI.setLook(SEC, ks.bs); }
  function paintSetup() {
    const seg = (id, v) => { for (const b of document.querySelectorAll(`#${id} button`)) { const on = b.dataset.v === String(v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
    const gr = groupsReady(), gOk = gr >= GROUPS_NEED;
    const gb = $('#kmMode button[data-v="groups"]');
    gb.classList.toggle('soon', !gOk); gb.querySelector('small').textContent = gOk ? 'find 4 groups' : `coming soon · ${gr} of ${GROUPS_NEED} boards`;
    seg('kmMode', ks.mode); seg('kmPlayS', ks.play);
    const duel = ks.play === 'duel', pairs = ks.mode === 'pairs';
    $('#kmTm').value = String(ks.timer); $('#kmLv').value = String(ks.lv); $('#kmBs').value = ks.bs;
    $('#kmRd').innerHTML = `<option value="auto">Auto: 3 rounds</option><option value="1">1 round</option><option value="5">5 rounds</option>`;
    $('#kmPr').innerHTML = `<option value="auto">Auto: ${LV_PAIRS[ks.lv - 1]} (by level)</option>` + [4, 5, 6, 7, 8].map(v => `<option value="${v}">${v} pairs</option>`).join('');
    $('#kmCk').innerHTML = `<option value="auto">Auto: ${LV_CHECKS[ks.lv - 1]} (by level)</option>` + [3, 4, 5].map(v => `<option value="${v}">${v} Checks</option>`).join('');
    $('#kmWd').innerHTML = `<option value="auto">Auto: 10 words</option><option value="20">20 words</option>`;
    $('#kmRd').value = String(ks.rounds); $('#kmPr').value = String(ks.pairs); $('#kmCk').value = String(ks.ck); $('#kmWd').value = String(ks.words); $('#kmSh').value = ks.sHint;
    $('#kmRdF').hidden = !pairs; $('#kmPrF').hidden = !pairs; $('#kmCkF').hidden = !pairs; $('#kmWdF').hidden = pairs; $('#kmShF').hidden = duel;
    const o = rival(ks.lv);
    const what = pairs ? `${plural(pairsOf(ks), 'pair')} a round · ${LV_KIND[ks.lv - 1]} · ${plural(checksOf(ks), 'Check')} · ${plural(roundsOf(ks), 'round')}`
      : `${wordsOf(ks)} words · wrong meanings from words of a similar level`;
    const pace = pairs ? `claims a pair about every ${BOT_PAIR[ks.lv - 1]} s (+${BOT_PTS} each)` : `answers in about ${BOT_MEAN[ks.lv - 1]} s and is right ${Math.round(BOT_RIGHT[ks.lv - 1] * 100)}% of the time`;
    $('#kmDesc').innerHTML = duel
      ? `<span class="km-rv">${o.a}</span> Challenge Level ${ks.lv}: <b>${esc(o.n)}</b> ${pace}. ${what}.`
      : `<span class="km-rv">🧩</span> Solo: no Bot, at your own pace. ${what}. Hints ${ks.sHint === 'free' ? 'are free' : `cost coins (a new best pays 🪙${SOLO_BEST})`}.`;
    $('#kmOptsSum').textContent = (pairs ? `${plural(roundsOf(ks), 'round')} · ${plural(pairsOf(ks), 'pair')} · ${plural(checksOf(ks), 'Check')}` : `${wordsOf(ks)} words`) + (duel ? '' : ' · Hints: ' + (ks.sHint === 'free' ? 'Free' : 'Paid'));
    const unf = unfinished();
    $('#kmSetUnf').hidden = !unf; if (unf) $('#kmSetUnfTxt').textContent = unfText();
    $('#kmStart').textContent = unf ? '🆕 New Game' : `▶ Start ${NM.mates}`;
    $('#kmStart').classList.toggle('primary', !unf);
    const pct = st.matches ? Math.round(100 * st.won / st.matches) + '%' : '–', b = st.sb[ks.mode + ks.lv];
    $('#kmStats').innerHTML = st.games
      ? [[UI.fmtN(st.games), 'Games'], [pct, 'Duels won'], [UI.fmtN(st.bestPairs), 'Best Pairs round'], [UI.fmtN(st.pairsLocked), 'Pairs locked'], [b ? UI.fmtN(b.pts) : '–', `Solo best, ${MODES[ks.mode === 'groups' ? 'pairs' : ks.mode][1]} ${ks.lv}`]].map(([v, l]) => `<div class="vt-st"><b>${v}</b><span>${l}</span></div>`).join('')
      : '<p class="vt-none">No games played yet. Pick your settings and start.</p>';
    paintLooks();
  }
  const segPick = (id, f) => $(id).addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; if (f(b.dataset.v) === false) return; saveKs(); paintSetup(); UI.lobby(); });
  segPick('#kmMode', v => {
    if (v === 'groups' && groupsReady() < GROUPS_NEED) { UI.toast(`🗂️ Groups of 4 comes in a v15 update, once ${GROUPS_NEED} boards are reviewed (${groupsReady()} ready so far)`, 'info', 3600); return false; }
    ks.mode = v;
  });
  segPick('#kmPlayS', v => { ks.play = v; });
  const onCh = (id, f) => $(id).addEventListener('change', e => { f(e.target.value); saveKs(); paintSetup(); UI.lobby(); });
  onCh('#kmTm', v => { ks.timer = +v; });
  onCh('#kmLv', v => { ks.lv = +v; });
  onCh('#kmBs', v => { ks.bs = v; });
  onCh('#kmRd', v => { ks.rounds = v === 'auto' ? v : +v; });
  onCh('#kmPr', v => { ks.pairs = v === 'auto' ? v : +v; });
  onCh('#kmCk', v => { ks.ck = v === 'auto' ? v : +v; });
  onCh('#kmWd', v => { ks.words = v === 'auto' ? v : +v; });
  onCh('#kmSh', v => { ks.sHint = v; });
  $('#kmStart').addEventListener('click', newGame);
  $('#kmSetResume').addEventListener('click', () => { if (unfinished()) showPlay(); });
  paintLooks();

  // ---------- drawn bits: a small key (lives), the keyhole on a lock tile, the link mark, the closed padlock ----------
  const KEY = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="12" r="5.2" fill="#f5b300" stroke="#8f6200" stroke-width="1"/><circle cx="7" cy="12" r="2" fill="#3b2a0b"/><path d="M11.6 10.6h10.2v2.8h-1.8v3h-2.2v-3h-1.6v2.2H14v-2.2h-2.4z" fill="#f5b300" stroke="#8f6200" stroke-width=".8"/></svg>';
  const KH = '<svg class="kh" viewBox="0 0 12 18" aria-hidden="true"><circle cx="6" cy="5.5" r="4.2" fill="currentColor"/><path d="M3.4 8h5.2l1.4 9H2z" fill="currentColor"/></svg>';
  const LINK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h20" stroke="rgba(213,229,247,.45)" stroke-width="2" stroke-dasharray="2 3" stroke-linecap="round"/><circle cx="12" cy="12" r="3" fill="rgba(213,229,247,.6)"/></svg>';
  const LOCKED = c => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/><rect x="4.5" y="10" width="15" height="11" rx="3" fill="${c}"/><circle cx="12" cy="15.5" r="1.8" fill="#fff"/></svg>`;

  // ---------- 🔗 Pairs ----------
  function render() { if (R.kind === 'pairs') renderPairs(); else renderMean(); paintAll(); }
  function renderPairs(fx) {
    fx = fx || {};
    const rows = R.P.map((p, r) => {
      const k = R.P[R.order[r]], lk = R.lock[r];
      const cls = ['km-row', lk || '', lk ? 'locked' : '', (fx.shake || []).includes(r) ? 'shake' : '', fx.flash === r ? (lk === 'bot' ? 'bflash' : 'flash') : ''].join(' ');
      const kc = ['km-key', R.sel === r ? 'sel' : '', R.cur === r && !lk ? 'cur' : '', (fx.pop || []).includes(r) ? 'pop' : ''].join(' ');
      const mark = lk === 'me' || lk === 'hint' ? LOCKED('#1e9e4a') : lk === 'bot' ? LOCKED('#7b4fc4') : lk === 'miss' ? LOCKED('#cf3f3f') : LINK;
      const pts = lk ? `<span class="pts">${lk === 'miss' ? '0' : (lk === 'bot' ? '<span class="e">' + botAv() + '</span> +' : '+') + R.pts[r]}</span>` : '';
      return `<div class="${cls}" data-r="${r}"><div class="km-lock">${KH}<span>${p.a}</span></div><div class="km-link">${mark}</div><div class="${kc}" data-r="${r}" role="button" tabindex="-1" aria-label="Key ${esc(k.m)}"><span>${esc(k.m)}</span></div>${pts}</div>`;
    }).join('');
    bd.innerHTML = `<div class="km-pairs" id="kmPairs"><div class="km-head"><span>Locks</span><span></span><span>Keys: drag or tap to swap</span></div>${rows}</div>`;
    if (playOn()) requestAnimationFrame(fitPairs);
  }
  const canPlay = () => R && !R.over && !R.paused && !R.wait;
  function swap(a, b, quiet) {
    [R.order[a], R.order[b]] = [R.order[b], R.order[a]]; R.sel = -1; R.cur = b;
    if (!quiet) { snd('key'); renderPairs({ pop: [a, b] }); paintBtns(); msg('Swapped. Press ✔ Check when every key looks right', '', 2000); save(); }
  }
  function tapKey(r) {
    if (!canPlay() || R.lock[r]) return;
    if (R.sel < 0) { R.sel = r; R.cur = r; renderPairs(); msg('Now tap the key to swap it with', 'info'); }
    else if (R.sel === r) { R.sel = -1; renderPairs(); msg(''); }
    else swap(R.sel, r);
  }
  function check() {
    if (!canPlay() || R.kind !== 'pairs') return;
    if (R.used >= R.max) { nudge('No Checks left'); return; }
    R.used++; let got = 0, sum = 0; const shake = [];
    const v = [3, 2, 1][Math.min(R.used - 1, 2)];
    R.P.forEach((_, r) => { if (R.lock[r]) return; if (R.order[r] === r) { R.lock[r] = 'me'; R.pts[r] = v; R.me += v; got++; sum += v; } else shake.push(r); });
    R.sel = -1;
    if (got) { plus('#kmMePlus', '+' + sum); snd('word'); }
    const left = R.max - R.used;
    if (!shake.length) { renderPairs(); paintAll(); msg(`✔ All locked! +${sum}`, 'good'); save(); later(() => endRound('done'), 700); return; }
    if (!left) { // out of Checks: the right keys are shown, in red; they score nothing
      R.order = R.P.map((_, i) => i); shake.forEach(r => { R.lock[r] = 'miss'; R.pts[r] = 0; });
      renderPairs({ shake }); paintAll(); snd('bounce');
      msg(`No Checks left: ${plural(shake.length, 'pair')} shown in red`, 'bad'); save(); later(() => endRound('checks'), 1500); return;
    }
    renderPairs({ shake }); paintAll();
    if (!got) snd('bounce');
    msg(got ? `✔ ${plural(got, 'pair')} locked · +${sum} · ${plural(left, 'Check')} left` : `No new pairs: ${plural(shake.length, 'row')} shook · ${plural(left, 'Check')} left`, got ? 'good' : 'bad', 2600);
    if (!got) shakeMsg();
    save();
  }
  // drag (mouse and touch alike) and tap-to-swap
  let D = null;
  bd.addEventListener('pointerdown', e => {
    SEC.classList.remove('km-kbd');
    const k = e.target.closest('.km-key'); if (!k || !R || R.kind !== 'pairs') return;
    if (R.paused) return;
    const r = +k.dataset.r; if (!canPlay() || R.lock[r]) return;
    e.preventDefault(); try { k.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
    D = { r, k, y0: e.clientY, drag: false, tgt: -1 };
  });
  bd.addEventListener('pointermove', e => {
    if (!D) return; const dy = e.clientY - D.y0;
    if (!D.drag && Math.abs(dy) > 6) { D.drag = true; D.k.classList.add('drag'); }
    if (!D.drag) return;
    D.k.style.transform = `translateY(${dy}px)`;
    let t = -1; $$('#kmPairs .km-row').forEach(row => { const rc = row.getBoundingClientRect(); if (e.clientY >= rc.top - 4 && e.clientY <= rc.bottom + 4) t = +row.dataset.r; });
    if (t >= 0 && R.lock[t]) t = -1;
    D.tgt = t; $$('#kmPairs .km-row').forEach(row => row.classList.toggle('tgt', +row.dataset.r === t && t !== D.r));
    // near the board's top or bottom edge, the board scrolls by itself (a long round on a short screen)
    const sr = bd.getBoundingClientRect(), edge = 36;
    if (e.clientY < sr.top + edge) bd.scrollTop -= 8; else if (e.clientY > sr.bottom - edge) bd.scrollTop += 8;
  });
  const dragEnd = () => {
    if (!D) return; const d = D; D = null;
    d.k.classList.remove('drag'); d.k.style.transform = ''; $$('#kmPairs .km-row.tgt').forEach(x => x.classList.remove('tgt'));
    if (!canPlay()) return;
    if (d.drag) { if (d.tgt >= 0 && d.tgt !== d.r) swap(d.r, d.tgt); } else tapKey(d.r);
  };
  bd.addEventListener('pointerup', dragEnd); bd.addEventListener('pointercancel', dragEnd);

  // ---------- 🎯 Meaning ----------
  function renderMean() {
    const q = R.Q[R.qi]; if (!q) return;
    const dots = R.Q.map((x, i) => `<i class="${x.done ? (x.by || 'none') : i === R.qi ? 'now' : ''}"></i>`).join('');
    const chs = q.ch.map((c, i) => {
      const cls = q.done ? (c === q.ok ? 'ok' : c === q.mine ? 'bad' : 'dim') : (c === q.mine ? 'bad' : q.cut.includes(c) ? 'cut' : '');
      const bp = q.botp === c || (q.done && q.by === 'bot' && c === q.ok) ? `<span class="bp">${botAv()}</span>` : '';
      return `<button class="km-ch ${cls}" type="button" data-c="${i}"><span class="n">${i + 1}</span>${esc(c)}${bp}</button>`;
    }).join('');
    bd.innerHTML = `<div class="km-mean"><div class="km-dots">${dots}</div><p class="km-ask">Word ${R.qi + 1} of ${R.Q.length}: which meaning fits?</p><div class="km-word">${q.w}</div><div class="km-chs">${chs}</div></div>`;
  }
  function answer(i) {
    if (!canPlay() || R.kind !== 'mean') return;
    const q = R.Q[R.qi]; if (!q || q.done || q.out) return;
    const c = q.ch[i]; if (!c || q.cut.includes(c)) return;
    if (c === q.ok) {
      q.by = 'me'; q.done = true; R.me++; R.streak++; R.best = Math.max(R.best, R.streak); plus('#kmMePlus', '+1'); snd('word');
      renderMean(); paintAll(); msg(`✔ Right: ${q.w} = ${esc(q.ok)}${R.streak > 1 ? ' · 🔥 ' + R.streak + ' in a row' : ''}`, 'good', 1300);
      waitNext(1100); return;
    }
    q.mine = c; q.out = true; R.streak = 0; snd('bounce');
    if (M.mode !== 'duel' || q.botp) { q.done = true; renderMean(); paintAll(); msg(`✗ ${q.w} = ${esc(q.ok)}`, 'bad', 1600); waitNext(1600); return; }
    renderMean(); paintAll(); msg(`✗ Not ${esc(c)}. You are out of this word; ${esc(botFirst())} can still take it`, 'bad', 2600); save();
  }
  function waitNext(ms) { R.wait = true; save(); later(nextWord, ms); }
  function nextWord() {
    if (!R || R.kind !== 'mean' || R.over) return;
    R.wait = false;
    if (R.qi >= R.Q.length - 1) { endRound('done'); return; }
    R.qi++;
    if (M.mode === 'duel') botSchedule();
    if (playOn()) { renderMean(); paintAll(); msg(''); }
    save();
  }
  bd.addEventListener('click', e => { const c = e.target.closest('.km-ch'); if (c && R) answer(+c.dataset.c); });

  // ---------- the buttons under the board (coin buttons: two taps to buy, as in every game) ----------
  const CB = (id, ic, nm, w2) => `<button class="btn coinbtn${w2 ? ' w2' : ''}" type="button" data-h="${id}"><span class="ic">${ic}</span><span class="nm">${nm}</span><span class="cp"></span></button>`;
  function buildBtns() {
    const b = $('#kmBtns');
    if (M.kind === 'pairs') {
      b.innerHTML = CB('key', '💡', 'Key') + CB('chk', '➕', 'Check') + '<button class="btn primary go" type="button" data-h="check">✔ Check</button>';
      $('#kmTip').innerHTML = '<kbd>↑</kbd><kbd>↓</kbd> pick a key · <kbd>Shift</kbd>+<kbd>↑</kbd><kbd>↓</kbd> move it · <kbd>Enter</kbd> Check · <kbd>Esc</kbd> drop · <kbd>Space</kbd> pause';
    } else {
      b.innerHTML = CB('fifty', '💡', '50 : 50', true) + '<div class="km-stk" id="kmStk"></div>';
      $('#kmTip').innerHTML = '<kbd>1</kbd>–<kbd>4</kbd> answer · <kbd>Space</kbd> pause';
    }
  }
  const paid = () => M.mode === 'duel' || M.sHint === 'paid';
  const capLeft = () => M.mode === 'duel' ? HINT_CAP_DUEL - R.hints : Infinity;
  const PRICE = { key: P_KEY, chk: P_CHECK, fifty: P_FIFTY };
  const price = id => paid() ? PRICE[id] : 0;
  function paintBtns() {
    if (!R || !M) return;
    const left = capLeft();
    $$('#kmBtns [data-h]').forEach(b => {
      const id = b.dataset.h;
      if (id === 'check') { b.disabled = R.over || R.used >= R.max; b.textContent = `✔ Check${R.max - R.used < R.max ? ` (${R.max - R.used} left)` : ''}`; return; }
      if (b.classList.contains('armed')) return;
      const p = price(id);
      b.querySelector('.cp').textContent = p ? `🪙${p}${left === Infinity ? '' : ` · ${left} left`}` : 'free';
      b.disabled = R.over || left <= 0;
    });
    const s = $('#kmStk'); if (s) s.innerHTML = `<span class="e">🔥</span> Streak ${R.streak} · best ${R.best}`;
  }
  const doHint = {
    key() {
      let t = R.sel >= 0 ? R.order[R.sel] : R.P.findIndex((_, i) => !R.lock[i] && R.order[i] !== i);
      if (t < 0 || R.lock[t]) t = R.P.findIndex((_, i) => !R.lock[i]);
      if (t < 0) return false;
      return () => {
        const q = R.order.indexOf(t); if (q !== t) [R.order[q], R.order[t]] = [R.order[t], R.order[q]];
        R.lock[t] = 'hint'; R.pts[t] = 1; R.me += 1; R.sel = -1; snd('key'); plus('#kmMePlus', '+1');
        renderPairs({ flash: t }); msg(`💡 ${R.P[t].a} ⟷ ${esc(R.P[t].m)} placed and locked · +1`, 'clue', 2400);
        if (pLocked() === R.P.length) later(() => endRound('done'), 800);
      };
    },
    chk() { return () => { R.max++; msg('➕ One more Check this round', 'clue', 2000); }; },
    fifty() {
      const q = R.Q[R.qi]; if (!q || q.done || q.out || q.cut.length) { msg(q && q.cut.length ? 'Already down to two' : 'Not now', 'dup', 1400); return false; }
      return () => { q.cut = shuffled(q.ch.filter(c => c !== q.ok && c !== q.botp)).slice(0, 2); renderMean(); msg('💡 Two wrong meanings removed', 'clue', 1800); };
    }
  };
  const HINT_TXT = { key: '💡 Key: put one key in its right row and lock it', chk: '➕ Check: one more Check this round', fifty: '💡 50 : 50: remove two wrong meanings' };
  $('#kmBtns').addEventListener('click', e => {
    const b = e.target.closest('[data-h]'); if (!b || !canPlay()) return;
    const id = b.dataset.h;
    if (id === 'check') { check(); return; }
    if (capLeft() <= 0) { msg(`No hints left (${HINT_CAP_DUEL} per round in a Duel)`, 'dup', 2000); return; }
    const run = doHint[id](); if (!run) { if (b.classList.contains('armed')) UI.armTap(b, 0); paintBtns(); return; }
    const p = price(id);
    if (!b.classList.contains('armed')) {
      if (p && UI.coins && UI.coins.bal < p) { UI.coins.spend(p, `${NM.mates} hint`); return; }
      UI.armTap(b, p);
      if (!p) { const lab = b.querySelector('.arm-lab .al'); if (lab) lab.textContent = 'Tap again\nfree'; }
      msg(`${HINT_TXT[id]}: tap again${p ? ` to buy (🪙${p})` : ' (free)'}`, 'clue', 2600);
      return;
    }
    UI.armTap(b, 0);
    if (p && UI.coins && !UI.coins.spend(p, `${NM.mates} ${id === 'key' ? 'Key' : id === 'chk' ? 'Check' : '50 : 50'} hint`)) return;
    R.hints++; R.hintCoins += p; M.coins -= p;
    run(); paintAll(); save();
  });

  // ---------- the bar, the lives and the message strip ----------
  function paintGame() {
    const solo = M.mode === 'solo';
    $('#kmBot').classList.toggle('solo', solo);
    $('#kmBotAv').textContent = solo ? '🧩' : botAv();
    $('#kmBotNm').innerHTML = solo ? `<span class="t">${M.kind === 'pairs' ? 'Pairs locked' : 'Words'}</span>` : `<span class="t">${esc(botNm())}</span><span class="lvl-pill" title="Challenge Level">${M.lv}</span>`;
    $('#kmBotNm').title = solo ? '' : `${botNm()}, Challenge Level ${M.lv}`;
    $('#kmMeAv').innerHTML = UI.meWin().av || '🙂';
    $('#kmMeNm').textContent = (UI.settings().name || '').trim() || 'You';
    $('#kmBotBp').hidden = solo;
    for (const p of ['#kmMePlus', '#kmBotPlus']) $(p).classList.remove('go'); // an old +points bubble must not replay
    paintPause();
  }
  function paintAll() { paintScores(); paintLives(); paintBtns(); }
  function paintScores() {
    if (!R || !M) return;
    const duel = M.mode === 'duel', multi = M.rounds > 1;
    $('#kmMeSc').innerHTML = `${UI.fmtN(multi ? M.me + R.me : R.me)}<small>pts</small>`;
    $('#kmBotSc').innerHTML = duel ? `${UI.fmtN(multi ? M.bot + R.bot : R.bot)}<small>pts</small>`
      : R.kind === 'pairs' ? `${pLocked()}<small>of ${R.P.length}</small>` : `${Math.min(R.qi + 1, R.Q.length)}<small>of ${R.Q.length}</small>`;
    $('#kmMeRd').textContent = multi ? `Rd ${M.no}: ${UI.fmtN(R.me)}` : '';
    $('#kmBotRd').textContent = multi && duel ? `Rd ${M.no}: ${UI.fmtN(R.bot)}` : '';
    $('#kmBar').classList.toggle('multi', multi);
    paintBotBar();
  }
  function paintBotBar() {
    const i = $('#kmBotBp i'); if (!i || !R || M.mode !== 'duel') return;
    const s = R.el / 1000, f = R.botNext > R.botFrom ? Math.max(0, Math.min(1, (s - R.botFrom) / (R.botNext - R.botFrom))) : 0;
    i.style.width = (R.over || R.wait ? 0 : f * 100).toFixed(1) + '%';
  }
  function paintLives() {
    const keys = (n, used) => `<span class="ks">${Array.from({ length: n }, (_, i) => KEY.replace('<svg', `<svg class="${i < n - used ? '' : 'gone'}"`)).join('')}</span>`;
    $('#kmLives').innerHTML = R.kind === 'pairs' ? `Checks ${keys(R.max, R.used)}<span class="vl">✔ 1st Check 3 · 2nd 2 · then 1</span>`
      : `<span class="stk"><span class="e">🔥</span> ${R.streak} in a row</span>`;
  }
  function defMsg() {
    if (!R || R.over) return '';
    if (R.kind === 'pairs') return R.sel >= 0 ? 'Now tap the key to swap it with' : '🔗 Drag a key (or tap two keys) to line it up with its lock, then ✔ Check';
    return '🎯 Tap the meaning that fits the word';
  }
  function msg(html, kind, ms) {
    const m = $('#kmMsg');
    const h = html || defMsg();
    m.innerHTML = h ? `<span class="kc-mt ${html ? kind || '' : 'info'}">${h}</span>` : '';
    clearTimeout(msg.t);
    if (ms) msg.t = setTimeout(() => { if (R && !R.over && playOn()) msg(''); }, ms);
  }
  function shakeMsg() { const m = $('#kmMsg'); m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake'); }
  function nudge(t, ms) { msg(t, 'bad', ms || 1600); snd('bounce'); shakeMsg(); }
  function plus(sel, t) { const e = $(sel); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }

  // ---------- ⏸ Pause (in the clock, as in every game) ----------
  function setPause(on) {
    if (!R || R.over) return;
    R.paused = !!on;
    if (on) document.querySelectorAll('#keymates .btn.armed').forEach(b => UI.armTap(b, 0));
    paintPause();
  }
  function paintPause() {
    const p = !!(R && R.paused);
    boardEl.classList.toggle('paused', p); $('#kmPz').hidden = !p;
    $('#kmClkIco').textContent = p ? '▶️' : '⏸️';
    const b = $('#kmClock'); b.title = p ? 'Resume' : 'Pause: tap the clock (the clock stops and the board is hidden)'; b.setAttribute('aria-label', (p ? 'Resume, ' : 'Pause, ') + 'clock');
  }
  $('#kmClock').addEventListener('click', () => setPause(!(R && R.paused)));
  $('#kmPz').addEventListener('click', () => setPause(false));

  // ---------- the clock; the Bot ----------
  let lastT = performance.now(), lastSec = -1, flashSec = 0;
  function tick(dt) {
    if (!R || !M) return;
    if (dt && playOn() && !R.over && !R.paused && !modalOpen() && !document.hidden) R.el += dt;
    const sec = Math.floor(R.el / 1000), T = M.timer, rem = T ? Math.max(0, T - sec) : sec;
    if (!playOn()) return;
    $('#kmClk').textContent = fmt(rem);
    const c = $('#kmClock'); c.classList.toggle('y', !!T && rem <= 10 && rem > 5 && !R.over); c.classList.toggle('r', !!T && rem <= 5 && !R.over);
    if (M.mode === 'duel' && !R.over && !R.paused && !R.wait && R.botNext && R.el / 1000 >= R.botNext) {
      botMove();
      if (!R.over && R.kind === 'pairs') botSchedule();
      if (!R.over && R.kind === 'mean') R.botNext = 0; // one try per word; the next word sets its own
    }
    if (T && !R.over && rem !== lastSec && rem > 0 && rem <= 10 && dt && !R.paused) snd(rem <= 5 ? 'tock' : 'tick');
    setFlash(T && !R.over && !R.paused ? rem : 0);
    lastSec = rem;
    paintBotBar();
    if (T && rem <= 0 && !R.over) { setFlash(0); endRound('time'); }
  }
  function setFlash(s) {
    if (s === flashSec) return;
    flashSec = s;
    boardEl.classList.remove('tf-y', 'tf-r', 'tf-a', 'tf-b');
    if (s >= 1 && s <= 10) { void boardEl.offsetWidth; boardEl.classList.add(s > 5 ? 'tf-y' : 'tf-r', s % 2 ? 'tf-a' : 'tf-b'); }
  }
  setInterval(() => { const now = performance.now(); tick(Math.min(1000, now - lastT)); lastT = now; }, 250);
  let saveT = 0;
  setInterval(() => { if (R && !R.over && playOn() && Date.now() - saveT > 4000) { saveT = Date.now(); save(); } }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && unfinished()) save(); });

  // ---------- the end of a round (and of the game) ----------
  function endRound(why) {
    if (!R || R.over) return;
    R.over = true; R.why = why; R.paused = false; R.wait = false; setFlash(0);
    document.querySelectorAll('#keymates .btn.armed').forEach(b => UI.armTap(b, 0));
    if (R.kind === 'pairs' && why === 'time') { R.P.forEach((_, r) => { if (!R.lock[r]) { R.lock[r] = 'miss'; R.pts[r] = 0; } }); R.order = R.P.map((_, i) => i); }
    if (R.kind === 'mean') R.Q.forEach(q => { if (!q.done) q.done = true; });
    const duel = M.mode === 'duel', T = M.timer, sec = Math.floor(R.el / 1000), rem = T ? Math.max(0, T - sec) : 0;
    R.all = R.kind === 'pairs' ? R.lock.every(x => x && x !== 'miss') : R.Q.every(q => q.by);
    M.me += R.me; M.bot += R.bot; M.hints += R.hints; M.time += sec;
    const mine = R.kind === 'pairs' ? pLocked('me') : meanBy('me');
    M.list2.push({ me: R.me, bot: R.bot, mine, all: R.kind === 'pairs' ? R.P.length : R.Q.length });
    R.earn = 0; R.speed = 0; R.newBest = false; R.time = sec;
    const speedCap = Math.floor(SPEED_PER_MIN * T / 60);
    if (T && R.all && rem > 0 && (duel ? R.me > R.bot : M.sHint === 'paid')) R.speed = Math.min(rem, speedCap);
    if (M.no >= M.rounds) M.done = true;
    // stats
    if (R.kind === 'pairs') { st.pairsLocked += mine; st.bestPairs = Math.max(st.bestPairs, R.me); } else st.meanRight += mine;
    if (M.done) {
      st.games++;
      if (duel) {
        st.matches++; if (M.me > M.bot) st.won++; else if (M.me === M.bot) st.drawn++;
        R.earn = M.me > M.bot ? WIN : M.me === M.bot ? DRAW : 0;
        if (R.earn && UI.coins) UI.coins.add(R.earn, `${NM.mates}: Duel ${R.earn === WIN ? 'won' : 'drawn'}`);
      } else {
        if (!M.hints) st.clean++;
        const key = M.kind + M.lv, old = st.sb[key];
        if (!M.hints && M.me > 0 && (!old || M.me > old.pts || (M.me === old.pts && M.time < old.t))) { st.sb[key] = { pts: M.me, t: M.time }; R.newBest = true; }
        if (R.newBest && M.sHint === 'paid') { R.earn = SOLO_BEST; if (UI.coins) UI.coins.add(SOLO_BEST, `${NM.mates}: Solo new best`); }
      }
    }
    if (R.speed && UI.coins) UI.coins.add(R.speed, `${NM.mates}: speed (${rem} s left)`);
    M.coins += R.earn + R.speed;
    saveSt(); history(); save(); UI.lobby();
    const won = duel ? (M.done ? M.me > M.bot : R.me > R.bot) : R.all;
    if (!M.done) snd('word');
    else snd(won ? 'win' : duel && M.me === M.bot ? 'draw' : 'lose');
    paintAll();
    if (won && M.done && !night() && !reduceMotion()) confetti();
    later(showRes, R.all ? 700 : 1100);
  }
  function confetti() {
    const c = document.createElement('div'); c.className = 'kr-confetti';
    c.innerHTML = Array.from({ length: 40 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:${['#f5b300', '#2c6bd8', '#1e9e4a', '#e0457b', '#7b4fc4'][k % 5]};animation-delay:${(Math.random() * 0.5).toFixed(2)}s"></i>`).join('');
    document.body.appendChild(c); setTimeout(() => c.remove(), 2600);
  }
  const midGame = () => !M.done && M.rounds > 1;
  function leadHtml() {
    const a = M.me, b = M.bot, duel = M.mode === 'duel';
    if (!duel) return `<span class="kc-lead" role="status"><span class="r">Round ${M.no} of ${M.rounds}</span><b>So far: ${plural(a, 'point')}</b></span>`;
    const s = a >= b ? `${UI.fmtN(a)} – ${UI.fmtN(b)}` : `${UI.fmtN(b)} – ${UI.fmtN(a)}`;
    const t = a > b ? 'You lead' : a < b ? `${esc(botNm())} leads` : 'Tied';
    return `<span class="kc-lead" role="status"><span class="r">Round ${M.no} of ${M.rounds}</span><b>${t}: ${s}</b></span>`;
  }
  function winHtml() {
    if (midGame()) return leadHtml();
    if (M.mode === 'duel') {
      const a = M.me, b = M.bot;
      if (a === b) return UI.winLine({ draw: true, score: `${UI.fmtN(a)}–${UI.fmtN(b)}` });
      return UI.winLine(a > b ? Object.assign(UI.meWin(), { score: `${UI.fmtN(a)}–${UI.fmtN(b)}` }) : { av: botAv(), who: esc(botNm()), score: `${UI.fmtN(b)}–${UI.fmtN(a)}` });
    }
    const pairs = M.kind === 'pairs', allR = M.list2.every(r => r.mine === r.all);
    const big = R.newBest ? 'NEW BEST!' : pairs ? (allR ? 'ALL PAIRS LOCKED!' : R.why === 'time' ? "TIME'S UP" : 'GAME OVER') : `${meanBy('me')} OF ${R.Q.length} RIGHT!`;
    const sc = pairs ? `${UI.fmtN(M.me)} pts` : `🔥 ${R.best}`;
    return `<span class="ob-h" role="status" aria-label="${big}, ${sc}"><span class="ob-line" aria-hidden="true"><span class="ob-av">${UI.meWin().av || ''}</span><b class="ob-v">${big}</b><span class="ob-sym">${R.newBest ? '🏆' : pairs ? '🔗' : '🎯'}</span><span class="ob-sc">${sc}</span></span></span>`;
  }
  function history() {
    if (!UI.history) return;
    const duel = M.mode === 'duel', pairs = M.kind === 'pairs';
    const rows = M.list2.map((r, i) => `<tr><td>${M.rounds > 1 ? 'Round ' + (i + 1) : MODES[M.kind][1]}</td><td>${UI.fmtN(r.me)}</td>${duel ? `<td>${UI.fmtN(r.bot)}</td>` : ''}<td>${r.mine} of ${r.all}</td></tr>`).join('');
    const last = pairs ? R.P.map((p, r) => `${p.a} ⟷ <b>${R.lock[r] === 'bot' ? botAv() + ' ' : R.lock[r] === 'miss' ? '✗ ' : ''}${esc(p.m)}</b>`).join(' · ')
      : R.Q.map(q => `${q.w} = <b>${q.by === 'bot' ? botAv() + ' ' : q.by === 'me' ? '' : '✗ '}${esc(q.ok)}</b>`).join(' · ');
    const body = `<div class="${midGame() ? 'kc-hist-over' : 'overbar kc-hist-over'}">${winHtml()}</div>
      <table class="score-table kc-hist-t"><tr><th></th><th>You</th>${duel ? `<th>${esc(botFirst())}</th>` : ''}<th>${pairs ? 'Your pairs' : 'Your words'}</th></tr>${rows}
      ${M.rounds > 1 ? `<tr class="total"><td>Game</td><td>${UI.fmtN(M.me)}</td>${duel ? `<td>${UI.fmtN(M.bot)}</td>` : ''}<td></td></tr>` : ''}</table>
      <p class="help-note">${pairs ? 'Last round' : 'The words'}: ${last}${M.hints ? ` · 💡 ${plural(M.hints, 'hint')}` : ''}</p>`;
    const res = duel ? (M.me > M.bot ? 'won' : M.me === M.bot ? 'drawn' : 'lost') : '';
    const entry = {
      g: 'mates', win: duel ? (M.done ? M.me > M.bot : M.me >= M.bot) : R.all,
      title: `${NM.mates} · ${MODES[M.kind][1]} · ${duel ? (M.done ? 'Duel ' + res : `Round ${M.no} of ${M.rounds}`) : M.done ? 'Solo' : `Round ${M.no} of ${M.rounds}`}`,
      sub: [duel ? `vs ${botNm()} · Challenge Level ${M.lv}` : `Solo · Challenge Level ${M.lv}`, pairs ? plural(M.rounds, 'round') : plural(R.Q.length, 'word'), timerName(M.timer)].join(' · '),
      score: duel ? `${UI.fmtN(M.me)}–${UI.fmtN(M.bot)}` : `${plural(M.me, 'point')}` + (M.hints ? ` · ${plural(M.hints, 'hint')}` : ''),
      coins: M.coins, html: body, pts: M.me, res: duel && M.done && M.me === M.bot ? 'tie' : undefined
    };
    if (!M.histT || !UI.history.put) M.histT = UI.history.add(entry) || 0;
    else UI.history.put(M.histT, entry);
  }

  // ---------- results ----------
  function showRes() {
    if (!R || !R.over) return;
    UI.showScreen('keymates'); part('kmRes');
    const duel = M.mode === 'duel', pairs = R.kind === 'pairs';
    setHead(`${MODES[M.kind][1]} · ${M.rounds > 1 ? `${M.no} of ${M.rounds} · ` : ''}results`);
    $('#kmWin').classList.toggle('overbar', !midGame());
    $('#kmWin').innerHTML = winHtml();
    $('#kmScore').hidden = !duel && M.rounds < 2; if (!$('#kmScore').hidden) $('#kmScore').innerHTML = scoreCard();
    const coinsTxt = [R.earn ? (duel ? `Duel ${R.earn === WIN ? 'win' : 'draw'} +${R.earn}` : `New best +${R.earn}`) : duel && M.done ? 'No win coins' : '', R.speed ? `Speed +${R.speed}` : '', R.hintCoins ? `Hints −${R.hintCoins}` : ''].filter(Boolean).join(' · ')
      || (duel ? 'Win coins come at the end of the game' : M.sHint === 'paid' ? 'No coins this round' : 'Solo with free hints: no coins');
    const b = st.sb[M.kind + M.lv];
    $('#kmSum').innerHTML = `<span class="kc-pill"><span class="e">⏱</span> ${fmt(R.time)}${M.timer ? ' of ' + fmt(M.timer) : ''}</span>`
      + (pairs ? `<span class="kc-pill"><span class="e">🔗</span> ${pLocked('me')} of ${R.P.length} pairs</span><span class="kc-pill"><span class="e">✔</span> ${R.used} of ${R.max} Checks</span>`
        : `<span class="kc-pill"><span class="e">🎯</span> ${meanBy('me')} of ${R.Q.length} right</span><span class="kc-pill"><span class="e">🔥</span> best streak ${R.best}</span>`)
      + (duel ? `<span class="kc-pill"><span class="e">${botAv()}</span> ${pairs ? plural(pLocked('bot'), 'pair') : plural(meanBy('bot'), 'word')}</span>` : `<span class="kc-pill${R.newBest ? ' mk' : ''}"><span class="e">🏆</span> Best, level ${M.lv} (no hints): ${b ? plural(b.pts, 'pt') : '–'}</span>`)
      + `<span class="kc-pill"><span class="e">💡</span> ${plural(R.hints, 'hint')}</span>`
      + `<span class="kc-pill">🪙 ${coinsTxt}</span>` + UI.coinBal();
    const who = by => by === 'me' || by === 'hint' ? `<span class="e">${UI.meWin().av || '🙂'}</span> You` : by === 'bot' ? `<span class="e">${botAv()}</span> ${esc(botFirst())}` : 'Nobody';
    $('#kmRL').textContent = pairs ? 'The pairs' : 'The words';
    $('#kmRList').innerHTML = pairs
      ? R.P.map((p, r) => { const lk = R.lock[r] || 'miss'; return `<div class="km-rp ${lk === 'hint' ? 'me' : lk === 'miss' ? 'none' : lk}"><span class="wh"><b>${R.pts[r]}</b>${who(lk)}</span><span class="an">${p.a}<span class="ar">⟷</span>${esc(p.m)}${p.ind ? '<small> · indirect mate</small>' : ''}${lk === 'hint' ? '<small> · 💡 Key</small>' : ''}</span></div>`; }).join('')
      : R.Q.map(q => `<div class="km-rp ${q.by || 'none'}"><span class="wh"><b>${q.by ? 1 : 0}</b>${who(q.by)}</span><span class="an">${q.w}<span class="ar">=</span>${esc(q.ok)}${q.mine ? `<small> · you picked ${esc(q.mine)}</small>` : ''}</span></div>`).join('');
    $('#kmNext').textContent = M.done ? '🆕 New Game' : '▶ Next round';
    requestAnimationFrame(() => UI.fitOver($('#kmWin')));
    $('#kmRMain').scrollTop = 0;
  }
  function scoreCard() {
    const multi = M.rounds > 1, duel = M.mode === 'duel', me = multi ? M.me : R.me, bot = multi ? M.bot : R.bot;
    const big = duel ? `<div class="kc-big"><div class="me"><span>You</span><b>${UI.fmtN(me)}</b></div><span class="lab">${multi ? (M.done ? 'Final game total' : 'Game total') : 'Final score'}</span><div class="them"><b>${UI.fmtN(bot)}</b><span>${esc(botFirst())}</span></div></div>` : '';
    if (!multi) return big;
    let a = 0, b = 0, rowsH = '';
    for (let k = 0; k < M.rounds; k++) {
      const r = M.list2[k], g = (x, y) => duel && x > 0 && x >= y ? ' class="rb"' : '';
      if (r) { a += r.me; b += r.bot; rowsH += `<tr class="${k === M.list2.length - 1 ? 'now' : ''}"><td>Round ${k + 1}</td><td${g(r.me, r.bot)}>${UI.fmtN(r.me)}</td>${duel ? `<td${g(r.bot, r.me)}>${UI.fmtN(r.bot)}</td><td>${UI.fmtN(a)}–${UI.fmtN(b)}</td>` : `<td>${r.mine} of ${r.all}</td>`}</tr>`; }
      else rowsH += `<tr class="todo"><td>Round ${k + 1}</td><td>–</td>${duel ? '<td>–</td><td></td>' : '<td></td>'}</tr>`;
    }
    return big + `<table class="score-table kc-rtab"><tr><th>Round</th><th>You</th>${duel ? `<th>${esc(botFirst())}</th><th>Running</th>` : '<th>Pairs</th>'}</tr>${rowsH}
      <tr class="total"><td>Game total</td><td>${UI.fmtN(M.me)}</td>${duel ? `<td>${UI.fmtN(M.bot)}</td><td></td>` : '<td></td>'}</tr></table>`;
  }
  $('#kmNext').addEventListener('click', () => { if (M && !M.done) { newRound(); save(); showPlay(); } else start(); });
  $('#kmResLobby').addEventListener('click', goLobby);
  $('#kmResSetup').addEventListener('click', showSetup);

  // ---------- keys (computers) ----------
  document.addEventListener('keydown', e => { // on the results, Enter twice = ▶ Next round (or 🆕 New Game), the suite standard
    if (e.key !== 'Enter' || !screenOn() || $('#kmRes').hidden || modalOpen() || e.repeat) return;
    if (e.target && e.target.closest && e.target.closest('input, select, textarea')) return;
    e.preventDefault();
    if (UI.armEnter) UI.armEnter($('#kmNext')); else $('#kmNext').click();
  });
  document.addEventListener('keydown', e => { if (screenOn() && !$('#kmRes').hidden && !modalOpen() && UI.scrollList) UI.scrollList(e, $('#kmRList')); });
  document.addEventListener('keydown', e => {
    if (!playOn() || !R || R.over || modalOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && e.target.closest && e.target.closest('input, select, textarea')) return;
    const k = e.key;
    if (k === ' ') { e.preventDefault(); setPause(!R.paused); return; }
    if (R.paused || R.wait) return;
    if (R.kind === 'pairs') {
      const free = R.P.map((_, r) => r).filter(r => !R.lock[r]); if (!free.length) return;
      if (k === 'ArrowUp' || k === 'ArrowDown') {
        e.preventDefault(); SEC.classList.add('km-kbd');
        const d = k === 'ArrowUp' ? -1 : 1; let i = free.indexOf(R.cur); if (i < 0) i = 0;
        const j = Math.min(free.length - 1, Math.max(0, i + d));
        if (e.shiftKey && free[j] !== R.cur && free.includes(R.cur)) swap(R.cur, free[j]); else { R.cur = free[j]; R.sel = -1; renderPairs(); }
      }
      if (k === 'Enter') { e.preventDefault(); check(); }
      if (k === 'Escape') { R.sel = -1; renderPairs(); msg(''); }
    }
    if (R.kind === 'mean' && /^[1-4]$/.test(k)) { e.preventDefault(); answer(+k - 1); }
  });

  // ---------- layout: rows as tall as the board allows; long mates shrink to fit their tile ----------
  function shrink(sel) {
    $$(sel).forEach(el => { el.style.fontSize = ''; let f = parseFloat(getComputedStyle(el).fontSize), i = 0; while (el.scrollWidth > el.clientWidth + 1 && f > 9 && i++ < 24) { f -= 1; el.style.fontSize = f + 'px'; } });
  }
  function fitPairs() {
    if (!R || R.kind !== 'pairs') return;
    const W = innerWidth, n = R.P.length, bh = bd.clientHeight - 20;
    let rh = Math.max(40, Math.min(W >= 700 ? 84 : 58, Math.floor((bh - 24 - 8 * n) / n)));
    bd.style.setProperty('--rh', rh + 'px');
    while (rh > 40 && bd.scrollHeight > bd.clientHeight + 1) { rh--; bd.style.setProperty('--rh', rh + 'px'); } // the whole round in view when it can be
    shrink('#kmPairs .km-lock > span, #kmPairs .km-key > span');
  }
  function fit() {
    if (!screenOn()) return;
    SEC.classList.toggle('km-wide', wide()); SEC.classList.toggle('km-phone', innerWidth < 500);
    if (!$('#kmPlay').hidden && R) fitPairs();
    if (!$('#kmRes').hidden && R && R.over) UI.fitOver($('#kmWin'));
  }
  window.addEventListener('resize', fit);

  // ---------- header and Lobby ----------
  $('#kmMenu').addEventListener('click', goLobby);
  $('#kmNewG').addEventListener('click', newGame);
  $('#kmSet').addEventListener('click', () => { save(); showSetup(); });
  $('#kmHelp').addEventListener('click', help);
  $('#kmCard').addEventListener('click', e => { if (!e.target.closest('button')) showSetup(); });
  $('#kmResumeBtn').addEventListener('click', () => { if (unfinished()) showPlay(); });
  $('#kmNewBtn').addEventListener('click', newGame);
  $('#kmSetupBtn').addEventListener('click', showSetup);

  // ---------- How To Play ----------
  function help() {
    const sec = UI.helpSec;
    openModal(`<h2 class="mk-title">How To Play ${NM.mates} <span class="chip">${UI.APP_VER}</span></h2>
      <p>Words have mates: words that mean the same, or nearly. Line them up in <b>🔗 Pairs</b>, or pick the right one in <b>🎯 Meaning</b>. Every mate comes from our Lexicon.</p>
      <p class="help-note">Tap a heading to open it.</p>
      ${sec('The Basics', `
        <li>Open ${NM.mates} from its card in the ${NM.suite} Lobby: <b>🆕 New Game</b> starts at once with your last settings, <b>⚙ Setup</b> (or a tap on the card) shows the settings first, and <b>▶ Resume</b> appears while a game is unfinished.</li>
        <li>Pick the <b>Mode</b> in Setup: <b>🔗 Pairs</b> (the default) or <b>🎯 Meaning</b>. <b>🗂️ Groups of 4</b> (find 4 hidden groups of 4 words) comes in a later update, once its hand-made boards are ready.</li>`)}
      ${sec('🔗 Pairs', `
        <li>Gold <b>lock</b> tiles on the left (the words) never move. Steel <b>key</b> tiles on the right (their mates) start mixed up.</li>
        <li><b>Drag</b> a key up or down onto another row, or <b>tap</b> a key and then another key: the two keys <b>swap</b>.</li>
        <li>When every key looks right, press <b>✔ Check</b>. Every right row <b>locks</b> green; wrong rows shake and stay movable.</li>
        <li><b>Checks are your lives</b>, drawn as small keys above the board (5 at the easy levels, down to 3 at Master). When they run out, the rows still wrong are shown right, in red, and score nothing.</li>
        <li>A game is <b>3 rounds</b> (Setup › More options: 1 or 5), each with fresh words.</li>`)}
      ${sec('🎯 Meaning', `
        <li>A word in a gold tile and <b>4 meanings</b>. Tap the one that fits (or press <b>1</b>–<b>4</b>). Right = green and 1 point; wrong = red, and the right one shows.</li>
        <li>A game is <b>10 words</b> (20 in More options). Keep a <b>🔥 streak</b> going.</li>
        <li>The wrong meanings are mates of other words of a similar level, so they look just as likely. They are never true for the word.</li>`)}
      ${sec('Solo and Duel', `
        <li><b>🧩 Solo</b>, the calm default: no Bot, at your own pace (Untimed unless you pick a timer). Your best: the most points in a game with no hints, at each Challenge Level.</li>
        <li><b>⚔ Duel</b>: a Bot rival races you on the <b>same</b> board. Each Challenge Level has its own rival (Benny Bear at 1 … Professor Hoot at 10); the thin purple line under it fills toward its next move.</li>
        <li>In Pairs the Bot <b>claims</b> a pair (its key slides home and locks purple, +2 for the Bot). In Meaning it answers after a few seconds and is sometimes wrong; the first right answer scores, and a wrong tap puts you out of that word.</li>
        <li>More points at the end of the game wins.</li>`)}
      ${sec('Challenge Levels', `
        <li><b>1 · Apprentice</b> to <b>10 · Master</b> (3 is the standard). The level sets how hard the words are, the mates (1-word Literal at 1–4, up to 2 words from 5, more and more Indirect from 7), the pairs per round (4 at level 1, up to 8 at 9–10), the Checks (5, 4 or 3) and the Bot's pace (a pair about every 22 seconds at 1, every 7 seconds at 10).</li>
        <li>Setup › More options can set the rounds, the pairs and the Checks yourself.</li>`)}
      ${sec('Points', `
        <li><b>Pairs:</b> a pair locked on your <b>1st Check scores 3</b>, on the 2nd <b>2</b>, after that <b>1</b>. So knowing beats guessing. The Bot scores 2 for each pair it claims; a 💡 Key pair scores 1.</li>
        <li><b>Meaning:</b> 1 point per right answer.</li>`)}
      ${sec('Hints', `
        <li>Hint buttons take <b>two taps</b>, as every coin button does: the first shows the price, the second uses it.</li>
        <li><b>Pairs:</b> <b>💡 Key</b> (🪙${P_KEY}) puts one key in its right row and locks it (the picked key, or else the first wrong one). <b>➕ Check</b> (🪙${P_CHECK}) gives one more Check this round.</li>
        <li><b>Meaning:</b> <b>💡 50 : 50</b> (🪙${P_FIFTY}) removes two wrong meanings.</li>
        <li>A Duel allows <b>3 hints per round</b>. In Solo, hints are <b>free</b> (Setup › More options › Solo Hints: Paid makes them cost coins).</li>`)}
      ${sec('Timer and Pause', `
        <li><b>Untimed</b> by default (the clock counts up). Pick 1, 2, 3 or 5 minutes per round for a challenge (in Meaning, the round is all its words): in the last 10 seconds the board flashes <b>yellow</b> (10 to 6), then <b>red</b> (5 to 1), with a tick each second. When time runs out, the round ends.</li>
        <li><b>⏸ Pause lives in the clock</b>: tap the clock (or press <b>Space</b>) to stop it (and the Bot) and hide the board. Tap anywhere to resume.</li>`)}
      ${sec('Coins', `
        <li>In a Duel: a game won pays <b>🪙${WIN}</b>, a draw <b>🪙${DRAW}</b>.</li>
        <li><b>Speed coins</b>: finish a timed round early (and ahead of the Bot in a Duel), and every second left pays <b>🪙1</b> (never more than ${SPEED_PER_MIN} per minute of the clock).</li>
        <li>Solo: with free hints, no coins. With <b>Paid</b> hints, a new best pays <b>🪙${SOLO_BEST}</b>, and a timed round finished early pays speed coins.</li>`)}
      ${sec('Setup', `
        <li><b>Mode</b> (Pairs or Meaning), <b>Play</b> (Solo or Duel), <b>Challenge Level</b>, <b>Timer</b> and <b>Button Colors</b>.</li>
        <li>Under <b>▸ More options</b>: Rounds per game, Pairs per round and Checks (Pairs), Words per game (Meaning), and Solo Hints (Free / Paid).</li>
        <li>Every round is made fresh from our Lexicon, and the words of your last few games don't come back soon.</li>`)}
      ${sec('Keys (computers)', `
        <li><b>Pairs:</b> <b>↑</b> / <b>↓</b> pick a key · <b>Shift + ↑</b> / <b>↓</b> move it up or down · <b>Enter</b> Check · <b>Esc</b> drop the pick. <b>Meaning:</b> <b>1</b>–<b>4</b> answer. <b>Space</b> pause · on the results, <b>Enter twice</b> = the next round or a New Game.</li>`)}
      ${sec('Results and Your Stats', `
        <li>The results show the one-row win report, the score card (a Duel, or a game of rounds), your time, hints and coins, and every pair or word in plain text with who got it.</li>
        <li>Games, Duels won, your best Pairs round, pairs locked and your Solo bests are kept on this device. Every game also goes into <b>📜 Game History</b>.</li>`)}
      <div class="row"><button class="btn primary" data-a="close">OK</button></div>`);
    $('#sheet').onclick = e => { if (UI.helpClick && UI.helpClick(e)) return; if (e.target.closest('[data-a="close"]')) closeModal(); };
  }

  window.KeyMates = {
    setup: showSetup,
    newGame,
    help,
    lobby: () => ({
      games: st.games, played: st.matches, pct: st.matches ? Math.round(100 * st.won / st.matches) : 0, bestPairs: st.bestPairs,
      unf: unfinished() ? unfText() : '', last: lastLine(), fresh: !st.games
    }),
    _M: () => M, _R: () => R, _pairs: buildPairs, _mean: buildMean, _bot: () => botMove(), _end: w => endRound(w) // for checks only
  };
  if (UI.lobby) UI.lobby();
})();
