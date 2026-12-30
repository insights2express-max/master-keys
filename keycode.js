/* Master Keys — KeyCode (C02, v14; JM CD-167: 1.1a, CD-172 "1" = the recommended answers): the clue cryptogram.
   A Code is a short page of 4–6 clue → ANSWER pairs from our own Lexicon. Every letter on the page has been swapped for a
   code (a number 1–26 by default), with ONE secret key for the whole page: the same code is always the same letter. Tap a
   cell (every cell with that code lights up) and type the letter you think it stands for: it fills in everywhere. A clue
   and its answer belong together, so each half helps crack the other, and every answer gives letters to the other pairs.
   - Solo (the calm default): no Bot, Untimed unless you pick a timer; hints free unless Solo Hints = Paid.
   - Duel: a named Bot rival per Challenge Level works on the same Code. When it cracks a pair first, it scores it and its
     letters are given to you (so a Duel never stalls). 1 or 3 rounds per match.
   - Challenge Level 1–10 (default 3) sets the pairs (4–6), the starter letters (5–0), the words, the clue kind (Literal →
     Indirect + Wordplay), the mistake marks (on at levels 1–3) and the Bot's pace (about 2 min → 28 s per pair).
   - Scoring: a pair is worth 1 point per letter (clue + answer); in a Duel each red mistake mark costs 1 point.
   - Hints (two taps; Duel: 🪙, at most 3 per round): 💡 Letter 🪙2 · 🔍 Check 🪙1 · 🔑 Word 🪙1 per missing letter ·
     🗝️ Key (free: every code, most frequent first).
   - Coins: a round won 🪙10, a draw 🪙5, a 3-round match won 🪙20 more; speed coins when timed (≤ 10 per minute of the
     clock); Solo with Paid hints: a new best 🪙10.
   - Code style: Numbers (default) · Letters (the classic cryptogram look) · Key cuts (our own drawn key blades).
   Built from the suite's own parts (KeyCubes' glass bar, clock, Paused panel, results pills and score card; CDUI rivals,
   coins, two-tap buttons, history, help).
   Saved on this device: settings 'cd.kd.settings', stats 'cd.kd.stats', an unfinished Code 'cd.kd.save', the answers of
   the last 20 Codes 'cd.kd.recent' (so they don't come back soon). */
