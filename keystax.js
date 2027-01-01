/* Master Keys — KeyStax (v25a, Game Plan J1; JM CD-218: C2.1.1, CD-220: "2", Go with comments; v25a CD-221: rounds as 3-1, the ★ starter, turn counters, avatars, Free Keys; v26 CD-222: placing by preview and magnifier, Turn / Round Floating, floors, hints; v26a CD-223: fast drawing, bonus squares that keep their distance, KeyGems; v27 CD-224: 3× squares in line with a letter and by grid size, calmer bonus colors, All Words shows the hand tiles, ✕ on a word that is not on the list). Plan: planning/keystack-plan.md, build notes: planning/keystax-build.md.
   Built under the working name KeyStack; the name on screen lives in names.js (stax).
   Two to six Players share ONE device and one grid. Lay letters beside the words that are there, or stack them on top to turn one word into another. No Bot.
   Rules, scoring, grids and tie-breakers: keystax-rules.js (KX). Words: keystax-words.js (ENABLE, 2 to 13 letters).
   Storage: settings 'cd.kx.settings', JM's own defaults 'cd.kx.defaults', stats 'cd.kx.stats', the unfinished game 'cd.kx.save', words a table let in 'cd.kx.words', the Players' own pictures 'cd.kx.pics'. */
'use strict';
(function () {
  const UI = window.CDUI, KX = window.KX;
  if (!UI || !KX || !document.getElementById('keystax')) return;
  const { $, esc, store, openModal, closeModal } = UI;
  const NM = Object.assign({ suite: 'Master Keys', stax: 'KeyStax' }, window.MK_NAMES || {});
  const snd = n => { if (UI.sound) UI.sound.play(n); };
  const $$ = s => [...document.querySelectorAll(s)];
  const SEC = $('#keystax'), bd = $('#kxBd'), wrap = $('#kxBdw');
  const night = () => document.documentElement.dataset.screen === 'night';
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), plural = (n, w) => `${UI.fmtN(n)} ${w}${n === 1 ? '' : 's'}`;
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const rnd = n => { try { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; } catch (e) { return Math.floor(Math.random() * n); } };
  const KEY = '<span class="e">🗝️</span>', SQ = KX.SQ, GM = KX.GEM;
  // KeyGems (JM CD-223: 3.2.1): the tokens of this game. Drawn, so that they look the same on every device, and nothing like a coin
  const GEM = '<svg class="kx-gm" viewBox="0 0 24 24" aria-hidden="true"><path fill="#8f4dff" d="M6.2 2.5h11.6L23 9 12 22.5 1 9z"/><path fill="#c9a5ff" d="M6.2 2.5 1 9h6.2zM17.8 2.5 23 9h-6.2z"/><path fill="#f0e5ff" d="M6.2 2.5h11.6L16.800 9H7.200z"/><path fill="#b07cff" d="M1 9h6.200L12 22.500z"/><path fill="#5f22c9" d="M23 9h-6.200L12 22.500z"/></svg>';
  const COL = ['#2f7bf0', '#e8661c', '#1c9a4b', '#8a55dd', '#c79a00', '#d8366f'], DOT = ['🔵', '🟠', '🟢', '🟣', '🟡', '🔴'];

  // ---------- settings and stats ----------
  const DEF = { np: 2, names: ['', '', '', '', '', ''], avs: ['', '', '', '', '', ''], free: 'auto', size: 'M', len: 't72', per: 40, timer: '0', hand: 7, bonus: 'turn', qty: 'auto', floors: 0, hints: 'on', mode: 'classic', vote: 'vote', ties: 'break', fair: 'on', seat: 'pass', ts: 'cream', gc: 'a', bs: 'b' };
  const NODEF = ['names', 'avs']; // names and avatars are not part of "my defaults"
  const cs = Object.assign({}, DEF, store.get('cd.kx.defaults', {}), store.get('cd.kx.settings', {}));
  const saveCs = () => store.set('cd.kx.settings', cs);
  // v26 (JM CD-222, edit 1.1.1): Turn Floating is the default now. Settings saved before carry the old default (Fixed) or the old name, so they move over once
  if (cs.v !== 2) { const d = store.get('cd.kx.defaults', null), mv = o => { if (o.bonus === 'fixed' || o.bonus === 'floating') o.bonus = 'turn'; }; mv(cs); if (d) { mv(d); store.set('cd.kx.defaults', d); } cs.v = 2; saveCs(); }
  const st = Object.assign({ games: 0, plays: 0, best: null, word: null, long: '', tall: 0, coins: 0 }, store.get('cd.kx.stats', {}));
  const saveSt = () => store.set('cd.kx.stats', st);
  const SAVE_KEY = 'cd.kx.save', WORDS_KEY = 'cd.kx.words';
  let MINE = (store.get(WORDS_KEY, []) || []).filter(x => Array.isArray(x) && /^[A-Z]{2,13}$/.test(x[0]));
  const saveMine = () => store.set(WORDS_KEY, MINE);
  const SIZES = { S: 'Small', M: 'Medium', L: 'Large', X: 'X-Large', Z: 'Max' };
  const LENS = [['Whole game', [['t48', 'Short · 48 tiles'], ['t72', 'Standard · 72 tiles'], ['t100', 'Long · 100 tiles'], ['t144', 'Extra-Long · 144 tiles']]],
    ['Per Player', [['p30', 'Short · 30 tiles each'], ['p40', 'Medium · 40 tiles each'], ['p50', 'Long · 50 tiles each'], ['p60', 'Extra-Long · 60 tiles each'], ['pc', 'Custom · you choose']]]];
  const lenName = o => o.len === 'pc' ? `Custom, ${o.per} tiles each` : LENS.flatMap(x => x[1]).find(x => x[0] === o.len)[1].replace(' · ', ', ');
  const TIMERS = [['0', 'Untimed'], ['t30', 'Blitz · 30 sec per TURN'], ['t60', '1 min per TURN'], ['t120', '2 min per TURN'], ['t180', '3 min per TURN'], ['t240', '4 min per TURN'], ['t300', '5 min per TURN'],
    ['g120', '2 min each (whole game)'], ['g180', '3 min each (whole game)'], ['g300', '5 min each (whole game)'], ['g600', '10 min each (whole game)'], ['g900', '15 min each (whole game)'], ['g1200', '20 min each (whole game)']];
  const timerName = t => (TIMERS.find(x => x[0] === t) || TIMERS[0])[1];
  const GRIDC = [['a', 'Midnight'], ['b', 'Forest'], ['c', 'Walnut'], ['d', 'Plum'], ['e', 'Stone']];
  const BONUS = KX.BONUS, BONUSD = { turn: 'Every turn, all of them land in new places, always at the right distance from the words.', round: 'They stay for a whole round. After a turn, only the ones that were covered or lost their distance move.', fixed: 'The same places in every game.', both: 'The fixed places, and a few more that move every turn, every 3× among them.', off: 'No bonus squares.' };
  const QTY = { auto: 'Auto', t6: '0–6 every turn', t12: '0–12 every turn', r6: '0–6 every round', r12: '0–12 every round' }, floorName = n => n ? `${n} floors` : 'Unlimited';
  for (const [k, ok] of [['np', v => v >= 2 && v <= 6], ['size', v => SIZES[v]], ['len', v => v === 'pc' || KX.LENS[v]], ['timer', v => TIMERS.some(t => t[0] === v)], ['hand', v => v >= 4 && v <= 8], ['bonus', v => BONUS[v]], ['qty', v => KX.QTY.includes(v)], ['floors', v => KX.FLOORS.includes(v)], ['mode', v => KX.MODES[v]], ['per', v => v >= 20 && v <= 100], ['free', v => v === 'auto' || KX.FREE.includes(v)]]) if (!ok(cs[k])) cs[k] = DEF[k];
  if (!Array.isArray(cs.names) || cs.names.length !== 6) cs.names = DEF.names.slice(); if (!Array.isArray(cs.avs) || cs.avs.length !== 6) cs.avs = DEF.avs.slice();
  const nameOf = (o, i) => (o.names[i] || '').trim() || (i === 0 && (UI.settings().name || '').trim()) || `Player ${i + 1}`;
  // JM CD-221, edit 1.2: an avatar for every Player. Kept as an icon, 'me' (the avatar from ⚙ Master Keys settings, Player 1's default) or 'custom' (a picture of their own)
  let PICS = store.get('cd.kx.pics', null); if (!Array.isArray(PICS)) PICS = ['', '', '', '', '', ''];
  const DEFAV = ['me', '😎', '🥳', '🦄', '🤠', '🌟'];
  const avOf = i => cs.avs[i] === 'custom' && !PICS[i] ? DEFAV[i] : cs.avs[i] || DEFAV[i];
  const avHtml = (a, i, plain) => a === 'me' ? UI.meWin().av || '🙂' : a === 'custom' ? PICS[i] && !plain ? `<img class="av-img" src="${PICS[i]}" alt="">` : DOT[i] : UI.avC(a || DEFAV[i] || '🙂');
  const pAv = (i, plain) => avHtml(M.g.players[i].av || avOf(i), i, plain);
  // JM CD-220, edit 1.1.1.4: square grids on DT&TAB, upright ones on MB
  const phone = () => Math.min(screen.width, screen.height, Math.max(innerWidth, innerHeight)) < 600;
  const gridOf = size => KX.gridFor(size, phone());
  const dims = size => { const [R, C] = gridOf(size); return `${C} × ${R}`; };
  const wantTiles = o => KX.tilesFor(o.len, o.np, o.per), roomOf = o => { const [R, C] = gridOf(o.size); return KX.roomFor(R, C, o.floors); };
  const freeOf = n => KX.freeFor(n, cs.free === 'auto' ? null : cs.free);
  const lastLine = () => `${cs.np} Players · ${SIZES[cs.size]} grid · ${lenName(cs)} · ${timerName(cs.timer)}`;

  // ---------- the words ----------
  let WORDS = null, INDEX = null;
  function builder() { // the list is unpacked once, at the first game
    if (WORDS) return; const s = new Set(); let p = '';
    for (const m of window.KX_WORDS.matchAll(/([0-9a-f])([A-Z]*)/g)) { p = p.slice(0, parseInt(m[1], 16)) + m[2]; s.add(p); }
    if (s.size < 1000) throw Error('no words'); WORDS = s; INDEX = null;
  }
  const isWord = w => WORDS.has(w) || M.allowed.includes(w) || MINE.some(x => x[0] === w);

  // ---------- the game ----------
  // M = { g (the rules' game), size, timer, seat, vote, ties, fair, len, allowed, refused, left (ms of this turn), ms (time played), coins, done }
  let hint = null, seeking = 0, gemEl = null, flT = 0; // what a 💡 Hint shows this turn
  let M = null, pend = [], sel = null, covered = true, paused = false, note = '', cls = '', bad = [], cur = null, swapping = null, drag = null, lastFirst = -1;
  const g = () => M.g, me = () => M.g.players[M.g.turn], unfinished = () => !!M && !M.done;
  const free = () => me().rack.filter(t => !pend.some(p => p.t.id === t.id)), unwild = p => { if (p.t.wild) p.t.ch = ''; };
  const perTurn = () => M.timer[0] === 't', perGame = () => M.timer[0] === 'g', turnMs = () => +M.timer.slice(1) * 1000;
  // JM CD-221, edit 1.1.3.1: "Round 3-1" = round 3, the turn of the Player who starts every round; 3-2 = the next one
  const roundTxt = () => `${g().round}-${KX.seatOf(g())}`;
  const screenOn = () => !SEC.hidden, playOn = () => screenOn() && !$('#kxPlay').hidden, modalOpen = () => !$('#modal').hidden, winOpen = () => !$('#kxM').hidden;
  function save() {
    if (!unfinished()) { store.set(SAVE_KEY, null); return; }
    const was = pend.filter(p => p.t.wild).map(p => [p, p.t.ch]); was.forEach(([p]) => { p.t.ch = ''; }); // a Free Key on trial goes back as a Free Key
    store.set(SAVE_KEY, { M }); was.forEach(([p, c]) => { p.t.ch = c; });
  }
  { const s = store.get(SAVE_KEY, null); if (s && s.M && s.M.g && s.M.g.v === 1 && !s.M.g.over && s.M.g.b.length === s.M.g.R * s.M.g.C) M = s.M; if (M) M.g.players.forEach(p => { if (p.gems === undefined) { p.gems = GM.start; p.won = 0; } }); if (M && !M.g.round) M.g.round = Math.floor(M.g.players.reduce((a, p) => a + p.turns, 0) / M.g.players.length) + 1; }
  const unfText = () => `Unfinished: ${g().players.map((p, i) => `${p.name} ${p.score}`).join(' · ')}`;

  function newMatch() {
    const names = Array.from({ length: cs.np }, (_, i) => nameOf(cs, i)), tiles = Math.min(wantTiles(cs), roomOf(cs));
    lastFirst = lastFirst < 0 || lastFirst >= cs.np ? rnd(cs.np) : (lastFirst + 1) % cs.np; // the start moves on to the next Player with every game
    const game = KX.newGame({ names, grid: gridOf(cs.size), size: cs.size, tiles, hand: cs.hand, mode: cs.mode, bonus: cs.bonus, qty: cs.qty, floors: cs.floors, free: cs.free === 'auto' ? null : cs.free, first: lastFirst, equal: cs.fair !== 'off', clock: cs.timer[0] === 'g' ? +cs.timer.slice(1) : 0 });
    game.players.forEach((p, i) => { p.av = avOf(i); p.gems = GM.start; p.won = 0; });
    M = { g: game, size: cs.size, len: lenName(cs), timer: cs.timer, seat: cs.np === 2 ? cs.seat : 'pass', vote: cs.vote, ties: cs.ties, fair: cs.fair, hints: cs.hints !== 'off', gem: null, allowed: [], refused: [], left: 0, ms: 0, coins: 0, done: false };
    pend = []; bad = []; cur = null; note = ''; hint = null;
  }

  // ---------- turns ----------
  function cover() { // the next Player's turn: the hand is hidden until they tap
    covered = true; paused = false; sel = null; cur = null; swapping = null; pend = []; note = ''; bad = []; hint = null; seeking++; if (winOpen()) shut(); zoomOff(); unaim(); setFlash(0); gemOff();
    if (g().over) { endGame(); return; }
    M.left = perTurn() ? turnMs() : 0; M.gem = null; save(); flip(); render(); if (gemsOn()) setTimeout(() => { if (covered && unfinished() && playOn()) seek(null, true); }, 350); // the finder starts early, so the hints open at once
  }
  function flip() { SEC.classList.toggle('kx-flip', !!M && !$('#kxPlay').hidden && !M.done && M.seat === 'face' && g().players.length === 2 && g().turn === 1); }
  function uncover() {
    if (!covered || !playOn()) return; covered = false; snd('row'); lightUp(); if (gemsOn() && !M.gem) gemNext();
    note = g().b.every(s => !s.length) ? `The first word must cross the ${KEY} in the middle` : ''; cls = ''; render(); gemShow(true);
  }
  function setPause(on) { if (!unfinished() || !playOn() || (on && covered)) return; if (on) { paused = true; drag = null; zoomOff(); unaim(); setFlash(0); save(); } else paused = false; render(); }

  const ERR = { line: 'Keep your new tiles in one row or one column', gap: 'There is a hole in the word', mid: `The first word must cross the ${KEY} in the middle`, short: 'Make a word of two letters or more', loose: 'Join your word to the ones on the grid', cover: 'Leave at least one letter of the old word showing', get tall() { const n = KX.capOf(g()); return `That stack is full: ${n} floors is the top`; }, same: 'Stack a different letter on that one', none: 'Place a tile first' };
  const say = (t, c = 'bad', cells = []) => { note = t; cls = c; bad = cells; if (c === 'bad') snd('bounce'); render(); };
  const clear = () => { note = ''; cls = ''; bad = []; };

  function place(t, i, then) {
    const b = g().b, j = pend.findIndex(p => p.i === i); if (j >= 0 && pend[j].t.id !== t.id) { unwild(pend[j]); pend.splice(j, 1); }
    const own = pend.findIndex(p => p.t.id === t.id); if (own >= 0) pend.splice(own, 1);
    if (b[i].length >= KX.capOf(g())) { unwild({ t }); return say(ERR.tall, 'bad', [i]); }
    const tp = KX.top(b, i), dup = c => { unwild({ t }); say(`${c} is already there. Stack a different letter`, 'bad', [i]); };
    if (tp && t.ch === tp.ch) return dup(t.ch);
    clear(); sel = null;
    const put = () => { pend.push({ i, t }); snd('land'); render(); if (g().b[i].length) { zoomAt(i, null, true); } if (then) then(); };
    if (t.wild && !t.ch) return pick(c => { if (tp && tp.ch === c) return dup(c); t.ch = c; put(); });
    put();
  }
  function takeBack(id) { const j = pend.findIndex(p => p.t.id === id); if (j < 0) return; unwild(pend[j]); pend.splice(j, 1); clear(); zoomOff(); snd('key'); render(); }
  // ↩ Recall (JM CD-220, edits 1.3 and 1.3.1): every tile placed this turn goes back to the hand, at any time; "Change it" does the same
  function recall(quiet) { if (covered || paused) return; if (swapping) { swapping = null; clear(); render(); return; } if (!pend.length) return; pend.forEach(unwild); pend = []; clear(); zoomOff(); if (!quiet) snd('key'); render(); }

  function done() {
    if (covered || paused || winOpen()) return;
    if (swapping) { const n = swapping.size; if (!n) return; if (g().bag.length < n) return say(`The bag has only ${g().bag.length} left`); KX.swap(g(), [...swapping]); snd('row'); cover(); return; }
    const r = KX.judge(g(), pend, isWord);
    if (r.err === 'word') {
      const cells = r.bad.flatMap(x => x.cells), ws = [...new Set(r.bad.map(x => x.w))], no = ws.filter(w => M.refused.includes(w));
      if (no.length) return say(`${no.join(' and ')}: turned down earlier in this game`, 'bad', cells);
      if (M.vote === 'list') return say(`${ws.join(' and ')}: not on the word list`, 'bad', cells);
      bad = cells; render(); return askTable(ws);
    }
    if (r.err) return say(ERR[r.err], 'bad', r.cells || []);
    commit();
  }
  function commit() {
    const who = me(), r = KX.play(g(), pend, isWord); if (r.err) return; if (gemsOn()) { const e = KX.earn(r, M.gem), L = g().log[g().log.length - 1]; who.gems += e.sum; who.won += e.sum; L.gems = e; } pend = []; clear(); st.plays++; saveSt(); snd(r.fullPts ? 'win' : 'word');
    cover();
  }
  function passTurn(kind) { pend.forEach(unwild); pend = []; KX.pass(g(), kind); snd('pass'); cover(); }

  // ---------- a word that is not on the list: the table decides ----------
  /* Everybody agrees: ✋ It counts. They don't: a vote; every Player has one, and the word's own Player always says yes. Most votes win.
     A TIE (always, with 2 Players who disagree) is settled by a coin (JM CD-220: 2.2.1). Each Player's words get 2 tosses a game; after that a tie means no.
     A word that is turned down stays out for this game. */
  const TOSSES = 2, XR = '<button class="kx-xr win" type="button" data-a="no" title="Recall: take your tiles back" aria-label="Recall: take your tiles back">✕</button>'; // JM CD-224, edit 1.2
  function askTable(ws) {
    const n = g().players.length, p = me(), left = TOSSES - p.toss, them = ws.length > 1, W = ws.map(w => `<b>${esc(w)}</b>`).join(' and ');
    SEC.classList.add('kx-hide'); snd('tick');
    const all = KX.judge(g(), pend, isWord).words || [], fine = [...new Set(all.map(x => x.w).filter(w => !ws.includes(w)))];
    const html = `${XR}<h3>${ws.map(esc).join(', ')}</h3><p>${fine.length ? `<b>${fine.map(esc).join(', ')}</b> ${fine.length > 1 ? 'are' : 'is'} fine, but your tiles also make <b>${ws.map(esc).join(', ')}</b>: not` : 'Not'} on the word list. Does the whole table agree that ${them ? 'they count' : 'it counts'}?</p>
      <div class="kx-two"><button class="btn" type="button" data-a="no">✎ Change it</button><button class="btn go yes" type="button" data-a="yes">✋ ${them ? 'They count' : 'It counts'}</button></div>
      <button class="btn kx-dis" type="button" data-a="dis">${n === 2 ? left > 0 ? `🪙 We disagree: toss a coin <small>(${plural(left, 'toss').replace('tosss', 'tosses')} left for ${esc(p.name)})</small>` : `✗ We disagree <small>(${esc(p.name)} has no coin tosses left)</small>` : '🗳️ We disagree: vote'}</button>`;
    win(html, a => {
      if (a === 'yes') { letIn(ws); return; } if (a === 'no') { shut(); recall(); return; }
      if (a === 'dis') { if (n > 2) vote(ws, W); else if (left > 0) toss(ws); else turnDown(ws, `${ws.join(' and ')}: the table did not agree`); }
    }, 'dock');
  }
  function letIn(ws) { ws.forEach(w => { if (!M.allowed.includes(w)) M.allowed.push(w); if (!MINE.some(x => x[0] === w)) MINE.push([w, Date.now()]); }); saveMine(); shut(); commit(); }
  function turnDown(ws, t) { shut(); M.refused.push(...ws); recall(true); say(t, 'bad'); }
  function vote(ws, W) {
    const ps = g().players, mine = g().turn, v = ps.map((p, i) => i === mine ? 1 : 0); // 1 = yes, -1 = no
    const paint = () => {
      const y = v.filter(x => x > 0).length, no = v.filter(x => x < 0).length, all = y + no === ps.length, tie = all && y === no, left = TOSSES - me().toss;
      win(`${XR}<h3>🗳️ ${ws.map(esc).join(', ')}</h3><p>Does ${W} count? Everybody taps their own name: once for ✋ yes, again for ✗ no.</p>
        <div class="kx-votes">${ps.map((p, i) => `<button type="button" data-a="v${i}" class="${v[i] > 0 ? 'y' : v[i] < 0 ? 'n' : ''}" style="--c:${COL[i]}"${i === mine ? ' disabled' : ''}><span>${pAv(i)} ${esc(p.name)}</span><b>${v[i] > 0 ? '✋' : v[i] < 0 ? '✗' : '?'}</b></button>`).join('')}</div>
        <button class="btn go ${all ? 'yes' : ''}" type="button" data-a="end" ${all ? '' : 'disabled'}>${!all ? `${y} yes, ${no} no: ${ps.length - y - no} still to vote` : tie ? left > 0 ? `${y}–${no}: a tie. 🪙 Toss a coin` : `${y}–${no}: a tie, and no tosses left` : y > no ? `${y}–${no}: ✋ it counts` : `${y}–${no}: ✗ it goes back`}</button>
        <button class="btn" type="button" data-a="no">✎ Change it</button>`, a => {
        if (a === 'no') { shut(); recall(); return; }
        if (a === 'end') { if (!all) return; if (tie && left > 0) toss(ws); else if (y > no) letIn(ws); else turnDown(ws, `${ws.join(' and ')}: turned down ${y}–${no}`); return; }
        const i = +a.slice(1); v[i] = v[i] === 1 ? -1 : 1; snd('key'); paint();
      }, 'dock');
    }; paint();
  }
  function coinHtml(heads, cap) { return `<div class="kx-coin ${heads ? 'hd' : 'tl'}" aria-hidden="true"><span class="h">🗝️</span><span class="t">✕</span></div><p class="kx-cap">${cap}</p>`; }
  function toss(ws) {
    const p = me(), yes = rnd(2) === 1; p.toss++; save(); snd('coin');
    win(`<h3>🪙 ${ws.map(esc).join(', ')}</h3>${coinHtml(yes, '🗝️ = it counts · ✕ = it goes back')}<button class="btn go" type="button" data-a="ok" disabled>The coin is in the air…</button>`, a => { if (a === 'ok') { if (yes) letIn(ws); else turnDown(ws, `${ws.join(' and ')}: the coin said no`); } }, 'dock');
    const my = winNo; setTimeout(() => { if (winNo !== my) return; const b = $('#kxBox [data-a="ok"]'); if (!b) return; b.disabled = false; b.textContent = yes ? '✋ It counts!' : '✗ It goes back'; b.classList.toggle('yes', yes); b.focus({ preventScroll: true }); snd(yes ? 'word' : 'bounce'); }, reduceMotion() ? 200 : 1700);
  }

  // =====================================================================
  // 💡 HINTS (JM CD-222, edit 1.4): the finder looks at every line of the grid; the prices follow what a hint is worth
  // CD-223: 3.2: they cost KeyGems from the Player's own vault; the clock and the gem square stand still while the window is open
  // =====================================================================
  const HINTS = {
    one: ['🔑', 'One Word', 'Stripes on the tiles of your best play, and on the squares they go to. Not which goes where.'],
    all: ['📜', 'All Words', 'Lists every word you can make, with your hand tiles in gold.'],
    shape: ['🧩', 'Word Shape', 'Your best word: how long it is, its first letter, across or down.'],
    spot: ['🏗️', 'Stack Spots', 'Marks every letter you can build on with just one tile.'],
    bonus: ['🎯', 'Bonus Shot', 'Marks the bonus squares that a play of yours can reach.']
  };
  let found = null; // { n (the turn), ms, plays, words, best, spot, bonus }
  const got = k => !!M.got && M.got.n === g().turnNo && M.got.k.includes(k);
  const price = k => KX.hintPrice(k, found), gemsOn = () => !!M && M.hints !== false;
  const known = () => !!found && found.n === g().turnNo && found.g === g();
  function seek(then, quiet) { // in small steps, so the screen never freezes; quiet = ahead of time, in even smaller steps, and never while a tile is moving
    if (known()) { if (then) then(); return; }
    const my = ++seeking, G = g(), n = G.turnNo; if (!INDEX) INDEX = KX.index([...WORDS]); const own = KX.index([...new Set([...MINE.map(x => x[0]), ...M.allowed])].filter(w => !WORDS.has(w))), plays = [], B = 9000, NW = INDEX.words.length; let l = 0, q = 0;
    const go = () => { if (my !== seeking || g() !== G || G.turnNo !== n) return; if (quiet && (drag || winOpen())) { setTimeout(go, 200); return; } const t = performance.now(), max = quiet ? 5 : 24; while (l < KX.lines(G) && performance.now() - t < max) { for (const p of KX.look(INDEX, G, l, isWord, q, q + B)) plays.push(p); q += B; if (q >= NW) { for (const p of KX.look(own, G, l, isWord)) plays.push(p); l++; q = 0; } } if (l < KX.lines(G)) { setTimeout(go, quiet ? 12 : 0); return; }
      plays.sort((a, b) => b.pts - a.pts || b.w.length - a.w.length); const w = new Map(); for (const p of plays) if (!w.has(p.w)) w.set(p.w, p); // a word that fits in more than one place shows once, at its best points
      found = { n, g: G, plays, words: [...w], best: plays[0], spot: [...new Set(plays.filter(p => p.pl.length === 1 && G.b[p.pl[0].i].length).map(p => p.pl[0].i))], bonus: [...new Set(plays.flatMap(p => p.pl.map(x => x.i)).filter(i => KX.bonusAt(G, i)))], reach: new Set(plays.flatMap(p => p.pl.map(x => x.i))) }; if (then) then(); };
    setTimeout(go, 0);
  }
  const shapeTxt = () => { const b = found.best; return `${b.w.length} letters, starts with ${b.w[0]}, runs ${b.step === 1 ? 'across →' : 'down ↓'}`; };
  function hints() {
    if (covered || paused || swapping || M.hints === false) return; if (pend.length) recall(true); const head = '<h3>💡 Hints</h3>';
    seeking++; win(`${head}<p class="kx-look">🔎 Looking at the whole grid…</p><button class="btn" type="button" data-a="no">Cancel</button>`, () => { seeking++; shut(); }, 'run'); const my = winNo;
    seek(() => { if (winNo === my) hintMenu(); });
  }
  function hintMenu() {
    const bal = me().gems; if (!found.best) { win(`<h3>💡 No play found</h3><p>These tiles make no word on this grid. 🔄 Swap some of them, or pass. This one is free.</p><button class="btn go" type="button" data-a="no">OK</button>`, () => shut(), 'run'); return; }
    const row = k => { const [ic, nm, d] = HINTS[k], has = got(k), none = (k === 'spot' || k === 'bonus') && !found[k].length, p = none ? 0 : price(k); return `<button class="btn kx-hb${has ? ' has' : ''}${!has && p > bal ? ' poor' : ''}" type="button" data-a="${k}"${none ? ' disabled' : ''}><span class="ic">${ic}</span><span class="tx"><b>${nm}</b><small>${none ? 'None right now.' : has && k === 'shape' ? shapeTxt() : !has && p > bal ? `Too expensive: you need ${p - bal} more.` : d}</small></span><span class="cp">${none ? '–' : has ? '✓' : `${GEM}${p}`}</span></button>`; };
    win(`<h3>💡 Hints</h3><div class="kx-vault">${GEM}<b>${UI.fmtN(bal)}</b><span>${esc(me().name)}'s vault</span></div><p class="kx-look">The clock has stopped.<span> A bought hint is yours for the whole turn.</span></p>${Object.keys(HINTS).map(row).join('')}<button class="btn" type="button" data-a="no">Close</button>`, k => {
      if (k === 'no') { shut(); render(); return; }
      if (!got(k)) { const p = price(k); if (p > me().gems) { snd('bounce'); return; } me().gems -= p; snd('coin'); me().hints = (me().hints || 0) + 1; M.got = { n: g().turnNo, k: (M.got && M.got.n === g().turnNo ? M.got.k : []).concat(k) }; save(); }
      showHint(k);
    }, 'run');
  }
  function showHint(k) {
    const b = found.best; if (k === 'all') { wordList(); return; } shut(); hint = Object.assign({}, hint, hint && hint.wd ? { set: undefined, wd: 0 } : {}); let t = '';
    if (k === 'one') { hint.i = KX.hook(g(), b); hint.ids = b.pl.map(p => p.t.id); hint.sq = b.pl.map(p => p.i); t = `<b>${b.pts} points:</b> the striped tiles on the striped squares${hint.sq.includes(hint.i) ? '' : ', with the ringed letter'}`; }
    else if (k === 'shape') t = `Your best word: ${shapeTxt()}`; else { hint.set = found[k]; t = k === 'spot' ? `${plural(found.spot.length, 'letter')} you can build on with one tile` : `${plural(found.bonus.length, 'bonus square')} within your reach`; }
    note = t; cls = 'info'; bad = []; render();
  }
  function wordList(all) {
    /* JM CD-224, edit 1.3.1.1: the tiles from the hand look like tiles; the letters that are on the grid already are plain. A tap shows the letters the word joins: the same word
       in another place can make crossing words that are not on the list (CD-224: 2.1.1) */
    const L = found.words, n = all ? L.length : Math.min(L.length, 150);
    win(`<h3>📜 ${plural(L.length, 'word')}</h3><p class="kx-look kx-lgd"><span><s class="ht1">A</s> your hand</span><span><s class="ht1 st">A</s> stacked on a letter</span><span><s>A</s> on the grid</span></p><div class="kx-wl">${L.slice(0, n).map(([w, p], k) => `<button type="button" data-a="w${k}" aria-label="${esc(w)}, ${p.pts} points, ${p.step === 1 ? 'across' : 'down'}">${wordTiles(p)}<em>${p.step === 1 ? '→' : '↓'}</em><i>${p.pts}</i></button>`).join('')}</div>${n < L.length ? `<button class="btn" type="button" data-a="more">Show all ${UI.fmtN(L.length)}</button>` : ''}<button class="btn go" type="button" data-a="no">Close</button>`, a => { if (a === 'more') wordList(true); else if (/^w\d/.test(a)) showWord(L[+a.slice(1)][1]); else { shut(); render(); } }, 'run');
  }
  const mainOf = p => p.r.words.find(x => x.w === p.w && x.cells[0] === p.at) || p.r.words[0];
  function wordTiles(p) { const on = new Map(p.pl.map(x => [x.i, x.t])); return `<b>${mainOf(p).cells.map((i, k) => { const t = on.get(i); return `<s${t ? ` class="ht1${g().b[i].length ? ' st' : ''}${t.wild ? ' wild' : ''}"` : ''}>${p.w[k]}</s>`; }).join('')}</b>`; }
  function showWord(p) { // rings around the letters on the grid that this word uses, builds on or touches; the squares stay secret
    const mine = new Set(p.pl.map(x => x.i)), kept = mainOf(p).cells.filter(i => !mine.has(i)), on = p.pl.map(x => x.i).filter(i => g().b[i].length), set = [...kept, ...on]; if (!set.length) set.push(KX.hook(g(), p));
    shut(); hint = Object.assign({}, hint, { i: undefined, ids: undefined, sq: undefined, set, wd: 1 }); note = `${wordTiles(p)} ${p.pts}: ${p.step === 1 ? 'across →' : 'down ↓'}, with the ringed ${set.length > 1 ? 'letters' : g().b[set[0]].length ? 'letter' : 'square'}`; cls = 'info wd'; bad = []; render();
  }

  // ---------- the game's own small windows (they turn around with the screen in Face to face) ----------
  /* JM CD-222: 1.3.1.1: on a phone, the tap that puts a Free Key down also "clicked" the letter window that had just opened under the finger, so a letter (or Cancel)
     was chosen at once. A click by touch or mouse now counts only if it began inside the window. */
  let winNo = 0, winTap = false; $('#kxM').addEventListener('pointerdown', () => { winTap = true; }, true);
  function win(html, on, how) { winNo++; winTap = false; zoomOff(); const m = $('#kxM'), b = $('#kxBox'); m.className = 'kx-m' + (how ? ' ' + how : ''); b.innerHTML = html; m.hidden = false; SEC.classList.toggle('kx-hop', how === 'run'); b.onclick = e => { if (e.detail && !winTap) return; const x = e.target.closest('[data-a]'); if (x && !x.disabled) on(x.dataset.a); }; const f = b.querySelector('button:not([disabled])'); if (f && !/^kx-v/.test(f.parentNode.className)) f.focus({ preventScroll: true }); }
  function shut() { winNo++; $('#kxM').hidden = true; $('#kxBox').innerHTML = ''; $('#kxBox').onclick = null; SEC.classList.remove('kx-hide', 'kx-hop'); }
  const ask = (h, p, yes, cb) => win(`<h3>${h}</h3><p>${p}</p><div class="kx-two"><button class="btn" type="button" data-a="no">Cancel</button><button class="btn primary" type="button" data-a="yes">${yes}</button></div>`, a => { shut(); if (a === 'yes') cb(); });
  function pick(cb) { win(`<h3>${KEY} Free Key</h3><p>It can be any letter. It scores 0.</p><div class="kx-az">${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(c => `<button class="btn" type="button" data-a="${c}">${c}</button>`).join('')}</div><button class="btn" type="button" data-a="no">Cancel</button>`, a => { shut(); if (a === 'no') { render(); return; } cb(a); }); }

  // ---------- drawing ----------
  const tile = (t, h, x = '', o = {}) => `<span class="kx-t h${Math.min(h, 10)} ${t.wild ? 'wild' : ''} ${x}" style="${h === 1 && t.ch ? UI.tileSt(cs.ts, t.ch) : ''}">${h > 1 ? `<span class="f">${h}</span>` : ''}${t.ch || KEY}${o.v === false ? '' : `<span class="v">${KX.showsVal(g()) ? KX.tileVal(g(), t) : t.wild ? '0' : ''}</span>`}</span>`;
  // the points of a word, tile by tile (JM CD-220: 1.3.1 and edit 1.6)
  function wordHtml(x, no, mode = g().mode) {
    const ps = x.parts.map(p => `<span class="kx-pt"><i class="h${Math.min(p.h, 10)}${p.nw ? ' nw' : ''}${p.wild ? ' wild' : ''}">${p.ch}</i><em>${mode === 'finisher' ? p.f ? `+${p.f}` : '·' : p.f ? `${p.v}+${p.f}` : p.v}</em></span>`).join('');
    const ex = (x.sq ? `<span class="kx-x">${x.cells.length}×${x.cells.length} <b>${x.sq}</b></span>` : '') + (x.plus ? `<span class="kx-x p5">+${x.plus}</span>` : '') + (x.ms || Array(Math.round(Math.log2(x.mul))).fill(2)).map(n => `<span class="kx-x x${n}">${n}×</span>`).join('');
    return `<span class="kx-w${no ? ' no' : ''}">${ps}${ex}<span class="kx-eq">${no ? '?' : '='} ${x.pts}</span></span>`;
  }
  const ptsHtml = (words, full, no = []) => `<span class="kx-ws">${words.map(x => wordHtml(x, no.includes(x.w))).join('')}${full ? `<span class="kx-w"><span class="kx-x full">🗝️ Full Hand <b>+${full}</b></span></span>` : ''}</span>`;
  // the largest size at which the points fit their box (halving the range each time, so the screen is measured 5 times at most)
  function fitPts(box, max, min = 9) { if (!box || !box.clientWidth) return; const ws = box.querySelector('.kx-ws'), over = e => e && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1), no = z => { box.style.setProperty('--pz', z + 'px'); return over(box) || over(ws); }; if (!no(max)) return; let lo = min, hi = max; while (hi - lo > 1) { const z = (lo + hi) >> 1; if (no(z)) hi = z; else lo = z; } no(lo); }
  const XRF = '<button class="kx-xr" type="button" data-xr title="Recall: take your tiles back" aria-label="Recall: take your tiles back">✕</button>';
  $('#kxPts').addEventListener('click', e => { if (e.target.closest('[data-xr]')) recall(); });
  const sizeCls = () => SEC.classList.contains('kx-big');

  /* ---------- drawing only what changed (JM CD-223: 1.1.1) ----------
     Up to v26 every tap drew the whole grid, the hand and the scores anew. Now each part is compared with what is on the screen and only the differences are drawn. */
  const seen = new WeakMap(), put = (e, h) => { if (seen.get(e) === h) return false; seen.set(e, h); e.innerHTML = h; return true; };
  const attr = (e, k, v) => { if (e.getAttribute(k) !== v) e.setAttribute(k, v); }, vari = (e, k, v) => { if (e.style.getPropertyValue(k) !== v) e.style.setProperty(k, v); }, off = (e, v) => { if (e.disabled !== !!v) e.disabled = !!v; };
  function cells(list) { // list = [[class, html, d]]
    if (bd.children.length !== list.length) bd.innerHTML = list.map((x, i) => `<div data-i="${i}"></div>`).join('');
    list.forEach(([c, h, d], i) => { const e = bd.children[i]; if (e.className !== c) e.className = c; put(e, h); if ((e.dataset.d || '') !== d) e.dataset.d = d; });
  }
  const caught = () => gemsOn() && M.gem && pend.some(p => p.i === M.gem.i);

  function render() {
    if (!M || !playOn()) return; const G = g(), L = G.log.length ? G.log[G.log.length - 1] : null, lc = new Set(L && L.cells || []), b = G.b, pls = $('#kxPls');
    SEC.classList.toggle('kx-cvd', covered); SEC.classList.toggle('kx-psd', paused); if (pls.className !== 'kx-pls n' + G.players.length) pls.className = 'kx-pls n' + G.players.length;
    // JM CD-222, edit 1.5.2: TURN above the number for the Player whose turn it is, TURNS below it for the others. CD-223: 3.3.1: the turns stand in a dark box of their own, in light blue
    const newPls = put(pls, G.players.map((p, i) => { const on = i === G.turn, n = p.turns + (on ? 1 : 0), tw = `<small>${on || n === 1 ? 'TURN' : 'TURNS'}</small>`; return `<div class="kx-pl${on ? ' on' : ''}" style="--c:${COL[i]}"${on ? ' aria-current="true"' : ''}><span class="nm">${i === G.first ? '<b class="st" title="Starts every round" aria-label="Starts every round">★</b>' : ''}<span class="av" aria-hidden="true">${pAv(i)}</span><span class="nt">${esc(p.name)}</span>${perGame() ? `<span class="ck">${p.out ? 'out' : fmt(Math.ceil(p.ms / 1000))}</span>` : ''}</span><span class="sc">${p.score}</span><span class="tn">${on ? tw : ''}<b>${n}</b>${on ? '' : tw}</span></div>`; }).join(''));
    { const bag = `<b>${G.bag.length}</b> in the bag`, sub = `${G.last ? 'Last round' : 'Round'} ${roundTxt()}`, v = $('#kxVault'), sh = gemsOn() && !covered; put($('#kxBag'), bag); if ($('#kxSub').textContent !== sub) $('#kxSub').textContent = sub; if (v.hidden === sh) v.hidden = !sh; if (sh) put(v, `${GEM}<b>${UI.fmtN(me().gems)}</b>`); }
    vari(wrap, '--n', String(G.C)); vari(wrap, '--rn', String(G.R)); vari(bd, '--c', L ? COL[L.who] : '#888'); const got1 = caught(), at = new Map(pend.map(p => [p.i, p]));
    cells(b.map((s, i) => {
      const p = at.get(i), t = p ? p.t : KX.top(b, i), h = s.length + (p ? 1 : 0), k = h ? '' : KX.bonusAt(G, i), hs = !p && hint && hint.sq && hint.sq.includes(i);
      const c = ['kx-c', h && 'tl', k, hint && hint.i === i && 'hook', hint && hint.set && hint.set.includes(i) && 'spot', hs && 'ht', !h && i === G.mid && !k && 'mid', bad.includes(i) && 'bad', cur && cur.i === i && 'cur'].filter(Boolean).join(' ');
      return [c, h ? tile(t, h, p ? 'new' : lc.has(i) ? 'last' : '') + (p && got1 && M.gem.i === i ? `<span class="kx-gb">${GEM}</span>` : '') : k ? SQ[k].txt : i === G.mid ? KEY : '', cur && cur.i === i ? (cur.step === 1 ? '→' : '↓') : ''];
    }));
    const rk = $('#kxRack'), ts = covered ? [] : me().rack; vari(rk, '--hn', String(G.hand)); if (rk.children.length !== ts.length) rk.innerHTML = ts.map(() => '<span></span>').join('');
    ts.forEach((t, k) => { const e = rk.children[k], gone = pend.some(p => p.t.id === t.id), c = (gone ? 'gone' : '') + (hint && hint.ids && hint.ids.includes(t.id) ? ' ht' : ''); if (e.className !== c) e.className = c; if (e.dataset.t !== String(t.id)) e.dataset.t = t.id; if (e.style.opacity) e.style.opacity = ''; put(e, tile(gone ? { ...t, ch: t.ch || 'A' } : t, 1, (sel === t.id ? 'sel ' : '') + (swapping && swapping.has(t.id) ? 'sw' : ''))); });
    // the points flyout and the Done button: gray, then bright green once every word is on the list (JM CD-220, edits 1.6 and 1.7)
    const r = pend.length && !covered ? KX.judge(G, pend, isWord) : null, ok = r && !r.err, unk = r && r.err === 'word', d = $('#kxDone'), box = $('#kxPts'), e = ok && gemsOn() ? KX.earn(r, M.gem) : null;
    d.classList.toggle('yes', !!ok || !!(swapping && swapping.size)); off(d, covered || (swapping ? !swapping.size : !pend.length));
    put(d, swapping ? `Swap ${swapping.size}` : ok ? `Done<small>+${r.pts}</small>` : unk && M.vote !== 'list' ? 'Done<small>Ask the table</small>' : 'Done');
    const auto = swapping ? 'Tap the tiles you want to swap. It uses your turn.' : pend.length ? r && ERR[r.err] && r.err !== 'word' ? ERR[r.err] : '' : sel != null ? 'Now tap a square. Or slide to it, then let go' : 'Tap a tile, then a square. Or drag it.';
    const show = r && r.words && !note, bc = 'kx-pts' + (show ? ok ? ' ok' : ' unk' : ''); if (box.className !== bc) box.className = bc;
    const newPts = put(box, show ? `${ptsHtml(r.words, r.fullPts, unk ? r.bad.map(x => x.w) : [])}<span class="kx-tot">${unk ? `<small>${r.bad.map(x => x.w).filter((w, k, a) => a.indexOf(w) === k).join(', ')}:<br>not on the list</small>` : ''}<b>+${r.pts}</b>${e && e.sum ? `<span class="gm">${GEM}+${e.sum}</span>` : ''}</span>${unk ? XRF : ''}` : `<span class="kx-note ${note ? cls : 'idle'}">${note || auto}</span>${note && cls === 'bad' && pend.length ? XRF : ''}`);
    const dis = (id, v) => off($(id), !!v || covered);
    dis('#kxBack', !pend.length && !swapping); dis('#kxMix', swapping); dis('#kxSwap', pend.length || !G.bag.length || swapping); dis('#kxPass', pend.length || swapping); dis('#kxHint', pend.length || swapping || paused); $('#kxHint').hidden = M.hints === false; $('#kxActs').classList.toggle('h0', M.hints === false);
    put($('#kxBack .nm'), swapping ? 'Cancel' : 'Recall');
    // the cover: whose turn, and the last play tile by tile
    const cv = $('#kxCover'); cv.hidden = !covered; vari(cv, '--c', COL[G.turn]);
    if (covered) put(cv, `<span class="kx-ct"><span class="av" aria-hidden="true">${pAv(G.turn)}</span> ${esc(me().name)}, your turn</span>${G.last ? '<span class="kx-last">Last turn: the bag is empty and a hand is used up</span>' : ''}<span class="kx-go">👆 Tap to see your tiles</span>`);
    // between turns the grid is blurred, as in Pause, and the last play stands on it, enlarged (JM CD-222, edit 1.2.1)
    const btw = $('#kxBtw'); btw.hidden = !covered;
    if (covered) put(btw, !L ? `<span class="kx-cl"><b>${esc(G.players[G.first].name)}</b> starts every round ★</span>` : L.kind === 'play' ? `<span class="kx-cl"><span class="av" aria-hidden="true">${pAv(L.who)}</span> <b>${esc(G.players[L.who].name)}</b> scored</span><b class="kx-cb">${L.pts}</b><span class="kx-cp" id="kxCp">${ptsHtml(L.words, L.full)}</span>${L.gems && L.gems.sum ? earnHtml(L.gems) : ''}`
      : `<span class="kx-cl"><span class="av" aria-hidden="true">${pAv(L.who)}</span> <b>${esc(G.players[L.who].name)}</b> ${{ swap: 'swapped tiles', pass: 'passed', time: 'ran out of time', out: 'is out of time for this game' }[L.kind]}</span>`);
    $('#kxPz').hidden = !paused; paintClock(false); if (newPls) { fitCards(); fit(); } if (show && newPts) fitPts(box, sizeCls() ? 40 : 30); if (covered) { vari(btw, '--c', COL[L ? L.who : G.first]); fitPts($('#kxCp'), sizeCls() ? 64 : 44); }
    gemPaint();
  }
  function fitCards() { const b = $('#kxPls'); for (const z of [1, .92, .85, .78, .7, .62, .55]) { b.style.setProperty('--sk', z); if (![...b.children].some(e => e.scrollWidth > e.clientWidth + 1)) break; } } // big scores: every card shrinks its numbers alike

  // =====================================================================
  // KEYGEMS (JM CD-223: 3.2.4): one gem square at a time, beside the played tiles, for 10 to 20 seconds; the rules are in KX.earn, KX.gemNew
  // =====================================================================
  const EARN = { pts: () => 'Points', long: n => `${n}-letter word`, stack: () => 'Stacking', full: () => 'Full Hand', gem: x => `Gem square${x > 1 ? ' ×' + x : ''}` };
  const earnHtml = e => `<span class="kx-er"><b>${GEM}+${e.sum}</b>${e.list.map(x => `<span>${EARN[x.k](x.x)} <i>${x.n}</i></span>`).join('')}</span>`;
  function gemNext() { M.gem = KX.gemNew(g(), M.gem ? M.gem.i : -1, known() ? found.reach : null); }
  function gemFade(e) { e.classList.remove('hot', 'now'); e.style.opacity = 0; setTimeout(() => e.remove(), GM.fade * 1000 + 60); }
  function gemShow(first) { // a new gem fades in, while the one before it fades out: 2 seconds
    if (gemEl) { gemFade(gemEl); gemEl = null; } if (!gemsOn() || !M.gem || covered) return;
    const e = gemEl = document.createElement('div'); e.className = 'kx-ge' + (first ? ' now' : ''); e.innerHTML = `<span>${GEM}<b>${M.gem.v}</b></span>`; e.dataset.i = M.gem.i; e.style.transform = cellXY(M.gem.i); $('#kxFx').appendChild(e); e.getBoundingClientRect(); e.style.opacity = 1; gemPaint();
  }
  function gemOff() { gemEl = null; $('#kxFx').querySelectorAll('.kx-ge').forEach(e => e.remove()); }
  function gemPaint() { if (!gemEl || !M.gem) return; const c = caught(), hot = !c && M.gem.ms <= GM.warn * 1000; gemEl.classList.toggle('got', !!c); gemEl.classList.toggle('hot', hot); }
  function gemTick(dt) { if (!gemsOn() || !M.gem || caught()) return; const was = M.gem.ms; M.gem.ms -= dt; if (M.gem.ms <= 0) { gemNext(); gemShow(); } else if (was > GM.warn * 1000 && M.gem.ms <= GM.warn * 1000) gemPaint(); }
  // the bonus squares light up twice, 2 seconds in all, at the start of a turn (JM CD-223: 2.1.1)
  function lightUp() { clearTimeout(flT); bd.classList.remove('fl2'); requestAnimationFrame(() => { bd.classList.add('fl2'); flT = setTimeout(() => bd.classList.remove('fl2'), 2100); }); }

  // ---------- a stack, enlarged (JM CD-220: 1.1.1): point at it, tap it, or hold a tile over it ----------
  let zT = 0; const capt = (h, no, cap) => no ? h > cap ? `Full: ${cap} floors` : 'Same letter' : h > 1 ? `Floor ${h} · +${KX.FLOOR * (h - 1)}` : 'On the ground';
  /* ---------- placing with a finger (JM CD-222: 2.1.1.1) ----------
     The tile shows at once in the square it would land on, with its row and column lit, and follows the finger from square to square; lifting the finger places it. On small
     squares a magnifier above the finger shows the squares around it. Works while dragging a tile, and after tapping a tile: put a finger on the grid, slide, let go. */
  /* JM CD-223: 1.1.1: nothing here touches the grid itself. The preview, the row and the column, the magnifier and the flying tile are layers of their own that only slide, and
     the squares are found by arithmetic from one measurement at the start of the drag. So the phone never has to draw the grid again while a tile moves. */
  let geo = { cs: 38, gp: 2, bp: 7 }, lp = null; // lp = the magnifier's enlarged grid, built once for each drag
  const cellXY = i => { const C = g().C, s = geo.cs + geo.gp; return `translate(${geo.bp + (i % C) * s}px, ${geo.bp + Math.floor(i / C) * s}px)`; };
  function measure() { const q = bd.getBoundingClientRect(), k = wrap.getBoundingClientRect(), s = SEC.getBoundingClientRect(), f = SEC.classList.contains('kx-flip'); geo.q = q; geo.f = f; geo.s = s; geo.x = bd.offsetLeft; geo.y = bd.offsetTop; geo.W = wrap.clientWidth; geo.H = wrap.clientHeight; geo.roof = f ? k.bottom - s.bottom : s.top - k.top; }
  // the square under a point of the screen. Just outside the grid still counts, and the square shown now keeps a little more room, so it doesn't flicker on a border
  function cellNear(x, y, was = -1) {
    const { R, C } = g(), { q, f, bp, cs: w, gp } = geo, s = w + gp, px = (f ? q.right - x : x - q.left) - bp, py = (f ? q.bottom - y : y - q.top) - bp, m = w * .5; if (px < -m || py < -m || px > C * s + m || py > R * s + m) return -1;
    if (was >= 0) { const a = (was % C) * s, b = Math.floor(was / C) * s, h = w * .2; if (px > a - h && px < a + w + h && py > b - h && py < b + w + h) return was; }
    return clamp(Math.floor(py / s), 0, R - 1) * C + clamp(Math.floor(px / s), 0, C - 1);
  }
  const canGo = (i, t) => { const s = g().b[i], tp = KX.top(g().b, i); return s.length < KX.capOf(g()) && !(tp && t.ch && tp.ch === t.ch); };
  function aim(i, t) {
    const ph = $('#kxPh'); if (i < 0) { unaim(); zoomOff(); return; } const h = g().b[i].length + 1, no = !canGo(i, t), C = g().C, s = geo.cs + geo.gp;
    put(ph, tile(t, h)); ph.className = 'kx-ph' + (no ? ' no' : ''); ph.dataset.i = i; ph.style.transform = cellXY(i); ph.hidden = false;
    const r = $('#kxGr'), c = $('#kxGc2'); r.hidden = c.hidden = false; r.style.transform = `translateY(${geo.bp + Math.floor(i / C) * s}px)`; c.style.transform = `translateX(${geo.bp + (i % C) * s}px)`;
    if (drag && drag.touch && geo.cs < 42) loupe(i, t, h, no); else zoomAt(i, t);
  }
  function unaim() { $('#kxPh').hidden = $('#kxGr').hidden = $('#kxGc2').hidden = true; lp = null; }
  function loupe(i, t, h, no) {
    clearTimeout(zT); const z = $('#kxZoom'), G = g(), { R, C } = G, r = Math.floor(i / C), c = i % C, U = 42, x = geo.x + geo.bp + c * (geo.cs + geo.gp), y = geo.y + geo.bp + r * (geo.cs + geo.gp), w = geo.cs, W = geo.W;
    if (!lp) { // the whole grid once, at 40 pixels a square; afterwards it only slides behind its window
      z.innerHTML = `<div class="kx-lp"><div class="kx-lg" style="--n:${C}">${G.b.map((s, j) => { const p = pend.find(o => o.i === j && o.t.id !== t.id), n = s.length + (p ? 1 : 0), b = n ? '' : KX.bonusAt(G, j); return `<span class="kx-c ${b}">${n ? tile(p ? p.t : KX.top(G.b, j), n, '', { v: false }) : b ? SQ[b].txt : j === G.mid ? KEY : ''}</span>`; }).join('')}</div><div class="kx-me"></div></div><span class="kx-zc">&nbsp;</span>`;
      z.classList.add('lp'); z.style.left = z.style.top = '0'; z.hidden = false; lp = { g: z.querySelector('.kx-lg'), me: z.querySelector('.kx-me'), cap: z.querySelector('.kx-zc'), v: z.querySelector('.kx-lp'), half: 0 };
      for (const n of [1, 2]) { lp.v.style.width = (n * 2 + 1) * U - 2 + 'px'; lp['w' + n] = z.offsetWidth; } lp.h = z.offsetHeight;
    }
    z.hidden = false; let half = 2, zw = lp.w2, top = Math.max(y - lp.h - 14, geo.roof + 4), left = clamp(x + w / 2 - zw / 2, 2, W - zw - 2);
    if (top + lp.h > y - 4) { half = 1; zw = lp.w1; left = x + w / 2 > W / 2 ? 2 : W - zw - 2; top = clamp(y + w / 2 - lp.h / 2, geo.roof + 4, geo.H - lp.h); }
    if (lp.half !== half) { lp.half = half; lp.v.style.width = (half * 2 + 1) * U - 2 + 'px'; lp.me.style.left = half * U + 'px'; }
    lp.g.style.transform = `translate(${(half - c) * U}px, ${(1 - r) * U}px)`; put(lp.me, tile(t, h, 'new', { v: false })); const cap = capt(h, no, KX.capOf(G)); if (lp.cap.textContent !== cap) lp.cap.textContent = cap;
    z.classList.toggle('bad', no); z.style.transform = `translate(${left}px, ${top}px)`; z.dataset.i = i;
  }
  function zoomAt(i, t, brief) {
    clearTimeout(zT); const z = $('#kxZoom'), s = g().b[i].slice(), p = pend.find(x => x.i === i), c = bd.children[i]; if (!c) return zoomOff();
    if (t) s.push(t); else if (p) s.push(p.t); const h = s.length; if (h < 2 && !(t && drag && drag.touch)) return zoomOff();
    const topT = s[h - 1], cap = KX.capOf(g()), bad1 = t && (h > cap || (h > 1 && t.ch && t.ch === s[h - 2].ch)), below = s.slice(0, -1).map((x, k) => tile(x, k + 1, '', { v: false })).reverse(), under = below.slice(0, 5).join('') + (below.length > 5 ? `<b>+${below.length - 5}</b>` : '');
    z.innerHTML = `${tile(topT, Math.min(h, cap), t || p ? 'new' : '')}${under ? `<span class="kx-un"><small>under it</small><span>${under}</span></span>` : ''}<span class="kx-zc">${capt(h, bad1, cap)}</span>`;
    lp = null; z.style.transform = ''; z.classList.remove('lp'); z.classList.toggle('bad', !!bad1); z.hidden = false; const W = wrap.clientWidth, zw = z.offsetWidth, zh = z.offsetHeight, s1 = geo.cs + geo.gp, x = bd.offsetLeft + geo.bp + (i % g().C) * s1, y = bd.offsetTop + geo.bp + Math.floor(i / g().C) * s1, w = geo.cs, gap = drag && drag.touch ? 34 : 10;
    let left = clamp(x + w / 2 - zw / 2, 4 - wrap.offsetLeft, W - zw - 4), top = y - zh - gap;
    if (top < -46) { top = drag && drag.touch ? Math.max(0, y - zh / 2) : y + w + gap; if (drag && drag.touch) left = x + w / 2 > W / 2 ? x - zw - 40 : x + w + 40; }
    z.style.left = left + 'px'; z.style.top = top + 'px'; z.dataset.i = i; if (brief) zT = setTimeout(zoomOff, 1300);
  }
  function zoomOff() { clearTimeout(zT); const z = $('#kxZoom'); if (!z.hidden) z.hidden = true; }

  // ---------- tap or drag ----------
  const canAct = () => playOn() && !covered && !paused && !winOpen() && !modalOpen();
  function down(e, id) { if (!canAct() || e.button) return; measure(); lp = null; drag = { id, x: e.clientX, y: e.clientY, el: null, pid: e.pointerId, touch: e.pointerType !== 'mouse' }; }
  $('#kxRack').addEventListener('pointerdown', e => { const s = e.target.closest('[data-t]'); if (s && !s.classList.contains('gone')) down(e, +s.dataset.t); });
  bd.addEventListener('pointerdown', e => { const c = e.target.closest('.kx-c'); if (!c || !canAct()) return; const i = +c.dataset.i, p = pend.find(x => x.i === i); if (p) { down(e, p.t.id); return; } const t = e.pointerType !== 'mouse' && !swapping && sel != null && me().rack.find(x => x.id === sel); if (!t) { tapCell(i, e.pointerType !== 'mouse'); return; }
    e.preventDefault(); measure(); lp = null; drag = { id: t.id, x: e.clientX, y: e.clientY, el: null, pid: e.pointerId, touch: true, aim: true, i, t0: performance.now(), was: -1 }; aim(i, t); });
  bd.addEventListener('pointermove', e => { if (drag || e.pointerType !== 'mouse' || paused || winOpen()) return; const c = e.target.closest('.kx-c'), i = c ? +c.dataset.i : -1; if (i < 0) return zoomOff(); if ($('#kxZoom').hidden || +$('#kxZoom').dataset.i !== i) { zoomOff(); zT = setTimeout(() => zoomAt(i), 130); } });
  bd.addEventListener('pointerleave', () => { if (!drag) zoomOff(); });
  // moves are gathered and drawn once for every picture the screen shows
  addEventListener('pointermove', e => { if (!drag || drag.pid !== e.pointerId || swapping) return; drag.px = e.clientX; drag.py = e.clientY; if (!drag.raf) drag.raf = requestAnimationFrame(move); });
  const aimTo = (i, t) => { if (i === drag.i) return; const now = performance.now(); drag.was = now - (drag.t0 || 0) >= 150 ? drag.i : -1; drag.t0 = now; drag.i = i; aim(i, t); };
  function move() {
    if (!drag) return; drag.raf = 0; const t = me().rack.find(x => x.id === drag.id), ex = drag.px, ey = drag.py; if (!t) return;
    if (drag.aim) { aimTo(cellNear(ex, ey, drag.i), t); return; }
    if (!drag.el) {
      if (Math.hypot(ex - drag.x, ey - drag.y) < 7) return; drag.i = -1; drag.w = parseFloat(SEC.style.getPropertyValue('--rs')) || 46; drag.lift = drag.touch ? Math.max(26, geo.cs + 12) : 4;
      drag.el = document.createElement('div'); drag.el.className = 'kx-ghost' + (drag.touch ? ' touch' : ''); drag.el.innerHTML = tile(t, 1); SEC.appendChild(drag.el); const o = SEC.querySelector(`[data-t="${drag.id}"]`); if (o) o.style.opacity = .25;
    }
    // the section may be turned around (Face to face): its own left and top are then measured from the other side
    const { f, s: q } = geo, x = f ? q.right - ex : ex - q.left, y = f ? q.bottom - ey : ey - q.top;
    drag.el.style.transform = `translate(${x - drag.w / 2}px, ${y - drag.w / 2 - drag.lift}px)`;
    const was = drag.i; aimTo(cellNear(ex, ey - drag.lift * (f ? -1 : 1), drag.i), t); if (drag.i !== was) drag.el.classList.toggle('over', drag.i >= 0);
  }
  const drop = (e, ok) => {
    if (!drag || drag.pid !== e.pointerId) return; if (drag.raf) { cancelAnimationFrame(drag.raf); if (drag.i === undefined || performance.now() - (drag.t0 || 0) > 34) { drag.raf = 0; move(); } }
    // what you see is what lands: a finger often rolls a little as it lifts, so a change of square in the last moment goes back to the one that was shown before it
    const d = drag; drag = null; if (d.touch && d.was >= 0 && performance.now() - d.t0 < 70) d.i = d.was; if (d.el) d.el.remove(); zoomOff(); unaim();
    if (!canAct()) return; const t = me().rack.find(x => x.id === d.id); if (!t) return;
    if (d.aim) { if (ok && d.i >= 0) place(t, d.i); else render(); return; }
    if (!d.el) { if (ok) tapTile(t); return; }
    if (ok && d.i >= 0) return place(t, d.i);
    const over = ok && document.elementFromPoint(e.clientX, e.clientY), s = over && over.closest('#kxRack [data-t]');
    if (pend.some(p => p.t.id === t.id)) return takeBack(t.id);
    if (s && +s.dataset.t !== t.id) { const r = me().rack, k = r.findIndex(x => x.id === +s.dataset.t); r.splice(r.indexOf(t), 1); r.splice(k, 0, t); }
    render();
  };
  addEventListener('pointerup', e => drop(e, true)); addEventListener('pointercancel', e => drop(e, false));
  function tapTile(t) {
    if (swapping) { if (swapping.has(t.id)) swapping.delete(t.id); else swapping.add(t.id); snd('key'); return render(); }
    if (pend.some(p => p.t.id === t.id)) return takeBack(t.id); clear(); sel = sel === t.id ? null : t.id; snd('key'); render();
  }
  function tapCell(i, touch) {
    if (swapping) return; const t = me().rack.find(x => x.id === sel); if (t) return place(t, i);
    clear(); cur = cur && cur.i === i ? cur.step === 1 ? { i, step: g().C } : null : { i, step: 1 };
    if (cur && !touch) note = `Type a word from here ${cur.step === 1 ? '→' : '↓'} (click again to turn)`; else if (touch) { cur = null; if (g().b[i].length < 2) note = 'Tap a tile first, then a square'; }
    render(); if (g().b[i].length > 1) zoomAt(i, null, touch);
  }

  // ---------- ⏸ Pause (in the clock, as in every game), the clocks and the last-15-seconds flash ----------
  $('#kxClock').addEventListener('click', () => { if (!covered) setPause(!paused); }); $('#kxPz').addEventListener('click', () => setPause(false)); $('#kxCover').addEventListener('click', uncover);
  let clkKey = '', lastT = performance.now(), lastSec = -1, flashSec = 0, hush = false, saveT = 0;
  function tick(dt) {
    if (!unfinished() || !playOn() || covered || paused || modalOpen() || winOpen() || document.hidden) return; M.ms += dt; gemTick(dt); // the clock stands still in every window, the hints too (JM CD-223: 3.1.1)
    if (perTurn() && (M.left -= dt) <= 0) { M.left = 0; paintClock(true); passTurn('time'); return; }
    if (perGame() && (me().ms -= dt) <= 0) { me().ms = 0; paintClock(true); passTurn('out'); return; }
    paintClock(true);
  }
  function paintClock(run) {
    if (!M) return; const T = perTurn() || perGame(), ms = perTurn() ? M.left : perGame() ? me().ms : M.ms, rem = T ? Math.ceil(Math.max(0, ms) / 1000) : Math.floor(ms / 1000), hot = run && T && rem <= 15 && rem > 0, c = $('#kxClock');
    const ck = `${rem}|${paused}|${hot}`; if (ck !== clkKey) { clkKey = ck; $('#kxClk').textContent = fmt(rem); $('#kxClkIco').textContent = paused ? '▶️' : '⏸️'; attr(c, 'title', paused ? 'Resume' : 'Pause'); c.classList.toggle('y', hot && rem > 10); c.classList.toggle('r', hot && rem <= 10); }
    if (hot && rem !== lastSec) snd(rem <= 10 ? 'tock' : 'tick'); if (run) lastSec = rem; setFlash(hot ? rem : 0);
    if (perGame() && run) { const e = $('#kxPls .on .ck'); if (e && e.textContent !== fmt(rem)) { e.textContent = fmt(rem); seen.delete($('#kxPls')); } }
  }
  function setFlash(s) {
    if (s === flashSec) return; flashSec = s; const c = s >= 1 ? `kx-fr ${s > 10 ? 'tf-y' : 'tf-r'} ${s % 2 ? 'tf-a' : 'tf-b'}` : 'kx-fr', e = $('#kxFr'); if (e.className !== c) e.className = c;
  }
  setInterval(() => { const now = performance.now(), d = Math.min(1000, now - lastT); lastT = now; if (!hush) tick(d); }, 100);
  setInterval(() => { if (unfinished() && playOn() && !covered && Date.now() - saveT > 4000) { saveT = Date.now(); save(); } }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && unfinished()) save(); });

  // =====================================================================
  // THE END OF A GAME
  // =====================================================================
  const HOW = {
    share: () => 'The win is shared.',
    best: (w, l) => `${w.name} wins the tie with the better best word: ${w.best.w} ${w.best.pts}${l.best ? ` against ${l.best.w} ${l.best.pts}` : ''}.`,
    long: (w, l) => `${w.name} wins the tie with the longer longest word: ${w.long} against ${l.long || 'none'}.`,
    left: (w, l) => `${w.name} wins the tie with fewer points left in hand: ${w.left} against ${l.left}.`,
    luck: (w, l, n) => n === 2 ? `Equal in everything: 🪙 the coin chose ${w.name}.` : `Equal in everything: 🗝️ ${w.name} drew the golden key.`
  };
  function endGame() {
    if (!M || M.done) return; const G = g(); M.done = true; setFlash(0); const k = M.rank = KX.rank(G, M.ties === 'share'), w = G.players[k.order[0]];
    st.games++; if (!st.best || w.score > st.best.pts) st.best = { pts: w.score, n: w.name };
    for (const p of G.players) { if (p.best && (!st.word || p.best.pts > st.word.pts)) st.word = { w: p.best.w, pts: p.best.pts, n: p.name }; if (p.long.length > st.long.length) st.long = p.long; }
    st.tall = Math.max(st.tall, ...G.b.map(s => s.length)); M.coins = KX.coins(G, M.size); st.coins += M.coins;
    if (M.coins && UI.coins) UI.coins.add(M.coins, `${NM.stax}: game finished`);
    saveSt(); save(); history(); UI.lobby(); snd('win'); showRes(); if (!night() && !reduceMotion()) confetti();
  }
  function confetti() { const c = document.createElement('div'); c.className = 'kr-confetti'; c.innerHTML = Array.from({ length: 40 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:${COL[k % 6]};animation-delay:${(Math.random() * .5).toFixed(2)}s"></i>`).join(''); document.body.appendChild(c); setTimeout(() => c.remove(), 2600); }
  function winHtml(plain) { // plain: for Game History, which keeps no Player's picture
    const G = g(), k = M.rank, a = G.players[k.order[0]], b = G.players[k.order[1]], sc = `${a.score}–${b.score}`;
    return k.how === 'share' ? UI.winLine({ draw: true, score: k.tied.map(i => G.players[i].score).join('–') }) : UI.winLine({ av: pAv(k.order[0], plain), who: esc(a.name), score: G.players.length === 2 ? sc : String(a.score) });
  }
  const tieText = () => { const G = g(), k = M.rank; if (!k.how) return ''; const names = k.tied.map(i => esc(G.players[i].name)), t = `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} tied on ${G.players[k.order[0]].score}.`, s = i => { const p = G.players[i]; return { ...p, name: esc(p.name) }; }; return `${t} ${HOW[k.how](s(k.order[0]), s(k.order[1]), k.tied.length)}`; };
  const turnText = l => l.kind === 'play' ? l.words.map(w => `${w.w} ${w.pts}`).join(' + ') + (l.full ? ` + Full Hand ${l.full}` : '') : { swap: 'swapped tiles', time: 'ran out of time', out: 'out of time for the game', pass: 'passed' }[l.kind];
  function history() {
    if (!UI.history) return; const G = g(), k = M.rank, a = G.players[k.order[0]];
    const html = `<div class="overbar kc-hist-over">${winHtml(true)}</div>${k.how ? `<p class="help-note">${tieText()}</p>` : ''}<table class="score-table kc-hist-t"><tr><th>Player</th><th>Points</th><th>Best word</th><th>Left in hand</th></tr>${k.order.map(i => G.players[i]).map(p => `<tr><td>${esc(p.name)}</td><td>${p.score}</td><td>${p.best ? `${p.best.w} ${p.best.pts}` : '–'}</td><td>${p.left ? '−' + p.left : '0'}</td></tr>`).join('')}</table><p class="help-note">⏱ ${fmt(Math.round(M.ms / 1000))} · ${plural(G.tiles, 'tile')} · ${KX.MODES[G.mode].name} scoring</p>`;
    UI.history.add({ g: 'stax', win: true, res: k.how === 'share' ? 'tie' : undefined, title: `${NM.stax} · ${k.how === 'share' ? 'shared win' : `${a.name} won`}`, sub: [`${G.players.length} Players`, `${SIZES[M.size]} grid (${G.C} × ${G.R})`, M.len, timerName(M.timer)].join(' · '), score: G.players.length === 2 ? k.order.map(i => G.players[i].score).join('–') : String(a.score), coins: M.coins, pts: a.score, html });
  }
  function showRes() {
    const G = g(), k = M.rank; UI.showScreen('keystax'); part('kxRes'); flip(); setHead('Results'); $('#kxWin').innerHTML = winHtml();
    const tall = Math.max(...G.b.map(s => s.length)), pill = (e, t) => `<span class="kc-pill"><span class="e">${e}</span> ${t}</span>`, pl = i => { const f = G.players.findIndex((p, q) => q === i); return f; };
    const place = i => { const n = k.order.indexOf(i); return k.how === 'share' && k.tied.includes(i) ? 0 : n; };
    $('#kxSum').innerHTML = pill('⏱', fmt(Math.round(M.ms / 1000))) + pill('🏗️', `Tallest stack: ${tall}`) + pill('🪙', (M.coins ? `+${M.coins}` : 'No coins: every Player needs 3 plays'));
    $('#kxList').innerHTML = (k.how ? `<div class="kx-tie">${k.how === 'luck' ? `<div class="kx-coin hd" aria-hidden="true"><span class="h">${k.tied.length === 2 ? DOT[k.order[0]] : '🗝️'}</span><span class="t">?</span></div>` : '⚖️ '}<span>${tieText()}</span></div>` : '')
      + k.order.map(i => { const p = G.players[pl(i)], n = place(i); return `<div class="kx-rr" style="--c:${COL[i]}"><i>${['🥇', '🥈', '🥉'][n] || `${n + 1}.`}</i><b><span class="av">${pAv(i)}</span> ${esc(p.name)}</b><strong>${p.score}</strong><small>Best word: ${p.best ? `${p.best.w} ${p.best.pts}` : 'none'} · ${plural(p.laid, 'tile')} played${p.left ? ` · left in hand −${p.left}` : ''}${p.won ? ` · ${GEM} ${p.won} earned` : ''}${p.hints ? ` · 💡 ${plural(p.hints, 'hint')}` : ''}${i === G.first ? ' · ★ started' : ''}</small></div>`; }).join('')
      + (M.allowed.length ? `<div class="kx-let">✋ <b>Words the table let in:</b> ${M.allowed.map(esc).join(', ')}. Later games accept ${M.allowed.length > 1 ? 'them' : 'it'} too.</div>` : '')
      + `<details class="kx-log"><summary><span class="cec" aria-hidden="true">▸</span> Every turn</summary><ul>${G.log.map(l => `<li style="--c:${COL[l.who]}"><b>${esc(G.players[l.who].name)}</b> ${turnText(l)}</li>`).join('')}</ul></details>`;
    $('#kxResMain').scrollTop = 0; fit();
  }

  // =====================================================================
  // SCREENS, SETUP AND THE LOBBY
  // =====================================================================
  function setHead(sub) { $('#kxSub').textContent = sub; document.title = `${NM.stax} · ${NM.suite} ${UI.APP_VER}`; }
  function part(id) { for (const p of ['kxSetup', 'kxPlay', 'kxRes']) $('#' + p).hidden = p !== id; SEC.classList.toggle('kx-on', id === 'kxPlay'); zoomOff(); shut(); }
  function notReady() { openModal(`<h2>${NM.stax} isn't ready</h2><p>Its word list didn't load. Close the app, open it again and try once more.</p><div class="row"><button class="btn primary" data-a="close">OK</button></div>`); $('#sheet').onclick = ev => { if (ev.target.closest('[data-a="close"]')) closeModal(); }; }
  const putBack = () => { pend.forEach(unwild); pend = []; };
  function showSetup() { UI.showScreen('keystax'); part('kxSetup'); flip(); setHead('Setup'); paintSetup(); $('#kxSetup').scrollTop = 0; fit(); }
  function showPlay() {
    if (!M) return; if (M.done) { showRes(); return; } try { builder(); } catch (e) { notReady(); return; }
    putBack(); const l = M.left; UI.showScreen('keystax'); part('kxPlay'); setHead('…'); lastSec = -1; covered = true; paused = false; sel = null; cur = null; swapping = null; clear(); flip(); gemOff(); seen.delete($('#kxPls')); if (perTurn() && l <= 0) M.left = turnMs(); fit(); render(); requestAnimationFrame(() => { fit(); if (playOn()) { fitCards(); render(); } });
  }
  function goLobby() { putBack(); setFlash(0); save(); SEC.classList.remove('kx-flip'); document.title = `${NM.suite} · ${UI.APP_VER}`; UI.goHome(); }
  function start() { try { builder(); } catch (e) { notReady(); return; } newMatch(); save(); UI.lobby(); showPlay(); }
  function newGame() {
    if (!unfinished()) { start(); return; }
    openModal(`<h2>Start a new ${NM.stax} game?</h2><p>Your unfinished game will end, without a winner.</p><div class="row"><button class="btn" data-a="no">Cancel</button><button class="btn primary" data-a="yes">Start new</button></div>`);
    $('#sheet').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; closeModal(); if (b.dataset.a === 'yes') { putBack(); M.done = true; store.set(SAVE_KEY, null); start(); } };
  }

  const opts = (id, l) => { $(id).innerHTML = l.map(([v, n]) => `<option value="${v}">${n}</option>`).join(''); };
  opts('#kxTm', []); $('#kxTm').innerHTML = `<option value="0">Untimed</option><optgroup label="Per turn">${TIMERS.filter(t => t[0][0] === 't').map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</optgroup><optgroup label="Whole game (each Player's own clock)">${TIMERS.filter(t => t[0][0] === 'g').map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</optgroup>`;
  $('#kxLen').innerHTML = LENS.map(([g0, l]) => `<optgroup label="${g0}">${l.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</optgroup>`).join('');
  opts('#kxHand', [4, 5, 6, 7, 8].map(n => [n, `${n} letters`])); opts('#kxBonus', Object.entries(BONUS).map(([k, v]) => [k, k === 'turn' ? `${v} (default)` : v])); opts('#kxQty', KX.QTY.map(q => [q, QTY[q] || String(q)])); opts('#kxFloors', KX.FLOORS.map(n => [n, n ? floorName(n) : 'Unlimited (default)'])); opts('#kxMode', Object.entries(KX.MODES).map(([k, v]) => [k, v.name])); opts('#kxGc', GRIDC); opts('#kxFree', [['auto', 'Auto'], ...KX.FREE.map(n => [n, n ? String(n) : 'None'])]);
  if (UI.btnOpts) $('#kxBs').innerHTML = UI.btnOpts(); $('#kxTs').innerHTML = UI.tileOpts();
  function paintLooks() { if (UI.setLook) UI.setLook(SEC, cs.bs); UI.setTiles(SEC, cs.ts); for (const [k] of GRIDC) SEC.classList.toggle('kx-g-' + k, k === cs.gc); }
  function paintSetup() {
    for (const [id, k] of [['#kxNp', 'np'], ['#kxSize', 'size']]) $$(id + ' button').forEach(b => { const on = b.dataset.v === String(cs[k]); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $$('#kxSize button').forEach(b => { b.querySelector('small').textContent = dims(b.dataset.v); });
    if (!$('#kxNames').contains(document.activeElement) || $$('#kxNames input').length !== cs.np) $('#kxNames').innerHTML = Array.from({ length: cs.np }, (_, i) => `<div style="--c:${COL[i]}"><button type="button" data-av="${i}" aria-label="Avatar of Player ${i + 1}" title="Choose an avatar">${avHtml(avOf(i), i)}</button><input type="text" data-n="${i}" maxlength="12" autocomplete="off" spellcheck="false" value="${esc(cs.names[i])}" placeholder="${esc(nameOf({ names: [] }, i))}" aria-label="Name of Player ${i + 1}"></div>`).join('');
    for (const [id, k] of [['#kxLen', 'len'], ['#kxTm', 'timer'], ['#kxHand', 'hand'], ['#kxBonus', 'bonus'], ['#kxQty', 'qty'], ['#kxFloors', 'floors'], ['#kxHints', 'hints'], ['#kxMode', 'mode'], ['#kxVote', 'vote'], ['#kxTies', 'ties'], ['#kxFair', 'fair'], ['#kxSeat', 'seat'], ['#kxTs', 'ts'], ['#kxGc', 'gc'], ['#kxBs', 'bs'], ['#kxFree', 'free']]) $(id).value = String(cs[k]);
    $('#kxSeatF').hidden = cs.np !== 2; $('#kxPerF').hidden = cs.len !== 'pc'; $('#kxPer').value = cs.per; $('#kxPerN').textContent = cs.per;
    const want = wantTiles(cs), room = roomOf(cs), n = Math.min(want, room), fr = freeOf(n);
    $('#kxFree').options[0].textContent = `Auto: ${KX.freeFor(n)} for ${n} tiles (default)`; $('#kxFreeD').innerHTML = `${KEY} A Free Key can be any letter and scores 0.${cs.free !== 'auto' && fr < cs.free ? ` <b>This game takes ${fr}</b>, a quarter of its tiles.` : ''}`;
    const each = n / cs.np, turns = Math.max(1, Math.round(each / 2.45));
    $('#kxDesc').innerHTML = `${n} tiles on a ${dims(cs.size)} grid: about ${Math.round(each)} tiles and ${plural(turns, 'turn')} for each Player.${want > room ? ` <b>This grid has room for ${room} tiles, not ${want}.</b> Pick a larger grid for a longer game.` : n / gridOf(cs.size).reduce((a, b) => a * b) > KX.FULLISH(cs.floors) ? ' <b>The grid gets very full near the end:</b> a larger one plays better.' : each < 16 ? ' <b>That is a short game for so many Players:</b> try a Per Player length.' : ''}`;
    $('#kxModeD').textContent = `${KX.MODES[cs.mode].name}: ${KX.MODES[cs.mode].desc} Every floor under a letter adds ${KX.FLOOR}${cs.floors ? `, so +${KX.FLOOR * (cs.floors - 1)} on floor ${cs.floors}, the top` : ', with no limit'}.`;
    { const [R0, C0] = gridOf(cs.size), off = cs.bonus === 'off', q = cs.qty; $('#kxQty').disabled = off; $('#kxQty').options[0].textContent = `Auto: ${cs.bonus === 'fixed' ? 'all of them' : cs.bonus === 'both' ? '2 that move' : KX.autoN(R0, C0)} (default)`; $('#kxBonD').textContent = `${BONUSD[cs.bonus]}${off || q === 'auto' ? '' : /^t/.test(q) ? ' How many there are changes with every turn, so luck counts more.' : /^r/.test(q) ? ' How many there are changes with every round.' : ''}`; }
    $('#kxOptsSum').textContent = `${cs.hand} letters · ${plural(fr, 'Free Key')} · ${cs.floors ? floorName(cs.floors) : 'No floor limit'} · ${BONUS[cs.bonus]} bonus squares · ${KX.MODES[cs.mode].name} scoring`; $('#kxWordsB').textContent = `✋ Words the table let in (${UI.fmtN(MINE.length)})`;
    const unf = unfinished(); $('#kxSetUnf').hidden = !unf; if (unf) $('#kxSetUnfTxt').textContent = unfText(); $('#kxStart').textContent = unf ? '🆕 New Game' : `▶ Start ${NM.stax}`; $('#kxStart').classList.toggle('primary', !unf);
    $('#kxStats').innerHTML = st.games ? [[UI.fmtN(st.games), 'Games'], [st.best ? UI.fmtN(st.best.pts) : '–', `Best score${st.best ? ` (${esc(st.best.n)})` : ''}`], [st.word ? `${st.word.w} ${st.word.pts}` : '–', `Best word${st.word ? ` (${esc(st.word.n)})` : ''}`], [st.long || '–', 'Longest word']].map(([v, t]) => `<div class="vt-st"><b>${v}</b><span>${t}</span></div>`).join('') : '<p class="vt-none">No games played yet. Pick your settings and start.</p>';
    paintLooks();
  }
  const ch = () => { saveCs(); paintSetup(); UI.lobby(); };
  for (const [id, k] of [['#kxNp', 'np'], ['#kxSize', 'size']]) $(id).addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; cs[k] = k === 'np' ? +b.dataset.v : b.dataset.v; ch(); });
  for (const [id, k] of [['#kxLen', 'len'], ['#kxTm', 'timer'], ['#kxHand', 'hand'], ['#kxBonus', 'bonus'], ['#kxQty', 'qty'], ['#kxFloors', 'floors'], ['#kxHints', 'hints'], ['#kxMode', 'mode'], ['#kxVote', 'vote'], ['#kxTies', 'ties'], ['#kxFair', 'fair'], ['#kxSeat', 'seat'], ['#kxTs', 'ts'], ['#kxGc', 'gc'], ['#kxBs', 'bs'], ['#kxFree', 'free']]) $(id).addEventListener('change', e => { const v = e.target.value; cs[k] = k !== 'timer' && /^\d+$/.test(v) ? +v : v; ch(); });
  $('#kxPer').addEventListener('input', e => { cs.per = +e.target.value; ch(); });
  $('#kxNames').addEventListener('input', e => { const i = +e.target.dataset.n; cs.names[i] = e.target.value; saveCs(); UI.lobby(); }); $('#kxNames').addEventListener('focusin', e => { if (e.target.select) e.target.select(); });
  $('#kxNames').addEventListener('click', e => { const b = e.target.closest('[data-av]'); if (!b) return; const i = +b.dataset.av, put = v => { cs.avs[i] = i === 0 && v === UI.settings().avatar && v !== 'custom' ? 'me' : v; saveCs(); const x = $(`#kxNames [data-av="${i}"]`); if (x) x.innerHTML = avHtml(avOf(i), i); if (unfinished() && M.g.players[i]) { M.g.players[i].av = avOf(i); save(); } };
    UI.pickAvatar({ title: `Avatar for ${esc(nameOf(cs, i))}`, cur: avOf(i) === 'me' ? UI.settings().avatar : avOf(i), pic: PICS[i] || (i === 0 && UI.settings().avPic) || '', set: a => put(a === 'custom' && !PICS[i] ? 'me' : a),
      setPic: url => { const old = PICS[i]; PICS[i] = url; try { localStorage.setItem('cd.kx.pics', JSON.stringify(PICS)); } catch (err) { PICS[i] = old; return false; } put('custom'); return true; } }); });
  $('#kxDefS').addEventListener('click', () => { const o = {}; for (const k in DEF) if (!NODEF.includes(k)) o[k] = cs[k]; store.set('cd.kx.defaults', o); UI.toast('⭐ Saved as your defaults', 'you', 2200); });
  $('#kxDefR').addEventListener('click', () => { const nm = cs.names; Object.assign(cs, DEF, store.get('cd.kx.defaults', {}), { names: nm }); ch(); UI.toast('↺ Defaults are back', 'you', 2000); });
  function myWords() {
    const paint = () => { $('#kxMwL').innerHTML = MINE.length ? MINE.slice().sort((a, b) => a[0].localeCompare(b[0])).map(x => `<div><b>${esc(x[0])}</b><button class="btn" type="button" data-del="${esc(x[0])}" aria-label="Remove ${esc(x[0])}">✕</button></div>`).join('') : '<p class="help-note">None yet. When a word is not on the list, the table can say "✋ It counts".</p>'; };
    openModal(`<h2>✋ Words the table let in</h2><p class="help-note">Every ${NM.stax} game accepts these words. Tap ✕ to take one out.</p><div class="kx-mw" id="kxMwL"></div><div class="row"><button class="btn primary" data-a="close">Close</button></div>`); paint();
    $('#sheet').onclick = e => { const d = e.target.closest('[data-del]'); if (d) { MINE = MINE.filter(x => x[0] !== d.dataset.del); saveMine(); paint(); paintSetup(); } else if (e.target.closest('[data-a="close"]')) closeModal(); };
  }
  const on = (id, f) => $(id).addEventListener('click', f);
  on('#kxWordsB', myWords); on('#kxStart', newGame); on('#kxSetResume', () => { if (unfinished()) showPlay(); }); on('#kxNext', start); on('#kxResLobby', goLobby); on('#kxResSetup', showSetup); on('#kxMenu', goLobby); on('#kxNewG', newGame);
  on('#kxSet', () => { putBack(); setFlash(0); save(); showSetup(); }); on('#kxHelp', help); $('#kxCard').addEventListener('click', e => { if (!e.target.closest('button')) showSetup(); });
  on('#kxResumeBtn', () => { if (unfinished()) showPlay(); }); on('#kxNewBtn', newGame); on('#kxSetupBtn', showSetup);
  on('#kxBack', () => recall()); on('#kxDone', done); on('#kxMix', () => { if (covered || paused) return; KX.shuffle(me().rack); snd('key'); render(); });
  on('#kxSwap', () => { if (covered || paused) return; swapping = new Set(); sel = null; clear(); render(); });
  on('#kxHint', hints); $('#kxBtw').addEventListener('click', uncover);
  on('#kxPass', () => { if (covered || paused) return; ask('Pass your turn?', 'You score nothing and keep your tiles.', '⏭ Pass', () => passTurn('pass')); });
  $('#kxM').addEventListener('pointerdown', e => { if (e.target.id === 'kxM') { const x = $('#kxBox [data-a="no"]'); if (x && !SEC.classList.contains('kx-hide')) x.click(); } });
  paintLooks();

  // ---------- keys (computers) ----------
  const inField = e => e.target && e.target.closest && e.target.closest('input, select, textarea');
  const adv = () => { if (!cur) return; const { i, step } = cur, C = g().C, end = step === 1 ? i % C === C - 1 : i + C >= g().b.length; if (!end) cur.i += step; render(); };
  document.addEventListener('keydown', e => { // on the results, Enter twice = 🆕 New Game, the suite standard
    if (!screenOn() || $('#kxRes').hidden || modalOpen()) return;
    if (e.key === 'Enter' && !e.repeat && !inField(e)) { e.preventDefault(); if (UI.armEnter) UI.armEnter($('#kxNext')); else $('#kxNext').click(); return; }
    if (UI.scrollList) UI.scrollList(e, $('#kxResMain'));
  });
  document.addEventListener('keydown', e => {
    if (!playOn() || !unfinished() || modalOpen() || e.ctrlKey || e.metaKey || e.altKey || inField(e)) return; const k = e.key, C = g().C, N = g().b.length;
    if (winOpen()) { const b = /^[a-z]$/i.test(k) && $(`#kxBox [data-a="${k.toUpperCase()}"]`); if (b) { e.preventDefault(); b.click(); } else if (k === 'Escape') { const x = $('#kxBox [data-a="no"]'); if (x) { e.preventDefault(); x.click(); } } return; }
    if (paused || covered) { if (k === ' ' || k === 'Enter') { e.preventDefault(); if (!e.repeat) { if (paused) setPause(false); else uncover(); } } return; }
    const go = () => { e.preventDefault(); if (document.activeElement && document.activeElement.closest && document.activeElement.closest('#keystax')) document.activeElement.blur(); };
    if (k === 'Enter') { go(); if (!e.repeat) done(); } else if (k === 'Escape') { go(); recall(); } else if (k === ' ') { go(); if (!e.repeat) setPause(true); }
    else if (k === 'Backspace') { go(); if (pend.length) { const p = pend[pend.length - 1]; if (cur) cur.i = p.i; takeBack(p.t.id); } }
    else if (cur && /^Arrow/.test(k)) { go(); const c = cur.i % C; cur.step = /Left|Right/.test(k) ? 1 : C; if (k === 'ArrowRight' && c < C - 1) cur.i++; if (k === 'ArrowLeft' && c) cur.i--; if (k === 'ArrowDown' && cur.i + C < N) cur.i += C; if (k === 'ArrowUp' && cur.i >= C) cur.i -= C; clear(); render(); }
    else if (/^[a-z]$/i.test(k) && !e.repeat) {
      go(); if (!cur) return say('Click a square first, then type', 'info'); const c = k.toUpperCase(), p = pend.find(x => x.i === cur.i), tp = p ? p.t : KX.top(g().b, cur.i); if (tp && tp.ch === c) return adv();
      const t = free().find(x => x.ch === c), w = free().find(x => x.wild); if (t) return place(t, cur.i, adv); if (w) { w.ch = c; place(w, cur.i, adv); return; } say(`You have no ${c}`);
    }
  });

  // ---------- layout: the largest squares that fit ----------
  function fit() {
    if (!screenOn()) return; const w = innerWidth, h = innerHeight, sd = UI.low(), wide = sd || (w >= 700 && w > h * 1.05), t = (c, v) => SEC.classList.toggle(c, !!v);
    t('kx-side', sd); t('kx-wide', wide); t('kx-big', Math.min(w, h) >= 600); t('kx-nar', w < 375); t('kx-short', !wide && h < 700); t('kx-vlow', sd && h < 345);
    if (!$('#kxRes').hidden && M && M.done) UI.fitOver($('#kxWin')); if (!playOn() || !M) return;
    const { R, C } = g(), P = $('#kxPlay'), thin = !wide && w < 600 && C > 11, pad = thin ? 6 : sd ? 10 : 14, gp = sd || thin ? 1 : 2, set = (k, v) => vari(SEC, k, v + 'px'), cell = (W, H) => clamp(Math.floor(Math.min((W - pad - gp * (C - 1)) / C, (H - pad - gp * (R - 1)) / R)), 13, 92);
    t('kx-thin', thin); let c; set('--gp', gp); set('--bp', pad / 2);
    if (wide) { const H = (sd ? h - 8 : P.clientHeight - 14), W = w - (sd ? Math.max(300, w * .4) : Math.max(340, w * .34)) - (sd ? 26 : 58); c = cell(W, H); set('--bw', c * C + gp * (C - 1) + pad); } else c = cell(wrap.clientWidth, wrap.clientHeight - 4);
    set('--cs', c); geo.cs = c; geo.gp = gp; geo.bp = pad / 2; if (gemEl && M.gem) gemEl.style.transform = cellXY(M.gem.i); const low = $('#kxLow').clientWidth || w, hn = g().hand; set('--rs', clamp(Math.floor((low - 6 * (hn - 1) - 4) / hn), 26, sd ? 42 : wide ? 68 : Math.min(w, h) >= 600 ? 76 : 54));
  }
  let rzT = 0; window.addEventListener('resize', () => { fit(); clearTimeout(rzT); rzT = setTimeout(() => { if (playOn()) { fitCards(); render(); } }, 60); });

  // ---------- How To Play ----------
  // the stacking examples (JM CD-221, edit 1.4.1), scored by the game's own rules, so they can never be wrong
  const topF = () => unfinished() ? KX.capOf(g()) : cs.floors || 999; // the floors of the game that is running, else of Setup
  const floorsHtml = () => `<div class="kx-exs fl">${Array.from({ length: Math.min(topF(), 10) }, (_, k) => k + 1).map(h => `<span class="kx-pt"><i class="h${h}">A</i><em>${h === 1 ? '+0' : '+' + KX.FLOOR * (h - 1)}</em><small>Floor ${h}</small></span>`).join('')}${topF() > 10 ? '<span class="kx-pt"><i class="h10">…</i><em>+2</em><small>each</small></span>' : ''}</div>`;
  function stackHtml() {
    const run = steps => { const G0 = { b: Array.from({ length: 81 }, () => []), R: 9, C: 9, mid: 40, hand: 7, mode: 'classic', val: KX.VAL, bmap: {}, fb: {}, maxH: 0 };
      return steps.map(([w, at, cap]) => { const pl = at.map(k => ({ i: 38 + k, t: { ch: w[k], id: -1 } })), r = KX.judge(G0, pl, () => true); pl.forEach(p => G0.b[p.i].push(p.t)); return { html: wordHtml(r.words[0], false, 'classic'), cap }; }); };
    const n = Math.min(4, topF()), W = [['SAINT', [0, 1, 2, 3, 4], '<b>Floor 1.</b> Five letters on the ground, worth 1 each.'], ['FAINT', [0], '<b>Floor 2.</b> F on the S: F is worth 4, plus 2 for the floor under it.'], ['PAINT', [0], '<b>Floor 3.</b> P on the F: 3, plus 4 for two floors.'],
      ['TAINT', [0], '<b>Floor 4.</b> T on the P: only 1, plus 6 for three floors. A cheap letter pays well up there.']].slice(0, n), last = W[n - 1][0];
    const a = run([...W, [last + 'S', [5], `<b>The premium stays.</b> An S on the ground at the end: the ${last[0]} pays its ${KX.FLOOR * (n - 1)} again.`]]);
    const b = run([['SAINT', [0, 1, 2, 3, 4], ''], ['FAINT', [0], ''], ['FLINT', [1], '<b>Two stacks in one word.</b> L on the A makes FLINT: the F keeps its 2, and the L adds its own 2.']]).slice(2);
    return `<div class="kx-exs">${[...a, ...b].map(x => `<div class="ex">${x.html}<span>${x.cap}</span></div>`).join('')}</div>`;
  }
  function help() {
    const sec = UI.helpSec, G4 = f => Object.entries(KX.GRIDS[f]).map(([k, [r, c]]) => `${SIZES[k]} ${c} × ${r}`).join(', ');
    openModal(`<h2 class="mk-title">How To Play ${NM.stax} <span class="chip">${UI.APP_VER}</span></h2>
      <p><b>Two to six Players</b> share one device and one grid. Take turns making words: lay letters beside the words that are there, or <b>stack them on top</b> to turn one word into another. SAINT becomes FAINT, then FAINTS. The higher a letter stands, the more it scores.</p>
      <p class="help-note">Tap a heading to open it.</p>
      ${sec('The Basics', `
        <li>Open ${NM.stax} from its card in the ${NM.suite} Lobby: <b>🆕 New Game</b> starts at once with your last settings, <b>⚙ Setup</b> (or a tap on the card) shows the settings first, and <b>▶ Resume</b> appears while a game is unfinished.</li>
        <li>The <b>cover</b> hides a Player's letters while the device changes hands. Between turns the <b>grid is blurred</b> too, and the play that was just made stands on it, enlarged and tile by tile. Tap anywhere when it is your turn.</li>
        <li>The brightly framed score shows whose turn it is. The number in the dark box beside a score counts the turns: <b>TURN 3</b> is the turn being played, <b>3 TURNS</b> are the turns that Player has had.</li>
        <li>The <b>★</b> marks the Player who <b>starts every round</b>. The title bar counts the rounds: <b>Round 3-1</b> is round 3, first Player; <b>3-2</b> is the next Player's turn in the same round.</li>
        <li>Every Player can pick an <b>avatar</b> in Setup: tap the icon beside the name, or upload a picture.</li>
        <li>Place your tiles in <b>one row or one column</b>, joined to the grid. Every word you make must be a real word. The first word crosses the ${KEY} in the middle.</li>
        <li>A turn can also be a <b>⇄ Swap</b> (put any of your tiles back in the bag and draw others) or a <b>⏭ Pass</b>.</li>`)}
      ${sec('Placing tiles', `
        <li>Tap a tile, then a square. Or drag it. Tap a placed tile to take it back.</li>
        <li><b>With a finger:</b> the tile shows at once in the square where it would land, with its row and column lit. Slide until it is right, then <b>let go to place it</b>. It works while you drag a tile, and also after you tap a tile and put your finger on the grid. On small squares a <b>magnifier</b> shows the squares around it. Slide off the grid to cancel.</li>
        <li><b>↩ Recall</b> brings all your tiles back at any time. <b>🔀 Mix</b> shuffles your hand.</li>
        <li><b>On a computer:</b> click a square and type; click it again (or use the arrow keys) to change direction. <kbd>Enter</kbd> = Done, <kbd>Backspace</kbd> takes back one tile, <kbd>Esc</kbd> all of them, <kbd>Space</kbd> pauses.</li>`)}
      ${sec('Stacking', `
        <li>${topF() > 99 ? '<b>There is no limit</b> to the floors (Setup › More options › Stack Floors can set one, from 2 to 10).' : `<b>${topF()} floors</b> at most (Setup › More options › Stack Floors: 2 to 10, or no limit).`} Never the same letter on itself. At least one letter of an old word must stay in view.</li>
        <li><b>Why stack?</b> A letter earns <b>${KX.FLOOR} extra points for every floor under it</b>, on top of its own value:</li>${floorsHtml()}
        <li><b>One word, floor by floor.</b> The tile with the blue frame is the one just played. Under each letter: its value + its floors.</li>${stackHtml()}
        <li><b>The premium stays.</b> A tall letter pays its floors again in <b>every</b> new or changed word that runs through it, across or down, for whichever Player makes that word.</li>
        <li>Only the letter on top counts. The letters under it, and a +5, 2× or 3× square under a stack, no longer pay. A new <b>2×</b> or <b>3×</b> multiplies the floors as well.</li>
        <li>The color and the small number show how high a stack is. <b>Point at a stack, tap it, or hold a tile over it</b> to see it enlarged, with the letters under it.</li>`)}
      ${sec('Scoring', `
        <li>Each letter counts its value, plus <b>${KX.FLOOR} for every floor under it</b> (see <b>Stacking</b> for examples). Every new or changed word counts.</li>
        <li><b>+5</b>, <b>2×</b> (the whole word counts double) and <b>3×</b> (three times) work once, for the tile that covers them on the ground. <b>Two of them in one word multiply each other:</b> 2× and 2× make 4×, 2× and 3× make 6×.</li>
        <li><b>Full Hand:</b> your whole hand in one turn adds ${Object.entries(KX.FULL).map(([k, v]) => `${v} with ${k} letters`).join(', ')}.</li>
        <li>The ${KEY} <b>Free Keys</b> can be any letter and score 0 (their floors still count). There is 1 for every 36 tiles; Setup › More options › Free Keys sets your own number, from none to 20.</li>
        <li>While you place tiles, the <b>points flyout</b> above your hand shows what the play would score, tile by tile: <b>1+4</b> is a letter worth 1 on floor 3. After Done the play stands enlarged on the blurred grid.</li>
        <li><b>Done turns bright green</b> as soon as every word you made is on the list.</li>`)}
      ${sec('Scoring styles', Object.values(KX.MODES).map(m => `<li><b>${m.name}</b>: ${m.desc}</li>`).join('') + '<li>Floors, +5, 2×, 3× and the Full Hand count in every style.</li>')}
      ${sec('✋ Words that are not on the list', `
        <li>The game asks the table. <b>✋ It counts</b>: everybody agrees, and later games accept the word too. <b>✎ Change it</b>: your tiles go back to your hand.</li>
        <li><b>You disagree?</b> With 2 Players a 🪙 <b>coin toss</b> decides. With 3 or more everybody votes, the word's own Player included; most votes win, and a tie goes to the coin.</li>
        <li>Each Player's words get <b>${TOSSES} coin tosses a game</b>. After that a tie means no. A word that is turned down stays out for the rest of the game.</li>
        <li>Setup › More options can switch the vote off (<b>The list decides</b>) and shows the words your table let in.</li>`)}
      ${sec('The end, ties and fairness', `
        <li>The game ends when the bag is empty and one Player has used every tile, or when everybody passes twice in a row. Tiles left in hand cost their value (a ${KEY} costs 5).</li>
        <li><b>The levelizer:</b> everybody gets the <b>same number of turns</b>. When a hand is used up, the Players who come later in that round still have their turn. The start moves on to the next Player with every game. You can switch the levelizer off in Setup › More options.</li>
        <li><b>A tie</b> goes to the better best word, then the longer longest word, then the fewest points left in hand. If all of that is equal, a 🪙 coin (2 Players) or a 🗝️ key draw decides. Setup can also share the win.</li>`)}
      ${sec('Game length and grids', `
        <li><b>Whole game:</b> 48, 72 (the default), 100 or 144 tiles. <b>Per Player:</b> 30, 40, 50 or 60 tiles for each Player, or your own number from 20 to 100. Per Player suits 4 to 6 Players.</li>
        <li><b>Grids on phones:</b> ${G4('ph')}. <b>On tablets and computers:</b> ${G4('sq')}.</li>
        <li>A small grid has room for only so many tiles; Setup tells you when a length is too much for it.</li>`)}
      ${sec('Bonus Squares', `
        <li><b>The better a square, the farther away it is</b> from the tiles on the grid: <b>+5</b> is 1 or 2 squares away, <b>2×</b> is 2 to 4. A <b>3×</b> is 3 or 4 away in a <b>straight, open line</b> with a played letter, so a word through that letter can reach it. They move with the words, so this holds after every turn.</li>
        <li><b>How many 3×</b> depends on the grid: none on Small, 1 on Medium, 2 on Large, 3 on X-Large, 4 on Max. They become fewer as the grid fills: one fewer when half to three quarters of the squares are empty, two fewer from a quarter to a half, and none below a quarter.</li>
        <li>At the start of your turn they <b>light up twice</b>.</li>
        <li><b>Turn Floating</b> (the default): every turn, all of them land in new places. <b>Round Floating</b>: they stay for a round; after a turn, only the ones that were covered or lost their distance move. <b>Fixed</b>: the same places in every game. <b>Fixed + Turn Floating</b>: both. Or <b>Off</b>.</li>
        <li><b>Bonus Qty</b> counts the +5 and 2× squares; the 3× come on top. Auto gives about 1 for every 12 squares of the grid. Or pick a number from 2 to 20, or let it be <b>random</b>: 0 to 6 or 0 to 12, drawn new <b>every turn</b> or <b>every round</b>.</li>`)}
      ${sec('💡 Hints', `
        <li><b>🔑 One Word</b> puts stripes on the tiles of your best play and on the squares they go to, and a ring around the letter it hangs on. Which tile goes where, and the word, stay secret. It costs as many ${GEM} as that play is worth, 100 at most.</li>
        <li><b>📜 All Words</b> lists every word you can make, best first. The tiles from your hand look like tiles; the letters already on the grid are plain. Tap a word to ring the letters it joins. The same price as One Word.</li>
        <li><b>A listed word can still be refused</b> when you put it somewhere else: every crossing word must be on the list too. The points box names the word that isn't, and its <b>✕</b> takes your tiles back.</li>
        <li><b>🧩 Word Shape</b> tells how long your best word is, its first letter and its direction. A quarter of the play's points, 25 at most.</li>
        <li><b>🏗️ Stack Spots</b> marks every letter you can build on with just one tile: ${GEM}1 for each spot, 20 at most.</li>
        <li><b>🎯 Bonus Shot</b> marks the bonus squares that a play of yours can reach: ${GEM}1 for each square, 20 at most.</li>
        <li>A bought hint is yours for the whole turn. <b>The clock stands still</b> while the Hints window is open, and the grid is blurred. A red hint costs more than your vault holds. Setup › More options can switch the hints off, and the KeyGems with them.</li>`)}
      ${sec(`${GEM} KeyGems`, `
        <li>KeyGems pay for the hints of this game. They are not coins: every Player starts each game with a vault of <b>${GEM}${GM.start}</b>, and nobody can spend another Player's gems. Your vault shows only during your own turn.</li>
        <li><b>Good play earns most of them:</b> ${GEM}1 for every ${GM.per} points; a word of 5 letters +${GM.long[5]}, 6 letters +${GM.long[6]}, 7 letters +${GM.long[7]}, 8 or more +${GM.longMax}; +1 for every floor you build on; a Full Hand +${GM.full}.</li>
        <li><b>The gem square</b> adds some luck. During a turn one gem always shines beside the played tiles, for ${GM.from} to ${GM.to} seconds. It pulses in its last ${GM.warn}, then the next one fades in somewhere else. Cover it with a tile and it waits for you; it is yours when you tap Done.</li>
        <li>Its number (${GM.min} to ${GM.max}) counts once in a short word, <b>twice</b> in a word of 4 or 5 letters, <b>three times</b> in a word of 6 or more.</li>
        <li>What is left at the end of a game is not carried over.</li>`)}
      ${sec('Timer and Pause', `
        <li><b>Per turn:</b> 30 sec to 5 min. When it runs out, your tiles go back and the turn passes. <b>Whole game:</b> 2 to 20 min for each Player; when your time is up, you have no more turns.</li>
        <li>In the last 15 seconds the grid flashes <b>yellow</b> (15 to 11), then <b>red</b> (10 to 1). The clock stands still while the cover is on, in the 💡 Hints window, and while the table decides about a word.</li>
        <li><b>⏸ Pause lives in the clock</b>: tap it to stop the time and hide the game.</li>`)}
      ${sec('Seats', `
        <li><b>Pass it around</b>, or, with 2 Players, <b>Face to face</b>: lay a tablet flat between you, and the screen turns around after each turn.</li>`)}
      ${sec('Coins', `
        <li>A finished game pays <b>whoever wins</b>: 🪙10 for 72 tiles on a Medium grid. A longer game and a larger grid pay more (60 at most), a shorter game and a smaller grid less.</li>
        <li>Every Player must have made at least 3 plays.</li>`)}
      <div class="row"><button class="btn primary" type="button" data-a="close">Close</button></div>`, 'help'); $$('#sheet .kx-exs').forEach(e => UI.setTiles(e, cs.ts));
    $('#sheet').onclick = e => { if (UI.helpClick && UI.helpClick(e)) return; if (e.target.closest('[data-a="close"]')) closeModal(); };
  }

  window.KeyStax = {
    setup: showSetup, newGame, help,
    lobby: () => ({ games: st.games, best: st.best ? st.best.pts : 0, word: st.word ? `${st.word.w} ${st.word.pts}` : '–', unf: unfinished() ? unfText() : '', last: lastLine(), fresh: !st.games && !M }),
    _t: { INDEX: () => INDEX || (INDEX = KX.index([...WORDS])), hints, hintMenu, showHint, aim, unaim, get found() { return found; }, get M() { return M; }, set M(v) { M = v; }, cs, st, KX, pend: () => pend, place, done, recall, uncover, cover, render, start, showPlay, showRes, showSetup, fit, tick, toss, askTable, builder, isWord, mine: () => MINE, hush: v => { hush = v; }, get covered() { return covered; } }
  };
  UI.lobby();
})();
