/* Master Keys — BluffKeys: the rules, no screen code (v27; JM CD-224: AP1 Y). Plan: planning/bluffkeys-plan.md. Words: bluffkeys-data.js.
   Tests: node planning/proto/bluffkeys/app-test.js
   Games: all = Everybody Bluffs, one = One Bluffer, pick = Quick Pick (nobody writes). */
(function (root) {
  const PTS = { real: 2, fool: 1, know: 3 }, MAXLEN = 70;
  // Challenge Level: how hard the words themselves are: 1-3 short and easy to say, 4-7 everyday rare ones too, 8-10 long and learned (the word list marks each word 1, 2 or 3)
  const TIERS = lv => lv <= 3 ? [1] : lv <= 7 ? [1, 2] : [2, 3], COINS = 25;
  const STOP = new Set('a an the of to in on at for from with and or that this what who which one ones very not is are be its it their your own something somebody thing things person between'.split(' '));
  function makeBK(W, rng = Math.random) {
    const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    // every meaning looks alike, so that no spelling or ending gives a writer away
    const tidy = s => { s = String(s).replace(/\s+/g, ' ').trim().replace(/[.!?;,:\s]+$/, ''); if (s.length > 3 && s === s.toUpperCase() && /[A-Z]/.test(s)) s = s.toLowerCase(); return (s.charAt(0).toUpperCase() + s.slice(1)).slice(0, MAXLEN); };
    const stem = w => w.replace(/(ing|ies|ed|es|s|y)$/, ''), core = s => [...new Set(s.toLowerCase().replace(/[^a-z#\s]/g, ' ').split(/\s+/).filter(w => w && !STOP.has(w)).map(stem))];
    // somebody who knows the word: most of the important words of the real meaning
    const knows = (real, s) => { const a = core(real), b = new Set(core(s)), hit = a.filter(x => b.has(x)).length; return a.length < 3 ? hit === a.length : hit >= Math.ceil(a.length * .6); };
    const count = g => g.players.length;
    function newGame({ mode = 'all', names, n = 4, first, seen = [], lv = 5 }) {
      const np = names.length, N = mode === 'one' ? n * np : n, old = seen.slice(), fit = W.filter(x => !x.lv || TIERS(lv).includes(x.lv)), pool = [...shuf(fit.filter(x => !old.includes(x.w))), ...fit.filter(x => old.includes(x.w)).sort((a, b) => old.indexOf(a.w) - old.indexOf(b.w))]; // new words first, then the ones seen longest ago
      return { mode, lv, n: N, i: 0, first: first == null ? Math.floor(rng() * np) : first, players: names.map(name => ({ name, score: 0, found: 0, fooled: 0, knew: 0 })), rs: pool.slice(0, N).map(w => ({ word: w, bl: {}, knew: [], votes: {} })), best: null, over: false };
    }
    const R = g => g.rs[g.i], start = g => (g.first + g.i) % count(g), ring = g => g.players.map((_, k) => (start(g) + k) % count(g));
    const writers = g => g.mode === 'pick' ? [] : g.mode === 'one' ? [start(g)] : ring(g), voters = g => g.mode === 'one' ? ring(g).slice(1) : ring(g);
    function write(g, who, text) { const r = R(g), t = tidy(text); if (t.length < 3) return { err: 'short' }; if (knows(r.word.real, t)) { if (!r.knew.includes(who)) { r.knew.push(who); g.players[who].score += PTS.know; g.players[who].knew++; } return { knew: true }; }
      if (Object.entries(r.bl).some(([k, b]) => +k !== who && b && b.toLowerCase() === t.toLowerCase())) return { err: 'same' }; r.bl[who] = t; return { ok: true }; }
    const skip = (g, who) => { R(g).bl[who] = null; }; // no bluff in time: the house fills the place
    // the choices: the real meaning, the Players' bluffs, and bluffs by the house up to 5 (4 in Quick Pick)
    function deal(g) { const r = R(g); if (r.opt) return r.opt; const o = [{ t: r.word.real, real: true }]; for (const w of writers(g)) if (r.bl[w]) o.push({ t: r.bl[w], by: w }); const want = g.mode === 'pick' ? 4 : 5, h = shuf(r.word.fake.filter(f => !o.some(x => x.t.toLowerCase() === f.toLowerCase()))); while (o.length < want && h.length) o.push({ t: h.pop() }); return r.opt = shuf(o); }
    const vote = (g, who, k) => { R(g).votes[who] = k; }, voted = g => voters(g).every(v => R(g).votes[v] != null);
    // the reveal, in order: bluffs (fewest votes first), the real meaning last
    function reveal(g) { const r = R(g); if (r.steps) return r.steps; const o = deal(g).map((x, k) => ({ ...x, k, who: voters(g).filter(v => r.votes[v] === k) }));
      for (const x of o) { if (x.real) for (const v of x.who) { g.players[v].score += PTS.real; g.players[v].found++; } else if (x.by != null) { x.fool = x.who.filter(v => v !== x.by); const n = x.fool.length; g.players[x.by].score += n * PTS.fool; g.players[x.by].fooled += n; if (n && (!g.best || n > g.best.n)) g.best = { n, by: x.by, t: x.t, w: r.word.w }; } }
      return r.steps = o.sort((a, b) => !!a.real - !!b.real || a.who.length - b.who.length); }
    function next(g) { if (g.i + 1 >= g.n) { g.over = true; return false; } g.i++; return true; }
    function rank(g) { const key = p => [p.score, p.found, p.fooled], order = g.players.map((_, i) => i).sort((a, b) => { const x = key(g.players[a]), y = key(g.players[b]); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; }); const same = (a, b) => key(g.players[a]).join() === key(g.players[b]).join(); return { order, top: order.filter(i => same(i, order[0])) }; }
    // coins for the table: 1 for every real meaning found, 1 for every Player's bluff that fooled somebody
    const coins = g => Math.min(COINS, g.players.reduce((a, p) => a + p.found, 0) + g.rs.reduce((a, r) => a + (r.steps || []).filter(x => x.by != null && x.fool.length).length, 0));
    // minutes: writing about two thirds of the clock, passing 6 s, reading 5 s a choice, voting, reveal 20 s
    function minutes({ mode, np, n, secs = 60, vote = 'hands' }) { const N = mode === 'one' ? n * np : n, wr = mode === 'pick' ? 0 : mode === 'one' ? 1 : np, t = (secs || 60) * .65 + 6, ch = mode === 'pick' ? 4 : Math.max(5, mode === 'all' ? np + 1 : 5); return Math.max(1, Math.round(N * (10 + wr * t + ch * 5 + (np === 1 ? 5 : vote === 'hands' ? 15 : (mode === 'one' ? np - 1 : np) * 12) + 20) / 60)); }
    return { TIERS, COINS, coins, PTS, MAXLEN, tidy, knows, newGame, R, start, writers, voters, write, skip, deal, vote, voted, reveal, next, rank, minutes, shuf };
  }
  if (typeof module !== 'undefined') module.exports = makeBK; else root.makeBK = makeBK;
})(this);
