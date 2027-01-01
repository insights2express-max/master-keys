/* Master Keys — TopiKeys for 2 to 6 Players on one device (v26, Game Plan C09-MP; JM CD-222: 2.1–2.6, edits 2.1–2.3; v27 CD-224: C3.3: hints cost KeyPearls from each Player's own vault, no longer the device owner's coins). Plan: planning/topikeys-mp-plan.md
   Three games: 📝 Lists (everybody fills the same list in secret, then the answers are compared) · 🏆 Last Player Standing (around the table until one Player is left; called Rally in v26, and still 'rally' in the code) ·
   🛎️ Buzz (the device lies flat; first to tap says a word aloud). Rules: topikeys-mp-rules.js. Word lists and answer checker: topikeys.js (TopiKeys._x).
   Storage: settings 'cd.tk.tset', the unfinished game 'cd.tk.table', the Players' own pictures 'cd.tk.pics', games played 'cd.tk.tst'. */
'use strict';
(function () {
  const UI = window.CDUI, TK = window.TopiKeys;
  if (!UI || !TK || !TK._x || typeof makeTM !== 'function') return;
  const { $, esc, store, openModal, closeModal } = UI, X = TK._x, TM = makeTM(X), NM = Object.assign({ suite: 'Master Keys', topi: 'TopiKeys' }, window.MK_NAMES || {});
  const $$ = s => [...document.querySelectorAll(s)], snd = n => { if (UI.sound) UI.sound.play(n); }, plural = (n, w) => `${UI.fmtN(n)} ${w}${n === 1 ? '' : 's'}`, W = w => X.say1(w), cap = w => X.cap(X.say1(w));
  const night = () => document.documentElement.dataset.screen === 'night', reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const SEC = $('#topikeys'), bd = $('#tmBd'), low = $('#tmBtns'), kbEl = $('#tmKb'), NC = TM.NC;
  const PRL = '<i class="tm-prl" aria-hidden="true"></i>'; // the KeyPearl
  const COL = ['#2f7bf0', '#e8661c', '#1c9a4b', '#8a55dd', '#b98f00', '#d8366f'], DOT = ['🔵', '🟠', '🟢', '🟣', '🟡', '🔴'];

  // ---------- settings ----------
  const MODES = { lists: ['📝', 'Lists', 'One letter, five categories. Everybody fills the same list in secret, one after the other. Then you compare.'], rally: ['🏆', 'Last Player Standing', 'One letter, one category. The turn goes around the table: name one more, or you are out.'], buzz: ['🛎️', 'Buzz', 'No typing. The device lies flat in the middle. The first to tap says a word aloud.'] };
  const LEN = { lists: ['1', '2', '3', '4', '5'], rally: ['1', '2', '3'], buzz: ['3', '5', '7', '10'] }, SECS = [30, 45, 60, 90, 120, 180];
  const kx = store.get('cd.kx.settings', {}), six = a => Array.isArray(a) && a.length === 6; // the first time, the names and avatars come from KeyStax
  const cs = Object.assign({ mode: 'lists', np: 3, names: six(kx.names) ? kx.names.slice() : Array(6).fill(''), avs: six(kx.avs) ? kx.avs.slice() : ['me', '', '', '', '', ''], ex: Array(6).fill(false), same: 'half', hints: 'on', ln: { lists: '3', rally: '1', buzz: '5' }, tm: {} }, store.get('cd.tk.tset', {}));
  if (!MODES[cs.mode]) cs.mode = 'lists'; if (!(cs.np >= 2 && cs.np <= 6)) cs.np = 3; if (!six(cs.names)) cs.names = Array(6).fill(''); if (!six(cs.avs)) cs.avs = Array(6).fill(''); if (!six(cs.ex)) cs.ex = Array(6).fill(false);
  for (const m in LEN) if (!LEN[m].includes(String(cs.ln[m]))) cs.ln[m] = { lists: '3', rally: '1', buzz: '5' }[m];
  const saveCs = () => store.set('cd.tk.tset', cs), st = Object.assign({ games: 0 }, store.get('cd.tk.tst', {}));
  let PICS = store.get('cd.tk.pics', null); if (!six(PICS)) PICS = Array(6).fill('');
  const DEFAV = ['me', '😎', '🥳', '🦄', '🤠', '🌟'], picOf = i => PICS[i] || (store.get('cd.kx.pics', null) || [])[i] || '';
  const avOf = i => cs.avs[i] === 'custom' && !picOf(i) ? DEFAV[i] : cs.avs[i] || DEFAV[i];
  const avHtml = (a, i, plain) => a === 'me' ? UI.meWin().av || '🙂' : a === 'custom' ? picOf(i) && !plain ? `<img class="av-img" src="${picOf(i)}" alt="">` : DOT[i] : UI.avC(a || DEFAV[i] || '🙂');
  const nameOf = i => (cs.names[i] || '').trim() || (i === 0 && (UI.settings().name || '').trim()) || `Player ${i + 1}`;
  const defT = (m = cs.mode, np = cs.np) => m === 'rally' ? (np < 5 ? 45 : 30) : np < 3 ? 90 : np < 5 ? 60 : 45, secs = () => +cs.tm[cs.mode] || defT();
  const topics = v => +v * (cs.np === 2 ? 4 : cs.np), opt = () => ({ mode: cs.mode, names: Array.from({ length: cs.np }, (_, i) => nameOf(i)), lv: TK._t.cs.lv, n: cs.mode === 'rally' ? topics(cs.ln.rally) : +cs.ln[cs.mode], secs: secs(), same: cs.same, extra: Array.from({ length: cs.np }, (_, i) => !!cs.ex[i]) });
  const lenName = (m, v) => m === 'lists' ? plural(+v, 'round') : m === 'buzz' ? `First to ${v}` : `${topics(v)} categories: everybody starts ${v === '1' ? cs.np === 2 ? 'twice' : 'once' : `${+v * (cs.np === 2 ? 2 : 1)} times`}`;
  const lastLine = () => `${cs.np} Players · ${MODES[cs.mode][1]} · Challenge Level ${TK._t.cs.lv}`;

  // ---------- the game ----------
  // S = { g (the rules' game), ph, k (who is next in Lists), act, typed, left, dq (words the table must decide), rev, hand, bz, hs (hints: 'player,category' or 'player'), spent, avs, at, done }
  // ph: cover · write · judge · show (Lists) · topic · turn · judge · topicEnd (Rally) · ready · count · open · say · answer (Buzz) · end
  let S = null, msg = ['', ''], paused = false, votes = null, hush = false, lastFirst = store.get('cd.tk.tfirst', -1);
  (function load() { // a turn that was running comes back behind a cover, so nobody sees the letters by accident
    const s = store.get('cd.tk.table', null); if (!s || !s.g || !MODES[s.g.mode] || !Array.isArray(s.g.rs) || !s.g.rs[s.g.i] || !Array.isArray(s.g.players) || s.done) return;
    s.g.players.forEach(p => { if (p.pl == null) p.pl = TM.VAULT.start; }); S = s; park();
  })();
  function park() { paused = false; votes = null; if (!S) return; if (S.ph === 'write') { S.ph = 'cover'; S.back = true; } else if (S.ph === 'turn') paused = true; else if (['count', 'open', 'say'].includes(S.ph)) { S.ph = 'ready'; S.bz = null; } }
  const g = () => S.g, R = () => S.g.rs[S.g.i], P = i => S.g.players[i], pAv = (i, plain) => avHtml((S.avs || [])[i] || avOf(i), i, plain), AV = i => `<span class="av" aria-hidden="true">${pAv(i)}</span>`, nm = i => esc(P(i).name);
  const unfinished = () => !!(S && !S.done), save = () => store.set('cd.tk.table', unfinished() ? S : null), touch = () => { S.at = Date.now(); save(); };
  const on = () => !SEC.hidden && !($('#tmPlay').hidden && $('#tmRes').hidden), playOn = () => !SEC.hidden && !$('#tmPlay').hidden, modalOpen = () => { const m = $('#modal'); return m && !m.hidden; };
  const ticking = () => ['write', 'turn', 'count', 'open', 'say'].includes(S.ph), live = () => unfinished() && playOn() && !paused && !modalOpen() && !document.hidden;
  const unfText = () => `Unfinished game · ${MODES[g().mode][1]} · ${g().players.length} Players · ${g().mode === 'lists' ? `Round ${g().i + 1} of ${g().rs.length}` : g().mode === 'rally' ? `Category ${g().i + 1} of ${g().rs.length}` : `first to ${g().n}`}`;
  const say = (t, c = '') => { msg = [t, c]; };

  function start() {
    const o = opt(); lastFirst = lastFirst < 0 || lastFirst >= o.names.length ? Math.floor(Math.random() * o.names.length) : (lastFirst + 1) % o.names.length; store.set('cd.tk.tfirst', lastFirst);
    S = { g: TM.newGame({ ...o, first: lastFirst }), ph: '', k: 0, act: 0, typed: '', left: 0, dq: [], rev: 0, hand: 0, bz: null, hs: {}, spent: 0, ms: 0, hintsOn: cs.hints !== 'off', avs: o.names.map((_, i) => avOf(i)), done: false };
    begin(); touch(); UI.lobby(); showPlay();
  }
  function begin() { S.k = 0; S.typed = ''; S.hs = {}; S.back = false; say(''); paused = false; votes = null; const G = g(); if (G.mode === 'lists') { G.turn = TM.seat(G, 0); S.ph = 'cover'; } else if (G.mode === 'rally') S.ph = 'topic'; else { S.ph = 'ready'; S.bz = null; } }
  function openList() { S.ph = 'write'; if (!S.back) { S.act = 0; S.left = TM.timeOf(g(), g().turn); } S.back = false; S.typed = ''; say(''); snd('row'); render(); }
  function listDone() {
    const G = g(); setFlash(0); S.typed = ''; S.k++; snd('place'); if (S.k < G.players.length) { G.turn = TM.seat(G, S.k); S.ph = 'cover'; } else { S.dq = TM.doubts(G); S.rev = 0; if (S.dq.length) S.ph = 'judge'; else { TM.closeRound(G); S.ph = 'show'; } } say(''); touch(); render();
  }
  const WHY = j => ({ taken: `🔒 ${W(j.w)} is taken this round`, used: g().mode === 'rally' ? `${W(j.w)} was said already` : `You already used ${W(j.w)}`, short: 'Three letters or more, please', no: 'That word has no place in this game', out: `The table turned ${W(j.w)} down` }[j.r] || 'Try another word');
  function enter() {
    if (!live()) return; const G = g();
    if (S.ph === 'write') {
      if (!S.typed) { step(1); return; } const j = TM.answer(G, G.turn, S.act, S.typed);
      if (j.r === 'ok' || j.r === 'ask') { put(j); return; } say(WHY(j), 'dup'); snd('bounce'); S.typed = ''; render(); return;
    }
    if (S.ph === 'turn') {
      if (!S.typed) return; S.hand = 0; const j = TM.sayWord(G, S.typed); S.typed = ''; if (j.r === 'ok') { took(j); return; }
      if (j.r === 'ask') { S.dq = [{ id: R().id, k: X.same(j.w), w: j.w, who: [G.turn], c: 0 }]; S.ph = 'judge'; setFlash(0); snd('card'); render(); return; } say(WHY(j), 'dup'); snd('bounce'); render();
    }
  }
  function put(j) { // an answer is on the list of this Player
    S.typed = ''; say(j.r === 'ask' ? `${W(j.w)}: not on my list. The table will decide` : `${W(j.w)} ✓`, j.r === 'ask' ? 'dup' : 'info'); snd('word'); if (R().ans[g().turn].every(Boolean)) { say('Full list! Tap Done, or change an answer', 'info'); render(); } else step(1, true); save();
  }
  function took(a) { const G = g(), who = G.turn; TM.said(G, a); S.hs = {}; say(`${nm(who)}: ${W(a.w)}. Pass the device to ${nm(G.turn)}`, 'info'); S.hand = 3000; S.ph = 'turn'; S.typed = ''; snd('word'); touch(); render(); }
  function out(why) { const G = g(), who = G.turn, end = TM.drop(G, why); S.typed = ''; S.hs = {}; setFlash(0); snd('bounce'); if (end) S.ph = 'topicEnd'; else { say(`${nm(who)} is out. ${nm(G.turn)}, your turn`, 'dup'); S.hand = 3000; } touch(); render(); }
  function step(d, open) { S.typed = ''; const a = R().ans[g().turn]; for (let n = 0; n < NC; n++) { S.act = (S.act + d + NC) % NC; if (!open || !a[S.act]) break; } render(); }
  function letIn(d) { if (TK._t.cs.keep && X.addMine) X.addMine(d.id, d.w); } // the table's words join the TopiKeys Custom Words, as in the single-player games
  function decide(yes) {
    const G = g(), d = S.dq.shift(); votes = null; snd(yes ? 'word' : 'bounce'); if (yes) letIn(d);
    if (G.mode === 'rally') { if (yes) { G.allowed.push({ id: d.id, k: d.k, w: d.w }); took({ w: d.w, t: 1, call: true }); } else { G.refused.push({ id: d.id, k: d.k }); S.ph = 'turn'; say(`${W(d.w)} doesn't count. Another one?`, 'dup'); render(); } return; }
    TM.rule(G, d, yes); if (!S.dq.length) { TM.closeRound(G); S.ph = 'show'; S.rev = 0; } touch(); render();
  }
  function nextRound() { if (TM.next(g())) { begin(); touch(); render(); } else endGame(); }

  // ---------- 💡 hints (JM CD-222, edit 2.3.1): two taps to buy, as in every game ----------
  const hKey = () => S.ph === 'write' ? `${g().turn},${S.act}` : String(g().turn), hTopic = () => S.ph === 'write' ? R().cats[S.act] : R();
  function hint() { // the answer the hints of this category are about; it changes when somebody has used it
    if (!S || !['write', 'turn'].includes(S.ph)) return null; const r = R(), t = hTopic(), used = t.taken.concat(S.ph === 'write' ? r.ans[g().turn].filter((a, i) => a && i !== S.act).map(a => a.w) : r.turns.map(x => x.w)), h = S.hs[hKey()];
    if (h && !used.map(X.same).includes(X.same(h.w))) return h; return (S.hs[hKey()] = TM.hintWord(g(), t.id, r.l, used));
  }
  const HN = { let: ['🔤', 'Letter'], shape: ['📏', 'Length'], ans: ['✅', 'Answer'] };
  const disarm = () => $$('#tmPlay .btn.armed').forEach(b => UI.armTap(b, 0));
  function buy(kind, b) {
    const h = S.ph === 'open' ? S.bzh : hint(); if (!h || !live()) return; const p = kind === 'buzz' ? 1 : TM.price(kind, h), who = P(g().turn);
    if (kind !== 'buzz' && !TM.has(who, p)) { disarm(); say(`That hint costs ${PRL}${p}, and you have ${PRL}${who.pl}`, 'dup'); snd('bounce'); render(); return; }
    if (!UI.armTap(b, p, PRL)) return; if (kind === 'buzz' ? !TM.payAll(g()) : !TM.pay(who, p)) return; snd('coin');
    if (kind === 'buzz') { h.shape = true; S.bzN = (S.bzN || 0) + 1; render(); return; } P(g().turn).hints++;
    if (kind === 'let') h.n++; else if (kind === 'shape') h.shape = true;
    else { const w = h.w; if (S.ph === 'write') { const j = TM.answer(g(), g().turn, S.act, w); if (j.r === 'ok') { const a = R().ans[g().turn][S.act]; a.hint = true; a.t = 1; put(j); return; } } else { S.hand = 0; took({ w, t: 1, hint: true }); return; } }
    save(); render();
  }
  // what a hint shows: the open letters, then a line for each closed one once the length is known
  const hintTxt = h => { const L = [...TM.letters(h.w)]; return h.n < 2 && !h.shape ? '' : `<span class="tm-hn">💡 ${L.slice(0, h.n).join('')}${h.shape ? L.slice(h.n).map(() => '<i>_</i>').join('') + ` <small>${L.length} letters</small>` : '…'}</span>`; };

  // ---------- drawing ----------
  const letter = l => `<span class="tk-L" style="${UI.tileSt(TK._t.cs.ts, l)}">${l}</span>`, takenH = t => t.length ? ` <span class="tk">🔒 <s>${t.map(W).join('</s>, <s>')}</s></span>` : '', shown = l => !S.typed ? '' : S.typed[0] === l ? S.typed : l + S.typed;
  const scoreNow = i => { const p = P(i), q = S.ph === 'show' && S.rev < NC && R().pts; return q ? p.score - q.sum[i] + q.rows.slice(0, S.rev + 1).reduce((a, x) => a + x[i].p, 0) : p.score; }; // the cards count up with the answers
  const vault = p => S.hintsOn ? `<span class="tm-v" title="KeyPearls: they buy hints">${PRL}${p.pl}</span>` : '';
  function cards() {
    const G = g(), lists = G.mode === 'lists', rally = G.mode === 'rally', first = TM.starter(G), outs = rally ? R().out.map(x => x.i) : [], e = $('#tmPls'); e.className = 'tm-pls n' + G.players.length;
    e.innerHTML = G.players.map((p, i) => {
      const cur = ['cover', 'write', 'turn'].includes(S.ph) && i === G.turn, pos = (i - first + G.players.length) % G.players.length;
      const t = lists ? S.ph === 'cover' || S.ph === 'write' ? pos < S.k ? '✓ done' : cur ? vault(p) || (S.ph === 'write' ? 'writing' : 'next') : 'waiting' : plural(p.ans, 'answer') : outs.includes(i) && S.ph !== 'topicEnd' ? 'out' : cur && vault(p) ? vault(p) : `⏱ ${Math.ceil(R().left[i] / 1000)}`;
      return `<div class="kx-pl${cur ? ' on' : ''}${rally && outs.includes(i) && S.ph === 'turn' ? ' gone' : ''}" style="--c:${COL[i]}"${cur ? ' aria-current="true"' : ''}><span class="nm">${i === first ? '<b class="st" title="Starts this round">★</b>' : ''}${AV(i)}<span class="nt">${nm(i)}</span></span><span class="sc">${scoreNow(i)}</span><span class="tm-st">${t}</span></div>`;
    }).join('');
  }
  const HB = (k, p, off) => `<button class="btn coinbtn${off ? ' off' : ''}" type="button" data-h="${k}"${off ? ' disabled' : ''}><span class="ic">${HN[k][0]}</span><span class="nm">${HN[k][1]}</span><span class="cp">${PRL}${p}</span></button>`;
  const big = (a, t, c = 'primary') => `<button class="btn ${c} go" type="button" data-a="${a}">${t}</button>`;
  let btnKey = '';
  function hintBtns(last) { // the row is drawn anew only when something on it changes, so a first tap (armed) stays
    const h = S.hintsOn ? hint() : null, a = S.ph === 'write' && R().ans[g().turn][S.act], k = JSON.stringify([S.ph, g().turn, S.act, h, !!a, last, S.hintsOn]); if (k === btnKey) return; btnKey = k; low.className = `clu-btns${S.hintsOn ? '' : ' n1'}`;
    low.innerHTML = (S.hintsOn ? h ? HB('let', TM.price('let', h), a || h.n >= TM.letters(h.w).length - 1) + HB('shape', TM.price('shape', h), a || h.shape) + HB('ans', TM.price('ans', h), a) : HB('let', '–', true) + HB('shape', '–', true) + HB('ans', '–', true) : '') + last;
  }
  function render() {
    if (!S || !S.ph || !playOn()) return; const G = g(), r = R(), n = G.rs.length, typing = S.ph === 'write' || S.ph === 'turn', buzz = G.mode === 'buzz', main = $('#tmMain');
    main.classList.toggle('tm-full', !typing); main.classList.toggle('tm-buzz', buzz); main.classList.toggle('tm-rnd', S.ph === 'show' && S.rev >= NC); if (!typing) { btnKey = ''; low.className = 'clu-btns n1'; low.innerHTML = ''; }
    { const nar = innerWidth < 500; TK._head(nar && G.mode === 'rally' ? `Category ${G.i + 1} of ${n}` : `${MODES[G.mode][1]} · ${buzz ? `first to ${G.n}` : `${nar ? '' : G.mode === 'lists' ? 'Round ' : 'Category '}${G.i + 1} of ${n}`}`); } bd.className = 'clu-in tm-in ph-' + S.ph;
    if (buzz) { buzzView(); fit(); return; } cards();
    const clk = '<button class="kc-clock" id="tmClock" type="button" title="Pause" aria-label="Pause, clock"><span class="e">⏸️</span><span id="tmClk"></span></button>';
    if (S.ph === 'cover') bd.innerHTML = `<button class="tm-cover" type="button" style="--c:${COL[G.turn]}" data-a="open"><span class="tm-ann">${letter(r.l)}<span>${S.k || S.back ? `Everything starts with <b>${r.l}</b>` : `📣 <b>Tell everybody: the letter is ${r.l}</b>`}<small>Start thinking! The five categories stay secret until your turn.</small></span></span><span class="av">${pAv(G.turn)}</span><b>${nm(G.turn)}, your list</b><span>${S.k && !S.back ? 'Pass the device on. ' : ''}Tap when nobody else is looking.<br>${S.back ? `${Math.ceil(S.left / 1000)} seconds are left` : `Your ${Math.round(TM.timeOf(G, G.turn) / 1000)} seconds start at once`}.</span></button>`;
    else if (S.ph === 'write') {
      const a = r.ans[G.turn], h = hint();
      bd.innerHTML = `<div class="tk-h">${letter(r.l)}<div class="t"><b>Everything starts with ${r.l}</b><span>${r.cats.some(c => c.taken.length) ? 'The 🔒 words are taken' : 'One answer for each category'}</span></div>${clk}</div><div class="tm-rows">${r.cats.map((c, i) => { const cur = i === S.act, t = cur ? shown(r.l) : ''; return `<button class="tm-rw${cur ? ' on' : ''}" type="button" data-r="${i}"><span class="c">${esc(X.catName(c.id))}${takenH(c.taken)}</span><span class="w">${t ? esc(t) + '<i class="cu"></i>' : a[i] ? W(a[i].w) : `<span class="gh">${r.l}</span>${cur ? '<i class="cu"></i>' : '…'}`}${cur && h && !a[i] ? hintTxt(h) : ''}</span><span class="mk">${t ? XS : a[i] && !t ? a[i].q ? '❓' : a[i].hint ? '💡' : '✓' : ''}</span></button>`; }).join('')}</div>`;
      const left = a.filter(x => !x).length; hintBtns(`<button class="btn tm-done${left ? '' : ' lit'}" type="button" data-a="done"><span class="nm">✓ Done</span><small>${left ? `${left} empty` : 'full list'}</small></button>`); echo(X.catName(r.cats[S.act].id), shown(r.l) || (a[S.act] ? W(a[S.act].w) : ''), r.l);
    }
    else if (S.ph === 'topic') { bd.innerHTML = `<div class="tm-mid c">${letter(r.l)}<div class="tm-big">${esc(X.catName(r.id))}</div>${r.taken.length ? `<div class="tm-who">${takenH(r.taken)}</div>` : ''}<div class="tm-who">Name something that starts with ${r.l}.<br>${AV(G.turn)} <b>${nm(G.turn)}</b> starts.</div></div>`; low.innerHTML = big('topicGo', '▶ Go'); }
    else if (S.ph === 'turn') {
      const t = shown(r.l), h = hint(); bd.innerHTML = `<div class="tk-h">${letter(r.l)}<div class="t"><b>${esc(X.catName(r.id))}</b><span>${plural(r.turns.length, 'answer')} so far${takenH(r.taken)}</span></div>${clk}</div><div class="tm-chips">${r.turns.map((x, i) => `<span class="tm-ch${i === r.turns.length - 1 ? ' new' : ''}" style="--c:${COL[x.by]}">${AV(x.by)} ${W(x.w)}</span>`).join('')}</div><div class="tm-rw on one"><span class="c">${AV(G.turn)} ${nm(G.turn)}, your turn</span><span class="w">${t ? esc(t) : `<span class="gh">${r.l}</span>`}<i class="cu"></i>${h ? hintTxt(h) : ''}</span><span class="mk">${t ? XS : ''}</span></div>`;
      const c = bd.querySelector('.tm-chips'); c.scrollTop = c.scrollHeight; hintBtns('<button class="btn tm-done" type="button" data-a="pass"><span class="nm">🏳 Pass</span><small>I am out</small></button>'); echo(X.catName(r.id), t, r.l);
    }
    else if (S.ph === 'judge') judgeView();
    else if (S.ph === 'show') { if (S.rev < NC) answersView(); else roundView(); }
    else if (S.ph === 'topicEnd') {
      bd.innerHTML = `<div class="tm-mid" data-fit><h3>${AV(r.win)} ${nm(r.win)} is the last one standing!</h3>${[r.win, ...r.out.map(x => x.i).reverse()].map((i, q, a) => `<div class="tm-an" style="--c:${COL[i]}">${AV(i)}<span class="w"><b>${nm(i)}</b><small>${plural(r.turns.filter(t => t.by === i).length, 'answer')}${q ? r.out.find(x => x.i === i).why === 'time' ? ' · out of time' : ' · passed' : ' · still in'}</small></span><span class="p">+${a.length - 1 - q}</span></div>`).join('')}<div class="tm-also">Also on the list: ${more(r.l, r.id, r.turns.map(t => t.w).concat(r.taken), 8)}</div></div>`; low.innerHTML = big('next', G.i < n - 1 ? 'Next category ▸' : '🏁 Results');
    }
    const ty = typing && !paused; kbEl.classList.toggle('wait', !ty); if (typing) { const e = kbEl.querySelector('.en'); e.classList.toggle('lit', !!S.typed); }
    $('#tmMsg').innerHTML = msg[0] ? `<span class="kc-mt ${msg[1]}">${msg[0]}</span>` : typing ? '<span class="kc-mt idle">Type an answer, then ENTER</span>' : '';
    paintPause(); clock(); fit();
  }
  const more = (l, id, no, n) => X.more(l, id, no, n).map(w => esc(cap(w))).join(', ');
  // iPad on its side, and computers: the answer being typed also stands right above the keys (JM CD-222, edit 2.1)
  function echo(cat, t, l) { $('#tmEcho').innerHTML = `<span class="c">${esc(cat)}</span><span class="w">${t ? esc(t) : `<span class="gh">${l}</span>`}<i class="cu"></i></span>${S.typed ? '<button class="tk-x" type="button" tabindex="-1" data-x aria-label="Clear what you typed" title="Clear">✕</button>' : ''}`; $('#tmEcho').classList.toggle('x', !!S.typed); }
  function answersView() {
    const G = g(), r = R(), p = r.pts, c = r.cats[S.rev];
    bd.innerHTML = `<div class="tk-h">${letter(r.l)}<div class="t"><b>${esc(X.catName(c.id))}</b><span>Category ${S.rev + 1} of ${NC}</span></div></div><div class="tm-mid" data-fit>${G.players.map((q, i) => { const a = r.ans[i][S.rev], x = p.rows[S.rev][i], no = !TM.good(a), n = no ? a ? 'turned down' : 'no answer' : x.same ? 'the same answer' : x.rare ? '💎 rare find' : a.call ? '✋ the table said yes' : a.hint ? '💡 with a hint' : ''; return `<div class="tm-an${no ? ' x' : x.same ? ' same' : x.rare ? ' rare' : ''}" style="--c:${COL[i]}">${AV(i)}<span class="w"><b>${a ? a.x ? `<s>${W(a.w)}</s>` : W(a.w) : '–'}</b><small>${nm(i)}${n ? ' · ' + n : ''}</small></span><span class="p">${x.p ? '+' + x.p : '0'}</span></div>`; }).join('')}<div class="tm-also">${(m => m ? 'Also on the list: ' + m : '')(more(r.l, c.id, r.ans.map(a => a[S.rev]).filter(Boolean).map(a => a.w).concat(c.taken), 4))}</div></div>`;
    low.innerHTML = big('rev', S.rev < NC - 1 ? 'Next category ▸' : 'The round ▸');
  }
  // the round's result: what every Player's answers earned, as large as the screen allows (JM CD-222, edit 2.2)
  function roundView() {
    const G = g(), r = R(), p = r.pts, n = G.rs.length, row = i => { const x = p.rows.map(q => q[i]), c = f => x.filter(f).length, own = c(q => q.p === TM.PTS), sh = c(q => q.same), ra = c(q => q.rare), it = [own && `${own} × ${TM.PTS}`, sh && `👥 ${sh} × ${G.same === 'half' ? TM.SHARED : 0}`, ra && `💎 ${ra} × ${TM.PTS + TM.RARE}`, p.full[i] && `🗝️ Full List ${TM.FULL}`].filter(Boolean); return it.length ? it.map(t => `<span>${t}</span>`).join('') : '<span>no answers</span>'; };
    bd.innerHTML = `<div class="tm-mid" data-fit><h3>Round ${G.i + 1}</h3>${G.players.map((q, i) => i).sort((a, b) => P(b).score - P(a).score).map(i => `<div class="tm-rd" style="--c:${COL[i]}"><span class="hd">${AV(i)}<b>${nm(i)}</b><strong>${P(i).score}</strong></span><span class="dt"><em>+${p.sum[i]}</em>${row(i)}</span></div>`).join('')}</div>`;
    low.innerHTML = big('next', G.i < n - 1 ? 'Next round ▸' : '🏁 Results');
  }
  function judgeView() {
    const G = g(), d = S.dq[0], l = R().l, names = d.who.map(i => `${AV(i)} ${nm(i)}`).join(' and '), np = G.players.length, where = `<div class="tm-who">${esc(X.catName(d.id))} with ${l}</div><div class="tm-big">${W(d.w)}</div>`;
    if (votes && votes.coin != null) {
      const v = votes; bd.innerHTML = `<div class="tm-mid c" data-fit>${where}<div class="kx-coin ${v.coin ? 'hd' : 'tl'}" aria-hidden="true"><span class="h">🗝️</span><span class="t">✕</span></div><div class="tm-who">🗝️ = it counts · ✕ = it doesn't</div></div>`; low.innerHTML = '<button class="btn go" type="button" disabled id="tmCb">The coin is in the air…</button>'; snd('coin');
      setTimeout(() => { if (votes !== v || !playOn()) return; const b = $('#tmCb'); if (!b) return; b.disabled = false; b.className = `btn go ${v.coin ? 'tm-yes' : 'tm-no'}`; b.textContent = v.coin ? '✋ It counts!' : "✗ It doesn't count"; b.dataset.a = v.coin ? 'jy' : 'jn'; }, hush ? 0 : 1650); return;
    }
    if (votes) {
      const v = votes.v, y = v.filter(x => x > 0).length, no = v.filter(x => x < 0).length, all = y + no === np, tie = all && y === no;
      bd.innerHTML = `<div class="tm-mid" data-fit>${where}<div class="tm-who">Everybody taps their own name: once for ✋, again for ✗.</div><div class="kx-votes">${G.players.map((p, i) => `<button type="button" data-v="${i}" style="--c:${COL[i]}" class="${v[i] > 0 ? 'y' : v[i] < 0 ? 'n' : ''}"${d.who.includes(i) ? ' disabled' : ''}><span>${AV(i)} ${nm(i)}</span><b>${v[i] > 0 ? '✋' : v[i] < 0 ? '✗' : '?'}</b></button>`).join('')}</div></div>`;
      low.innerHTML = `<button class="btn go${all ? ' primary' : ''}" type="button" data-a="vend"${all ? '' : ' disabled'}>${!all ? `${np - y - no} still to vote` : tie ? `${y}–${no}: a tie. 🪙 Toss a coin` : y > no ? `${y}–${no}: ✋ it counts` : `${y}–${no}: ✗ it doesn't count`}</button>`; return;
    }
    const lone = d.who.length < np, ts = TM.TOSSES - P(d.who[0]).toss;
    bd.innerHTML = `<div class="tm-mid c" data-fit><h3>✋ The table decides</h3>${where}<div class="tm-who">${names} wrote it. It isn't on my list.${S.dq.length > 1 ? `<br>${S.dq.length - 1} more after this one` : ''}</div></div>`;
    low.className = `clu-btns ${lone ? 'n3' : 'n2'} tm-jb`; low.innerHTML = `<button class="btn go tm-no" type="button" data-a="jn">✗ No</button><button class="btn go tm-yes" type="button" data-a="jy">✋ It counts</button>${lone ? `<button class="btn go" type="button" data-a="dis"${np === 2 && ts < 1 ? ' disabled' : ''}>${np === 2 ? ts > 0 ? `🪙 Toss a coin <small>${ts} left</small>` : '🪙 No tosses left' : '🗳️ Vote'}</button>` : ''}`;
  }

  // ---------- 🛎️ Buzz ----------
  function buzzView() {
    const G = g(), r = R(), np = G.players.length, nt = Math.floor(np / 2), lock = r.locked || [], who = S.ph === 'say' ? S.bz.who : null, ids = G.players.map((p, i) => i);
    const pad = i => `<button class="tm-pad${r.win === i || who === i ? ' won' : ''}${lock.includes(i) ? ' off' : ''}" type="button" data-p="${i}" style="--c:${COL[i]}" aria-label="${nm(i)}, ${P(i).score} points">${AV(i)}<span class="nn">${nm(i)}</span><span class="sc">${P(i).score}</span>${vault(P(i))}${lock.includes(i) ? '<i class="xx" aria-hidden="true">✕</i>' : ''}</button>`, last = lock.length ? `${AV(lock[0])} <b>${nm(lock[0])}</b> ${S.bz && S.bz.why === 'time' ? 'ran out of time' : 'got it wrong'}. <b>Everybody else: one more chance!</b>` : '', h = S.bzh, hint1 = h && h.shape ? `<div class="tm-who">💡 ${r.l}${'<i class="us">_</i>'.repeat(TM.letters(h.w).length - 1)} · ${TM.letters(h.w).length} letters</div>` : '', line = c => `<div class="ln ${c}">${letter(r.l)}<span><b>${esc(X.catName(r.id))}</b>${hint1}</span></div>`;
    let q; if (S.ph === 'ready') q = `<div class="tm-big">Hands on your keys!</div><div class="tm-who">${G.i ? '' : 'Lay the device flat in the middle of the table.'}</div><button class="btn primary go" type="button" data-a="bzgo">▶ Ready</button>`;
    else if (S.ph === 'count') q = `<span class="num">${Math.ceil(S.bz.ms / 700)}</span>`;
    else if (S.ph === 'open') q = `${line('t')}<div class="ac">${last ? `<div class="tm-last">⏰ ${last}</div>` : ''}<span class="tm-who">${last ? 'Tap your key' : 'First to tap says a word aloud'} · <b>${Math.ceil(S.bz.ms / 1000)}</b></span>${S.hintsOn && h && !h.shape && G.players.some(p => TM.has(p, 1)) ? `<button class="btn coinbtn" type="button" data-h="buzz"><span class="ic">📏</span><span class="nm">Length</span><span class="cp">${PRL}1 each</span></button>` : ''}</div>${line('')}`;
    else if (S.ph === 'say') q = `${line('')}<div class="tm-who">${AV(who)} <b>${nm(who)}</b>, say it aloud! <b>${S.bz.ms > 0 ? Math.ceil(S.bz.ms / 1000) : 'Time!'}</b></div>${S.bz.ms > 0 ? '' : `<div class="tm-last">⏰ Did ${nm(who)} say a word in time? Tap ✓ now, or the key is blocked in ${Math.max(1, Math.ceil((S.bz.ms + GRACE) / 1000))}</div>`}<div class="ac"><button class="btn go tm-no" type="button" data-a="bzn">✗ No</button><button class="btn go tm-yes" type="button" data-a="bzy">✓ Right</button></div>`;
    else q = `${line('')}<div class="tm-who">${r.win != null ? `${AV(r.win)} <b>${nm(r.win)} +1</b>` : '<b>Nobody scores</b>'}</div><div class="tm-also">For example: ${more(r.l, r.id, r.taken, 5)}</div><button class="btn primary go" type="button" data-a="bznx">${G.over ? '🏁 Results' : 'Next ▸'}</button>`;
    const armed = low.querySelector('.armed') || bd.querySelector('.armed'); bd.innerHTML = `<div class="tm-pads t">${ids.slice(np - nt).map(pad).join('')}</div><div class="tm-q" data-fit>${q}</div><div class="tm-pads">${ids.slice(0, np - nt).map(pad).join('')}</div>`; if (armed && S.ph === 'open') { const b = bd.querySelector('[data-h=buzz]'); if (b) UI.armTap(b, 1, PRL); }
    kbEl.classList.add('wait'); paintPause(); setFlash(0);
  }
  bd.addEventListener('pointerdown', e => { const b = e.target.closest('[data-p]'); if (!b || !S || S.ph !== 'open' || paused) return; const i = +b.dataset.p; if ((R().locked || []).includes(i)) return; S.bz = { who: i, ms: 5000, rest: S.bz.ms, why: S.bz.why }; S.ph = 'say'; snd('win'); render(); });
  const GRACE = 3000; // the table still has 3 seconds to tap ✓ after the bell
  function missed(why) { const rest = S.bz.rest || 0; TM.buzz(g(), S.bz.who, false); snd('bounce'); if (TM.buzzOn(g())) { S.bz = { ms: Math.max(8000, rest), why }; S.ph = 'open'; } else { S.ph = 'answer'; touch(); } render(); }
  function buzzGo() { const r = R(); S.bz = { ms: 2100 }; S.ph = 'count'; S.bzh = TM.hintWord(g(), r.id, r.l, r.taken); render(); }

  // ---------- taps and keys ----------
  const A = {
    open: openList, done: () => { if (S.typed) TM.answer(g(), g().turn, S.act, S.typed); listDone(); }, rev: () => { S.rev++; snd('card'); save(); render(); }, next: nextRound, topicGo: () => { S.ph = 'turn'; S.hand = 0; say(''); snd('row'); touch(); render(); }, pass: () => out('pass'), jy: () => decide(true), jn: () => decide(false),
    dis: () => { const d = S.dq[0], G = g(); if (G.players.length === 2) { if (P(d.who[0]).toss >= TM.TOSSES) return; P(d.who[0]).toss++; votes = { coin: Math.random() < .5 }; } else votes = { v: G.players.map((p, i) => d.who.includes(i) ? 1 : 0) }; render(); },
    vend: () => { const y = votes.v.filter(x => x > 0).length, no = votes.v.filter(x => x < 0).length; if (y === no) { votes = { coin: Math.random() < .5 }; render(); } else decide(y > no); },
    bzgo: buzzGo, bzy: () => { TM.buzz(g(), S.bz.who, true); S.ph = 'answer'; snd('word'); touch(); render(); }, bzn: () => missed('wrong'), bznx: () => { if (g().over || !TM.next(g())) endGame(); else { touch(); buzzGo(); } }
  };
  function key(c) { if (!live() || !['write', 'turn'].includes(S.ph)) return; if (c === '⌫') { if (!S.typed) return; S.typed = S.typed.slice(0, -1); } else { if (S.typed.length >= 24) return; S.typed += c; S.hand = 0; } disarm(); if (msg[1] === 'dup') say(''); snd('key'); render(); }
  const XS = '<span class="tk-x" data-x title="Clear" aria-hidden="true">✕</span>'; // in the list row, where the answer shows on phones
  function clearT() { if (live() && S.typed) { S.typed = ''; render(); } }
  $('#tmPlay').addEventListener('click', e => {
    if (!S) return; if (e.target.closest('[data-x]')) { clearT(); return; } if (e.target.closest('#tmClock')) { setPause(!paused); return; } if (paused) return; const h = e.target.closest('[data-h]'), a = e.target.closest('[data-a]'), r = e.target.closest('[data-r]'), v = e.target.closest('[data-v]');
    if (h && !h.disabled) { buy(h.dataset.h, h); return; } if (a && !a.disabled) { const f = A[a.dataset.a]; if (f) f(); return; }
    if (r && S.ph === 'write') { if (+r.dataset.r !== S.act) { S.act = +r.dataset.r; S.typed = ''; render(); } return; } if (v && votes && votes.v && !v.disabled) { const i = +v.dataset.v; votes.v[i] = votes.v[i] === 1 ? -1 : 1; snd('key'); render(); }
  });
  kbEl.innerHTML = $('#tkKb').innerHTML; kbEl.addEventListener('click', e => { const k = e.target.closest('[data-k]'); if (!k) return; if (k.dataset.k === '✓') enter(); else key(k.dataset.k); }); TK._holdClear(kbEl, clearT, '[data-k="⌫"]');
  const inField = e => e.target && e.target.closest && e.target.closest('input, select, textarea');
  document.addEventListener('keydown', e => {
    if (!S || modalOpen() || e.ctrlKey || e.metaKey || e.altKey || inField(e)) return; const k = e.key;
    if (!SEC.hidden && !$('#tmRes').hidden) { if (k === 'Enter' && !e.repeat) { e.preventDefault(); if (UI.armEnter) UI.armEnter($('#tmNext')); else $('#tmNext').click(); } return; }
    if (!playOn()) return; if (paused) { if (/^( |Enter|Escape)$/.test(k)) { e.preventDefault(); if (!e.repeat) setPause(false); } return; }
    if (S.ph === 'write' || S.ph === 'turn') {
      if (/^[a-z]$/i.test(k)) { if (e.repeat) return; key(k.toUpperCase()); } else if (k === 'Backspace') key('⌫'); else if (k === 'Escape') clearT(); else if (k === 'Enter') { if (!e.repeat) enter(); } else if (k === ' ') { if (!e.repeat && !S.typed) setPause(true); } else if (S.ph === 'write' && /^(Tab|ArrowDown|ArrowUp)$/.test(k)) step(k === 'ArrowUp' || (k === 'Tab' && e.shiftKey) ? -1 : 1); else return; e.preventDefault(); if (document.activeElement && document.activeElement.closest('#tmPlay')) document.activeElement.blur(); return;
    }
    if (S.ph === 'judge' && !votes && /^[yn]$/i.test(k) && !e.repeat) { e.preventDefault(); decide(/y/i.test(k)); return; } // the letters Y and N answer the question, never Enter by accident
    if (S.ph === 'open' && /^[1-6]$/.test(k)) { const b = bd.querySelector(`[data-p="${+k - 1}"]`); if (b) { e.preventDefault(); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); } return; }
    if (k === 'Enter' && !e.repeat && S.ph !== 'judge' && S.ph !== 'say') { const b = $('#tmPlay .go:not([disabled]), #tmPlay .tm-cover'); if (b) { e.preventDefault(); b.click(); } }
  });

  // ---------- the clock, ⏸ Pause and the flash of the last 15 seconds ----------
  function setPause(v) { if (!S || S.done || !ticking()) return; paused = !!v; if (v) { disarm(); setFlash(0); save(); } paintPause(); render(); }
  function paintPause() { $('#tmBoard').classList.toggle('paused', paused); $('#tmPz').hidden = !paused; const c = $('#tmClock'); if (c) { c.querySelector('.e').textContent = paused ? '▶️' : '⏸️'; c.title = paused ? 'Resume' : 'Pause'; } }
  $('#tmPz').addEventListener('click', () => setPause(false));
  let T0 = performance.now(), lastSec = -1, flash = 0, saveT = 0;
  const msLeft = () => S.ph === 'write' ? S.left : S.ph === 'turn' ? R().left[g().turn] : 0;
  function clock() {
    const c = $('#tmClock'); if (!c) { setFlash(0); return; } const s = Math.ceil(Math.max(0, msLeft()) / 1000), hot = !paused && s <= UI.warnSecs(g().secs) && s > 0 ? s : 0; $('#tmClk').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; c.classList.toggle('y', hot > 10); c.classList.toggle('r', hot > 0 && hot <= 10);
    if (hot && live() && s !== lastSec) snd(s <= 10 ? 'tock' : 'tick'); lastSec = s; setFlash(hot && live() ? s : 0); if (S.ph === 'turn' && !S.hintsOn) { const e = $('#tmPls .on .tm-st'); if (e) e.textContent = `⏱ ${s}`; }
  }
  function setFlash(s) { if (s === flash) return; flash = s; const b = $('#tmBoard'); b.classList.remove('tf-y', 'tf-r', 'tf-a', 'tf-b'); if (s >= 1) { void b.offsetWidth; b.classList.add(s > 10 ? 'tf-y' : 'tf-r', s % 2 ? 'tf-a' : 'tf-b'); } }
  function tick(dt) {
    if (!S || S.done || !playOn() || !live()) return; S.ms += dt; if (!ticking()) return; const s0 = Math.ceil(msLeft() / 1000);
    if (S.ph === 'write') { S.left -= dt; if (S.left <= 0) { if (S.typed) TM.answer(g(), g().turn, S.act, S.typed); listDone(); return; } } // a finished word still counts at the bell
    else if (S.ph === 'turn') { if (S.hand > 0) { S.hand -= dt; return; } const l = R().left; l[g().turn] -= dt; if (l[g().turn] <= 0) { l[g().turn] = 0; if (S.typed) { const j = TM.sayWord(g(), S.typed); if (j.r === 'ok') { took(j); return; } } out('time'); return; } }
    else { const u = S.ph === 'count' ? 700 : 1000, b0 = Math.ceil(S.bz.ms / u); S.bz.ms -= dt; if (S.ph === 'count' && S.bz.ms <= 0) { S.ph = 'open'; S.bz = { ms: 15000 }; snd('row'); render(); return; } if (S.ph === 'open' && S.bz.ms <= 0) { S.ph = 'answer'; touch(); render(); return; } if (S.ph === 'say' && S.bz.ms <= -GRACE) { missed('time'); return; } if (Math.ceil(S.bz.ms / u) !== b0) { if (S.ph === 'count') snd('tick'); render(); } return; }
    if (Math.ceil(msLeft() / 1000) !== s0) clock(); if (Date.now() - saveT > 4000) { saveT = Date.now(); save(); }
  }
  setInterval(() => { const n = performance.now(), d = Math.min(1000, n - T0); T0 = n; if (!hush) tick(d); }, 100);
  document.addEventListener('visibilitychange', () => { if (document.hidden && unfinished()) save(); });

  // ---------- the end ----------
  const HOW = { rare: 'more rare finds', ans: 'more answers', last: 'more categories won', luck: 'the draw of keys: all else was equal' };
  const tieText = () => { const k = S.rank; return k.how ? `${k.tied.map(i => nm(i)).join(' and ')} tied on ${P(k.order[0]).score}. ${nm(k.order[0])} wins by ${HOW[k.how]}.` : ''; };
  const winHtml = plain => { const k = S.rank, a = k.order[0], b = k.order[1]; return UI.winLine({ av: pAv(a, plain), who: nm(a), score: g().players.length === 2 ? `${P(a).score}–${P(b).score}` : String(P(a).score) }); };
  const detail = p => (g().mode === 'buzz' ? [plural(p.right, 'right answer')] : [plural(p.ans, 'answer'), p.rare && `💎 ${plural(p.rare, 'rare find')}`, p.full && `🗝️ ${plural(p.full, 'Full List')}`, p.last && `last one standing ${p.last}×`, p.hints && `💡 ${plural(p.hints, 'hint')}`, S.hintsOn && p.pl != null && `${PRL}${p.pl} left`]).filter(Boolean).join(' · ');
  function endGame() {
    if (!S || S.done) return; const G = g(); S.done = true; S.ph = 'end'; setFlash(0); S.rank = TM.rank(G); if (G.mode === 'lists') G.rs = G.rs.slice(0, G.i + 1); S.coins = TM.coins(G); if (S.coins && UI.coins) UI.coins.add(S.coins, `${NM.topi}: ${G.players.length} Players, ${MODES[G.mode][1]}`);
    st.games++; store.set('cd.tk.tst', st); save(); history(); UI.lobby(); snd('win'); showRes();
    if (!night() && !reduceMotion()) { const c = document.createElement('div'); c.className = 'kr-confetti'; c.innerHTML = Array.from({ length: 40 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:${COL[k % 6]};animation-delay:${(Math.random() * .5).toFixed(2)}s"></i>`).join(''); document.body.appendChild(c); setTimeout(() => c.remove(), 2600); }
  }
  const allowed = () => [...new Set(g().allowed.map(a => W(a.w || a.k)))];
  function history() {
    if (!UI.history) return; const G = g(), k = S.rank, w = P(k.order[0]);
    const html = `<div class="overbar kc-hist-over">${winHtml(true)}</div>${k.how ? `<p class="help-note">${tieText()}</p>` : ''}<table class="score-table kc-hist-t"><tr><th>Player</th><th>Points</th><th></th></tr>${k.order.map(i => `<tr><td>${nm(i)}</td><td>${P(i).score}</td><td>${detail(P(i))}</td></tr>`).join('')}</table>${G.mode === 'lists' ? `<table class="score-table kc-hist-t"><tr><th>Letter and category</th>${G.players.map((p, i) => `<th>${nm(i)}</th>`).join('')}</tr>${G.rs.flatMap(r => r.cats.map((c, q) => `<tr><td><b>${r.l}</b> · ${esc(X.catName(c.id))}</td>${G.players.map((p, i) => { const a = r.ans[i][q]; return `<td>${a ? `${W(a.w)} ${r.pts ? r.pts.rows[q][i].p : ''}` : '–'}</td>`; }).join('')}</tr>`)).join('')}</table>` : ''}<p class="help-note">⏱ ${Math.round(S.ms / 60000) || 1} min${allowed().length ? ` · ✋ ${allowed().join(', ')}` : ''}</p>`;
    UI.history.add({ g: 'topi', win: true, title: `${NM.topi} · ${w.name} won`, sub: [`${G.players.length} Players`, MODES[G.mode][1], `Challenge Level ${G.lv}`].join(' · '), score: G.players.length === 2 ? k.order.map(i => P(i).score).join('–') : String(w.score), coins: S.coins - S.spent, html, pts: w.score });
  }
  function showRes() {
    const G = g(), k = S.rank; UI.showScreen('topikeys'); TK._part('tmRes'); TK._head(`${MODES[G.mode][1]} · results`); $('#tmWin').innerHTML = winHtml(); const pill = (e, t) => `<span class="kc-pill"><span class="e">${e}</span> ${t}</span>`;
    $('#tmSum').innerHTML = pill('👥', plural(G.players.length, 'Player')) + pill('⏱', `${Math.round(S.ms / 60000) || 1} min`) + pill('🪙', (S.coins ? `+${S.coins}` : 'No coins this time') + (S.spent ? ` · 💡 Hints −${UI.fmtN(S.spent)}` : '')) + UI.coinBal();
    $('#tmList').innerHTML = (k.how ? `<div class="kx-tie">⚖️ <span>${tieText()}</span></div>` : '') + k.order.map((i, q) => `<div class="kx-rr" style="--c:${COL[i]}"><i>${['🥇', '🥈', '🥉'][q] || `${q + 1}.`}</i><b>${AV(i)} ${nm(i)}</b><strong>${P(i).score}</strong><small>${detail(P(i))}</small></div>`).join('') + (allowed().length ? `<div class="kx-let">✋ <b>Words the table let in:</b> ${allowed().join(', ')}.${TK._t.cs.keep ? ` ${allowed().length > 1 ? 'They are' : 'It is'} in your ${NM.topi} Custom Words now.` : ''}</div>` : '')
      + (G.mode === 'lists' ? G.rs.filter(r => r.pts).map((r, n) => `<details class="tk-rr"><summary><span class="cv" aria-hidden="true"></span>${letter(r.l)}<span class="tt">Round ${n + 1}</span><span class="s">${r.pts.sum.join(' · ')}</span></summary>${r.cats.map((c, q) => `<div class="rl"><div class="n">${esc(X.catName(c.id))}</div>${G.players.map((p, i) => { const a = r.ans[i][q]; return `<div class="o"><span class="e">${pAv(i)}</span><span>${a ? `<b>${a.x ? `<s>${W(a.w)}</s>` : W(a.w)}</b>` : '<i>no answer</i>'}</span><span class="q">${r.pts.rows[q][i].p ? '+' + r.pts.rows[q][i].p : 0}</span></div>`; }).join('')}</div>`).join('')}</details>`).join('')
        : G.mode === 'rally' ? G.rs.filter(r => r.win != null).map(r => `<details class="tk-rr"><summary><span class="cv" aria-hidden="true"></span>${letter(r.l)}<span class="tt">${esc(X.catName(r.id))}</span><span class="s">${AV(r.win)}</span></summary><div class="rl"><div class="tm-chips s">${r.turns.map(t => `<span class="tm-ch" style="--c:${COL[t.by]}">${AV(t.by)} ${W(t.w)}</span>`).join('') || 'No answers'}</div></div></details>`).join('') : '');
    requestAnimationFrame(() => UI.fitOver($('#tmWin'))); $('#tmRMain').scrollTop = 0; fit();
  }

  // ---------- layout: the text is as large as its place allows, and never cut off ----------
  const shrink = (e, min) => { e.style.fontSize = ''; let f = parseFloat(getComputedStyle(e).fontSize), n = 0; while (e.scrollWidth > e.clientWidth + .5 && f > min && n++ < 90) { f -= .5; e.style.fontSize = f + 'px'; } };
  function fit() {
    if (!S || !on()) return; if (!$('#tmRes').hidden) { UI.fitOver($('#tmWin')); return; }
    const pls = $('#tmPls'); for (const z of [1, .92, .85, .78, .7, .62, .55]) { pls.style.setProperty('--sk', z); if (![...pls.children].some(e => e.scrollWidth > e.clientWidth + 1)) break; }
    const rs = bd.querySelector('.tm-rows'); if (rs) { rs.style.setProperty('--h', clamp((rs.clientHeight - 4 * 5) / NC, 22, 110) + 'px'); rs.classList.toggle('one', rs.clientHeight / NC < 38); rs.querySelectorAll('.c').forEach(e => shrink(e, 8.5)); rs.querySelectorAll('.w').forEach(e => shrink(e, 9)); }
    bd.querySelectorAll('.tk-h .t b, .tk-h .t > span, .tm-rw.one > span').forEach(e => shrink(e, 9)); $$('#tmEcho > span').forEach(e => shrink(e, 9)); { const m = $('#tmMsg'), e = m.firstElementChild; if (e) { e.style.fontSize = ''; let f = parseFloat(getComputedStyle(e).fontSize), n = 0; while ((m.scrollHeight > m.clientHeight + 1 || e.offsetHeight > m.clientHeight) && f > 9.5 && n++ < 30) { f -= .5; e.style.fontSize = f + 'px'; } } }
    const m = bd.querySelector('[data-fit]'); if (m) { const over = () => m.scrollHeight > m.clientHeight + 1 || [m, ...m.querySelectorAll('.tm-an .w, .tm-rd .hd, .tm-rd .dt, .tm-big, .tm-rd .dt span, h3')].some(e => e.scrollWidth > e.clientWidth + 1); let z = 2; do { m.style.setProperty('--z', z); if (!over()) break; z -= .05; } while (z > .5); }
  }
  addEventListener('resize', fit);

  // ---------- Setup ----------
  function paintSetup() {
    if (!$('#tmF')) return; const L = LEN[cs.mode]; $('#tmModes').innerHTML = Object.entries(MODES).map(([m, [i, n, d]]) => `<button type="button" data-m="${m}" class="${m === cs.mode ? 'on' : ''}" aria-pressed="${m === cs.mode}"><i>${i}</i><b>${n}</b><small>${d}</small></button>`).join('');
    $('#tmNp').innerHTML = [2, 3, 4, 5, 6].map(n => `<button type="button" data-v="${n}" class="${n === cs.np ? 'on' : ''}" aria-pressed="${n === cs.np}">${n}</button>`).join('');
    const nb = $('#tmNames'), bz = cs.mode === 'buzz'; if (!nb.contains(document.activeElement) || document.activeElement.tagName !== 'INPUT') nb.innerHTML = Array.from({ length: cs.np }, (_, i) => `<div style="--c:${COL[i]}"><button type="button" data-av="${i}" aria-label="Avatar of Player ${i + 1}" title="Choose an avatar">${avHtml(avOf(i), i)}</button><input type="text" data-n="${i}" maxlength="12" autocomplete="off" spellcheck="false" value="${esc(cs.names[i])}" placeholder="${esc((i === 0 && (UI.settings().name || '').trim()) || `Player ${i + 1}`)}" aria-label="Name of Player ${i + 1}">${bz ? '' : `<button type="button" class="tm-ex${cs.ex[i] ? ' on' : ''}" data-x="${i}" aria-pressed="${!!cs.ex[i]}" title="Half as much time again">⏳ +50%</button>`}</div>`).join('');
    const sel = (id, list, v) => { const e = $(id); e.innerHTML = list.map(([k, t]) => `<option value="${k}">${t}</option>`).join(''); e.value = String(v); };
    $('#tmLnL').textContent = bz ? 'The game goes to' : 'Length'; sel('#tmLn', L.map(v => [v, lenName(cs.mode, v)]), cs.ln[cs.mode]); $('#tmSecF').hidden = bz; $('#tmSecL').textContent = cs.mode === 'rally' ? "Each Player's clock" : 'Clock for each list'; sel('#tmSec', SECS.map(s => [s, `${s < 120 ? s + ' sec' : s / 60 + ' min'}${s === defT() ? ' (default)' : ''}`]), secs());
    $('#tmSameF').hidden = cs.mode !== 'lists'; $('#tmSame').value = cs.same; $('#tmHints').value = cs.hints;
    const m = TM.minutes(opt()); $('#tkDesc').innerHTML = `${MODES[cs.mode][0]} About ${plural(m, 'minute')} for ${cs.np} Players.${cs.mode === 'lists' && cs.np > 3 ? ` You wait while ${cs.np - 1} others write: everybody hears the letter first, so they can think ahead. <b>Last Player Standing or Buzz moves faster with ${cs.np}.</b>` : ''}${!bz && cs.ex.slice(0, cs.np).some(Boolean) ? ' ⏳ = half as much time again, for a child or a beginner.' : ''}`;
  }
  const ch = () => { saveCs(); paintSetup(); UI.lobby(); };
  $('#tmModes').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { cs.mode = b.dataset.m; ch(); } }); $('#tmNp').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) { cs.np = +b.dataset.v; ch(); } });
  $('#tmNames').addEventListener('input', e => { if (e.target.dataset.n) { cs.names[+e.target.dataset.n] = e.target.value; saveCs(); } }); $('#tmNames').addEventListener('focusin', e => { if (e.target.select) e.target.select(); });
  $('#tmNames').addEventListener('click', e => {
    const x = e.target.closest('[data-x]'); if (x) { cs.ex[+x.dataset.x] = !cs.ex[+x.dataset.x]; ch(); return; } const b = e.target.closest('[data-av]'); if (!b) return; const i = +b.dataset.av, put = v => { cs.avs[i] = i === 0 && v === UI.settings().avatar && v !== 'custom' ? 'me' : v; ch(); if (unfinished() && P(i)) { S.avs[i] = avOf(i); save(); } };
    UI.pickAvatar({ title: `Avatar for ${esc(nameOf(i))}`, cur: avOf(i) === 'me' ? UI.settings().avatar : avOf(i), pic: picOf(i) || (i === 0 && UI.settings().avPic) || '', set: a => put(a === 'custom' && !picOf(i) ? 'me' : a), setPic: url => { const old = PICS[i]; PICS[i] = url; try { localStorage.setItem('cd.tk.pics', JSON.stringify(PICS)); } catch (err) { PICS[i] = old; return false; } put('custom'); return true; } });
  });
  $('#tmLn').addEventListener('change', e => { cs.ln[cs.mode] = e.target.value; ch(); }); $('#tmSec').addEventListener('change', e => { if (+e.target.value === defT()) delete cs.tm[cs.mode]; else cs.tm[cs.mode] = +e.target.value; ch(); }); $('#tmSame').addEventListener('change', e => { cs.same = e.target.value; ch(); }); $('#tmHints').addEventListener('change', e => { cs.hints = e.target.value; ch(); });

  function showPlay() { if (!S) return; if (S.done) { showRes(); return; } if (!TK._ready()) return; btnKey = ''; lastSec = -1; UI.showScreen('topikeys'); TK._part('tmPlay'); TK._fit(); render(); requestAnimationFrame(() => { TK._fit(); fit(); }); }
  function newGame() {
    const go = () => { if (!TK._ready()) return; start(); }; if (!unfinished()) { go(); return; }
    openModal(`<h2>Start a new ${NM.topi} game?</h2><p>The table's unfinished game will end without a winner.</p><div class="row"><button class="btn" data-a="no">Cancel</button><button class="btn primary" data-a="yes">Start new</button></div>`);
    $('#sheet').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; closeModal(); if (b.dataset.a === 'yes') { S = null; save(); go(); } };
  }
  $('#tmNext').addEventListener('click', newGame); $('#tmResSetup').addEventListener('click', () => TK.setup()); $('#tmResLobby').addEventListener('click', () => TK._lobbyGo());
  function help(sec) {
    return sec('👥 2 to 6 Players', `
        <li>In Setup choose <b>👥 2 to 6 Players</b>, then one of three games. Everybody has a name, an avatar and a color. The ★ starts, and the start moves on with every round.</li>
        <li><b>📝 Lists:</b> everybody gets the same letter and the same five categories. The letter is announced first, so everybody can start thinking; the categories stay secret until your turn. A cover hides your list while the device moves on. An answer pays <b>${TM.PTS}</b>, the same answer from two Players <b>${TM.SHARED}</b> each (or nothing: Setup), a 💎 rare find ${TM.PTS + TM.RARE}, a 🗝️ Full List ${TM.FULL} more.</li>
        <li><b>🏆 Last Player Standing:</b> one letter, one category, around the table. Every Player has a clock of their own; it runs only on their turn, after 3 seconds to pass the device. Out of time or 🏳 Pass: you are out of this category. You score <b>1 point for every Player you outlast</b>.</li>
        <li><b>🛎️ Buzz:</b> lay the device flat in the middle. Tap your key first and say a word <b>aloud</b> within 5 seconds. The table taps ✓ or ✗. No word in time, or ✗: your key is blocked with a bold ✕, and everybody else gets <b>one more chance</b>. After a second miss the question is over. On a computer the keys <kbd>1</kbd> to <kbd>6</kbd> buzz.</li>
        <li><b>Words that are not on the list:</b> the table decides, ✋ or ✗. If you disagree, 2 Players toss a coin (${TM.TOSSES} tosses a game each), 3 or more vote; a tie goes to the coin. A word the table lets in joins the ${NM.topi} Custom Words.</li>
        <li><b>⏳ +50%</b> beside a name gives that Player half as much time again.</li>
        <li><b>Ties:</b> more rare finds (Last Player Standing: more categories won), then more answers, then a draw of keys.</li>`)
      + sec('💡 Hints for 2 to 6 Players', `
        <li><b>${PRL} KeyPearls</b> buy the hints. Every Player has a vault of their own: <b>${TM.VAULT.start}</b> to start each game. It stands on your card while you play.</li>
        <li><b>Earn more:</b> ${PRL}${TM.VAULT.own} for every answer from the lists, ${PRL}${TM.VAULT.rare} more for a 💎 rare find, ${PRL}${TM.VAULT.full} for a 🗝️ Full List or for being the last one standing; in Buzz ${PRL}${TM.VAULT.own} for a question won. In Lists they are paid at the end of the round. ✋ words and bought answers earn none.</li>
        <li><b>🔤 Letter</b> opens the next letter of one possible answer: ${PRL}2, then 4, 6 and so on.</li>
        <li><b>📏 Length</b> shows how many letters that answer has: ${PRL}1 for each letter.</li>
        <li><b>✅ Answer</b> fills it in: ${PRL}10, the points it is worth, plus 1 for each letter that is still closed.</li>
        <li><b>Buzz:</b> 📏 <b>Length</b> shows everybody the length of one possible answer, so everybody pays ${PRL}1.</li>
        <li>Two taps to buy. The clock keeps running. Hints never cost coins here. Pearls that are left don't move on to the next game. Setup can switch the hints off.</li>
        <li><b>Coins earned:</b> 🪙1 for every 2 answers from the lists (✋ words and bought answers don't count), in Buzz 🪙1 for every question won, 25 a game at most.</li>`);
  }
  window.TopiKeysMP = {
    paintSetup, newGame, showPlay, on, unfinished, unfText, lastLine, help, at: () => S ? S.at || 0 : 0, games: () => st.games, newer: () => unfinished(), leave: () => { setFlash(0); if (unfinished() && playOn()) { park(); save(); } }, words: () => {},
    _t: { get S() { return S; }, set S(v) { S = v; }, cs, TM, X, A, key, enter, tick, render, start, showRes, endGame, hint, buy, setPause, decide, fit, hush: v => { hush = v; }, get votes() { return votes; }, get paused() { return paused; } }
  };
  paintSetup(); if (TK._t.cs.play === 'table') TK._paint(); UI.lobby();
})();
