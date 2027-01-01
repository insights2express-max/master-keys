/* Master Keys — TopiKeys for 2 to 6 Players on one device: the rules, no screen code (v26, JM CD-222: 2.1-2.6; v26a CD-223: Rally is called Last Player Standing on the screen; Buzz: one more chance after a miss; v27 CD-224: C3.3: every Player has a vault of KeyPearls for the hints). Plan: planning/topikeys-mp-plan.md.
   Three games: Lists, Rally, Buzz. X = the lists and the answer checker of topikeys.js ({ deal, dealRally, judge, same, pool }).
   Tests: node planning/proto/topikeys-mp/test.js */
function makeTM(X) { // eslint-disable-line no-unused-vars
  'use strict';
  const PTS = 10, SHARED = 5, RARE = 5, FULL = 10, NC = 5, TOSSES = 2, EXTRA = 1.5;
  // the vault (JM CD-224: C3.3): 30 to start; +2 for an answer from the lists, +3 more for a rare find, +5 for a Full List or for being the last one standing. Words the table let in and bought answers earn nothing
  const VAULT = { start: 30, own: 2, rare: 3, full: 5, last: 5 };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const player = (name, k) => ({ name, i: k, score: 0, toss: 0, ans: 0, own: 0, rare: 0, full: 0, last: 0, right: 0, hints: 0, pl: VAULT.start });
  const earn = (p, n) => { p.pl = (p.pl == null ? VAULT.start : p.pl) + n; }, has = (p, n) => (p.pl == null ? VAULT.start : p.pl) >= n, pay = (p, n) => { if (!has(p, n)) return false; earn(p, -n); return true; };
  // rounds with different letters; topics with different letters and categories
  function rounds(lv, n) { const out = []; for (let q = 0; out.length < n && q < 30; q++) for (const r of X.deal(lv)) if (out.length < n && (q > 20 || !out.some(o => o.l === r.l))) out.push({ l: r.l, cats: r.cats.map(c => ({ id: c.id, taken: c.taken })) }); return out; }
  function topics(lv, n) { const out = []; for (let q = 0; out.length < n && q < 60; q++) for (const r of X.dealRally(lv)) if (out.length < n && !out.some(o => (o.l === r.l && q < 30) || o.id === r.id)) out.push({ l: r.l, id: r.id, taken: r.taken }); return out; }
  // Buzz needs many short questions: single letter + category pairs, never the same letter twice in a row, every category once before one comes back
  function questions(lv, n) { const out = [], pool = []; for (let q = 0; pool.length < n * 2 && q < 40; q++) for (const r of X.deal(lv)) for (const c of r.cats) if (!pool.some(p => p.id === c.id && p.l === r.l)) pool.push({ l: r.l, id: c.id, taken: c.taken });
    shuffle(pool); while (out.length < n && pool.length) { const seen = id => out.filter(o => o.id === id).length, last = out[out.length - 1], c = pool.filter(p => !last || p.l !== last.l).sort((a, b) => seen(a.id) - seen(b.id))[0] || pool[0]; out.push(c); pool.splice(pool.indexOf(c), 1); } return out; }
  /* o = { mode: 'lists' | 'rally' | 'buzz', names, lv, n (rounds, topics or points to win), secs, same: 'half' | 'none', extra: [bool], first } */
  function newGame(o) {
    const np = o.names.length, g = { mode: o.mode, lv: o.lv, n: o.n, secs: o.secs, same: o.same || 'half', extra: o.extra || [], first: o.first || 0, i: 0, over: false, allowed: [], refused: [], players: o.names.map(player) };
    g.rs = o.mode === 'lists' ? rounds(o.lv, o.n) : o.mode === 'rally' ? topics(o.lv, o.n) : questions(o.lv, np * (o.n - 1) + 12);
    if (o.mode === 'lists') g.rs.forEach(r => { r.ans = g.players.map(() => Array(NC).fill(null)); }); if (o.mode === 'rally') g.rs.forEach(r => { r.turns = []; r.out = []; r.left = g.players.map((p, k) => timeOf(g, k)); });
    g.k = 0; g.turn = starter(g); return g;
  }
  const timeOf = (g, k) => g.secs * 1000 * (g.extra[k] ? EXTRA : 1);
  const starter = g => (g.first + g.i) % g.players.length; // the start moves on with every round
  const seat = (g, k) => (starter(g) + k) % g.players.length;
  const kept = (g, id, k) => g.allowed.some(a => a.id === id && a.k === k), no = (g, id, k) => g.refused.some(a => a.id === id && a.k === k);

  // ---------- Lists: everybody answers the same letter and the same five categories, in secret ----------
  // r: ok · ask (not on the list: the table decides later) · taken · used · short · no
  function answer(g, who, c, typed) {
    const r = g.rs[g.i], cat = r.cats[c], mine = r.ans[who].filter((a, j) => a && j !== c).map(a => a.w), j = X.judge(cat.id, r.l, cat.taken, mine, typed);
    if (j.r === 'call') { const k = X.same(j.w); if (no(g, cat.id, k)) return { r: 'out', w: j.w }; r.ans[who][c] = { w: j.w, t: 1, q: !kept(g, cat.id, k), call: true }; return { r: 'ask', w: j.w }; }
    if (j.r === 'ok') r.ans[who][c] = { w: j.w, t: j.t }; return j;
  }
  // the words the table must decide about, each once, with everybody who wrote it
  function doubts(g) { const r = g.rs[g.i], out = []; r.cats.forEach((cat, c) => g.players.forEach((p, i) => { const a = r.ans[i][c]; if (!a || !a.q) return; const k = X.same(a.w), o = out.find(x => x.c === c && x.k === k); if (o) o.who.push(i); else out.push({ c, id: cat.id, k, w: a.w, who: [i] }); })); return out; }
  function rule(g, d, yes) { const r = g.rs[g.i]; (yes ? g.allowed : g.refused).push({ id: d.id, k: d.k, w: d.w }); d.who.forEach(i => { if (yes) r.ans[i][d.c].q = false; else r.ans[i][d.c].x = true; }); d.who.forEach(i => { r.ans[i][d.c].q = false; }); }
  const good = a => a && !a.x;
  function score(g) { // the points of a round: rows[c][player], full[player], sum[player]
    const r = g.rs[g.i], rows = r.cats.map((cat, c) => { const ks = r.ans.map(l => good(l[c]) ? X.same(l[c].w) : null); return ks.map((k, i) => { if (!k) return { p: 0 }; const n = ks.filter(x => x === k).length; return n > 1 ? { p: g.same === 'half' ? SHARED : 0, same: true } : { p: PTS + (r.ans[i][c].t === 2 && !r.ans[i][c].call ? RARE : 0), rare: r.ans[i][c].t === 2 && !r.ans[i][c].call }; }); });
    const full = g.players.map((p, i) => r.ans[i].every(good) ? FULL : 0); return { rows, full, sum: g.players.map((p, i) => rows.reduce((a, x) => a + x[i].p, 0) + full[i]) };
  }
  function closeRound(g) { const r = g.rs[g.i]; if (r.pts) return r.pts; r.pts = score(g); g.players.forEach((p, i) => { p.score += r.pts.sum[i]; p.ans += r.ans[i].filter(good).length; p.own += r.ans[i].filter(a => good(a) && !a.call && !a.hint).length; p.rare += r.pts.rows.filter(x => x[i].rare).length; if (r.pts.full[i]) p.full++; earn(p, VAULT.own * r.ans[i].filter(a => good(a) && !a.call && !a.hint).length + VAULT.rare * r.pts.rows.filter(x => x[i].rare).length + (r.pts.full[i] ? VAULT.full : 0)); }); return r.pts; }

  // ---------- Rally: one letter, one category, around the table; a clock for each Player ----------
  const alive = g => g.players.map((p, i) => i).filter(i => !g.rs[g.i].out.some(x => x.i === i));
  const nextUp = (g, i) => { const a = alive(g), n = g.players.length; for (let k = 1; k <= n; k++) if (a.includes((i + k) % n)) return (i + k) % n; return i; };
  function sayWord(g, typed) { const r = g.rs[g.i], j = X.judge(r.id, r.l, r.taken, r.turns.map(t => t.w), typed); if (j.r === 'call') { const k = X.same(j.w); if (no(g, r.id, k)) return { r: 'out', w: j.w }; return kept(g, r.id, k) ? { r: 'ok', w: j.w, t: 1, call: true } : { r: 'ask', w: j.w }; } return j; }
  function said(g, a) { const r = g.rs[g.i]; r.turns.push({ w: a.w, by: g.turn, t: a.t || 1, call: !!a.call, hint: !!a.hint }); g.players[g.turn].ans++; if (!a.call && !a.hint) { g.players[g.turn].own++; earn(g.players[g.turn], VAULT.own + (a.t === 2 ? VAULT.rare : 0)); } if (a.t === 2 && !a.hint) g.players[g.turn].rare++; g.turn = nextUp(g, g.turn); }
  function drop(g, why) { // out of this topic. Every rival still in gets a point: so you score 1 for each Player you outlast
    const r = g.rs[g.i], i = g.turn, nx = nextUp(g, i); r.out.push({ i, why }); alive(g).forEach(k => { g.players[k].score++; }); g.turn = nx; if (alive(g).length === 1) { r.win = nx; g.players[nx].last++; earn(g.players[nx], VAULT.last); } return r.win != null;
  }
  // ---------- Buzz: first to tap says a word aloud; the table judges ----------
  function buzz(g, i, right) { const r = g.rs[g.i]; r.locked = r.locked || []; if (right) { r.win = i; g.players[i].score++; g.players[i].right++; earn(g.players[i], VAULT.own); if (g.players[i].score >= g.n) g.over = true; } else r.locked.push(i); return r; }
  // after one miss (no word in time, or a wrong one) everybody else gets ONE more chance; a second miss ends the question (JM CD-223: 5.3.1)
  const buzzOn = g => { const l = g.rs[g.i].locked || []; return l.length < 2 && l.length < g.players.length; };

  function next(g) { if (g.mode === 'buzz' ? g.over || g.i >= g.rs.length - 1 : g.i >= g.rs.length - 1) { g.over = true; return false; } g.i++; g.turn = starter(g); return true; }
  // the order at the end. Ties: Lists: rare finds, then answers; Rally: topics won, then answers; then a draw of keys
  function rank(g) {
    if (!g.luck) g.luck = shuffle(g.players.map((p, i) => i)); const K = g.mode === 'lists' ? [['rare', p => p.rare], ['ans', p => p.ans]] : g.mode === 'rally' ? [['last', p => p.last], ['ans', p => p.ans]] : []; K.push(['luck', p => -g.luck.indexOf(p.i)]);
    const o = g.players.slice().sort((a, b) => { if (a.score !== b.score) return b.score - a.score; for (const [, f] of K) if (f(a) !== f(b)) return f(b) - f(a); return 0; }), tied = o.filter(p => p.score === o[0].score);
    return { order: o.map(p => p.i), tied: tied.map(p => p.i), how: tied.length > 1 ? K.find(([, f]) => f(o[0]) !== f(o[1]))[0] : '' };
  }
  /* ---------- hints (JM CD-222, 2 · 2.3.1): the price follows the word's letters and its value ----------
     h = { w (one possible answer), n (letters open), shape } for one topic of one Player */
  const letters = w => String(w).replace(/_(TREE|PLANT|FLOWER|BUSH)S?$/, '').replace(/[^A-Z]/g, '');
  function hintWord(g, id, l, used) { const no = used.map(X.same), ok = lv => X.pool(id, l, lv).filter((w, i, a) => !no.includes(X.same(w)) && letters(w).length > 2 && w.length < 13 && a.findIndex(x => X.same(x) === X.same(w)) === i); let p = ok(Math.min(7, g.lv)); if (!p.length) p = ok(7); if (!p.length) p = ok(10); return p.length ? { w: p[Math.floor(Math.random() * Math.min(6, p.length))], n: 1, shape: false } : null; }
  const price = (kind, h) => { const n = letters(h.w).length; return kind === 'let' ? 2 * h.n : kind === 'shape' ? n : PTS + n - (h.n - 1); }; // 🔤 the next letter: 2, 4, 6 … · 📏 1 a letter · ✅ the answer: its 10 points and 1 for each letter still closed
  // Buzz: the length is for everybody, so everybody who can pays 1
  const payAll = g => { const who = g.players.filter(p => has(p, 1)); who.forEach(p => pay(p, 1)); return who.length; };
  // coins for the table: 1 for every 2 answers from the lists (Buzz: 1 a question won), 25 at most
  const coins = g => Math.min(25, g.mode === 'buzz' ? g.players.reduce((a, p) => a + p.right, 0) : Math.floor(g.players.reduce((a, p) => a + p.own, 0) / 2));
  // about how long it takes, in minutes: the clocks, plus passing the device and reading the answers
  function minutes(o) { const np = o.names.length, ex = (o.extra || []).slice(0, np).filter(Boolean).length * (EXTRA - 1), s = o.secs; const sec = o.mode === 'lists' ? o.n * ((np + ex) * (s * .9 + 10) + 25 + 8 * np) : o.mode === 'rally' ? o.n * ((np + ex) * s * .75 + 20) : (np * (o.n - 1) * .75 + 1) * 22; return Math.max(1, Math.round(sec / 60)); }
  return { VAULT, has, pay, payAll, PTS, SHARED, RARE, FULL, NC, TOSSES, EXTRA, newGame, timeOf, starter, seat, answer, doubts, rule, score, closeRound, alive, nextUp, letters, hintWord, price, coins, sayWord, said, drop, buzz, buzzOn, next, rank, minutes, good, topics, questions };
}
if (typeof module !== 'undefined') module.exports = makeTM;
