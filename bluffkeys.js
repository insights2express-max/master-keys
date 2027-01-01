/* Master Keys — BluffKeys (v27; JM CD-224: AP1 Y; items 6.1–6.4 still open). Plan and mockup: planning/bluffkeys-plan.md.
   1 to 6 Players on ONE device. A rare but real word: invent a meaning that sounds true, then find the real one. Three games:
   ✍️ Everybody Bluffs · 🎭 One Bluffer · ⚡ Quick Pick (nobody writes; also for one Player).
   Rules: bluffkeys-rules.js (makeBK). Words: bluffkeys-data.js (BK_WORDS, built from wordlists/bluffkeys.txt).
   Storage: settings 'cd.bk.settings', games played 'cd.bk.stats', the unfinished game 'cd.bk.save', words seen 'cd.bk.seen', the Players' own pictures 'cd.bk.pics', who started last 'cd.bk.first'. */
'use strict';
(function () {
  const UI = window.CDUI, SEC = document.getElementById('bluffkeys');
  if (!UI || !SEC || typeof makeBK !== 'function' || !window.BK_WORDS) return;
  const { $, esc, store, openModal, closeModal } = UI, WORDS = window.BK_WORDS, BK = makeBK(WORDS), NM = Object.assign({ suite: 'Master Keys', bluff: 'BluffKeys' }, window.MK_NAMES || {});
  const $$ = s => [...document.querySelectorAll(s)], snd = n => { if (UI.sound) UI.sound.play(n); }, plural = (n, w) => `${UI.fmtN(n)} ${w}${n === 1 ? '' : 's'}`, fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const night = () => document.documentElement.dataset.screen === 'night', reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COL = ['#2f7bf0', '#e8661c', '#1c9a4b', '#8a55dd', '#b98f00', '#d8366f'], DOT = ['🔵', '🟠', '🟢', '🟣', '🟡', '🔴'];
  const KIND = { noun: 'a thing, a person or an idea', verb: 'something you do', adjective: 'what something is like', adverb: 'how something is done' };

  // ---------- settings ----------
  const MODES = { all: ['✍️', 'Everybody Bluffs', 'Everybody writes a made-up meaning in secret. Then everybody looks for the real one.'], one: ['🎭', 'One Bluffer', 'One Player writes, the others vote. Short rounds, nobody waits long.'], pick: ['⚡', 'Quick Pick', 'Nobody writes: find the real meaning among three bluffs by the house. Also for one Player.'] };
  const LEN = { all: [2, 3, 4, 6, 8], one: [1, 2, 3, 4], pick: [5, 10, 15, 20] }, LEN0 = { all: 4, one: 2, pick: 10 }, SECS = [[30, '30 sec'], [60, '60 sec (default)'], [90, '90 sec'], [120, '2 min'], [0, 'No clock']];
  const kx = store.get('cd.kx.settings', {}), six = a => Array.isArray(a) && a.length === 6; // the first time, the names and avatars come from KeyStax
  const cs = Object.assign({ mode: 'all', np: 3, names: six(kx.names) ? kx.names.slice() : Array(6).fill(''), avs: six(kx.avs) ? kx.avs.slice() : Array(6).fill(''), ln: { ...LEN0 }, secs: 60, vote: 'hands', lv: 3, ts: 'cream', bs: 'b' }, store.get('cd.bk.settings', {}));
  if (!MODES[cs.mode]) cs.mode = 'all'; if (!(cs.np >= 1 && cs.np <= 6)) cs.np = 3; if (!six(cs.names)) cs.names = Array(6).fill(''); if (!six(cs.avs)) cs.avs = Array(6).fill(''); if (!(cs.lv >= 1 && cs.lv <= 10)) cs.lv = 3; if (!SECS.some(s => s[0] === cs.secs)) cs.secs = 60; if (cs.vote !== 'secret') cs.vote = 'hands';
  cs.ln = Object.assign({ ...LEN0 }, cs.ln); for (const m in LEN) if (!LEN[m].includes(cs.ln[m])) cs.ln[m] = LEN0[m];
  const saveCs = () => store.set('cd.bk.settings', cs), st = Object.assign({ games: 0, found: 0, fooled: 0, best: 0, bestBy: '' }, store.get('cd.bk.stats', {}));
  let PICS = store.get('cd.bk.pics', null); if (!six(PICS)) PICS = Array(6).fill(''); let SEEN = store.get('cd.bk.seen', []); if (!Array.isArray(SEEN)) SEEN = [];
  const DEFAV = ['me', '😎', '🥳', '🦄', '🤠', '🌟'], picOf = i => PICS[i] || (store.get('cd.kx.pics', null) || [])[i] || '';
  const avOf = i => cs.avs[i] === 'custom' && !picOf(i) ? DEFAV[i] : cs.avs[i] || DEFAV[i];
  const avHtml = (a, i, plain) => a === 'me' ? UI.meWin().av || '🙂' : a === 'custom' ? picOf(i) && !plain ? `<img class="av-img" src="${picOf(i)}" alt="">` : DOT[i] : UI.avC(a || DEFAV[i] || '🙂');
  const nameOf = i => (cs.names[i] || '').trim() || (i === 0 && (UI.settings().name || '').trim()) || `Player ${i + 1}`;
  const num = (m = cs.mode) => m === 'pick' ? cs.np : Math.max(2, cs.np), lvName = l => ({ 1: '1 · Apprentice', 10: '10 · Master' })[l] || String(l);
  const lnName = (m, v) => m === 'one' ? `${plural(v, 'bluff')} by each Player` : plural(v, 'word'), lastLine = () => `${plural(num(), 'Player')} · ${MODES[cs.mode][1]} · ${cs.mode === 'one' ? plural(cs.ln.one * num(), 'word') : plural(cs.ln[cs.mode], 'word')} · Challenge Level ${cs.lv}`;

  // ---------- the game ----------
  // S = { g (the rules' game), ph, k (who is next to write), v (next to vote in secret), who, txt, msg, ms (clock), steps, n (shown in the reveal), vote, secs, avs, t (time played), at, back, done }
  // ph: word · cover · write · read · count · enter · vcover · vote · reveal · end
  let S = null, paused = false, hush = false, cn = 0, ideaN = null;
  (function load() { const s = store.get('cd.bk.save', null); if (!s || s.done || !s.g || !MODES[s.g.mode] || !Array.isArray(s.g.rs) || !s.g.rs[s.g.i] || !Array.isArray(s.g.players)) return; S = s; park(); })();
  function park() { paused = false; if (!S) return; if (S.ph === 'write') { S.ph = 'cover'; S.back = true; } else if (S.ph === 'vote' && S.g.players.length > 1) S.ph = 'vcover'; else if (S.ph === 'count') S.ph = 'read'; } // a secret never comes back by itself: always behind a cover
  const g = () => S.g, R = () => BK.R(S.g), P = i => S.g.players[i], np = () => S.g.players.length, nm = i => esc(P(i).name), AV = (i, plain) => `<span class="av" aria-hidden="true">${avHtml((S.avs || [])[i] || avOf(i), i, plain)}</span>`;
  const unfinished = () => !!(S && !S.done), save = () => store.set('cd.bk.save', unfinished() ? S : null), touch = () => { S.at = Date.now(); save(); };
  const playOn = () => !SEC.hidden && !$('#bkPlay').hidden, modalOpen = () => { const m = $('#modal'); return m && !m.hidden; }, live = () => unfinished() && playOn() && !paused && !modalOpen() && !document.hidden;
  const unfText = () => `Unfinished game · ${MODES[g().mode][1]} · ${plural(np(), 'Player')} · Word ${g().i + 1} of ${g().n}`;
  const box = () => $('#bkM textarea');

  const speak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  function say(list) { if (!speak) return; speechSynthesis.cancel(); for (const t of list) { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = .92; speechSynthesis.speak(u); } }
  const quiet = () => { if (speak) speechSynthesis.cancel(); };

  function start() {
    const n = num(); let f = store.get('cd.bk.first', -1); f = f < 0 || f >= n ? Math.floor(Math.random() * n) : (f + 1) % n; store.set('cd.bk.first', f);
    S = { g: BK.newGame({ mode: cs.mode, names: Array.from({ length: n }, (_, i) => nameOf(i)), n: cs.ln[cs.mode], first: f, seen: SEEN, lv: cs.lv }), ph: 'word', k: 0, secs: cs.secs, vote: cs.vote, avs: Array.from({ length: n }, (_, i) => avOf(i)), t: 0, done: false };
    round(); UI.lobby(); showPlay();
  }
  function round() { const w = R().word.w; SEEN = [...SEEN.filter(x => x !== w), w].slice(-280); store.set('cd.bk.seen', SEEN); Object.assign(S, { ph: 'word', k: 0, v: 0, who: null, txt: '', msg: '', back: false, steps: null, n: 0 }); paused = false; touch(); }
  function afterWord() { const w = BK.writers(g()); if (S.k < w.length) { S.ph = 'cover'; S.who = w[S.k]; S.txt = ''; S.msg = ''; S.back = false; } else { BK.deal(g()); S.ph = np() === 1 ? 'vote' : S.vote === 'hands' ? 'read' : 'vcover'; S.v = 0; S.who = BK.voters(g())[0]; } touch(); render(); }
  function open() { if (!S.back) { S.ms = S.secs * 1000; S.txt = ''; S.msg = ''; } S.back = false; S.ph = 'write'; ideaN = null; snd('row'); render(); focusBox(); }
  function focusBox() { setTimeout(() => { const t = box(); if (t && !paused) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }, 60); }
  function done(auto) {
    const t = box(); if (t) S.txt = t.value; const r = BK.write(g(), S.who, S.txt), next = () => { S.k++; setFlash(0); if (box()) box().blur(); afterWord(); };
    if (r.ok) { snd('place'); next(); return; } if (auto) { BK.skip(g(), S.who); snd('bounce'); next(); return; }
    if (r.knew) { S.msg = `<div class="bk-note g">🎯 That IS the real meaning: +${BK.PTS.know} points! Don't tell anybody. Now write a bluff, with a fresh clock.</div>`; S.txt = ''; S.ms = S.secs * 1000; snd('win'); } else { S.msg = `<div class="bk-note">${r.err === 'same' ? 'Somebody already wrote exactly that. Change it a little.' : 'Write at least a few letters.'}</div>`; snd('bounce'); }
    save(); render(); focusBox();
  }
  function vote(k) { BK.vote(g(), S.who, k); S.v++; quiet(); snd('key'); const v = BK.voters(g()); if (S.v < v.length) { S.who = v[S.v]; S.ph = 'vcover'; } else reveal(); touch(); render(); }
  function reveal() { S.steps = BK.reveal(g()); S.ph = 'reveal'; S.n = 0; }
  function count(n) { const id = ++cn; S.c = n; render(); snd('tick'); setTimeout(() => { if (id !== cn || !S || S.ph !== 'count') return; if (n > 1) count(n - 1); else { S.ph = 'enter'; snd('row'); touch(); render(); } }, hush ? 5 : 800); }

  // ---------- drawing ----------
  const word = (w, sm) => `<div class="bk-wb${sm ? ' sm' : ''}"><div class="bk-w" style="--k:${w.length}" aria-label="${w}">${[...w].map(c => `<i style="${UI.tileSt(cs.ts, c)}">${c}</i>`).join('')}</div></div>`;
  const sayBtn = (a, t) => speak ? `<button class="btn coinbtn bk-s" type="button" data-a="${a}"><span class="e">🔊</span> ${t}</button>` : '', B = (a, t, c = '', off) => `<button class="bk-b ${c}" type="button" data-a="${a}"${off ? ' disabled' : ''}>${t}</button>`;
  const optRow = (o, k, tag, extra, cls) => `<${tag} class="bk-op ${cls || ''}"${tag === 'button' ? ` type="button" data-v="${k}"` : ''}${o.by != null ? ` style="--c:${COL[o.by]}"` : ''}><span class="no">${k + 1}</span><span>${esc(o.t)}</span>${extra || ''}</${tag}>`;
  // the cards show only what has been revealed: no point may give the answer away
  const seenScore = i => { let s = P(i).score; const r = R(); if (S.ph === 'end') return s; const all = S.ph === 'reveal' && S.n === S.steps.length; if (!all && r.knew.includes(i)) s -= BK.PTS.know; if (S.ph === 'reveal') for (const x of S.steps.slice(S.n)) { if (x.real && x.who.includes(i)) s -= BK.PTS.real; if (x.by === i) s -= x.fool.length * BK.PTS.fool; } return s; };
  const HOLD = { noun: 'A small lamp for…', verb: 'To walk without…', adjective: 'Full of…', adverb: 'Without any…' };
  function render() {
    if (!S || !playOn() || S.ph === 'end') return; const G = g(), ph = S.ph, w = R().word, m = $('#bkM'), b = $('#bkBar'), n = np(), nar = innerWidth < 560; m.className = 'bk-m ph-' + ph; b.innerHTML = ''; SEC.classList.toggle('bk-wr', ph === 'write');
    setHead(`${nar ? '' : MODES[G.mode][1] + ' · '}Word ${G.i + 1} of ${G.n}`);
    const pls = $('#bkPls'); pls.className = `bk-pls n${n}`; pls.innerHTML = G.players.map((p, i) => `<div class="bk-pl${/^(cover|write|vcover|vote)$/.test(ph) && S.who === i ? ' on' : ''}" style="--c:${COL[i]}">${AV(i)}<span class="nm">${nm(i)}</span><b>${seenScore(i)}</b></div>`).join('');
    const bl = BK.writers(G)[0];
    if (ph === 'word') { m.classList.add('mid'); m.innerHTML = `<div class="bk-big h">${n > 1 ? '📣 Tell everybody the word' : '⚡ The word'}</div>${word(w.w)}<div class="bk-say">Say it: <b>${w.say}</b></div><div class="bk-mut">It is a real ${w.k}: ${KIND[w.k]}.${G.mode === 'pick' ? '' : G.mode === 'one' ? `<br>${AV(bl)} <b>${nm(bl)}</b> is the Bluffer.` : '<br>Start thinking: what could it mean?'}</div>${sayBtn('sayw', 'Hear it')}`; b.innerHTML = B('go', G.mode === 'pick' ? '▶ Show the meanings' : '▶ Go'); }
    else if (ph === 'cover') m.innerHTML = `<button class="bk-cover" type="button" data-a="open" style="--c:${COL[S.who]}"><span class="ann">${word(w.w, 1)}<span class="bk-say"><b>${w.say}</b> · ${w.k}</span></span>${AV(S.who)}<span class="h">${nm(S.who)}, your bluff</span><span>${S.k && !S.back ? 'Pass the device on. ' : ''}Tap when nobody else is looking.${S.secs ? `<br>${S.back ? `${Math.ceil(S.ms / 1000)} seconds are left` : `Your ${S.secs} seconds start at once`}.` : ''}</span></button>`;
    else if (ph === 'write') {
      m.innerHTML = `${word(w.w, 1)}<div class="bk-row"><span class="bk-say"><b>${w.say}</b> · ${w.k}</span>${S.secs ? '<button class="kc-clock" id="bkClock" type="button"><span class="e">⏸️</span><span id="bkClk"></span></button>' : ''}</div>${S.msg}<textarea maxlength="${BK.MAXLEN}" rows="2" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" aria-label="Your made-up meaning" placeholder="${HOLD[w.k]}"${paused ? ' disabled' : ''}>${esc(S.txt)}</textarea><div class="bk-row tip"><span class="bk-mut">Make it sound true: 3 to 9 words, like a dictionary.</span><button class="btn coinbtn bk-s" type="button" data-a="idea"><span class="e">🎲</span> Bluff for me</button></div>`;
      b.innerHTML = B('done', '✓ Done', 'g'); clock();
    }
    else if (ph === 'vcover') m.innerHTML = `<button class="bk-cover" type="button" data-a="vopen" style="--c:${COL[S.who]}"><span class="ann">${word(w.w, 1)}</span>${AV(S.who)}<span class="h">${nm(S.who)}, your vote</span><span>${S.v ? 'Pass the device on. ' : ''}Tap when nobody else is looking.</span></button>`;
    else if (ph === 'count') { m.classList.add('mid'); m.innerHTML = `<div class="h bk-cd">${S.c}</div><div class="bk-big">Fingers up on “show”!</div>`; }
    else if (ph === 'enter') {
      const o = BK.deal(G); m.innerHTML = `<div class="bk-big h">✌️ Show! Who picked which number?</div><div class="bk-vt">${BK.voters(G).map(v => `<div class="who">${AV(v)}<span>${nm(v)}</span></div><div class="ks" style="--c:${COL[v]}">${o.map((_, k) => `<button type="button" data-e="${v},${k}" aria-pressed="${R().votes[v] === k}" aria-label="${nm(v)}: number ${k + 1}" class="${R().votes[v] === k ? 'sel' : ''}">${k + 1}</button>`).join('')}</div>`).join('')}</div>`;
      b.innerHTML = B('again', '👀 See the meanings', 's') + B('rev', 'Reveal ▸', 'g', !BK.voted(G));
    }
    else if (ph === 'read' || ph === 'vote') { const o = BK.deal(G); m.innerHTML = `${word(w.w, 1)}<div class="bk-row"><span class="bk-mut">${ph === 'vote' ? 'Which one is real? Tap it.' : 'Read them aloud. Which one is real?'}</span>${sayBtn('sayall', 'Read aloud')}</div><div class="bk-ops n${o.length}">${o.map((x, k) => optRow({ t: x.t }, k, ph === 'vote' ? 'button' : 'div')).join('')}</div>`; if (ph === 'read') b.innerHTML = B('cnt', '✌️ 3-2-1: vote with fingers'); }
    else if (ph === 'reveal') {
      const o = BK.deal(G), shown = S.steps.slice(0, S.n), cur = shown[S.n - 1], all = S.n === S.steps.length;
      m.innerHTML = `${word(w.w, 1)}<div class="bk-ops n${o.length}">${o.map((x, k) => { const q = S.steps.find(y => y.k === k), on = shown.includes(q), vs = `<span class="vs">${q.who.map(v => AV(v)).join('')}</span>`, by = !on ? '' : `<span class="by">${q.real ? `🔑 The real meaning${q.who.length ? ` · +${BK.PTS.real}` : ' · nobody found it'}` : q.by == null ? '🏠 Made up by the house' : `${AV(q.by)} ${nm(q.by)}${q.fool.length ? ` fooled ${q.fool.length} · +${q.fool.length * BK.PTS.fool}` : ' fooled nobody'}`}</span>`; return optRow(on ? x : { t: x.t }, k, 'div', vs + by, on ? (q.real ? 're' : q.by == null ? 'hs' : 'bl') + (q === cur ? ' now' : '') : ''); }).join('')}</div>${all && R().knew.length ? `<div class="bk-note g">🎯 ${R().knew.map(nm).join(' and ')} knew the word: +${BK.PTS.know}</div>` : ''}`;
      b.innerHTML = B('step', S.n < S.steps.length - 1 ? 'Show the next one ▸' : !all ? '🔑 Show the real meaning' : G.i + 1 < G.n ? 'Next word ▸' : '🏁 Results', all ? 'g' : '');
    }
    paintPause(); fit();
  }
  // long meanings: every choice shrinks alike until nothing has to scroll; a long word that is being written gives its place to the keyboard
  function fit() {
    if (!S || !playOn()) return; size(); const m = $('#bkM'), o = m.querySelector('.bk-ops'); m.style.removeProperty('--z'); if (!o) { let z = 1; while (m.scrollHeight > m.clientHeight + 1 && z > .62) { z -= .04; m.style.setProperty('--z', z); } return; }
    o.classList.remove('tight', 'tiny'); [...o.children].forEach(e => e.style.removeProperty('--f')); let f = parseFloat(getComputedStyle(o.firstElementChild).fontSize); const over = () => m.scrollHeight > m.clientHeight + 1 || o.scrollHeight > o.clientHeight + 1; const less = to => { while (over() && f > to) { f -= .5; [...o.children].forEach(e => e.style.setProperty('--f', f + 'px')); } };
    if (over()) o.classList.add('tight'); less(13.5); if (over()) o.classList.add('tiny'); less(11.5);
  }
  // the phone's own keyboard covers the lower part of the page: while it is up, the game takes only the part that can be seen
  const vv = window.visualViewport;
  function size() { const h = vv ? vv.height : innerHeight, kb = S && S.ph === 'write' && playOn() && innerHeight - h > 90; SEC.classList.toggle('bk-kb', !!kb); SEC.classList.toggle('bk-low', h < 420); SEC.style.setProperty('--bkh', kb ? h + 'px' : ''); if (!kb) SEC.style.removeProperty('--bkh'); if (kb && (scrollY || (vv && vv.offsetTop))) scrollTo(0, 0); }
  if (vv) { vv.addEventListener('resize', () => { if (playOn()) fit(); }); vv.addEventListener('scroll', () => { if (playOn() && S && S.ph === 'write') size(); }); } addEventListener('resize', () => { if (playOn()) fit(); });

  // ---------- the clock: only while somebody writes ----------
  let T0 = performance.now(), lastSec = -1, flash = 0, saveT = 0;
  function setFlash(s) { if (s === flash) return; flash = s; const b = $('#bkBoard'); b.classList.remove('tf-y', 'tf-r', 'tf-a', 'tf-b'); if (s >= 1) { void b.offsetWidth; b.classList.add(s > 10 ? 'tf-y' : 'tf-r', s % 2 ? 'tf-a' : 'tf-b'); } }
  function clock() {
    const c = $('#bkClock'); if (!c) { setFlash(0); return; } const s = Math.ceil(Math.max(0, S.ms) / 1000), hot = !paused && s <= UI.warnSecs(S.secs) && s > 0 ? s : 0; $('#bkClk').textContent = fmt(s); c.classList.toggle('y', hot > 10); c.classList.toggle('r', hot > 0 && hot <= 10);
    if (hot && live() && s !== lastSec) snd(s <= 10 ? 'tock' : 'tick'); lastSec = s; setFlash(hot && live() ? s : 0);
  }
  function setPause(v) { if (!S || S.ph !== 'write' || !S.secs) return; const t = box(); if (t) S.txt = t.value; paused = !!v; if (v) setFlash(0); save(); render(); if (!v) focusBox(); }
  function paintPause() { $('#bkBoard').classList.toggle('paused', paused); $('#bkPz').hidden = !paused; const c = $('#bkClock'); if (c) { c.querySelector('.e').textContent = paused ? '▶️' : '⏸️'; c.title = paused ? 'Resume' : 'Pause'; c.setAttribute('aria-label', c.title + ', clock'); } }
  function tick(dt) { if (!live()) return; S.t += dt; if (S.ph !== 'write' || !S.secs) return; const s0 = Math.ceil(S.ms / 1000); S.ms -= dt; if (S.ms <= 0) { S.ms = 0; done(true); return; } if (Math.ceil(S.ms / 1000) !== s0) clock(); if (Date.now() - saveT > 4000) { saveT = Date.now(); const t = box(); if (t) S.txt = t.value; save(); } }
  setInterval(() => { const n = performance.now(), d = Math.min(1000, n - T0); T0 = n; if (!hush) tick(d); }, 100);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { quiet(); if (unfinished()) save(); } });

  // ---------- taps and keys ----------
  const A = {
    sayw: () => say([R().word.w.toLowerCase()]), go: () => { quiet(); snd('row'); afterWord(); }, open, done: () => done(),
    idea: () => { const t = box(); if (!t) return; const f = R().word.fake.filter(x => !Object.values(R().bl).includes(x)), k = ideaN = ((ideaN == null ? Math.floor(Math.random() * 3) : ideaN) + 1) % f.length; t.value = S.txt = f[k]; snd('card'); },
    vopen: () => { S.ph = 'vote'; snd('row'); render(); }, sayall: () => say([R().word.w.toLowerCase(), ...BK.deal(g()).map((o, k) => `${k + 1}. ${o.t}.`)]), cnt: () => { quiet(); S.ph = 'count'; count(3); }, again: () => { S.ph = 'read'; render(); }, rev: () => { if (!BK.voted(g())) return; reveal(); snd('card'); touch(); render(); },
    step: () => { if (S.n < S.steps.length) { S.n++; const x = S.steps[S.n - 1]; snd(x.real ? 'win' : 'card'); save(); render(); } else if (BK.next(g())) { round(); snd('row'); render(); } else endGame(); }
  };
  $('#bkPlay').addEventListener('click', e => {
    if (!S) return; const q = s => e.target.closest(s); if (q('#bkClock')) { setPause(!paused); return; } if (q('#bkPz')) { setPause(false); return; } if (paused) return; const a = q('[data-a]'), v = q('.bk-op[data-v]'), en = q('[data-e]');
    if (a && !a.disabled) { const f = A[a.dataset.a]; if (f) f(); return; } if (en) { const [i, k] = en.dataset.e.split(',').map(Number); BK.vote(g(), i, k); snd('key'); save(); render(); return; } if (v && S.ph === 'vote') vote(+v.dataset.v);
  });
  $('#bkPlay').addEventListener('input', e => { if (e.target.tagName !== 'TEXTAREA') return; if (/\n/.test(e.target.value)) { e.target.value = e.target.value.replace(/\n/g, ''); done(); } else S.txt = e.target.value; });
  const inField = e => e.target && e.target.closest && e.target.closest('input, select, textarea');
  document.addEventListener('keydown', e => {
    if (SEC.hidden || modalOpen() || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key;
    if (!$('#bkRes').hidden) { if (k === 'Enter' && !e.repeat && !inField(e)) { e.preventDefault(); if (UI.armEnter) UI.armEnter($('#bkNext')); else $('#bkNext').click(); } else if (UI.scrollList) UI.scrollList(e, $('#bkRMain')); return; }
    if (!playOn() || !S) return; if (paused) { if (/^( |Enter|Escape)$/.test(k)) { e.preventDefault(); if (!e.repeat) setPause(false); } return; }
    if (inField(e)) { if (k === 'Enter' && S.ph === 'write') { e.preventDefault(); if (!e.repeat) done(); } return; }
    if (S.ph === 'vote' && /^[1-7]$/.test(k) && +k <= BK.deal(g()).length) { e.preventDefault(); if (!e.repeat) vote(+k - 1); return; }
    if (k === 'Enter' && !e.repeat) { const b = $('#bkPlay .bk-cover') || $$('#bkBar .bk-b:not([disabled])').pop(); if (b) { e.preventDefault(); b.click(); } }
  });

  // ---------- the end ----------
  function winHtml(plain) {
    const r = S.rank, a = r.order[0]; if (np() === 1) return `<span class="ob-h" role="status"><span class="ob-line"><span class="ob-av">${avHtml((S.avs || [])[0] || avOf(0), 0, plain)}</span><b class="ob-v">FOUND</b><span class="ob-sym">🔑</span><span class="ob-sc">${P(0).found} of ${g().n}</span></span></span>`;
    return r.top.length > 1 ? UI.winLine({ draw: true, score: r.top.map(i => P(i).score).join('–') }) : UI.winLine({ av: avHtml((S.avs || [])[a] || avOf(a), a, plain), who: nm(a), score: np() === 2 ? `${P(a).score}–${P(r.order[1]).score}` : String(P(a).score) });
  }
  const detail = i => { const p = P(i), m = g().mode; return [`🔑 ${p.found} real found`, m !== 'pick' && `🎭 fooled ${p.fooled}`, p.knew && `🎯 knew ${plural(p.knew, 'word')}`].filter(Boolean).join(' · '); };
  const bestLine = () => g().best ? `🎭 <b>Bluff of the game:</b> ${nm(g().best.by)} fooled ${g().best.n} with ${g().best.w}: “${esc(g().best.t)}”` : '';
  function endGame() {
    if (!S || S.done) return; const G = g(); S.done = true; S.ph = 'end'; setFlash(0); quiet(); S.rank = BK.rank(G); S.coins = BK.coins(G); if (S.coins && UI.coins) UI.coins.add(S.coins, `${NM.bluff}: ${MODES[G.mode][1]}`);
    st.games++; G.players.forEach(p => { st.found += p.found; st.fooled += p.fooled; }); const a = P(S.rank.order[0]); if (G.mode !== 'pick' && a.score > st.best) { st.best = a.score; st.bestBy = a.name; } store.set('cd.bk.stats', st); save(); history(); UI.lobby(); snd('win'); showRes();
    if (!night() && !reduceMotion()) { const c = document.createElement('div'); c.className = 'kr-confetti'; c.innerHTML = Array.from({ length: 40 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:${COL[k % 6]};animation-delay:${(Math.random() * .5).toFixed(2)}s"></i>`).join(''); document.body.appendChild(c); setTimeout(() => c.remove(), 2600); }
  }
  function history() {
    if (!UI.history) return; const G = g(), r = S.rank, a = P(r.order[0]), tie = r.top.length > 1 && np() > 1;
    const html = `<div class="overbar kc-hist-over">${winHtml(true)}</div><table class="score-table kc-hist-t"><tr><th>Player</th><th>Points</th><th></th></tr>${r.order.map(i => `<tr><td>${nm(i)}</td><td>${P(i).score}</td><td>${detail(i)}</td></tr>`).join('')}</table>${bestLine() ? `<p class="help-note">${bestLine()}</p>` : ''}<table class="score-table kc-hist-t"><tr><th>Word</th><th>Real meaning</th><th>Found by</th></tr>${G.rs.map(x => `<tr><td><b>${x.word.w}</b></td><td>${esc(x.word.real)}</td><td>${((x.steps || []).find(y => y.real) || { who: [] }).who.map(nm).join(', ') || '–'}</td></tr>`).join('')}</table><p class="help-note">⏱ ${fmt(Math.round(S.t / 1000))}</p>`;
    UI.history.add({ g: 'bluff', win: true, res: tie ? 'tie' : undefined, title: `${NM.bluff} · ${np() === 1 ? `${a.found} of ${G.n} found` : tie ? 'shared win' : `${a.name} won`}`, sub: [plural(np(), 'Player'), MODES[G.mode][1], `Challenge Level ${G.lv}`].join(' · '), score: np() === 1 ? `${a.found}/${G.n}` : np() === 2 ? r.order.map(i => P(i).score).join('–') : String(a.score), coins: S.coins, html, pts: a.score });
  }
  function showRes() {
    const G = g(), r = S.rank; UI.showScreen('bluffkeys'); part('bkRes'); setHead('Results'); $('#bkWin').innerHTML = winHtml(); const pill = (e, t) => `<span class="kc-pill"><span class="e">${e}</span> ${t}</span>`;
    $('#bkSum').innerHTML = pill('📖', plural(G.n, 'word')) + pill('⏱', fmt(Math.round(S.t / 1000))) + pill('🪙', S.coins ? `+${S.coins}` : 'No coins this time') + UI.coinBal();
    $('#bkList').innerHTML = r.order.map((i, q) => { const n = r.top.includes(i) ? 0 : q; return `<div class="kx-rr" style="--c:${COL[i]}"><i>${np() === 1 ? '🔑' : ['🥇', '🥈', '🥉'][n] || `${n + 1}.`}</i><b>${AV(i)} ${nm(i)}</b><strong>${P(i).score}</strong><small>${detail(i)}</small></div>`; }).join('') + (bestLine() ? `<div class="kx-let">${bestLine()}</div>` : '')
      + `<h3 class="bk-h3">📖 The words</h3>` + G.rs.map(x => { const o = x.steps || []; return `<details class="tk-rr bk-rr"><summary><span class="cv" aria-hidden="true"></span><span class="tt"><b>${x.word.w}</b> <small>${x.word.say} · ${x.word.k}</small><em>${esc(x.word.real)}</em></span><span class="s">${(o.find(y => y.real) || { who: [] }).who.map(v => AV(v)).join('') || '–'}</span></summary>${o.filter(y => !y.real).map(y => `<div class="bk-bl" style="--c:${y.by == null ? '#8a949e' : COL[y.by]}"><span>${esc(y.t)}</span><small>${y.by == null ? '🏠 the house' : `${AV(y.by)} ${nm(y.by)}`}${y.who.length ? ` · believed by ${y.who.map(nm).join(', ')}` : ''}</small></div>`).join('')}</details>`; }).join('');
    requestAnimationFrame(() => UI.fitOver($('#bkWin'))); $('#bkRMain').scrollTop = 0;
  }

  // ---------- screens, Setup and the Lobby ----------
  function setHead(t) { $('#bkSub').textContent = t; document.title = `${NM.bluff} · ${NM.suite} ${UI.APP_VER}`; }
  function part(id) { for (const p of ['bkSetup', 'bkPlay', 'bkRes']) $('#' + p).hidden = p !== id; SEC.classList.toggle('bk-on', id === 'bkPlay'); if (id !== 'bkPlay') { setFlash(0); SEC.classList.remove('bk-kb', 'bk-wr'); SEC.style.removeProperty('--bkh'); } }
  function leave() { cn++; quiet(); setFlash(0); if (unfinished() && playOn()) { const t = box(); if (t) S.txt = t.value; park(); save(); } }
  function showSetup() { leave(); UI.showScreen('bluffkeys'); part('bkSetup'); setHead('Setup'); paintSetup(); $('#bkSetup').scrollTop = 0; }
  function showPlay() { if (!S) return; if (S.done) { showRes(); return; } lastSec = -1; UI.showScreen('bluffkeys'); part('bkPlay'); render(); requestAnimationFrame(fit); }
  function goLobby() { leave(); document.title = `${NM.suite} · ${UI.APP_VER}`; UI.goHome(); }
  function newGame() {
    if (!unfinished()) { start(); return; } const back = playOn(); // the writer's text stays while the window asks
    openModal(`<h2>Start a new ${NM.bluff} game?</h2><p>Your unfinished game will end, without a winner.</p><div class="row"><button class="btn" data-a="no">Cancel</button><button class="btn primary" data-a="yes">Start new</button></div>`);
    $('#sheet').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; closeModal(); if (b.dataset.a === 'yes') { S = null; save(); start(); } else if (back) fit(); };
  }
  const opts = (id, l) => { $(id).innerHTML = l.map(([v, n]) => `<option value="${v}">${n}</option>`).join(''); };
  opts('#bkSec', SECS); opts('#bkLv', Array.from({ length: 10 }, (_, i) => [i + 1, lvName(i + 1)])); if (UI.btnOpts) $('#bkBs').innerHTML = UI.btnOpts(); $('#bkTs').innerHTML = UI.tileOpts();
  function paintSetup() {
    const m = cs.mode, n = num(); $('#bkModes').innerHTML = Object.entries(MODES).map(([k, [i, t, d]]) => `<button type="button" data-m="${k}" class="${k === m ? 'on' : ''}" aria-pressed="${k === m}"><i>${i}</i><b>${t}</b><small>${d}</small></button>`).join('');
    $('#bkNp').innerHTML = [1, 2, 3, 4, 5, 6].map(k => `<button type="button" data-v="${k}" class="${n === k ? 'on' : ''}" aria-pressed="${n === k}"${k === 1 && m !== 'pick' ? ' disabled title="One Player: Quick Pick"' : ''}>${k}</button>`).join('');
    const nb = $('#bkNames'); if (!nb.contains(document.activeElement) || document.activeElement.tagName !== 'INPUT' || nb.children.length !== n) nb.innerHTML = Array.from({ length: n }, (_, i) => `<div style="--c:${COL[i]}"><button type="button" data-av="${i}" aria-label="Avatar of Player ${i + 1}" title="Choose an avatar">${avHtml(avOf(i), i)}</button><input type="text" data-n="${i}" maxlength="12" autocomplete="off" spellcheck="false" value="${esc(cs.names[i])}" placeholder="${esc((i === 0 && (UI.settings().name || '').trim()) || `Player ${i + 1}`)}" aria-label="Name of Player ${i + 1}"></div>`).join('');
    opts('#bkLn', LEN[m].map(v => [v, lnName(m, v) + (v === LEN0[m] ? ' (default)' : '')])); $('#bkLn').value = String(cs.ln[m]); $('#bkSecF').hidden = m === 'pick'; $('#bkSec').value = String(cs.secs); $('#bkVoteF').hidden = n === 1; $('#bkVote').value = cs.vote; $('#bkLv').value = String(cs.lv); $('#bkTs').value = cs.ts; $('#bkBs').value = cs.bs;
    const pool = WORDS.filter(x => BK.TIERS(cs.lv).includes(x.lv)).length, mn = BK.minutes({ mode: m, np: n, n: cs.ln[m], secs: cs.secs, vote: cs.vote });
    $('#bkDesc').innerHTML = `${MODES[m][0]} About ${plural(mn, 'minute')} for ${plural(n, 'Player')}. ${cs.lv <= 3 ? 'Short words that are easy to say' : cs.lv <= 7 ? 'Short words and harder ones' : 'Harder words and long, learned ones'}: ${pool} at this level.${n === 1 ? '' : cs.vote === 'hands' ? ' Voting: after 3-2-1 everybody shows a number.' : ' Voting: the device goes around.'}${m === 'all' && n > 4 ? ` Each of you waits while ${n - 1} others write. <b>One Bluffer</b> moves faster with ${n}.` : ''}`;
    const unf = unfinished(); $('#bkSetUnf').hidden = !unf; if (unf) $('#bkSetUnfTxt').textContent = unfText(); $('#bkStart').textContent = unf ? '🆕 New Game' : `▶ Start ${NM.bluff}`; $('#bkStart').classList.toggle('primary', !unf);
    $('#bkStats').innerHTML = st.games ? [[UI.fmtN(st.games), 'Games'], [UI.fmtN(st.found), 'Real meanings found'], [UI.fmtN(st.fooled), 'Times somebody was fooled'], [st.best || '–', `Best score${st.bestBy ? ` (${esc(st.bestBy)})` : ''}`]].map(([v, t]) => `<div class="vt-st"><b>${v}</b><span>${t}</span></div>`).join('') : '<p class="vt-none">No games played yet. Pick your settings and start.</p>';
    looks();
  }
  function looks() { if (UI.setLook) UI.setLook(SEC, cs.bs); UI.setTiles(SEC, cs.ts); }
  const ch = () => { saveCs(); paintSetup(); UI.lobby(); }, on = (id, f) => $(id).addEventListener('click', f), onCh = (id, f) => $(id).addEventListener('change', e => { f(e.target.value); ch(); });
  on('#bkModes', e => { const b = e.target.closest('[data-m]'); if (b) { cs.mode = b.dataset.m; ch(); } }); on('#bkNp', e => { const b = e.target.closest('[data-v]'); if (b && !b.disabled) { cs.np = +b.dataset.v; ch(); } });
  onCh('#bkLn', v => { cs.ln[cs.mode] = +v; }); onCh('#bkSec', v => { cs.secs = +v; }); onCh('#bkVote', v => { cs.vote = v; }); onCh('#bkLv', v => { cs.lv = +v; }); onCh('#bkTs', v => { cs.ts = v; }); onCh('#bkBs', v => { cs.bs = v; });
  $('#bkNames').addEventListener('input', e => { if (e.target.dataset.n) { cs.names[+e.target.dataset.n] = e.target.value; saveCs(); UI.lobby(); } }); $('#bkNames').addEventListener('focusin', e => { if (e.target.select) e.target.select(); });
  on('#bkNames', e => {
    const b = e.target.closest('[data-av]'); if (!b) return; const i = +b.dataset.av, put = v => { cs.avs[i] = i === 0 && v === UI.settings().avatar && v !== 'custom' ? 'me' : v; ch(); if (unfinished() && P(i)) { S.avs[i] = avOf(i); save(); } };
    UI.pickAvatar({ title: `Avatar for ${esc(nameOf(i))}`, cur: avOf(i) === 'me' ? UI.settings().avatar : avOf(i), pic: picOf(i) || (i === 0 && UI.settings().avPic) || '', set: a => put(a === 'custom' && !picOf(i) ? 'me' : a), setPic: url => { const old = PICS[i]; PICS[i] = url; try { localStorage.setItem('cd.bk.pics', JSON.stringify(PICS)); } catch (err) { PICS[i] = old; return false; } put('custom'); return true; } });
  });
  on('#bkStart', newGame); on('#bkSetResume', showPlay); on('#bkResumeBtn', () => { if (unfinished()) showPlay(); }); on('#bkNewBtn', newGame); on('#bkSetupBtn', showSetup); on('#bkCard', e => { if (!e.target.closest('button')) showSetup(); });
  on('#bkMenu', goLobby); on('#bkNewG', newGame); on('#bkSet', showSetup); on('#bkHelp', () => help()); on('#bkNext', start); on('#bkResLobby', goLobby); on('#bkResSetup', showSetup);
  looks();

  function help() {
    const sec = UI.helpSec;
    openModal(`<h2 class="mk-title">How To Play ${NM.bluff} <span class="chip">${UI.APP_VER}</span></h2>
      <p>A <b>rare but real word</b> comes up. What could it mean? Invent a meaning that sounds true, and find the real one among the bluffs. <b>One to six Players</b> share one device.</p>
      <p class="help-note">Tap a heading to open it.</p>
      ${sec('The Basics', `
        <li>Open ${NM.bluff} from its card in the ${NM.suite} Lobby: <b>🆕 New Game</b> starts at once with your last settings, <b>⚙ Setup</b> (or a tap on the card) shows the settings first, and <b>▶ Resume</b> appears while a game is unfinished.</li>
        <li><b>1. The word.</b> Say it aloud, or tap <b>🔊 Hear it</b>. Everybody starts thinking.</li>
        <li><b>2. The bluffs.</b> The device goes around. A cover hides your turn until you tap it. Write a made-up meaning: 3 to 9 words, like a dictionary.</li>
        <li><b>3. The meanings.</b> The real one, your bluffs, and bluffs by the house (five choices or more; four in Quick Pick). Read them aloud, or tap <b>🔊 Read aloud</b>.</li>
        <li><b>4. The vote,</b> and then the reveal, one meaning at a time. The real one comes last.</li>`)}
      ${sec('The three games', `
        <li><b>✍️ Everybody Bluffs:</b> everybody writes, then everybody votes.</li>
        <li><b>🎭 One Bluffer:</b> one Player writes and the others vote. Everybody is the Bluffer equally often.</li>
        <li><b>⚡ Quick Pick:</b> nobody writes. Find the real meaning among three bluffs by the house. Also for one Player.</li>`)}
      ${sec('Points', `
        <li>You find the real meaning: <b>+${BK.PTS.real}</b>.</li>
        <li>Your bluff fools somebody: <b>+${BK.PTS.fool}</b> for each Player.</li>
        <li><b>You know the word?</b> Write the real meaning: <b>+${BK.PTS.know}</b>, in secret, and then write a bluff with a fresh clock. The points show after the reveal.</li>
        <li>A vote for your own bluff earns nothing, but it may mislead the others.</li>
        <li>The same points at the end: the most real meanings found, then the most Players fooled. Still the same: a shared win.</li>`)}
      ${sec('Writing a good bluff', `
        <li>The game tidies every meaning (a capital letter, no period), so the writing gives nobody away.</li>
        <li>No idea? <b>🎲 Bluff for me</b> puts a bluff by the house in your box. Tap again for another one, and change it as you like.</li>
        <li>When your time is up, the game takes what you have written. An empty box becomes a bluff by the house.</li>`)}
      ${sec('Voting', `
        <li><b>✌️ Fingers:</b> everybody thinks of a number. After 3-2-1 all show it at the same time, and you tap who picked what.</li>
        <li><b>🤫 Secret:</b> the device goes around, and everybody votes behind a cover. On a computer the keys <kbd>1</kbd>, <kbd>2</kbd>, <kbd>3</kbd>… vote.</li>`)}
      ${sec('Challenge Level and words', `
        <li><b>Levels 1 to 3:</b> short words that are easy to say. <b>4 to 7:</b> harder ones too. <b>8 to 10:</b> harder words and long, learned ones.</li>
        <li>There are ${WORDS.length} words, each checked in a dictionary. A word comes back only after all the others of its level.</li>`)}
      ${sec('Timer and Pause', `
        <li>The clock runs only while somebody writes: 30 sec to 2 min, or none.</li>
        <li>In the last 15 seconds the page flashes <b>yellow</b> (15 to 11), then <b>red</b> (10 to 1).</li>
        <li><b>⏸ Pause lives in the clock</b>: tap it to stop the time and hide your bluff.</li>
        <li>When you leave a game, it comes back behind a cover, so no bluff is seen by accident.</li>`)}
      ${sec('Coins', `
        <li>🪙1 for every real meaning found and 🪙1 for every bluff that fooled somebody, ${BK.COINS} a game at most.</li>`)}
      <div class="row"><button class="btn primary" type="button" data-a="close">Close</button></div>`, 'help');
    $('#sheet').onclick = e => { if (UI.helpClick && UI.helpClick(e)) return; if (e.target.closest('[data-a="close"]')) closeModal(); };
  }

  window.BluffKeys = {
    setup: showSetup, newGame, help,
    lobby: () => ({ games: st.games, found: st.found, best: st.best, unf: unfinished() ? unfText() : '', last: lastLine(), fresh: !st.games && !S }),
    _t: { get S() { return S; }, set S(v) { S = v; }, cs, st, BK, A, start, render, showPlay, showSetup, endGame, vote, done, tick, setPause, fit, size, hush: v => { hush = v; }, get paused() { return paused; } }
  };
  UI.lobby();
})();
