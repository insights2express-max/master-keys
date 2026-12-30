/* Master Keys — KeyStax rules (v25, Game Plan J1; JM CD-220; v25a CD-221: Free Keys, 12 x 13 on phones, rounds). No screen code here, so Node can test it: planning/proto/keystax/test.js.
   Board: R rows x C columns; a square is a list of tiles from the ground up: [{ ch, wild, id }]. Our own scoring, letters and grids. */
(function (root) {
  'use strict';
  const MAX_H = 5, FLOOR = 2, P5 = 5;
  const FULL = { 4: 8, 5: 12, 6: 16, 7: 20, 8: 24 }; // the whole hand in one turn, by the size of the hand
  // value (the same as CrossKeys) and share of each letter: how many in a bag of 72. No Q: on these grids it would nearly always be stuck
  const L = { A: [1, 6], B: [3, 2], C: [3, 2], D: [2, 3], E: [1, 8], F: [4, 1], G: [2, 2], H: [4, 2], I: [1, 5], J: [8, 1], K: [5, 1], L: [1, 4], M: [3, 2], N: [1, 4], O: [1, 5], P: [3, 2], Q: [10, 0], R: [1, 4], S: [1, 4], T: [1, 4], U: [1, 3], V: [4, 1], W: [4, 1], X: [8, 1], Y: [4, 1], Z: [10, 1], '*': [0, 2] };
  const VAL = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, v[0]]));
  // rows, columns (JM CD-220, edit 1.1.1.4): square on computers and tablets, upright on phones
  const GRIDS = { sq: { S: [8, 8], M: [9, 9], L: [10, 10], X: [11, 11] }, ph: { S: [7, 6], M: [9, 7], L: [11, 8], X: [13, 12] } };
  const NARROW = 380, gridFor = (size, phone, w) => { const g = GRIDS[phone ? 'ph' : 'sq'][size]; return phone && size === 'X' && w < NARROW ? [13, 11] : g; }; // JM CD-221: 2.2.1; one column less on a narrow phone, so its squares stay large enough
  const LENS = { t48: 48, t72: 72, t100: 100, t144: 144, p30: 30, p40: 40, p50: 50, p60: 60 }; // tN = tiles in all, pN = tiles per Player
  const MODES = {
    classic: { name: 'Classic', desc: 'Rare letters are worth more.' },
    flat: { name: 'Flat', desc: 'Every letter is worth 1.' },
    finisher: { name: 'Word Finisher', desc: 'Letters are worth nothing. A word scores its length × length (4 letters = 16).' },
    combo: { name: 'Combo Chain', desc: 'Each tile you place in a turn is worth 1 more than the last: 1, 2, 3… Letters already there are worth nothing.' },
    bounty: { name: 'Bounty', desc: 'The scarcer a letter is in the bag, the more it is worth: 1 to 6.' }
  };
  const shuffle = (a, rng = Math.random) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const tilesFor = (len, np, custom) => len === 'pc' ? np * custom : len[0] === 'p' ? np * LENS[len] : LENS[len] || 72;
  // how many tiles a grid takes (measured with planning/proto/keystax/room.js): from 2 a square on, more and more turns have no play left; at 2.3 about 1 in 3
  const roomFor = (R, C) => Math.floor(R * C * CAP); const CAP = 2.3; const FULLISH = 2;
  // JM CD-221, edit 1.3: the number of Free Keys (the wild tiles; called Master Keys in v25). No number = as before: 1 in every 36 tiles; never more than a quarter of the bag
  const FREE = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20], freeFor = (want, free) => free == null ? Math.max(1, Math.round(want / 36)) : Math.min(free, Math.floor(want / 4));
  function makeBag(want, rng, free) {
    const all = [], keys = Object.keys(L), fk = freeFor(want, free), exact = keys.map(k => k === '*' ? fk : L[k][1] * (want - fk) / 70), n = exact.map(Math.floor);
    // the leftovers go to the letters with the largest fraction, so every size adds up exactly
    keys.map((k, i) => i).sort((a, b) => (exact[b] - n[b]) - (exact[a] - n[a]) || a - b).slice(0, want - n.reduce((a, b) => a + b, 0)).forEach(i => { n[i]++; });
    keys.forEach((k, i) => { for (let j = 0; j < n[i]; j++) all.push({ ch: k === '*' ? '' : k, wild: k === '*' }); });
    all.forEach((t, i) => { t.id = i; });
    return shuffle(all, rng);
  }
  const midOf = (R, C) => Math.floor((R - 1) / 2) * C + Math.floor((C - 1) / 2);
  // the fixed bonus squares, the same on all four sides: x2 = the word counts double, p5 = +5 points
  function bonusMap(R, C) {
    const m = {}, put = (r, c, k) => [[r, c], [r, C - 1 - c], [R - 1 - r, c], [R - 1 - r, C - 1 - c]].forEach(([a, b]) => { m[a * C + b] = k; });
    const a = Math.floor(R / 4), b = Math.floor(C / 4), mr = Math.floor((R - 1) / 2), mc = Math.floor((C - 1) / 2);
    put(0, mc, 'p5'); put(mr, 0, 'p5');
    if (a > 1 && b > 1) { put(a - 1, b, 'p5'); put(a, b - 1, 'p5'); put(a, b, 'x2'); } else { put(1, 1, 'p5'); if (C > 6) put(2, 2, 'x2'); }
    if (R > 10 && C > 8) put(R > C ? 5 : 3, R > C ? 2 : 3, 'p5');
    put(0, 0, 'x2');
    const M = midOf(R, C); [M - C, M - 1, M + C, M + 1].forEach(i => { m[i] = 'p5'; }); delete m[M];
    return m;
  }
  const top = (b, i) => { const s = b[i]; return s.length ? s[s.length - 1] : null; };
  function values(mode, bag) {
    if (mode === 'classic') return { ...VAL };
    const v = {}, n = {}; bag.forEach(t => { n[t.ch] = (n[t.ch] || 0) + 1; });
    for (const k of Object.keys(L)) { if (k === '*') continue; const s = (n[k] || 0) * 72 / bag.length; v[k] = mode === 'bounty' ? (s < 1.5 ? 6 : s < 2.5 ? 4 : s < 3.5 ? 3 : s < 4.6 ? 2 : 1) : 1; }
    return v;
  }
  const tileVal = (g, t) => t.wild || !t.ch ? 0 : g.val[t.ch];           // what the corner of a tile shows
  const showsVal = g => g.mode === 'classic' || g.mode === 'bounty' || g.mode === 'flat';
  const leftCost = (g, t) => t.wild ? 5 : g.val[t.ch];                   // what a tile left in hand costs at the end
  const bonusAt = (g, i) => g.b[i].length ? '' : g.bmap[i] || (g.fb[i] ? g.fb[i].b : '');

  /* Check and score a play. places = [{ i, t }]. Returns { err, cells? } or { words, pts, full, fullPts }.
     A word: { w, pts, sum, mul, plus, sq, cells: [i], parts: [{ i, ch, wild, v (letter), f (floors), h (height), nw (new) }] }.
     isWord(w) decides; `bad` lists the words it refused. */
  function judge(g, places, isWord) {
    const { b, R, C } = g, N = R * C, m = new Map(places.map(p => [p.i, p.t]));
    if (!places.length) return { err: 'none' };
    const rowOf = i => Math.floor(i / C), colOf = i => i % C;
    const rows = new Set(places.map(p => rowOf(p.i))), cols = new Set(places.map(p => colOf(p.i)));
    if (rows.size > 1 && cols.size > 1) return { err: 'line' };
    const first = b.every(s => !s.length);
    for (const p of places) {
      if (b[p.i].length >= MAX_H) return { err: 'tall', cells: [p.i] };
      const t = top(b, p.i); if (t && t.ch === p.t.ch) return { err: 'same', cells: [p.i] };
    }
    const at = i => m.get(i) || top(b, i), along = rows.size === 1 && cols.size > 1 ? 1 : cols.size === 1 && rows.size > 1 ? C : 0;
    const is = places.map(p => p.i).sort((x, y) => x - y);
    if (along) for (let i = is[0]; i <= is[is.length - 1]; i += along) if (!at(i)) return { err: 'gap', cells: [i] };
    if (first && !m.has(g.mid)) return { err: 'mid', cells: [g.mid] };
    if (first && places.length < 2) return { err: 'short' };
    if (!first && !places.some(({ i }) => b[i].length || (i >= C && b[i - C].length) || (i + C < N && b[i + C].length) || (colOf(i) > 0 && b[i - 1].length) || (colOf(i) < C - 1 && b[i + 1].length))) return { err: 'loose' };
    const run = (i, step, get) => {
      let k = step === 1 ? colOf(i) : rowOf(i), s = i; const end = step === 1 ? C : R;
      while (k > 0 && get(s - step)) { s -= step; k--; }
      const out = []; while (k < end && get(s)) { out.push(s); s += step; k++; }
      return out;
    };
    // a word already on the board must keep at least one letter showing
    for (const step of [1, C]) for (const p of places) {
      if (!b[p.i].length) continue;
      const old = run(p.i, step, i => top(b, i));
      if (old.length > 1 && old.every(i => m.has(i))) return { err: 'cover', cells: old };
    }
    const order = new Map(is.map((i, k) => [i, k + 1])), seen = new Set(), words = [];
    for (const step of along === C ? [C, 1] : [1, C]) for (const p of places) {
      const cs = run(p.i, step, at); if (cs.length < 2) continue;
      const key = step + ':' + cs[0]; if (seen.has(key)) continue; seen.add(key);
      let sum = 0, mul = 1, plus = 0; const parts = [];
      for (const i of cs) {
        const t = at(i), nw = m.has(i), h = b[i].length + (nw ? 1 : 0), f = FLOOR * (h - 1);
        const v = t.wild ? 0 : g.mode === 'finisher' ? 0 : g.mode === 'combo' ? (nw ? order.get(i) : 0) : g.val[t.ch];
        sum += v + f; parts.push({ i, ch: t.ch, wild: !!t.wild, v, f, h, nw });
        if (nw) { const k = bonusAt(g, i); if (k === 'p5') plus += P5; if (k === 'x2') mul *= 2; }
      }
      const sq = g.mode === 'finisher' ? cs.length * cs.length : 0;
      words.push({ w: cs.map(i => at(i).ch).join(''), pts: (sum + sq + plus) * mul, sum, sq, plus, mul, cells: cs, parts });
    }
    if (!words.length) return { err: 'short' };
    const bad = isWord ? words.filter(x => !isWord(x.w)) : [], full = places.length === g.hand, fullPts = full ? FULL[g.hand] || 20 : 0;
    const res = { words, full, fullPts, pts: words.reduce((a, x) => a + x.pts, 0) + fullPts };
    if (bad.length) { res.err = 'word'; res.bad = bad; }
    return res;
  }

  /* o = { names, grid: [rows, cols], tiles, hand, mode, bonus, first, head (points for each later seat), clock (sec, whole game), rng } */
  function newGame(o) {
    const [R, C] = o.grid, bag = makeBag(o.tiles, o.rng, o.free), n = o.names.length, first = o.first || 0;
    const g = { v: 1, R, C, mid: midOf(R, C), b: Array.from({ length: R * C }, () => []), bag, tiles: bag.length, hand: o.hand || 7, mode: MODES[o.mode] ? o.mode : 'classic', bonus: o.bonus || 'fixed', fb: {}, equal: o.equal !== false, first, turn: first, turnNo: 1, round: 1, passes: 0, log: [], over: false, last: false };
    g.val = values(g.mode, bag); g.bmap = g.bonus === 'fixed' || g.bonus === 'both' ? bonusMap(R, C) : {};
    g.players = o.names.map((name, k) => { const seat = (k - first + n) % n, head = Math.round((o.head || 0) * seat); return { name, seat, head, score: head, rack: [], best: null, long: '', turns: 0, plays: 0, laid: 0, toss: 0, ms: (o.clock || 0) * 1000, out: false }; });
    g.players.forEach(p => draw(g, p));
    return g;
  }
  const draw = (g, p) => { while (p.rack.length < g.hand && g.bag.length) p.rack.push(g.bag.pop()); };
  // floating bonuses (CrossKeys' rule for a table): a new +5 and 2× every turn from turn 2, near the letters; each stays until everybody has had a turn at it
  function roll(g, rng = Math.random) {
    if (g.bonus !== 'floating' && g.bonus !== 'both') return;
    for (const k of Object.keys(g.fb)) if (g.turnNo - g.fb[k].n >= g.players.length || g.b[k].length) delete g.fb[k];
    const near = []; for (let i = 0; i < g.b.length; i++) {
      if (g.b[i].length || g.bmap[i] || g.fb[i]) continue; const r = Math.floor(i / g.C), c = i % g.C; let ok = false;
      for (let a = -2; a <= 2 && !ok; a++) for (let d = -2; d <= 2 && !ok; d++) if ((!a || !d) && r + a >= 0 && r + a < g.R && c + d >= 0 && c + d < g.C && g.b[(r + a) * g.C + c + d].length) ok = true;
      if (ok) near.push(i);
    }
    shuffle(near, rng); if (near.length) g.fb[near[0]] = { b: 'p5', n: g.turnNo }; if (near.length > 1) g.fb[near[1]] = { b: 'x2', n: g.turnNo };
  }
  // the next turn. LEVELIZER (JM CD-220, edit 1.4): everybody gets the same number of turns: when one hand is empty, the round is played to its end
  function next(g) {
    const n = g.players.length;
    for (let k = 0; k < n; k++) {
      g.turn = (g.turn + 1) % n; if (g.turn === g.first) { if (g.last) return finish(g); g.round++; }
      if (!g.players[g.turn].out && g.players[g.turn].rack.length) { g.turnNo++; roll(g); return; }
    }
    finish(g);
  }
  const seatOf = g => (g.turn - g.first + g.players.length) % g.players.length + 1; // 1 = the Player who starts every round
  function play(g, places, isWord) {
    const r = judge(g, places, isWord); if (r.err) return r;
    const p = g.players[g.turn];
    places.forEach(x => { g.b[x.i].push({ ch: x.t.ch, wild: x.t.wild, id: x.t.id }); p.rack.splice(p.rack.findIndex(t => t.id === x.t.id), 1); });
    p.score += r.pts; p.turns++; p.plays++; p.laid += places.length; g.passes = 0;
    for (const w of r.words) { if (!p.best || w.pts > p.best.pts) p.best = { w: w.w, pts: w.pts }; if (w.w.length > p.long.length) p.long = w.w; }
    g.log.push({ who: g.turn, kind: 'play', words: r.words, pts: r.pts, full: r.fullPts, cells: places.map(x => x.i) });
    draw(g, p); if (!p.rack.length) { if (!g.equal) { finish(g); return r; } g.last = true; }
    next(g); return r;
  }
  function pass(g, kind = 'pass') {
    g.log.push({ who: g.turn, kind, pts: 0 }); g.players[g.turn].turns++;
    if (kind === 'out') g.players[g.turn].out = true; // the whole-game clock ran out: no more turns
    if (kind === 'swap') g.passes = 0; else g.passes++;
    if (g.passes >= g.players.filter(p => !p.out).length * 2) finish(g); else next(g);
  }
  function swap(g, ids) {
    const p = g.players[g.turn], out = p.rack.filter(t => ids.includes(t.id)); if (!out.length || g.bag.length < out.length) return false;
    p.rack = p.rack.filter(t => !ids.includes(t.id)); draw(g, p);
    out.forEach(t => { if (t.wild) t.ch = ''; g.bag.push(t); }); shuffle(g.bag); pass(g, 'swap'); return true;
  }
  function finish(g, rng = Math.random) {
    if (g.over) return; g.over = true; g.fb = {};
    g.players.forEach(p => { p.left = p.rack.reduce((a, t) => a + leftCost(g, t), 0); p.score -= p.left; });
    const luck = shuffle(g.players.map((p, i) => i), rng); g.players.forEach((p, i) => { p.luck = luck.indexOf(i); });
  }
  /* The order at the end. Ties (JM CD-220: 2.2.2): best word, then longest word, then fewest points left in hand, then the draw of keys (2 Players: a coin).
     how = '' (no tie for first), 'share', 'best', 'long', 'left' or 'luck'; tied = the Players who had the top score */
  function rank(g, share) {
    const K = [['best', p => p.best ? p.best.pts : 0], ['long', p => p.long.length], ['left', p => -p.left], ['luck', p => -p.luck]];
    const o = g.players.map((p, i) => ({ p, i })).sort((a, b) => { if (a.p.score !== b.p.score) return b.p.score - a.p.score; if (!share) for (const [, f] of K) if (f(a.p) !== f(b.p)) return f(b.p) - f(a.p); return a.i - b.i; });
    const tied = o.filter(x => x.p.score === o[0].p.score).map(x => x.i); let how = '';
    if (tied.length > 1) how = share ? 'share' : (K.find(([, f]) => f(o[0].p) !== f(o[1].p)) || ['luck'])[0];
    return { order: o.map(x => x.i), tied, how, winners: how === 'share' ? tied : [o[0].i] };
  }
  // the coins (JM CD-220: 2.3): 10 for a Standard game (72 tiles) on a Medium grid, whoever wins; more for a longer game and a larger grid
  const GRIDX = { S: .8, M: 1, L: 1.2, X: 1.4 };
  const coins = (g, size) => g.players.every(p => p.plays >= 3) ? Math.max(3, Math.min(60, Math.round(10 * g.players.reduce((a, p) => a + p.laid, 0) / 72 * (GRIDX[size] || 1)))) : 0;
  const KX = { FULLISH, MAX_H, FLOOR, P5, FULL, L, VAL, GRIDS, gridFor, FREE, freeFor, seatOf, LENS, MODES, tilesFor, roomFor, makeBag, bonusMap, midOf, top, tileVal, showsVal, leftCost, bonusAt, judge, newGame, play, pass, swap, finish, rank, coins, shuffle, roll };
  if (typeof module !== 'undefined' && module.exports) module.exports = KX; else root.KX = KX;
})(typeof self !== 'undefined' ? self : this);
