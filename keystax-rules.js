/* Master Keys — KeyStax rules (v25, Game Plan J1; JM CD-220; v25a CD-221: Free Keys, 12 x 13 on phones, rounds; v26 CD-222: floors 2 to 10 or no limit, bonus squares by the turn or the round, their number, the word finder; v26a CD-223: the bonus squares keep their distance from the words, 3x squares, KeyGems; v27 CD-224: how many 3x squares, by the grid and by how full it is, each in a straight open line with a played letter). No screen code here, so Node can test it: planning/proto/keystax/test.js.
   Board: R rows x C columns; a square is a list of tiles from the ground up: [{ ch, wild, id }]. Our own scoring, letters and grids. */
(function (root) {
  'use strict';
  const FLOOR = 2, P5 = 5;
  // JM CD-222, edit 1.3.1: 2 to 10 floors, or no limit (0, the default). Games saved before v26 keep their five
  const FLOORS = [0, 2, 3, 4, 5, 6, 7, 8, 9, 10], capOf = g => g.maxH === undefined ? 5 : g.maxH || 999;
  const FULL = { 4: 8, 5: 12, 6: 16, 7: 20, 8: 24 }; // the whole hand in one turn, by the size of the hand
  // value (the same as CrossKeys) and share of each letter: how many in a bag of 72. No Q: on these grids it would nearly always be stuck
  const L = { A: [1, 6], B: [3, 2], C: [3, 2], D: [2, 3], E: [1, 8], F: [4, 1], G: [2, 2], H: [4, 2], I: [1, 5], J: [8, 1], K: [5, 1], L: [1, 4], M: [3, 2], N: [1, 4], O: [1, 5], P: [3, 2], Q: [10, 0], R: [1, 4], S: [1, 4], T: [1, 4], U: [1, 3], V: [4, 1], W: [4, 1], X: [8, 1], Y: [4, 1], Z: [10, 1], '*': [0, 2] };
  const VAL = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, v[0]]));
  // rows, columns (JM CD-220, edit 1.1.1.4): square on computers and tablets, upright on phones
  const GRIDS = { sq: { S: [8, 8], M: [9, 9], L: [10, 10], X: [11, 11], Z: [13, 13] }, ph: { S: [7, 6], M: [9, 7], L: [11, 8], X: [13, 12], Z: [13, 13] } };
  const gridFor = (size, phone) => GRIDS[phone ? 'ph' : 'sq'][size]; // the same on every phone (JM CD-222: 1.4.1): X-Large is 12 x 13, Max is 13 x 13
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
  // how many tiles a grid takes, a square, by the number of floors (measured with planning/proto/keystax/room.js): beyond it 1 turn in 3 or more has no play left
  const roomFor = (R, C, floors) => Math.floor(R * C * (CAPS[floors] || CAPS[0])); const CAPS = { 0: 4, 2: 1, 3: 1.4, 4: 1.9, 5: 2.3, 6: 2.6, 7: 2.8, 8: 3.1, 9: 3.3, 10: 3.5 }, FULLISH = floors => (CAPS[floors] || CAPS[0]) * .87;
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
  // the bonus squares: the color class, what it does, and how far from the played tiles the moving ones land (JM CD-223: 2.1.4 and 2.1.5)
  const SQ = { p5: { plus: P5, mul: 1, txt: '+5', z: [1, 2] }, x2: { plus: 0, mul: 2, txt: '2×', z: [2, 4] }, x3: { plus: 0, mul: 3, txt: '3×', z: [3, 4] } };
  // JM CD-224: C2.1.1: how many 3x squares: by the size of the grid, and fewer as it fills: over 75% empty = all of them, 50 to 75% = 1 fewer, 25 to 49% = 2 fewer, under 25% = none
  const TRI = { S: 0, M: 1, L: 2, X: 3, Z: 4 }, sizeOf = g => g.size || ['sq', 'ph'].map(f => Object.keys(GRIDS[f]).find(k => GRIDS[f][k][0] === g.R && GRIDS[f][k][1] === g.C)).find(Boolean) || (g.R * g.C > 150 ? 'Z' : g.R * g.C > 110 ? 'X' : 'L');
  const empty = g => g.b.filter(s => !s.length).length / g.b.length, triples = g => { const e = empty(g), n = TRI[sizeOf(g)]; return e > .75 ? n : e >= .5 ? Math.max(0, n - 1) : e >= .25 ? Math.max(0, n - 2) : 0; };
  const corners = (R, C) => [0, R * C - 1, C - 1, R * C - C]; // the 3x squares of a Fixed grid: the first ones of these four; the other corners are 2x
  const midOf = (R, C) => Math.floor((R - 1) / 2) * C + Math.floor((C - 1) / 2);
  // the fixed bonus squares, the same on all four sides: x2 = the word counts double, x3 = three times (corners: see paintTri), p5 = +5 points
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
  // JM CD-222, edits 1.1.1 to 1.1.3: where the bonus squares are and how many
  const BONUS = { turn: 'Turn Floating', round: 'Round Floating', fixed: 'Fixed', both: 'Fixed + Turn Floating', off: 'Off' };
  // autoN = the usual number: about 1 for every 12 squares. qty: 'auto', a number, or a random number: 't6' = 0 to 6, new every turn; 'r12' = 0 to 12, new every round
  const autoN = (R, C) => Math.round(R * C / 12), QTY = ['auto', 't6', 't12', 'r6', 'r12', 2, 4, 6, 8, 10, 12, 16, 20];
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
      if (b[p.i].length >= capOf(g)) return { err: 'tall', cells: [p.i] };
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
      let sum = 0, mul = 1, plus = 0; const parts = [], ms = [];
      for (const i of cs) {
        const t = at(i), nw = m.has(i), h = b[i].length + (nw ? 1 : 0), f = FLOOR * (h - 1);
        const v = t.wild ? 0 : g.mode === 'finisher' ? 0 : g.mode === 'combo' ? (nw ? order.get(i) : 0) : g.val[t.ch];
        sum += v + f; parts.push({ i, ch: t.ch, wild: !!t.wild, v, f, h, nw });
        const k = nw && SQ[bonusAt(g, i)]; if (k) { plus += k.plus; mul *= k.mul; if (k.mul > 1) ms.push(k.mul); }
      }
      const sq = g.mode === 'finisher' ? cs.length * cs.length : 0;
      words.push({ w: cs.map(i => at(i).ch).join(''), pts: (sum + sq + plus) * mul, sum, sq, plus, mul, ms, cells: cs, parts });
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
    const g = { v: 1, R, C, mid: midOf(R, C), b: Array.from({ length: R * C }, () => []), bag, tiles: bag.length, size: o.size, hand: o.hand || 7, mode: MODES[o.mode] ? o.mode : 'classic', bonus: BONUS[o.bonus] ? o.bonus : 'turn', qty: o.qty || 'auto', maxH: o.floors || 0, fb: {}, spots: null, spotR: 0, num: 0, numR: 0, equal: o.equal !== false, first, turn: first, turnNo: 1, round: 1, passes: 0, log: [], over: false, last: false };
    g.val = values(g.mode, bag); g.bmap = g.bonus === 'both' || (g.bonus === 'fixed' && g.qty === 'auto') ? bonusMap(R, C) : {};
    g.players = o.names.map((name, k) => { const seat = (k - first + n) % n, head = Math.round((o.head || 0) * seat); return { name, seat, head, score: head, rack: [], best: null, long: '', turns: 0, plays: 0, laid: 0, toss: 0, ms: (o.clock || 0) * 1000, out: false }; });
    g.players.forEach(p => draw(g, p)); roll(g, o.rng);
    return g;
  }
  const draw = (g, p) => { while (p.rack.length < g.hand && g.bag.length) p.rack.push(g.bag.pop()); };
  /* THE BONUS SQUARES THAT MOVE (JM CD-222, edits 1.1.1 to 1.1.3; CD-223: 2.1.4 and 2.1.5). Each kind keeps its distance from the played tiles: +5 is 1 or 2 squares
     away, 2x is 2 to 4. A 3x square (how many: triples) is 3 or 4 away IN A STRAIGHT, OPEN LINE with a played letter (JM CD-224: 1.3.1), so a word through that letter can reach it. Turn Floating: every turn all of them land somewhere new. Round Floating: they stay for the
     round, and after each turn only the ones that lost their distance (or were covered) move. Fixed with a number: that many of the fixed places, drawn once.
     A square that one straight line of tiles can reach comes first. When no square at the right distance is left, a 2x or 3x lands nearer
     (a 3x farther away, if need be); a +5 or 2x never lands too far away: then there are fewer of them. */
  function distances(g) { // squares to the nearest played tile, across and down added up; an empty grid counts from the middle
    const { R, C, b } = g, N = R * C, d = new Array(N).fill(99); let q = []; b.forEach((s, i) => { if (s.length) q.push(i); }); if (!q.length) q = [g.mid]; q.forEach(i => { d[i] = 0; });
    for (let k = 0; k < q.length; k++) { const i = q[k], c = i % C; for (const j of [i >= C ? i - C : -1, i + C < N ? i + C : -1, c ? i - 1 : -1, c < C - 1 ? i + 1 : -1]) if (j >= 0 && d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); } }
    return d;
  }
  /* is this square in line with a played letter, with nothing in the way? k = how many tiles the line needs (99 = no line), cost = 0 when a new word through that one letter
     can run straight to the square: no tile beside the way, none behind the square, and the letter doesn't already belong to a word in that direction.
     Measured with the word finder: such a square 3 or 4 away can be reached in 5 to 8 turns out of 10; any other square at that distance in about 3. */
  function inLine(g, i) {
    const { R, C, b } = g, r = Math.floor(i / C), c = i % C, any = b.some(s => s.length), T = (y, x) => y >= 0 && x >= 0 && y < R && x < C && (any ? b[y * C + x].length > 0 : y * C + x === g.mid); let best = { k: 99, cost: 9 };
    if (T(r, c)) return best;
    for (const [a, e] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      let k = 1; while (k < 9 && !T(r + a * k, c + e * k) && r + a * k >= 0 && c + e * k >= 0 && r + a * k < R && c + e * k < C) k++; if (!T(r + a * k, c + e * k)) continue;
      let cost = T(r - a, c - e) ? 1 : 0; for (let j = 0; j < k; j++) if (T(r + a * j + e, c + e * j + a) || T(r + a * j - e, c + e * j - a)) { cost++; break; } if (T(r + a * (k + 1), c + e * (k + 1))) cost += .5;
      const far = k < 3 ? 3 - k : k > 4 ? k - 4 : 0, v = { k, cost: cost + far * .6 }; if (v.cost < best.cost || (v.cost === best.cost && v.k < best.k)) best = v;
    }
    return best;
  }
  function lineTo(g, i, d) { // how many tiles a straight line needs that covers this square and joins the played tiles (99 = no such line)
    const { R, C, b } = g, any = b.some(s => s.length), r = Math.floor(i / C), c = i % C; let best = 99;
    for (const [a, e] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (let k = 0; k < 9; k++) { const y = r + a * k, x = c + e * k; if (y < 0 || x < 0 || y >= R || x >= C) break; const j = y * C + x; if (any ? d[j] === 1 : j === g.mid) { best = Math.min(best, k + 1); break; } if (any && b[j].length) break; }
    return best;
  }
  function spots(g, num, keep, rng) {
    const { C, b } = g, N = b.length, any = b.some(s => s.length), d = distances(g), off = (i, k) => { if (k === 'x3') return inLine(g, i).cost; const [lo, hi] = SQ[k].z; return d[i] < lo ? lo - d[i] : d[i] > hi ? d[i] - hi : 0; };
    const out = [], used = new Set(), free = i => !b[i].length && !g.bmap[i] && !used.has(i) && (any || i !== g.mid), near = (i, j) => Math.abs(Math.floor(i / C) - Math.floor(j / C)) + Math.abs(i % C - j % C) < 2;
    const n2 = Math.round(num / 3), want = { x3: triples(g), x2: n2, p5: num - n2 }, all = shuffle(Array.from({ length: N }, (_, i) => i), rng), ln = new Map(all.filter(free).map(i => [i, lineTo(g, i, d)]));
    const take = (i, k) => { out.push([i, k]); used.add(i); want[k]--; };
    let open = all.filter(i => free(i) && d[i] === 1).length; // two places beside the words always stay open for the gem square, even if that means a square fewer
    if (keep) keep.forEach(([i, k]) => { if (want[k] > 0 && free(i) && !off(i, k) && (d[i] > 1 || open > 2)) { take(i, k); if (d[i] === 1) open--; } });
    for (const k of ['x3', 'x2', 'p5']) {
      // at most about half of the +5 squares stand right beside a tile, and some places there stay open for the gem square
      let by = k === 'p5' ? Math.min(Math.ceil((num - n2) / 2) - out.filter(x => x[1] === 'p5' && d[x[0]] === 1).length, all.filter(i => free(i) && d[i] === 1).length - 3) : 99;
      while (want[k] > 0) { let pick = -1, low = 1e9; for (const i of all) { if (!free(i) || (d[i] === 1 && open < 3) || (k !== 'x3' && d[i] > SQ[k].z[1])) continue; const s = off(i, k) * 100 + (ln.get(i) > g.hand ? 20 : ln.get(i) > SQ[k].z[1] + 1 ? 5 : 0) + (d[i] === 1 && by < 1 ? 60 : 0) + (out.some(x => near(x[0], i)) ? 4 : 0); if (s < low) { low = s; pick = i; } } if (pick < 0 || (k === 'x3' && off(pick, k) > 3)) break; if (d[pick] === 1) { by--; open--; } take(pick, k); }
    }
    return out;
  }
  function roll(g, rng = Math.random) {
    if (g.bonus === 'floating') g.bonus = 'turn'; if (g.qty === undefined) g.qty = 'auto'; // a game saved before v26
    const tri = () => { const n = triples(g), all = TRI[sizeOf(g)]; return corners(g.R, g.C).slice(0, all).map((i, k) => [i, k < n ? 'x3' : 'x2']); };
    if (g.bonus === 'off') { g.fb = {}; return; } if (g.bonus === 'both') corners(g.R, g.C).forEach(i => { g.bmap[i] = 'x2'; }); if (g.bonus === 'fixed' && g.qty === 'auto') { tri().forEach(([i, k]) => { g.bmap[i] = k; }); g.fb = {}; return; }
    const newR = g.spotR !== g.round, q = String(g.qty), rand = /^[tr]\d/.test(q), auto = g.bonus === 'both' ? 2 : autoN(g.R, g.C);
    if (!rand) g.num = q === 'auto' ? auto : +q; else if (q[0] === 't' || g.numR !== g.round) g.num = Math.floor(rng() * (+q.slice(1) + 1)); g.numR = g.round;
    if (g.bonus === 'fixed') { if (!g.spots) { const m = bonusMap(g.R, g.C), own = tri().map(x => x[0]); g.spots = shuffle(Object.keys(m).map(i => [+i, m[i]]), rng).filter(x => !own.includes(x[0])); } }
    else g.spots = spots(g, g.num, g.bonus === 'round' && !newR ? g.spots : null, rng);
    g.spotR = g.round; g.fb = {}; (g.bonus === 'fixed' ? [...g.spots.filter(x => x[1] !== 'x3').slice(0, g.num), ...tri()] : g.spots).forEach(([i, k]) => { g.fb[i] = { b: k }; });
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
  const GRIDX = { S: .8, M: 1, L: 1.2, X: 1.4, Z: 1.6 };
  const coins = (g, size) => g.players.every(p => p.plays >= 3) ? Math.max(3, Math.min(60, Math.round(10 * g.players.reduce((a, p) => a + p.laid, 0) / 72 * (GRIDX[size] || 1)))) : 0;
  /* ---------- KEYGEMS (JM CD-223: 3.2.1 to 3.2.4): what the hints cost in this game. Every Player has a vault, for this game only ----------
     Most gems come from playing well; the gem square adds some luck, and a good word multiplies it. */
  const GEM = { start: 100, per: 3, long: { 5: 3, 6: 6, 7: 10 }, longMax: 15, full: 15, min: 2, max: 6, from: 10, to: 20, warn: 5, fade: 2 }; // from, to = seconds that a gem square stays
  // what a play earns: r = the judged play; gem = { i, v } when a new tile covers the gem square. [[reason, gems]...] and the sum
  function earn(r, gem) {
    const l = [], put = (k, n, x) => { if (n > 0) l.push({ k, n, x }); }, top1 = Math.max(...r.words.map(w => w.cells.length)), nw = new Map(); r.words.forEach(w => w.parts.forEach(p => { if (p.nw) nw.set(p.i, p.h - 1); }));
    put('pts', Math.floor(r.pts / GEM.per)); put('long', top1 > 7 ? GEM.longMax : GEM.long[top1] || 0, top1); put('stack', [...nw.values()].reduce((a, b) => a + b, 0)); if (r.full) put('full', GEM.full);
    if (gem && nw.has(gem.i)) { const n = Math.max(...r.words.filter(w => w.cells.includes(gem.i)).map(w => w.cells.length)), x = n > 5 ? 3 : n > 3 ? 2 : 1; put('gem', gem.v * x, x); }
    return { list: l, sum: l.reduce((a, x) => a + x.n, 0) };
  }
  // where the next gem square lands: an empty square right beside a played tile, where this Player has a play if the finder knows one (reach = a Set); not twice in the same place
  function gemSpot(g, was, reach, rng = Math.random) {
    const d = distances(g), any = g.b.some(s => s.length), ok = []; for (let i = 0; i < g.b.length; i++) if (!g.b[i].length && i !== was && (any || i !== g.mid)) { const k = (d[i] === 1 ? 0 : 50 * d[i]) + (bonusAt(g, i) ? 10 : 0) + (reach && reach.size && !reach.has(i) ? 5 : 0); ok.push([k, i]); }
    if (!ok.length) return -1; const lo = Math.min(...ok.map(x => x[0])), l = ok.filter(x => x[0] === lo); return l[Math.floor(rng() * l.length)][1];
  }
  const gemNew = (g, was, reach, rng = Math.random) => { const i = gemSpot(g, was, reach, rng); return i < 0 ? null : { i, v: GEM.min + Math.floor(rng() * (GEM.max - GEM.min + 1)), ms: 1000 * (GEM.from + Math.floor(rng() * (GEM.to - GEM.from + 1))) }; };
  // what a hint costs (JM CD-223: 3.2.2): f = { best, spot, bonus }
  const HINTMAX = 100, hintPrice = (k, f) => k === 'one' || k === 'all' ? Math.min(HINTMAX, f.best.pts) : k === 'shape' ? Math.max(1, Math.min(25, Math.floor(f.best.pts / 4))) : Math.min(20, f[k].length);
  /* ---------- the word finder, for the 💡 Hints (JM CD-222, edit 1.4) ----------
     words = the whole list, a string each; index() keeps the letters of every word as bits, so a line of the grid rules out nearly all of them at once.
     lines(g) = how many lines there are to look at; look(ix, g, line, isWord, from, to) = every play on that line: [{ pl, w, pts, main, r }] */
  const bit = c => 1 << (c.charCodeAt(0) - 65), cnt = x => { let n = 0; while (x) { x &= x - 1; n++; } return n; };
  const index = words => { const m = new Int32Array(words.length); words.forEach((w, k) => { let b = 0; for (let j = 0; j < w.length; j++) b |= 1 << (w.charCodeAt(j) - 65); m[k] = b; }); return { words, m }; };
  const lines = g => g.R + g.C;
  function look(ix, g, ln, isWord, from = 0, to = ix.words.length) {
    const { R, C, b } = g, across = ln < R, step = across ? 1 : C, len = across ? C : R, base = across ? ln * C : ln - R, rack = g.players[g.turn].rack, first = b.every(s => !s.length), out = [], cap = capOf(g);
    if (first && base !== (across ? Math.floor(g.mid / C) * C : g.mid % C)) return out;
    const wild = rack.filter(t => t.wild).length, own = rack.filter(t => !t.wild), rm = own.reduce((m, t) => m | bit(t.ch), 0), tops = [], full = [], touch = []; let lm = rm;
    for (let k = 0; k < len; k++) {
      const i = base + k * step, t = top(b, i), side = across ? [ln > 0 && i - C, ln < R - 1 && i + C] : [ln - R > 0 && i - 1, ln - R < C - 1 && i + 1];
      tops.push(t ? t.ch : ''); full.push(b[i].length >= cap); touch.push(!!t || side.some(x => x !== false && b[x].length > 0) || (first && i === g.mid)); if (t) lm |= bit(t.ch);
    }
    if (!touch.some(Boolean)) return out;
    const { words, m } = ix, no = ~lm, have = new Int8Array(26); own.forEach(t => { have[t.ch.charCodeAt(0) - 65]++; }); const need = new Int8Array(26);
    for (let q = from; q < to && q < words.length; q++) {
      const miss = m[q] & no; if (miss && (!wild || cnt(miss) > wild)) continue; const w = words[q], n = w.length; if (n > len) continue;
      for (let s = 0; s + n <= len; s++) {
        if ((s && tops[s - 1]) || (s + n < len && tops[s + n])) continue; let put = 0, joker = wild, ok = true, tch = false; need.fill(0);
        for (let k = 0; k < n; k++) { if (touch[s + k]) tch = true; const c = w[k]; if (tops[s + k] === c) continue; if (full[s + k]) { ok = false; break; } const j = w.charCodeAt(k) - 65; if (++need[j] > have[j] && --joker < 0) { ok = false; break; } if (++put > rack.length) { ok = false; break; } }
        if (!ok || !put || !tch) continue;
        const left = own.slice(), jk = rack.filter(t => t.wild), pl = []; for (let k = 0; k < n; k++) { if (tops[s + k] === w[k]) continue; const j = left.findIndex(t => t.ch === w[k]), t = j >= 0 ? left.splice(j, 1)[0] : { ...jk.pop(), ch: w[k] }; pl.push({ i: base + (s + k) * step, t }); }
        const r = judge(g, pl, isWord); if (!r.err) out.push({ pl, w, pts: r.pts, step, at: base + s * step, r });
      }
    }
    return out;
  }
  // the one letter on the grid that a play hangs on: a letter the word keeps, else the letter it builds on, else its neighbor; on an empty grid the middle square
  function hook(g, m) {
    const mine = new Set(m.pl.map(p => p.i)), main = m.r.words.find(x => x.w === m.w && x.cells[0] === m.at) || m.r.words[0], kept = main.cells.filter(i => !mine.has(i)); if (kept.length) return kept[Math.floor(kept.length / 2)];
    const on = m.pl.find(p => g.b[p.i].length); if (on) return on.i; const by = m.r.words.flatMap(x => x.cells).find(i => !mine.has(i)); return by === undefined ? g.mid : by;
  }
  const KX = { TRI, triples, empty, inLine, SQ, GEM, earn, gemNew, gemSpot, hintPrice, HINTMAX, distances, lineTo, FULLISH, FLOORS, capOf, BONUS, QTY, autoN, index, lines, look, hook, FLOOR, P5, FULL, L, VAL, GRIDS, gridFor, FREE, freeFor, seatOf, LENS, MODES, tilesFor, roomFor, makeBag, bonusMap, midOf, top, tileVal, showsVal, leftCost, bonusAt, judge, newGame, play, pass, swap, finish, rank, coins, shuffle, roll };
  if (typeof module !== 'undefined' && module.exports) module.exports = KX; else root.KX = KX;
})(typeof self !== 'undefined' ? self : this);