'use strict';
(function () {
  const UI = window.CDUI, E = window.Engine, K = window.KR_DATA || {};
  if (!UI || !E || !document.getElementById('keycode')) return;
  const { $, esc, store, openModal, closeModal } = UI;
  const NM = Object.assign({ suite: 'Master Keys', code: 'KeyCode' }, window.MK_NAMES || {});
  const snd = n => { if (UI.sound) UI.sound.play(n); };
  const $$ = s => [...document.querySelectorAll(s)];
  const SEC = $('#keycode'), bd = $('#kdBd'), boardEl = $('#kdBoard');
  const night = () => document.documentElement.dataset.screen === 'night';
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  // ---------- settings and stats ----------
  const DEF = { mode: 'solo', lv: 3, timer: 0, style: 'n', bs: 'b', ts: 'cream', pairs: 'auto', st: 'auto', mk: 'auto', jump: 'next', sHint: 'free', rounds: 1 };
  const ks = Object.assign({}, DEF, store.get('cd.kd.settings', {}));
  const saveKs = () => store.set('cd.kd.settings', ks);
  const blankSt = () => ({ codes: 0, cracked: 0, pairs: 0, clean: 0, soloN: 0, matches: 0, won: 0, drawn: 0, sb: {} });
  const st = Object.assign(blankSt(), store.get('cd.kd.stats', {}));
  const saveSt = () => store.set('cd.kd.stats', st);
  const SAVE_KEY = 'cd.kd.save', RECENT_KEY = 'cd.kd.recent', RECENT_CODES = 20;
  const TIMERS = [[0, 'Untimed'], [300, '5 min'], [600, '10 min'], [900, '15 min'], [1200, '20 min']];
  const timerName = t => (TIMERS.find(x => x[0] === +t) || TIMERS[0])[1];
  const STYLES = { n: 'Numbers', l: 'Letters', k: 'Key cuts' };
  // the Challenge Level table (Phase A plan § 4; the play test tunes it)
  const LV_PAIRS = [4, 4, 4, 5, 5, 5, 5, 6, 6, 6];
  const LV_ST = [5, 4, 3, 3, 2, 2, 1, 1, 0, 0];
  const LV_IND = [0, 0, 0, 0, 0.25, 0.5, 0.5, 0.75, 0.75, 0.9]; // the share of Indirect clues
  const LV_KIND = ['Literal clues', 'Literal clues', 'Literal clues', 'Literal clues', 'Mostly literal clues', 'Mixed clues', 'Mixed clues', 'Mostly indirect clues', 'Mostly indirect clues', 'Indirect + Wordplay clues'];
  const LV_MK = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0]; // mistake marks on (Auto)
  const BOT_SEC = [120, 105, 90, 85, 75, 65, 55, 45, 35, 28]; // the Bot: about one pair every … seconds
  const LV_CAP = [1, 1, 2, 2, 2, 3, 3, 4, 4, 5]; // the hardest Lexicon word level at each Challenge Level
  const LV_NAMES = { 1: '1 · Apprentice', 10: '10 · Master' };
  const lvName = l => LV_NAMES[l] || String(l);
  const rival = lv => (UI.OPP && UI.OPP[(lv || 3) - 1]) || { n: 'The Bot', a: '🤖' };
  const botNm = () => rival(M.lv).n, botAv = () => rival(M.lv).a, botFirst = () => botNm().split(' ')[0];
  const HINT_CAP_DUEL = 3, WIN = 10, DRAW = 5, MATCH = 20, SOLO_BEST = 10, SPEED_PER_MIN = 10, P_LETTER = 2, P_CHECK = 1;
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const plural = (n, w) => `${UI.fmtN(n)} ${w}${n === 1 ? '' : 's'}`;
  const pairsOf = s => s.pairs === 'auto' ? LV_PAIRS[s.lv - 1] : +s.pairs;
  const startersOf = s => s.st === 'auto' ? LV_ST[s.lv - 1] : +s.st;
  const marksOf = s => s.mk === 'on' || (s.mk === 'auto' && LV_MK[s.lv - 1] === 1);
  const lastLine = () => `${ks.mode === 'solo' ? 'Solo' : 'Duel'} · Challenge Level ${ks.lv} · ${timerName(ks.timer)} · ${STYLES[ks.style]}${ks.mode === 'duel' && +ks.rounds > 1 ? ' · ' + plural(+ks.rounds, 'round') : ''}`;

  // ---------- the code symbols ----------
  // Key cuts: a small key blade with 3 notches, each 0–2 deep: 26 patterns (all but the plain blade)
  function cutSvg(n) {
    const d = [n % 3, Math.floor(n / 3) % 3, Math.floor(n / 9) % 3];
    let p = 'M1 3';
    [8, 15.5, 23].forEach((cx, i) => { p += ` L${cx - 3.4} 3 L${cx} ${(3 + d[i] * 3.7).toFixed(1)} L${cx + 3.4} 3`; });
    p += ' L27 3 L30 8.5 L27 14 L1 14 Z';
    return `<svg class="kd-cut" viewBox="0 0 31 17" aria-hidden="true"><path d="${p}"/></svg>`;
  }
  const styleNow = () => (M && M.style) || ks.style;
  const code = (k, s) => { s = s || styleNow(); return s === 'l' ? A[k] : s === 'k' ? cutSvg(k + 1) : String(k + 1); };
  const codeTxt = k => styleNow() === 'l' ? A[k] : styleNow() === 'k' ? `key cut ${k + 1}` : String(k + 1);

  // ---------- pairs from our Lexicon (every answer has a clue) ----------
  const BLOCK = new Set(String(K.block || '').split(' ').filter(Boolean));
  let POOL = null, WP = null;
  function pool() {
    if (POOL) return POOL;
    POOL = [];
    for (const e of E.lexicon()) if (/^[A-Z]{4,8}$/.test(e.w) && !BLOCK.has(e.w) && (e.e || e.h)) POOL.push(e);
    try { WP = E.wordplay ? E.wordplay() : {}; } catch (x) { WP = {}; }
    return POOL;
  }
  const splitC = t => String(t || '').split(';').map(s => s.trim()).filter(Boolean);
  const shuffled = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // a clue as the board shows it: accents dropped, curly quotes and dashes made plain, capitals
  const norm = c => String(c).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...');
  // the filters (Phase A plan § 3): no ⏪ reverse clue (engine.js keeps those apart already), not too long, the answer
  // not inside it, no clue about a single letter, plain characters only
  function clueOk(c, w) {
    const n = norm(c);
    if (!n || /[^\x20-\x7E]/.test(n) || n.includes('⏪')) return false;
    const U = n.toUpperCase(), letters = U.replace(/[^A-Z]/g, '');
    if (letters.length < 3 || letters.length > 26) return false;
    if (U.split(/[^A-Z_]+/).some(x => x.length > 12)) return false;
    if (U.includes(w) || U.includes(w.slice(0, Math.max(4, w.length - 2)))) return false;
    if (/\bletters?\b/i.test(n) || /(^|[^_])_([^_]|$)/.test(n)) return false; // a lone "_" stands for one missing letter: not in a Code
    if (n.split(/[^A-Za-z]+/).some(x => x.length === 1 && x !== 'a' && x !== 'A' && x !== 'I')) return false;
    return true;
  }
  // one clue for a word: Literal, or (by Challenge Level) Indirect; at level 10, a real Wordplay "?" clue when there is one
  function clueFor(e, lv) {
    const sets = [e].concat(e.alts || []);
    const lit = [], ind = [];
    for (const s of sets) { for (const c of splitC(s.e)) lit.push(c); for (const c of splitC(s.h)) if (!lit.includes(c)) ind.push(c); }
    const wp = splitC(WP && WP[e.w]);
    const L = lit.filter(c => clueOk(c, e.w)), I = ind.filter(c => clueOk(c, e.w)), W = wp.filter(c => clueOk(c, e.w));
    const pick = a => a[Math.floor(Math.random() * a.length)];
    let c = null, isInd = false;
    if (lv >= 10 && W.length && Math.random() < 0.5) { c = pick(W); isInd = true; }
    else if (Math.random() < LV_IND[lv - 1] && I.length) { c = pick(I); isInd = true; }
    else if (L.length) c = pick(L);
    else if (I.length) { c = pick(I); isInd = true; }
    if (!c) return null;
    if (W.includes(c) && !/\?$/.test(c)) c += '?'; // a wordplay clue keeps its "?"
    return { c, ind: isInd };
  }
  const distinct = list => new Set(list.join('').replace(/[^A-Z]/g, '')).size;
  // a page of n pairs: different answers, no answer inside another pair's clue, at least 14 different letters (13 with 4
  // pairs), and none of the answers of the last 20 Codes
  function buildPairs(lv, n) {
    const P = pool(), cap = LV_CAP[lv - 1], recent = new Set(store.get(RECENT_KEY, []) || []);
    let cand = P.filter(e => e.l <= cap && !recent.has(e.w));
    if (cand.length < 300) cand = P.filter(e => e.l <= cap);
    const need = n >= 5 ? 14 : 13;
    let best = null;
    for (let attempt = 0; attempt < 60; attempt++) {
      const out = [];
      for (const e of shuffled(cand).slice(0, 400)) {
        if (out.length >= n) break;
        if (out.some(o => o.a === e.w || o.a.includes(e.w) || e.w.includes(o.a))) continue;
        const cl = clueFor(e, lv);
        if (!cl) continue;
        const U = norm(cl.c).toUpperCase();
        if (out.some(o => U.includes(o.a) || o.U.includes(e.w))) continue;
        out.push({ cl: norm(cl.c), U, a: e.w, ind: cl.ind, l: e.l });
      }
      if (out.length < n) continue;
      const d = distinct(out.map(o => o.U + o.a));
      if (d >= need) return out;
      if (!best || d > best.d) best = { out, d };
    }
    return best ? best.out : null;
  }

  // ---------- a Code: the key, the cells, the starter letters ----------
  function derange() { let p; do { p = [...Array(26).keys()]; for (let i = 25; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } } while (p.some((v, i) => v === i)); return p; }
  function makeCode(lv, n, nSt) {
    const src = buildPairs(lv, n);
    if (!src) return null;
    const p = derange(), inv = []; p.forEach((k, li) => { inv[k] = A[li]; });
    const cells = [], pairs = src.map((s, pi) => {
      const pr = { cl: s.cl, c: s.U, a: s.a, ind: s.ind, by: null, ci: [], pts: 0 };
      const add = (w, ans) => { for (const ch of w) if (ch >= 'A' && ch <= 'Z') { pr.ci.push(cells.length); cells.push({ pi, L: ch, k: p[ch.charCodeAt(0) - 65], ans: ans ? 1 : 0 }); } };
      add(pr.c, false); add(pr.a, true);
      pr.pts = pr.ci.length;
      return pr;
    });
    const cnt = Array(26).fill(0); cells.forEach(c => { cnt[c.k]++; });
    const R = { p, inv, pairs, cells, cnt, g: Array(26).fill(''), lock: Array(26).fill(''), bad: Array(26).fill(0), sel: -1, curI: -1,
      el: 0, over: false, paused: false, started: false, hints: 0, hintCoins: 0, miss: 0, me: 0, bot: 0, botNext: 0, botFrom: 0, keyLook: 0 };
    // starter letters: letters seen 2+ times, but not the 3 most frequent (those would give too much away)
    const byL = A.split('').map((L, li) => ({ L, k: p[li], n: cnt[p[li]] })).filter(x => x.n > 0).sort((a, b) => b.n - a.n);
    const mid = shuffled(byL.slice(3).filter(x => x.n >= 2)), rest = shuffled(byL.slice(3).filter(x => x.n < 2)).concat(byL.slice(0, 3));
    mid.concat(rest).slice(0, nSt).forEach(x => { R.g[x.k] = x.L; R.lock[x.k] = 'st'; });
    return R;
  }

  // ---------- the match and the Code ----------
  let M = null, R = null;
  (function load() {
    const s = store.get(SAVE_KEY, null);
    if (s && s.M && s.R && Array.isArray(s.R.cells) && Array.isArray(s.R.pairs)) { M = s.M; R = s.R; R.paused = false; }
  })();
  const unfinished = () => !!(M && !M.done);
  const allCracked = () => R.pairs.every(p => p.by);
  const crackedN = who => R.pairs.filter(p => who ? p.by === who : p.by).length;
  const unfText = () => M.mode === 'solo' ? `Unfinished Code · ${crackedN()} of ${R.pairs.length} pairs cracked`
    : `Unfinished Duel${M.rounds > 1 ? ` · round ${M.no} of ${M.rounds}` : ''} · You ${UI.fmtN(M.me + (R.over ? 0 : R.me))} – ${esc(botFirst())} ${UI.fmtN(M.bot + (R.over ? 0 : R.bot))}`;
  function save() { if (!M || M.done) { store.set(SAVE_KEY, null); return; } store.set(SAVE_KEY, { M, R }); }
  function newMatch() {
    M = { mode: ks.mode, lv: ks.lv, timer: +ks.timer, style: ks.style, n: pairsOf(ks), nSt: startersOf(ks), marks: marksOf(ks), jump: ks.jump,
      sHint: ks.sHint, rounds: ks.mode === 'solo' ? 1 : Math.max(1, +ks.rounds || 1), no: 0, me: 0, bot: 0, list2: [], done: false, histT: 0, coins: 0 };
  }
  function newRound() {
    const c = makeCode(M.lv, M.n, M.nSt) || makeCode(M.lv, Math.max(4, M.n - 1), M.nSt);
    M.no++;
    R = c;
    const rec = (store.get(RECENT_KEY, []) || []).concat(R.pairs.map(p => p.a));
    store.set(RECENT_KEY, rec.slice(-RECENT_CODES * 6));
    if (M.mode === 'duel') { R.botFrom = 0; R.botNext = botGap() * 0.9; }
  }
  // the Bot (Duel): it cracks the easiest pair first (the fewest letters still unknown); the wait grows with them a little
  function botTarget() {
    const open = R.pairs.filter(p => !p.by);
    if (!open.length) return null;
    const unk = pr => new Set(pr.ci.filter(i => R.g[R.cells[i].k] !== R.cells[i].L).map(i => R.cells[i].k)).size;
    return open.map(p => ({ p, u: unk(p) })).sort((a, b) => a.u - b.u || a.p.pts - b.p.pts)[0];
  }
  function botGap() {
    const t = botTarget(), u = t ? t.u : 6;
    return BOT_SEC[M.lv - 1] * (0.75 + Math.random() * 0.5) * Math.max(0.7, Math.min(1.3, 0.6 + 0.05 * u));
  }
  function botCrack() {
    const t = botTarget(); if (!t) return;
    const pr = t.p;
    pr.ci.forEach(i => giveLetter(R.cells[i].k, ''));
    const n = cracks('bot');
    if (!n) return;
    snd('oppword');
    plus('#kdBotPlus', '+' + pr.pts);
    msg(`${botAv()} ${esc(botFirst())} cracked ${pr.a} (+${UI.fmtN(pr.pts)}): its letters are yours now`, 'botm', 2800);
    const mine = cracks('me'); // a pair the Bot's letters finish for you is yours
    if (mine) setTimeout(() => msg(`✓ Its letters finished one for you too · +${UI.fmtN(mine)} pts`, 'good', 2200), 1400);
    if (R.sel >= 0 && R.lock[R.sel]) nextEmpty(1, true);
    paint(); save();
    if (allCracked()) setTimeout(() => endCode('cracked'), 900);
  }

  // ---------- screens ----------
  const screenOn = () => !SEC.hidden;
  const playOn = () => screenOn() && !$('#kdPlay').hidden;
  const modalOpen = () => { const m = $('#modal'); return m && !m.hidden; };
  const wide = () => UI.low() || innerWidth >= 700 && innerWidth > innerHeight * 1.2; // v21b: a nearly square window reads better top and bottom
  function setHead(sub) { $('#kdSub').textContent = sub; document.title = `${NM.code} · ${NM.suite} ${UI.APP_VER}`; }
  function part(id) { for (const p of ['kdSetup', 'kdPlay', 'kdRes']) $('#' + p).hidden = p !== id; }
  function showSetup() { UI.showScreen('keycode'); part('kdSetup'); setHead('Setup'); paintSetup(); $('#kdSetup').scrollTop = 0; }
  function showPlay() {
    if (!R) return;
    if (R.over) { showRes(); return; }
    UI.showScreen('keycode'); part('kdPlay');
    setHead(`${M.mode === 'solo' ? 'Solo' : M.rounds > 1 ? `Duel · round ${M.no} of ${M.rounds}` : 'Duel'} · Level ${M.lv}`);
    SEC.classList.toggle('kd-solo', M.mode === 'solo');
    buildBoard(); buildKb(); paintGame(); tick(0);
    fit(); requestAnimationFrame(fit);
    if (!R.started) {
      R.started = true;
      if (R.curI < 0) nextEmpty(0, true);
      msg('🗝️ Tap a cell, then type the letter its code stands for', 'clue', 3600);
    } else { if (R.curI >= 0) scrollToCell(R.curI); msg(''); }
  }
  function goLobby() { save(); document.title = `${NM.suite} · ${UI.APP_VER}`; UI.goHome(); }
  function start() {
    openModal('<div class="loading">Writing the Code…</div>', '', { close: false });
    setTimeout(() => { closeModal(); newMatch(); newRound(); save(); UI.lobby(); showPlay(); }, 30);
  }
  function newGame() {
    if (!unfinished()) { start(); return; }
    openModal(`<h2>Start a new ${NM.code} game?</h2><p>Your unfinished ${M.mode === 'solo' ? 'Code' : 'Duel'} will end${M.mode === 'duel' ? ' and count as a match lost' : ''}.</p>
      <div class="row"><button class="btn" data-a="no">Cancel</button><button class="btn primary" data-a="yes">Start new</button></div>`);
    $('#sheet').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; closeModal(); if (b.dataset.a === 'yes') { abandon(); start(); } };
  }
  function abandon() {
    if (!unfinished()) return;
    if (M.mode === 'duel') st.matches++;
    st.codes++;
    M.done = true; saveSt(); store.set(SAVE_KEY, null);
  }

  // ---------- Setup ----------
  $('#kdLv').innerHTML = Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}">${lvName(i + 1)}</option>`).join('');
  $('#kdTm').innerHTML = TIMERS.map(([v, l]) => `<option value="${v}">${l}${v === 0 ? ' (default)' : ''}</option>`).join('');
  if (UI.btnOpts) $('#kdBs').innerHTML = UI.btnOpts();
  $('#kdTs').innerHTML = UI.tileOpts();
  $('#kdStyleSw').innerHTML = `<i>12</i><i>7</i>`;
  $('#kdStyleL').innerHTML = `<i class="l">Q</i><i class="l">M</i>`;
  $('#kdStyleK').innerHTML = `<i>${cutSvg(5)}</i><i>${cutSvg(19)}</i>`;
  function paintLooks() {
    if (UI.setLook) UI.setLook(SEC, ks.bs);
    UI.setTiles(SEC, ks.ts);
    SEC.classList.remove('st-n', 'st-l', 'st-k'); SEC.classList.add('st-' + styleNow());
  }
  // the Setup preview: K E Y in your Code style, cracked, and one coin button in your Button Color
  function paintPreview() {
    const s = ks.style, cell = (k, L, cls) => `<span class="kd-c"><span class="kd-cd">${code(k, s)}</span><span class="kd-lt ${cls}" style="${cls === 'f' ? UI.tileSt(ks.ts, L) : ''}">${L}</span></span>`;
    $('#kdPrev').innerHTML = `<div class="kd-pvb ${'st-' + s}"><span class="kd-w">${cell(6, 'K', 'f')}${cell(18, 'E', 'f')}${cell(2, 'Y', 'f')}</span><span class="kd-w">${cell(11, '', '')}${cell(18, 'E', 'f')}</span></div>`;
  }
  function paintSetup() {
    const seg = (id, v) => { for (const b of document.querySelectorAll(`#${id} button`)) { const on = b.dataset.v === String(v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
    seg('kdMode', ks.mode); seg('kdStyle', ks.style);
    const duel = ks.mode === 'duel';
    $('#kdTm').value = String(ks.timer); $('#kdLv').value = String(ks.lv); $('#kdBs').value = ks.bs; $('#kdTs').value = ks.ts;
    $('#kdPr').innerHTML = `<option value="auto">Auto: ${LV_PAIRS[ks.lv - 1]} (by level)</option>` + [4, 5, 6].map(v => `<option value="${v}">${v} pairs</option>`).join('');
    $('#kdSt').innerHTML = `<option value="auto">Auto: ${LV_ST[ks.lv - 1]} (by level)</option>` + [0, 1, 2, 3, 4, 5].map(v => `<option value="${v}">${v} letter${v === 1 ? '' : 's'}</option>`).join('');
    $('#kdMk').innerHTML = `<option value="auto">Auto: ${LV_MK[ks.lv - 1] ? 'On' : 'Off'} (on at levels 1–3)</option><option value="on">Always</option><option value="off">Never</option>`;
    $('#kdPr').value = String(ks.pairs); $('#kdSt').value = String(ks.st); $('#kdMk').value = ks.mk; $('#kdJp').value = ks.jump;
    $('#kdSh').value = ks.sHint; $('#kdRd').value = String(ks.rounds);
    $('#kdShF').hidden = duel; $('#kdRdF').hidden = !duel;
    paintPreview();
    const n = pairsOf(ks), s0 = startersOf(ks), o = rival(ks.lv), pace = BOT_SEC[ks.lv - 1], paceTxt = pace >= 60 ? `${Math.floor(pace / 60)} min${pace % 60 ? ' ' + (pace % 60) + ' s' : ''}` : pace + ' s';
    const what = `${n} pairs · ${plural(s0, 'starter letter')} · ${LV_KIND[ks.lv - 1].toLowerCase()}${marksOf(ks) ? ' · mistake marks on' : ''}`;
    $('#kdDesc').innerHTML = duel
      ? `<span class="kd-rv">${o.a}</span> Challenge Level ${ks.lv}: <b>${esc(o.n)}</b> cracks a pair about every ${paceTxt}. ${what}. Each pair scores for whoever cracks it first; the Bot's pairs are shown to you.`
      : `<span class="kd-rv">🧩</span> Solo: no Bot, at your own pace. ${what}. Hints ${ks.sHint === 'free' ? 'are free' : `cost coins (a new best pays 🪙${SOLO_BEST})`}. Your best: the fastest crack with no hints at each Challenge Level.`;
    $('#kdOptsSum').textContent = `${n} pairs · ${plural(s0, 'starter')} · Marks: ${ks.mk === 'auto' ? 'Auto' : ks.mk === 'on' ? 'Always' : 'Never'} · ${ks.jump === 'next' ? 'Jump on' : 'Stay'}${duel ? ' · ' + plural(+ks.rounds, 'round') : ' · Hints: ' + (ks.sHint === 'free' ? 'Free' : 'Paid')}`;
    const unf = unfinished();
    $('#kdSetUnf').hidden = !unf; if (unf) $('#kdSetUnfTxt').textContent = unfText();
    $('#kdStart').textContent = unf ? '🆕 New Game' : `▶ Start ${NM.code}`;
    $('#kdStart').classList.toggle('primary', !unf);
    const pct = st.matches ? Math.round(100 * st.won / st.matches) + '%' : '–', b = st.sb[ks.lv];
    $('#kdStats').innerHTML = st.codes
      ? [[UI.fmtN(st.cracked), 'Codes cracked'], [pct, 'Duels won'], [UI.fmtN(st.pairs), 'Pairs cracked'], [UI.fmtN(st.clean), 'No-hint cracks'], [b == null ? '–' : fmt(b), `Solo best, level ${ks.lv}`]].map(([v, l]) => `<div class="vt-st"><b>${v}</b><span>${l}</span></div>`).join('')
      : '<p class="vt-none">No Codes played yet. Pick your settings and start.</p>';
    paintLooks();
  }
  const segPick = (id, f) => $(id).addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; f(b.dataset.v); saveKs(); paintSetup(); UI.lobby(); });
  segPick('#kdMode', v => { ks.mode = v; });
  segPick('#kdStyle', v => { ks.style = v; if (M && !M.done) { M.style = v; save(); } }); // the look only: an unfinished Code takes it too
  const onCh = (id, f) => $(id).addEventListener('change', e => { f(e.target.value); saveKs(); paintSetup(); UI.lobby(); });
  onCh('#kdTm', v => { ks.timer = +v; });
  onCh('#kdLv', v => { ks.lv = +v; });
  onCh('#kdBs', v => { ks.bs = v; });
  onCh('#kdTs', v => { ks.ts = v; });
  onCh('#kdPr', v => { ks.pairs = v === 'auto' ? v : +v; });
  onCh('#kdSt', v => { ks.st = v === 'auto' ? v : +v; });
  onCh('#kdMk', v => { ks.mk = v; });
  onCh('#kdJp', v => { ks.jump = v; if (M && !M.done) M.jump = v; });
  onCh('#kdSh', v => { ks.sHint = v; });
  onCh('#kdRd', v => { ks.rounds = +v; });
  $('#kdStart').addEventListener('click', newGame);
  $('#kdSetResume').addEventListener('click', () => { if (unfinished()) showPlay(); });
  paintLooks();

  // ---------- the board ----------
  const ARROW = '<svg class="kd-arrow" viewBox="0 0 16 24" aria-hidden="true"><path d="M2 12h10M8 6.5l5.5 5.5L8 17.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  let els = [];
  function buildBoard() {
    let i = 0;
    const cell = () => `<span class="kd-c" data-i="${i++}"><span class="kd-cd"></span><span class="kd-lt"></span></span>`;
    const word = w => {
      if (/^_+$/.test(w)) return '<span class="kd-w"><span class="kd-blank" title="a missing word"></span></span>';
      return `<span class="kd-w">${[...w].map(ch => ch >= 'A' && ch <= 'Z' ? cell() : ch === '_' ? '<span class="kd-blank s"></span>' : `<span class="kd-pc">${esc(ch)}</span>`).join('')}</span>`;
    };
    bd.innerHTML = R.pairs.map((pr, pi) => `<div class="kd-pr" data-p="${pi}">${pr.c.split(' ').filter(Boolean).map(word).join('')}<span class="kd-aw">${ARROW}<span class="kd-ans" title="The answer">${word(pr.a)}</span></span><span class="kd-who"></span></div>`).join('');
    els = $$('#kdBd .kd-c');
    paintLooks(); paintCodes(); paint();
  }
  function paintCodes() { els.forEach((el, i) => { el.firstChild.innerHTML = code(R.cells[i].k); }); }
  function paint(popK) {
    if (!R) return;
    els.forEach((el, i) => {
      const c = R.cells[i], v = R.g[c.k], lk = R.lock[c.k], lt = el.lastChild;
      if (lt.textContent !== v) lt.textContent = v;
      lt.style.cssText = v ? UI.tileSt(ks.ts, v) : '';
      lt.className = 'kd-lt' + (v ? ' f' : '') + (lk === 'st' ? ' st' : lk === 'hn' ? ' hn' : '') + (v && R.bad[c.k] ? ' bad' : '') + (popK === c.k && v ? ' pop' : '');
      el.classList.toggle('sel', c.k === R.sel); el.classList.toggle('cur', i === R.curI);
    });
    R.pairs.forEach((pr, pi) => {
      const e = bd.children[pi]; if (!e) return;
      e.classList.toggle('ok', pr.by === 'me'); e.classList.toggle('bot', pr.by === 'bot');
      e.querySelector('.kd-who').innerHTML = pr.by === 'me' ? `✓ +${UI.fmtN(pr.pts)}` : pr.by === 'bot' ? `<span class="e">${botAv()}</span> +${UI.fmtN(pr.pts)}` : '';
    });
    paintKb(); paintKeyp(); paintScores(); paintHintBtns();
  }

  // ---------- the bar ----------
  function paintGame() {
    const solo = M.mode === 'solo';
    $('#kdBot').classList.toggle('solo', solo);
    $('#kdBotAv').innerHTML = UI.avC(solo ? '🧩' : botAv());
    $('#kdBotNm').innerHTML = solo ? '<span class="t">Pairs cracked</span>' : `<span class="t">${esc(botNm())}</span><span class="lvl-pill" title="Challenge Level">${M.lv}</span>`;
    $('#kdBotNm').title = solo ? '' : `${botNm()}, Challenge Level ${M.lv}`;
    $('#kdMeAv').innerHTML = UI.meWin().av || '🙂';
    $('#kdMeNm').textContent = (UI.settings().name || '').trim() || 'You';
    $('#kdBotBp').hidden = solo;
    paintScores(); paintPause();
  }
  function paintScores() {
    if (!R || !M) return;
    const duel = M.mode === 'duel', multi = duel && M.rounds > 1;
    $('#kdMeSc').innerHTML = `${UI.fmtN(multi ? M.me + (R.over ? 0 : R.me) : R.me)}<small>pts</small>`;
    $('#kdBotSc').innerHTML = duel ? `${UI.fmtN(multi ? M.bot + (R.over ? 0 : R.bot) : R.bot)}<small>pts</small>` : `${crackedN()}<small>of ${R.pairs.length}</small>`;
    $('#kdMeRd').textContent = multi ? `Rd ${M.no}: ${UI.fmtN(R.me)}` : '';
    $('#kdBotRd').textContent = multi ? `Rd ${M.no}: ${UI.fmtN(R.bot)}` : '';
    $('#kdBar').classList.toggle('multi', multi);
    paintBotBar();
  }
  function paintBotBar() {
    const i = $('#kdBotBp i'); if (!i || !R || M.mode !== 'duel') return;
    const s = R.el / 1000, f = R.botNext > R.botFrom ? Math.max(0, Math.min(1, (s - R.botFrom) / (R.botNext - R.botFrom))) : 0;
    i.style.width = (R.over || !botTarget() ? 0 : f * 100).toFixed(1) + '%';
  }

  // ---------- picking and typing ----------
  function codeInfo(k) {
    if (k < 0) { msg(''); return; }
    const np = new Set(R.cells.filter(c => c.k === k).map(c => c.pi)).size, lk = R.lock[k];
    const tail = lk === 'st' ? ' · starter letter (locked)' : lk === 'hn' ? ' · hint letter (locked)' : lk === 'ok' ? ' · in a cracked pair (locked)' : lk === 'bot' ? ` · cracked by ${esc(botFirst())} (locked)` : '';
    msg(`<span class="kd-chip">${code(k)}</span> appears ${R.cnt[k]}× in ${plural(np, 'pair')}${tail}`, 'info');
  }
  function scrollToCell(i) {
    const el = els[i]; if (!el) return;
    const sr = bd.getBoundingClientRect(), er = el.getBoundingClientRect();
    if (er.top < sr.top + 4 || er.bottom > sr.bottom - 4) bd.scrollTop += (er.top - sr.top) - sr.height / 3;
  }
  function pickCell(i, quiet) {
    R.curI = i; R.sel = R.cells[i].k; paint();
    if (!quiet) codeInfo(R.sel);
    scrollToCell(i);
  }
  const canPlay = () => R && !R.over && !R.paused;
  // the next cell (from the cursor, in reading order) whose code is still empty
  function nextEmpty(dir, quiet) {
    const n = R.cells.length, i = R.curI;
    const startI = i < 0 ? (dir === -1 ? n - 1 : 0) : dir === 0 ? i : i + dir;
    for (let s = 0; s < n; s++) {
      const j = (((dir === -1 ? startI - s : startI + s) % n) + n) % n, c = R.cells[j];
      if (!R.g[c.k] && !R.lock[c.k] && !R.pairs[c.pi].by) { pickCell(j, quiet); return true; }
    }
    return false;
  }
  function assign(L) {
    if (!canPlay()) return;
    const k = R.sel;
    if (k < 0) { nudge('Tap a cell first'); return; }
    if (R.lock[k]) { nudge('That code is locked'); return; }
    const k2 = R.g.indexOf(L);
    if (k2 >= 0 && k2 !== k) {
      if (R.lock[k2]) { nudge(`${L} is already locked on another code`); return; }
      R.g[k2] = ''; R.bad[k2] = 0; // one letter, one code: it moves
    }
    R.g[k] = L; R.bad[k] = 0;
    snd('key');
    if (M.marks && L !== R.inv[k]) { R.bad[k] = 1; R.miss++; if (M.mode === 'duel') R.me--; }
    const got = cracks('me');
    paint(k);
    if (allCracked()) { save(); setTimeout(() => endCode('cracked'), 900); return; }
    if (!got) {
      if (R.g.every((v, kk) => v || !R.cnt[kk])) nudge('All filled, but some letters are wrong. Try 🔍 Check', 3000);
      else if (M.marks && R.bad[k]) { msg(`${L} is not right for that code${M.mode === 'duel' ? ' (−1 point)' : ''}`, 'bad', 1500); snd('bounce'); }
      else codeInfo(k);
    }
    if (M.jump === 'next' && !(M.marks && R.bad[k])) nextEmpty(1, !!got);
    save();
  }
  function clearSel() {
    if (!canPlay() || R.sel < 0) return;
    const k = R.sel;
    if (R.lock[k]) { nudge('That code is locked'); return; }
    if (!R.g[k]) { move(-1); return; }
    R.g[k] = ''; R.bad[k] = 0; paint(); codeInfo(k); save();
  }
  function move(d) { if (!R || R.curI < 0) return; const n = R.cells.length; pickCell(((R.curI + d) % n + n) % n); }
  function movePair(d) {
    if (!R) return;
    const pi = R.curI < 0 ? 0 : R.cells[R.curI].pi, n = R.pairs.length, np = ((pi + d) % n + n) % n, ci = R.pairs[np].ci;
    const j = ci.find(i => !R.g[R.cells[i].k]);
    pickCell(j == null ? ci[0] : j);
  }
  // pairs whose every letter is now right are cracked (scored, locked, flashed); returns the points
  function cracks(who) {
    let pts = 0; const names = [];
    R.pairs.forEach((pr, pi) => {
      if (pr.by || !pr.ci.every(i => R.g[R.cells[i].k] === R.cells[i].L)) return;
      pr.by = who; pts += pr.pts; names.push(pr.a);
      if (who === 'me') R.me += pr.pts; else R.bot += pr.pts;
      pr.ci.forEach(i => { const k = R.cells[i].k; if (!R.lock[k]) R.lock[k] = who === 'me' ? 'ok' : 'bot'; R.bad[k] = 0; });
      const e = bd.children[pi]; if (e) { e.classList.remove('flash', 'bflash'); void e.offsetWidth; e.classList.add(who === 'me' ? 'flash' : 'bflash'); }
    });
    if (pts && who === 'me') { msg(`✓ Cracked: ${names.join(', ')} · +${UI.fmtN(pts)} pts`, 'good', 2400); snd('word'); plus('#kdMePlus', '+' + pts); }
    return pts;
  }
  function plus(sel, t) { const e = $(sel); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
  function msg(html, kind, ms) {
    const m = $('#kdMsg');
    m.innerHTML = html ? `<span class="kc-mt ${kind || ''}">${html}</span>` : '';
    clearTimeout(msg.t);
    if (ms) msg.t = setTimeout(() => { if (R && !R.over && playOn()) codeInfo(R.sel); }, ms);
  }
  function nudge(t, ms) { msg(t, 'bad', ms || 1600); snd('bounce'); const m = $('#kdMsg'); m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake'); }

  // ---------- the drawn keyboard (the same on every device, so the phone's own keyboard never covers the board) ----------
  function buildKb() {
    const key = ch => `<button type="button" class="kd-k" data-k="${ch}">${ch}<sub></sub></button>`;
    $('#kdKb').innerHTML = `<div class="kd-kr">${[...'QWERTYUIOP'].map(key).join('')}</div><div class="kd-kr">${[...'ASDFGHJKL'].map(key).join('')}</div>`
      + `<div class="kd-kr">${[...'ZXCVBNM'].map(key).join('')}<button type="button" class="kd-k wide" data-k="BS" title="Clear this code (Backspace)" aria-label="Clear">⌫</button></div>`;
  }
  function paintKb() {
    for (const b of $$('#kdKb .kd-k[data-k]')) {
      const L = b.dataset.k; if (L === 'BS') continue;
      const k = R.g.indexOf(L), sub = b.querySelector('sub');
      b.classList.toggle('used', k >= 0);
      const s = k >= 0 ? (styleNow() === 'k' ? '•' : code(k)) : '';
      if (sub.innerHTML !== s) sub.innerHTML = s;
    }
  }
  $('#kdKb').addEventListener('pointerdown', e => {
    const b = e.target.closest('.kd-k'); if (!b || !R) return;
    e.preventDefault();
    if (R.paused) { setPause(false); return; }
    b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 120);
    if (b.dataset.k === 'BS') clearSel(); else assign(b.dataset.k);
  });
  bd.addEventListener('click', e => {
    let c = e.target.closest('.kd-c'); if (!canPlay()) return;
    if (!c) { const pr = e.target.closest('.kd-pr'); let bestD = 22; if (pr) for (const x of pr.querySelectorAll('.kd-c')) { const r = x.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); if (d < bestD) { bestD = d; c = x; } } } // v21b: a tap just beside a cell picks the nearest one
    if (!c) return;
    const i = +c.dataset.i;
    if (i === R.curI) { if (!nextEmpty(1)) codeInfo(R.sel); } else pickCell(i);
  });

  // ---------- the Code Key (every code, most frequent first) ----------
  function keyHtml() {
    const order = [...Array(26).keys()].filter(k => R.cnt[k]).sort((a, b) => R.cnt[b] - R.cnt[a] || a - b);
    return order.map(k => {
      const v = R.g[k], lk = R.lock[k], cl = !v ? '' : lk === 'ok' ? 'ok' : lk === 'bot' ? 'bot' : lk ? 'lk' : R.bad[k] ? 'f bad' : 'f';
      return `<button type="button" class="kk${k === R.sel ? ' sel' : ''}" data-kc="${k}" title="${esc(codeTxt(k))}: ${R.cnt[k]}×"><span class="cd">${code(k)}</span><span class="lt ${cl}">${v || '·'}</span><span class="n">${R.cnt[k]}×</span></button>`;
    }).join('');
  }
  function paintKeyp() { // v21b: the whole Code Key in view (its cells shrink to fit)
    if (!R || !wide() || !playOn()) return;
    const el = $('#kdKks'); el.innerHTML = keyHtml();
    UI.fitText(26, 15, f => el.style.setProperty('--ks', f + 'px'), () => el.scrollHeight <= el.clientHeight + 1);
  }
  function pickCode(k) { const i = R.cells.findIndex(c => c.k === k && !R.pairs[c.pi].by); pickCell(i >= 0 ? i : R.cells.findIndex(c => c.k === k)); }
  $('#kdKks').addEventListener('click', e => { const b = e.target.closest('.kk'); if (b && canPlay()) pickCode(+b.dataset.kc); });
  function openKey() {
    openModal(`<h2>🗝️ Code Key</h2><p class="help-note">Every code on this page, most frequent first, with how often it appears and your letter. Tap one to pick it.</p>
      <div class="kks kd-kks2" id="kdKks2">${keyHtml()}</div>
      <p class="help-note">Tip: the most frequent code is often E, T, A or O. Gold = your letter, steel = locked, green = cracked by you${M.mode === 'duel' ? ', purple = cracked by the Bot' : ''}.</p>
      <div class="row"><button class="btn primary" data-a="close">OK</button></div>`);
    $('#sheet').onclick = e => { const b = e.target.closest('.kk'); if (b) { closeModal(); if (canPlay()) pickCode(+b.dataset.kc); return; } if (e.target.closest('[data-a]')) closeModal(); };
  }

  // ---------- hints (two taps; Duel: coins, at most 3 per round; Solo: free unless Solo Hints = Paid) ----------
  const paid = () => M.mode === 'duel' || M.sHint === 'paid';
  const capLeft = () => M.mode === 'duel' ? HINT_CAP_DUEL - R.hints : Infinity;
  const wordTarget = () => {
    let pr = R.curI >= 0 ? R.pairs[R.cells[R.curI].pi] : null;
    if (!pr || pr.by) pr = R.pairs.filter(p => !p.by).sort((a, b) => a.a.length - b.a.length)[0];
    return pr || null;
  };
  const missing = pr => new Set(pr.ci.filter(i => R.cells[i].ans && R.g[R.cells[i].k] !== R.cells[i].L).map(i => R.cells[i].k)).size;
  const letterTarget = () => {
    let k = R.sel;
    if (k < 0 || R.lock[k] || R.g[k] === R.inv[k]) k = [...Array(26).keys()].filter(x => R.cnt[x] && !R.lock[x] && R.g[x] !== R.inv[x]).sort((a, b) => R.cnt[b] - R.cnt[a])[0];
    return k == null ? -1 : k;
  };
  function price(id) {
    if (!paid()) return 0;
    if (id === 'letter') return P_LETTER;
    if (id === 'check') return P_CHECK;
    const pr = wordTarget(); return pr ? Math.max(1, missing(pr)) : 1;
  }
  const HB = { letter: '#kdHLetter', check: '#kdHCheck', word: '#kdHWord' };
  function paintHintBtns() {
    if (!R || !M) return;
    const left = capLeft();
    for (const id of Object.keys(HB)) {
      const b = $(HB[id]); if (b.classList.contains('armed')) continue;
      const p = price(id);
      b.querySelector('.cp').textContent = p ? `🪙${p}${left === Infinity ? '' : ` · ${left} left`}` : 'free';
      b.disabled = R.over || left <= 0;
    }
  }
  function giveLetter(k, lock) {
    const L = R.inv[k], k2 = R.g.indexOf(L);
    if (k2 >= 0 && k2 !== k && !R.lock[k2]) { R.g[k2] = ''; R.bad[k2] = 0; }
    R.g[k] = L; R.bad[k] = 0;
    if (lock && !R.lock[k]) R.lock[k] = lock;
  }
  const doHint = {
    letter() {
      const k = letterTarget();
      if (k < 0) { msg('Every open code already has its right letter', 'dup', 1800); return false; }
      return () => {
        giveLetter(k, 'hn'); snd('key');
        const got = cracks('me'); pickCode(k);
        if (!got) msg(`💡 <span class="kd-chip">${code(k)}</span> = ${R.inv[k]}`, 'clue', 2200);
      };
    },
    check() {
      return () => {
        const wrong = [...Array(26).keys()].filter(k => R.g[k] && !R.lock[k] && R.g[k] !== R.inv[k]);
        wrong.forEach(k => { R.bad[k] = 1; });
        paint();
        if (wrong.length) { msg(`🔍 ${plural(wrong.length, 'wrong letter')} marked red`, 'bad', 2400); snd('bounce'); }
        else msg('🔍 No wrong letters so far', 'good', 2000);
      };
    },
    word() {
      const pr = wordTarget(); if (!pr) return false;
      return () => {
        pr.ci.filter(i => R.cells[i].ans).forEach(i => giveLetter(R.cells[i].k, 'hn'));
        snd('key');
        const got = cracks('me'); pickCell(pr.ci[0], true);
        if (!got) msg(`🔑 The answer is ${pr.a}`, 'clue', 2400);
      };
    }
  };
  const HINT_TXT = { letter: '💡 Letter: the right letter for the picked code', check: '🔍 Check: mark every wrong letter red', word: '🔑 Word: fill in the picked pair\'s answer' };
  for (const id of Object.keys(HB)) {
    $(HB[id]).addEventListener('click', () => {
      if (!canPlay()) return;
      const b = $(HB[id]);
      if (capLeft() <= 0) { msg(`No hints left (${HINT_CAP_DUEL} per round in a Duel)`, 'dup', 2000); return; }
      const run = doHint[id]();
      if (!run) { if (b.classList.contains('armed')) UI.armTap(b, 0); paintHintBtns(); return; }
      const p = price(id);
      if (!b.classList.contains('armed')) {
        if (p && UI.coins && UI.coins.bal < p) { UI.coins.spend(p, `${NM.code} hint`); return; }
        UI.armTap(b, p);
        if (!p) { const lab = b.querySelector('.arm-lab .al'); if (lab) lab.textContent = 'Tap again\nfree'; }
        msg(`${HINT_TXT[id]}: tap again${p ? ` to buy (🪙${p})` : ' (free)'}`, 'clue', 2600);
        return;
      }
      UI.armTap(b, 0);
      if (p && UI.coins && !UI.coins.spend(p, `${NM.code} ${id === 'letter' ? 'Letter' : id === 'check' ? 'Check' : 'Word'} hint`)) return;
      R.hints++; R.hintCoins += p; M.coins -= p;
      run();
      paint(); save();
      if (allCracked()) setTimeout(() => endCode('cracked'), 900);
    });
  }
  $('#kdHKey').addEventListener('click', () => {
    if (!R || R.over) return;
    R.keyLook = 1;
    if (wide()) { const k = $('#kdKeyp'); if (k.animate) k.animate([{ boxShadow: '0 0 0 4px #2c6bd8' }, { boxShadow: '0 0 0 0 rgba(44,107,216,0)' }], 900); return; }
    openKey();
  });

  // ---------- ⏸ Pause (in the clock, as in every game) ----------
  function setPause(on) {
    if (!R || R.over) return;
    R.paused = !!on;
    if (on) document.querySelectorAll('#keycode .btn.armed').forEach(b => UI.armTap(b, 0));
    paintPause(); if (!on) codeInfo(R.sel);
  }
  function paintPause() {
    const p = !!(R && R.paused);
    boardEl.classList.toggle('paused', p); $('#kdPz').hidden = !p;
    $('#kdClkIco').textContent = p ? '▶️' : '⏸️';
    const b = $('#kdClock'); b.title = p ? 'Resume' : 'Pause: tap the clock (the clock stops and the Code is hidden)'; b.setAttribute('aria-label', (p ? 'Resume, ' : 'Pause, ') + 'clock');
  }
  $('#kdClock').addEventListener('click', () => setPause(!(R && R.paused)));
  $('#kdPz').addEventListener('click', () => setPause(false));

  // ---------- the clock; the Bot ----------
  let lastT = performance.now(), lastSec = -1, flashSec = 0;
  function tick(dt) {
    if (!R || !M) return;
    if (dt && playOn() && !R.over && !R.paused && !modalOpen() && !document.hidden) R.el += dt;
    const sec = Math.floor(R.el / 1000), T = M.timer, rem = T ? Math.max(0, T - sec) : sec;
    if (!playOn()) return;
    $('#kdClk').textContent = fmt(rem);
    const c = $('#kdClock'); c.classList.toggle('y', !!T && rem <= 15 && rem > 10 && !R.over); c.classList.toggle('r', !!T && rem <= 10 && !R.over);
    if (M.mode === 'duel' && !R.over && !R.paused && R.botNext && R.el / 1000 >= R.botNext) { R.botFrom = R.el / 1000; botCrack(); if (!R.over) R.botNext = R.el / 1000 + botGap(); }
    if (T && !R.over && rem !== lastSec && rem > 0 && rem <= 15 && dt && !R.paused) snd(rem <= 10 ? 'tock' : 'tick');
    setFlash(T && !R.over && !R.paused ? rem : 0);
    lastSec = rem;
    paintBotBar();
    if (T && rem <= 0 && !R.over) { setFlash(0); endCode('time'); }
  }
  function setFlash(s) {
    if (s === flashSec) return;
    flashSec = s;
    boardEl.classList.remove('tf-y', 'tf-r', 'tf-a', 'tf-b');
    if (s >= 1 && s <= 15) { void boardEl.offsetWidth; boardEl.classList.add(s > 10 ? 'tf-y' : 'tf-r', s % 2 ? 'tf-a' : 'tf-b'); }
  }
  setInterval(() => { const now = performance.now(); tick(Math.min(1000, now - lastT)); lastT = now; }, 250);
  let saveT = 0;
  setInterval(() => { if (R && !R.over && playOn() && Date.now() - saveT > 4000) { saveT = Date.now(); save(); } }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && unfinished()) save(); });

  // ---------- the end of a Code ----------
  function endCode(why) {
    if (!R || R.over) return;
    R.over = true; R.why = why; R.paused = false; setFlash(0);
    document.querySelectorAll('#keycode .btn.armed').forEach(b => UI.armTap(b, 0));
    const duel = M.mode === 'duel', T = M.timer, sec = Math.floor(R.el / 1000), rem = T ? Math.max(0, T - sec) : 0;
    R.cracked = allCracked();
    M.me += R.me; M.bot += R.bot;
    M.list2.push({ me: R.me, bot: R.bot, mine: crackedN('me'), bots: crackedN('bot'), all: R.pairs.length });
    R.earn = 0; R.speed = 0; R.matchEarn = 0; R.newBest = false; R.time = sec;
    const speedCap = Math.floor(SPEED_PER_MIN * T / 60);
    if (duel) {
      R.earn = R.me > R.bot ? WIN : R.me === R.bot ? DRAW : 0;
      if (R.earn && UI.coins) UI.coins.add(R.earn, `${NM.code}: round ${R.earn === WIN ? 'won' : 'drawn'}`);
      if (T && R.cracked && rem > 0 && R.me > R.bot) R.speed = Math.min(rem, speedCap);
    }
    if (M.no >= M.rounds) M.done = true;
    if (duel && M.done && M.rounds > 1 && M.me > M.bot) { R.matchEarn = MATCH; if (UI.coins) UI.coins.add(MATCH, `${NM.code}: match won`); }
    // stats
    st.codes++; st.pairs += crackedN('me');
    if (duel ? R.cracked && R.me > R.bot : R.cracked) { st.cracked++; if (!R.hints) st.clean++; } // a Code counts as yours: cracked in Solo, or a Duel round won
    if (duel && M.done) { st.matches++; if (M.me > M.bot) st.won++; else if (M.me === M.bot) st.drawn++; }
    if (!duel) {
      st.soloN++;
      if (R.cracked && !R.hints) { const old = st.sb[M.lv]; if (old == null || sec < old) { st.sb[M.lv] = sec; R.newBest = true; } }
      if (M.sHint === 'paid') {
        if (R.newBest) { R.earn = SOLO_BEST; if (UI.coins) UI.coins.add(SOLO_BEST, `${NM.code}: Solo new best`); }
        if (T && R.cracked && rem > 0) R.speed = Math.min(rem, speedCap);
      }
    }
    if (R.speed && UI.coins) UI.coins.add(R.speed, `${NM.code}: speed (${rem} sec left)`);
    M.coins += R.earn + R.matchEarn + R.speed;
    saveSt(); history(); save(); UI.lobby();
    const won = duel ? (M.done ? M.me > M.bot : R.me > R.bot) : R.cracked;
    if (duel && !M.done) snd('word');
    else snd(won ? 'win' : duel && M.me === M.bot ? 'draw' : 'lose');
    paint();
    if (won && M.done && !night() && !reduceMotion()) confetti();
    setTimeout(showRes, R.cracked ? 700 : 350);
  }
  function confetti() {
    const c = document.createElement('div'); c.className = 'kr-confetti';
    c.innerHTML = Array.from({ length: 40 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:${['#f5b300', '#2c6bd8', '#1e9e4a', '#e0457b', '#7b4fc4'][k % 5]};animation-delay:${(Math.random() * 0.5).toFixed(2)}s"></i>`).join('');
    document.body.appendChild(c); setTimeout(() => c.remove(), 2600);
  }
  const midMatch = () => M.mode === 'duel' && !M.done && M.rounds > 1;
  function leadHtml() {
    const a = M.me, b = M.bot, s = a >= b ? `${UI.fmtN(a)} – ${UI.fmtN(b)}` : `${UI.fmtN(b)} – ${UI.fmtN(a)}`;
    const t = a > b ? 'You lead' : a < b ? `${esc(botNm())} leads` : 'Tied';
    return `<span class="kc-lead" role="status"><span class="r">Round ${M.no} of ${M.rounds}</span><b>${t}: ${s}</b></span>`;
  }
  function winObj() {
    const a = M.done && M.rounds > 1 ? [M.me, M.bot] : [R.me, R.bot];
    if (a[0] === a[1]) return { draw: true, score: `${UI.fmtN(a[0])}–${UI.fmtN(a[1])}` };
    return a[0] > a[1] ? Object.assign(UI.meWin(), { score: `${UI.fmtN(a[0])}–${UI.fmtN(a[1])}` }) : { av: botAv(), who: esc(botNm()), score: `${UI.fmtN(a[1])}–${UI.fmtN(a[0])}` };
  }
  function winHtml() {
    if (midMatch()) return leadHtml();
    if (M.mode !== 'solo') return UI.winLine(winObj());
    const sc = R.cracked ? fmt(R.time) : `${crackedN()} of ${R.pairs.length}`;
    const big = R.newBest ? 'NEW BEST!' : R.cracked ? 'CODE CRACKED!' : R.why === 'time' ? "TIME'S UP" : 'CODE ENDED';
    return `<span class="ob-h" role="status" aria-label="${big}, ${sc}"><span class="ob-line" aria-hidden="true"><span class="ob-av">${UI.meWin().av || ''}</span><b class="ob-v">${big}</b><span class="ob-sym">${R.newBest ? '🏆' : R.cracked ? '🗝' : '⏱'}</span><span class="ob-sc">${sc}</span></span></span>`;
  }
  function history() {
    if (!UI.history) return;
    const duel = M.mode === 'duel';
    const rows = M.list2.map((r, i) => `<tr><td>${M.rounds > 1 ? 'Round ' + (i + 1) : 'Code'}</td><td>${UI.fmtN(r.me)}</td>${duel ? `<td>${UI.fmtN(r.bot)}</td>` : ''}<td>${r.mine} of ${r.all}</td></tr>`).join('');
    const body = `<div class="${midMatch() ? 'kc-hist-over' : 'overbar kc-hist-over'}">${winHtml()}</div>
      <table class="score-table kc-hist-t"><tr><th></th><th>You</th>${duel ? `<th>${esc(botFirst())}</th>` : ''}<th>Your pairs</th></tr>${rows}
      ${duel && M.rounds > 1 ? `<tr class="total"><td>Match</td><td>${UI.fmtN(M.me)}</td><td>${UI.fmtN(M.bot)}</td><td></td></tr>` : ''}</table>
      <p class="help-note">Last Code: ${R.pairs.map(p => `${esc(p.cl)} → <b>${p.by === 'me' ? '' : p.by === 'bot' ? botAv() + ' ' : '✗ '}${p.a}</b>`).join(' · ')}${R.hints ? ` · 💡 ${plural(R.hints, 'hint')}` : ''}</p>`;
    const entry = {
      g: 'code', win: duel ? (M.done ? M.me > M.bot : M.me >= M.bot) : !!R.cracked,
      title: `${NM.code} · ${duel ? (M.done ? (M.me > M.bot ? (M.rounds > 1 ? 'Match won' : 'Duel won') : M.me === M.bot ? (M.rounds > 1 ? 'Match drawn' : 'Duel drawn') : (M.rounds > 1 ? 'Match lost' : 'Duel lost')) : `Round ${M.no} of ${M.rounds}`) : R.cracked ? 'Code cracked' : 'Solo'}`,
      sub: [duel ? `vs ${botNm()} · Challenge Level ${M.lv}` : `Solo · Challenge Level ${M.lv}`, plural(R.pairs.length, 'pair'), timerName(M.timer), STYLES[M.style] || 'Numbers'].concat(duel && M.rounds > 1 ? [plural(M.rounds, 'round')] : []).join(' · '),
      score: duel ? `${UI.fmtN(M.me)}–${UI.fmtN(M.bot)}` : (R.cracked ? `Cracked in ${fmt(R.time)}` : `${crackedN()} of ${R.pairs.length} pairs`) + (R.hints ? ` · ${plural(R.hints, 'hint')}` : ''),
      coins: M.coins, html: body, pts: duel ? M.me : R.me, res: duel && M.done && M.me === M.bot ? 'tie' : undefined
    };
    if (!M.histT || !UI.history.put) M.histT = UI.history.add(entry) || 0;
    else UI.history.put(M.histT, entry);
  }

  // ---------- results ----------
  function showRes() {
    if (!R || !R.over) return;
    UI.showScreen('keycode'); part('kdRes');
    const duel = M.mode === 'duel';
    setHead(duel ? (M.rounds > 1 ? `Round ${M.no} of ${M.rounds} · results` : 'Duel · results') : 'Solo · results');
    $('#kdWin').classList.toggle('overbar', !midMatch());
    $('#kdWin').innerHTML = winHtml();
    $('#kdScore').hidden = !duel; if (duel) $('#kdScore').innerHTML = scoreCard();
    const coinsTxt = [R.earn ? (duel ? `Round ${R.earn === WIN ? 'win' : 'draw'} +${R.earn}` : `New best +${R.earn}`) : duel ? 'No round coins' : '', R.speed ? `Speed +${R.speed}` : '', R.matchEarn ? `Match win +${R.matchEarn}` : '', R.hintCoins ? `Hints −${R.hintCoins}` : ''].filter(Boolean).join(' · ')
      || (M.sHint === 'paid' ? 'No coins this Code' : 'Solo with free hints: no coins');
    const b = st.sb[M.lv];
    $('#kdSum').innerHTML = `<span class="kc-pill"><span class="e">⏱</span> ${fmt(R.time)}${M.timer ? ' of ' + fmt(M.timer) : ''}</span>`
      + `<span class="kc-pill"><span class="e">🙂</span> ${crackedN('me')} of ${R.pairs.length} pairs</span>`
      + (duel ? `<span class="kc-pill"><span class="e">${botAv()}</span> ${plural(crackedN('bot'), 'pair')}</span>` : `<span class="kc-pill${R.newBest ? ' mk' : ''}"><span class="e">🎯</span> Best, level ${M.lv} (no hints): ${b == null ? '–' : fmt(b)}</span>`)
      + `<span class="kc-pill"><span class="e">💡</span> ${plural(R.hints, 'hint')}</span>`
      + (M.marks ? `<span class="kc-pill"><span class="e">❌</span> ${plural(R.miss, 'mistake mark')}${duel && R.miss ? ' · −' + R.miss + ' pts' : ''}</span>` : '')
      + `<span class="kc-pill">🪙 ${coinsTxt}</span>` + UI.coinBal();
    $('#kdRList').innerHTML = R.pairs.map(pr => {
      const who = pr.by === 'me' ? `<span class="e">${UI.meWin().av || '🙂'}</span> You` : pr.by === 'bot' ? `<span class="e">${botAv()}</span> ${esc(botFirst())}` : 'Nobody';
      return `<div class="kd-rp ${pr.by || 'none'}"><span class="wh"><b>${pr.by ? UI.fmtN(pr.pts) : 0}</b>${who}</span><span class="an">${esc(pr.c)}<span class="ar">→</span>${pr.a}${pr.ind ? '<small> · indirect clue</small>' : ''}</span></div>`;
    }).join('');
    const used = [...new Set(R.cells.map(c => c.L))].sort();
    $('#kdKeyGrid').innerHTML = used.map(L => `<div><i>${code(R.p[L.charCodeAt(0) - 65])}</i>${L}</div>`).join('');
    $('#kdNext').textContent = M.done ? '🆕 New Game' : '▶ Next round';
    SEC.classList.toggle('kc-wide', wide());
    requestAnimationFrame(() => UI.fitOver($('#kdWin')));
    $('#kdRMain').scrollTop = 0;
  }
  function scoreCard() {
    const multi = M.rounds > 1, me = multi ? M.me : R.me, bot = multi ? M.bot : R.bot;
    const big = `<div class="kc-big"><div class="me"><span>You</span><b>${UI.fmtN(me)}</b></div><span class="lab">${multi ? (M.done ? 'Final game total' : 'Game total') : 'Final score'}</span><div class="them"><b>${UI.fmtN(bot)}</b><span>${esc(botFirst())}</span></div></div>`;
    if (!multi) return big;
    let a = 0, b = 0, rowsH = '';
    for (let k = 0; k < M.rounds; k++) {
      const r = M.list2[k], g = (x, y) => x > 0 && x >= y ? ' class="rb"' : '';
      if (r) { a += r.me; b += r.bot; rowsH += `<tr class="${k === M.list2.length - 1 ? 'now' : ''}"><td>Round ${k + 1}</td><td${g(r.me, r.bot)}>${UI.fmtN(r.me)}</td><td${g(r.bot, r.me)}>${UI.fmtN(r.bot)}</td><td>${UI.fmtN(a)}–${UI.fmtN(b)}</td></tr>`; }
      else rowsH += `<tr class="todo"><td>Round ${k + 1}</td><td>–</td><td>–</td><td></td></tr>`;
    }
    return big + `<table class="score-table kc-rtab"><tr><th>Round</th><th>You</th><th>${esc(botFirst())}</th><th>Running</th></tr>${rowsH}
      <tr class="total"><td>Game total</td><td${M.me > 0 && M.me >= M.bot ? ' class="rb"' : ''}>${UI.fmtN(M.me)}</td><td${M.bot > 0 && M.bot >= M.me ? ' class="rb"' : ''}>${UI.fmtN(M.bot)}</td><td></td></tr></table>`;
  }
  $('#kdNext').addEventListener('click', () => { if (M && !M.done) { newRound(); save(); showPlay(); } else start(); });
  $('#kdResLobby').addEventListener('click', goLobby);
  $('#kdResSetup').addEventListener('click', showSetup);

  // ---------- keys (computers) ----------
  document.addEventListener('keydown', e => { // on the results, Enter twice = ▶ Next round (or 🆕 New Game), the suite standard
    if (e.key !== 'Enter' || !screenOn() || $('#kdRes').hidden || modalOpen() || e.repeat) return;
    if (e.target && e.target.closest && e.target.closest('input, select, textarea')) return;
    e.preventDefault();
    if (UI.armEnter) UI.armEnter($('#kdNext')); else $('#kdNext').click();
  });
  document.addEventListener('keydown', e => { if (screenOn() && !$('#kdRes').hidden && !modalOpen() && UI.scrollList) UI.scrollList(e, $('#kdRList')); });
  document.addEventListener('keydown', e => {
    if (!playOn() || !R || R.over || modalOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && e.target.closest && e.target.closest('input, select, textarea')) return;
    const k = e.key;
    if (k === ' ') { e.preventDefault(); setPause(!R.paused); return; }
    if (R.paused) return;
    if (/^[a-z]$/i.test(k)) { e.preventDefault(); assign(k.toUpperCase()); return; }
    const acts = { Backspace: clearSel, Delete: clearSel, ArrowLeft: () => move(-1), ArrowRight: () => move(1), ArrowUp: () => movePair(-1), ArrowDown: () => movePair(1),
      Tab: () => { if (!nextEmpty(e.shiftKey ? -1 : 1)) msg('No empty codes left', 'dup', 1400); }, Escape: () => { R.sel = -1; R.curI = -1; paint(); msg(''); } };
    if (acts[k]) { e.preventDefault(); acts[k](); }
  });

  // ---------- layout: the biggest cells that show the whole Code ----------
  let fitKey = '', fitD = 0, fitTry = 0, peekT = 0;
  function peek(on) { clearTimeout(peekT); SEC.classList.toggle('kd-peek', !!on); if (on) peekT = setTimeout(() => peek(false), 6000); }
  $('#kdMore').addEventListener('click', () => peek(!SEC.classList.contains('kd-peek')));
  function fit() {
    if (!screenOn()) return;
    const W = innerWidth, H = innerHeight, wd = wide();
    SEC.classList.toggle('kc-wide', wd); SEC.classList.toggle('kd-phone', W < 500 || UI.low());
    if (!$('#kdPlay').hidden && R) {
      // v21b (JM CD-211: AP1): the whole Code in view, no scrolling. The parts around the board get thinner in steps (kd-d1 to
      // kd-d3) until the cells are a good size; on a small phone the cells may then get narrower, but stay tall enough to tap.
      const low = UI.low(), ph = W < 500 || low, short = H < 700, good = ph ? 25 : wd ? 34 : 34, kh = low ? Array(5).fill(Math.max(24, Math.min(44, Math.floor((H - 196) / 3)))) : [wd ? (short ? 40 : 46) : ph ? (short ? 38 : 42) : short ? 44 : 54, ph ? 40 : short ? 40 : 46, ph ? 38 : 40, ph ? 36 : 36, 36];
      const min = ph ? 19 : 24, Lmax = Math.max(...R.pairs.flatMap(p => p.c.split(' ').map(w => w.length).concat([p.a.length + 1.4])));
      const key = [W, H, R.p.join(''), UI.tab && UI.tab() ? $('#kdKb').style.getPropertyValue('--tk') : ''].join('|'), step = d => { for (let i = 1; i < 5; i++) SEC.classList.toggle('kd-d' + i, d >= i); if (d < 4) peek(false); SEC.classList.toggle('kc-slim', d >= 2); $('#kdKb').style.setProperty('--kh', Math.min(kh[0], kh[d]) + 'px'); };
      const size = lo => { // the largest cells at this step that show every pair, or 0
        const top = Math.max(lo, Math.min(low ? 34 : wd ? 46 : ph ? 32 : 48, Math.floor((bd.clientWidth - 18) / (Lmax * 1.12))));
        for (let cw = top; cw >= lo; cw--) { bd.style.setProperty('--cw', cw + 'px'); bd.style.setProperty('--ch', Math.max(cw, ph ? (fitTry > 3 ? 22 : 24) : 0) + 'px'); if (bd.scrollHeight <= bd.clientHeight + 1 && bd.scrollWidth <= bd.clientWidth + 1) return cw; }
        return 0;
      };
      if (key !== fitKey) {
        let best = null;
        for (let d = 0; d < 4; d++) { fitTry = d; step(d); const cw = size(min); if (cw && (!best || cw > best.cw)) best = { d, cw }; if (cw >= good) break; }
        if (!best && ph && !low) { fitTry = 4; step(4); const cw = size(16); if (cw) best = { d: 4, cw }; } // the title bar steps aside too (▾ brings it back)
        if (!best && low) { fitTry = 4; step(3); const cw = size(16); if (cw) best = { d: 3, cw }; } // v22a: sideways: narrower cells, still tall enough to tap
        fitKey = key; fitD = best ? best.d : ph && !low ? 4 : 3;
      }
      fitTry = fitD; step(fitD);
      if (low) fitTry = 4;
      if (!size(fitD > 3 || low ? 16 : min)) { const cw = ph ? 22 : 30; bd.style.setProperty('--cw', cw + 'px'); bd.style.setProperty('--ch', cw + 'px'); } // still too long: easy-to-read cells, and the board scrolls
      paintKeyp();
    }
    if (!$('#kdRes').hidden && R && R.over) UI.fitOver($('#kdWin'));
  }
  window.addEventListener('resize', fit);

  // ---------- header and Lobby ----------
  $('#kdMenu').addEventListener('click', goLobby);
  $('#kdNewG').addEventListener('click', newGame);
  $('#kdSet').addEventListener('click', () => { save(); showSetup(); });
  $('#kdHelp').addEventListener('click', help);
  $('#kdCard').addEventListener('click', e => { if (!e.target.closest('button')) showSetup(); });
  $('#kdResumeBtn').addEventListener('click', () => { if (unfinished()) showPlay(); });
  $('#kdNewBtn').addEventListener('click', newGame);
  $('#kdSetupBtn').addEventListener('click', showSetup);

  // ---------- How To Play ----------
  function help() {
    const sec = UI.helpSec;
    openModal(`<h2 class="mk-title">How To Play ${NM.code} <span class="chip">${UI.APP_VER}</span></h2>
      <p>Crack the Code. Each line is a clue from our Lexicon and its ANSWER, written in a secret code. The same code always stands for the same letter, everywhere on the page.</p>
      <p class="help-note">Tap a heading to open it.</p>
      ${sec('The Basics', `
        <li>Open ${NM.code} from its card in the ${NM.suite} Lobby: <b>🆕 New Game</b> starts at once with your last settings, <b>⚙ Setup</b> (or a tap on the card) shows the settings first, and <b>▶ Resume</b> appears while a Code is unfinished.</li>
        <li>A <b>Code</b> is a page of <b>4 to 6 pairs</b>: a clue, a gold arrow, and its <b>ANSWER</b> in a gold frame. Every letter has been swapped for a <b>code</b>; spaces, dashes and other marks stay as they are.</li>
        <li>Each cell shows its <b>code on top</b> and the <b>letter slot</b> under it. No letter ever stands for itself.</li>
        <li><b>Clues help answers, and answers help clues.</b> "_ _ _ G H T _ _ _ _ &nbsp;B I R D" can only be FLIGHTLESS BIRD, so the answer must be PENGUIN, and that gives you P, E, N, G, U and I on every other line.</li>
        <li><b>Starter letters</b> (locked steel tiles) give you a way in at the easier Challenge Levels.</li>`)}
      ${sec('Crack a Code', `
        <li><b>Tap a cell</b>: every cell with the same code lights up blue, the white ring is your cursor, and the strip below says how often that code appears.</li>
        <li><b>Type a letter</b> on the keyboard under the board: it fills in <b>everywhere</b> that code appears, and the cursor jumps on to the next empty code (Setup › After a letter: Jump or Stay). Tap the same cell again to jump on yourself.</li>
        <li>A letter can stand for only <b>one</b> code: typing a letter already in use <b>moves</b> it. A used key is gray and shows the code it sits on. <b>⌫</b> clears the picked code.</li>
        <li>A pair is <b>cracked</b> when every letter in it is right: it turns <b>green</b>, scores, and locks. The Code is cracked when every pair is. All filled but still wrong? The strip says so: try 🔍 Check.</li>
        <li>On a <b>small screen</b> the whole Code fits without scrolling. A long Code on a phone takes the title bar's space too: tap <b>▾</b> in the score row to bring the bar back for a few seconds.</li>
        <li><b>Mistake marks</b> (Challenge Levels 1–3, or Setup › More options): a wrong letter turns red at once.</li>`)}
      ${sec('Duel and Solo', `
        <li><b>🧩 Solo</b>, the calm default: no Bot, at your own pace (Untimed unless you pick a timer). Your best: the <b>fastest crack with no hints</b> at each Challenge Level.</li>
        <li><b>⚔ Duel</b>: a Bot rival works on the same Code. Each Challenge Level has its own rival (Benny Bear at 1 … Professor Hoot at 10), shown with its level in a red pill; the thin purple line under it fills toward its next crack.</li>
        <li>When the Bot <b>cracks a pair first</b>, it scores it, and that pair turns <b>purple</b> with its letters given to you, so a Duel never stalls. A pair those letters finish for you is yours.</li>
        <li>When every pair is cracked (or the clock runs out), the higher score wins. A match is <b>1 or 3 rounds</b> (Setup › More options), each on a fresh Code.</li>`)}
      ${sec('Challenge Levels', `
        <li><b>1 · Apprentice</b> to <b>10 · Master</b> (3 is the standard). The level sets the number of pairs (4 at 1–3, 5 at 4–7, 6 at 8–10), the starter letters (5 at level 1, none at 9–10), how hard the words are, the clues (Literal at 1–4, more and more Indirect from 5, real Wordplay "?" clues at 10), the mistake marks (on at 1–3) and the Bot's pace (about one pair every 2 minutes at 1, every 28 seconds at 10).</li>
        <li>Setup › More options can set the pairs, the starter letters and the mistake marks yourself.</li>`)}
      ${sec('Scoring', `
        <li>A pair is worth <b>1 point per letter</b> in it, clue and answer: FLIGHTLESS BIRD → PENGUIN = 14 + 7 = <b>21</b>. Only the side that cracks a pair scores it.</li>
        <li>In a Duel, each red <b>mistake mark</b> costs 1 point, so guessing every letter can't beat the Bot.</li>`)}
      ${sec('Hints', `
        <li>Hint buttons take <b>two taps</b>, as every coin button does: the first shows the price, the second uses it.</li>
        <li><b>💡 Letter</b> (🪙${P_LETTER}): the right letter for the picked code (or, with none picked, the most frequent open one). <b>🔍 Check</b> (🪙${P_CHECK}): every wrong letter turns red. <b>🔑 Word</b> (🪙1 per missing letter): fills in the picked pair's ANSWER. Hint letters are locked, striped blue.</li>
        <li><b>🗝️ Key</b> (free): the Code Key, every code on the page, most frequent first, with its count and your letter (always shown beside the board on a wide screen). The most frequent code is often E, T, A or O.</li>
        <li>A Duel allows <b>3 hints per round</b>. In Solo, hints are <b>free</b> (Setup › More options › Solo Hints: Paid makes them cost coins).</li>`)}
      ${sec('Tips', `
        <li>Short clue words first: THE, AND, OF, A, TO, IN.</li>
        <li>A double code inside a word is often LL, EE, SS, OO, TT or FF.</li>
        <li>An ANSWER's length is a big clue: the gold frame shows it.</li>
        <li>At higher levels, many clues are <b>indirect</b> (a link, not a definition), and a "?" clue is Wordplay.</li>`)}
      ${sec('Timer and Pause', `
        <li><b>Untimed</b> by default (the clock counts up). Pick 5, 10, 15 or 20 minutes for a challenge: in the last 15 seconds the board flashes <b>yellow</b> (15 to 11), then <b>red</b> (10 to 1), with a tick each second. When time runs out, the Code ends.</li>
        <li><b>⏸ Pause lives in the clock</b>: tap the clock (or press <b>Space</b>) to stop it (and the Bot) and hide the Code. Tap anywhere to resume.</li>`)}
      ${sec('Coins', `
        <li>In a Duel: a round won pays <b>🪙${WIN}</b>, a draw <b>🪙${DRAW}</b>, and a 3-round match won <b>🪙${MATCH}</b> more.</li>
        <li><b>Speed coins</b>: crack the Code first in a timed game, and every second left pays <b>🪙1</b> (never more than ${SPEED_PER_MIN} per minute of the clock).</li>
        <li>Solo: with free hints, no coins. With <b>Paid</b> hints, a new best pays <b>🪙${SOLO_BEST}</b>, and a timed Code cracked early pays speed coins.</li>`)}
      ${sec('Setup', `
        <li><b>Play</b>: Solo or Duel. <b>Code style</b>: <b>Numbers</b> 1–26 (the standard: never mixed up with your letters), <b>Letters</b> (the classic cryptogram look) or <b>Key cuts</b> (our own key blades, 3 notches each). <b>Tile Colors</b>: nine looks for your letters. <b>Button Colors</b>, <b>Timer</b> and <b>Challenge Level</b>.</li>
        <li>Under <b>▸ More options</b>: Pairs per Code, Starter letters, Mistake marks, After a letter (Jump to the next empty code, or Stay), Solo Hints (Free / Paid) and, for a Duel, Rounds per match (1 or 3).</li>
        <li>Every Code is made fresh from our Lexicon, and the answers of your last 20 Codes don't come back.</li>`)}
      ${sec('Keys (computers)', `
        <li><b>A–Z</b> type · <b>←</b> / <b>→</b> one cell · <b>↑</b> / <b>↓</b> the pair above / below · <b>Tab</b> the next empty code (<b>Shift + Tab</b> back) · <b>Backspace</b> clear · <b>Esc</b> drop the pick · <b>Space</b> pause · on the results, <b>Enter twice</b> = the next round or a New Game.</li>`)}
      ${sec('Results and Your Stats', `
        <li>The results show the one-row win report, the score card (a Duel), your time, hints and coins, every pair in plain text with who cracked it, and <b>the key</b> (code → letter).</li>
        <li>Codes cracked, Duels won, pairs cracked, no-hint cracks and your Solo bests are kept on this device. Every Code also goes into <b>📜 Game History</b>.</li>`)}
      <div class="row"><button class="btn primary" data-a="close">OK</button></div>`);
    $('#sheet').onclick = e => { if (UI.helpClick && UI.helpClick(e)) return; if (e.target.closest('[data-a="close"]')) closeModal(); };
  }

  window.KeyCode = {
    setup: showSetup,
    newGame,
    help,
    lobby: () => ({
      played: st.matches, pct: st.matches ? Math.round(100 * st.won / st.matches) : 0, cracked: st.cracked,
      best: Object.keys(st.sb).length ? fmt(Math.min(...Object.values(st.sb))) : '–',
      unf: unfinished() ? unfText() : '', last: lastLine(), fresh: !st.codes
    }),
    _M: () => M, _R: () => R, _build: buildPairs, _crack: botCrack // for checks only
  };
  if (UI.lobby) UI.lobby();
})();
