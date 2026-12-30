/* Master Keys — CrossLock (v17, Game Plan J2; JM CD-187: the Phase A plan's recommended answers; v17a CD-188; v17b CD-189).
   A stack of clued rows. The gold column that runs down through them is a LOCK: it spells a secret word.
   Rows: tap a row, type its missing letters or the whole word; it is checked when its last box is filled. 3 points (2 after one
      wrong word, then 1). Letters that make no word cost nothing. A solved row LENDS some of its letters to other rows.
   🔒 The lock: type the secret word into the gold column at any time. Right = +2 for every row still open and 🪙1 a row (5 at
      most); 3 tries, then it jams and only the rows open it. The secret word's own clue shows after half the rows (Setup).
   Solo (calm, no Bot; the default) or Duel: both sides work on the same rows; a Bot row = 2 points, and its letters help both.
      The Bot never takes the row the Player has started typing (unless it is the last one) and never breaks into a lock guess.
   Data: words and clues from lexicon.js (ACTIVE clue sets; no codes, no clue that gives the word away, none that also fits
      another Lexicon word of the same length). Real words = lockwords.js (4–8 letters) + keyrings.js 'three'. The block list
      (KR_DATA.block) applies to the rows, the secret words and the words the Player types. Every lock is made on the spot.
   v21 THEMES (JM CD-203, CD-206; planning/crosslock-themes-plan.md): a second kind of clues. Every clue is a true fact
      (crosslock-facts.js: 3 answers a level of ease, two sources each) and the secret word fits a theme, shown in the gold strip.
      Two or three rows come from the lock's own theme when unseen facts are left (never more than half); the others can be about anything. Levels 8-10 add one row whose gold letter is NOT in
      the secret word (the false flag; P.ff = its row, else -1): the lock is then typed into its own boxes in the clue bar,
      because the Player can't know which gold letter is extra, and 🚩 Flag marks that row (+2 / -1, once a lock).
   Storage: settings 'cd.xl.settings', stats 'cd.xl.stats', the unfinished game 'cd.xl.save', recent words 'cd.xl.recent';
      Themes: its own unfinished game 'cd.xl.save.th' and recent facts 'cd.xl.recent.th'. */
'use strict';
(function () {
  const UI = window.CDUI, E = window.Engine;
  if (!UI || !E || !document.getElementById('crosslock')) return;
  const { $, esc, store, openModal, closeModal } = UI;
  const NM = Object.assign({ suite: 'Master Keys', xl: 'CrossLock' }, window.MK_NAMES || {});
  const snd = n => { if (UI.sound) UI.sound.play(n); };
  const $$ = s => [...document.querySelectorAll(s)];
  const SEC = $('#crosslock'), bd = $('#xlBd'), boardEl = $('#xlBoard');
  const night = () => document.documentElement.dataset.screen === 'night';
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- settings and stats ----------
  const DEF = { kind: 'classic', theme: 'rand', play: 'solo', lv: 3, timer: 0, bs: 'b', clue: 'half', lent: 'auto', locks: 'auto', wrong: 'keep', ts: 'cream', sHint: 'free' };
  const xs = Object.assign({}, DEF, store.get('cd.xl.settings', {}));
  const saveXs = () => store.set('cd.xl.settings', xs);
  const blankSt = () => ({ games: 0, matches: 0, won: 0, drawn: 0, best: 0, rows: 0, early: 0, clean: 0, sb: {}, bestT: 0, flags: 0 });
  const st = Object.assign(blankSt(), store.get('cd.xl.stats', {}));
  const saveSt = () => store.set('cd.xl.stats', st);
  const SAVE_KEYS = { classic: 'cd.xl.save', themes: 'cd.xl.save.th' }, RECENT_TH = 'cd.xl.recent.th', RECENT_KEY = 'cd.xl.recent', RECENT_W = 160, RECENT_S = 120, RECENT_F = 1500;
  const TIMERS = [[0, 'Untimed'], [120, '2 min'], [180, '3 min'], [300, '5 min']];
  const timerName = t => (TIMERS.find(x => x[0] === +t) || TIMERS[0])[1];
  // the Challenge Level table (Phase A plan § 4; the play test tunes it): rows = the length of the secret word, word lengths,
  // the hardest word level, the share of Indirect clues, letters given at the start (per row), letters lent per solved row,
  // the Bot takes a row every … to … seconds (v17a: at random inside the range, JM CD-188: 1.3.1), and may open the lock with this many rows left (0 = never early)
  const LV = [null,
    { rows: 6, len: [3, 5], cap: 1, ind: 0, give: 1, lent: 3, bot: [22, 52], bl: 0 }, { rows: 6, len: [3, 5], cap: 1, ind: 0, give: 1, lent: 3, bot: [21, 47], bl: 0 },
    { rows: 6, len: [4, 6], cap: 2, ind: 0, give: 1, lent: 3, bot: [19, 42], bl: 0 }, { rows: 6, len: [4, 6], cap: 2, ind: 0, give: 0.5, lent: 2, bot: [18, 38], bl: 1 },
    { rows: 7, len: [4, 6], cap: 2, ind: 0, give: 0.5, lent: 2, bot: [15, 35], bl: 1 }, { rows: 7, len: [4, 7], cap: 3, ind: 0.3, give: 0, lent: 2, bot: [14, 31], bl: 2 },
    { rows: 7, len: [4, 7], cap: 3, ind: 0.4, give: 0, lent: 2, bot: [11, 26], bl: 2 }, { rows: 8, len: [5, 8], cap: 4, ind: 0.75, give: 0, lent: 2, bot: [8, 23], bl: 3 },
    { rows: 8, len: [5, 8], cap: 4, ind: 0.85, give: 0, lent: 2, bot: [4, 21], bl: 3 }, { rows: 8, len: [5, 8], cap: 5, ind: 0.95, give: 0, lent: 1, bot: [2, 19], bl: 4 }];
  // v21 Themes: what differs by level: letters in the lock, the hardest row fact and lock fact (ease 1-3), answer lengths, the false flag row
  const LVT = [null, ...[[6, 1, 2, 3, 6], [6, 1, 2, 3, 6], [6, 1, 2, 3, 7], [6, 1, 2, 3, 7], [7, 2, 2, 3, 8], [7, 2, 2, 3, 8], [7, 2, 2, 4, 8], [7, 3, 3, 4, 8, 1], [7, 3, 3, 4, 8, 1], [7, 3, 3, 4, 8, 1]]
    .map(([n, e, le, a, b, ff]) => ({ n, e, le, len: [a, b], ff: !!ff }))];
  const BOT_TH = 1.25; // a fact takes longer to read than a clue, so the Bot takes longer too (JM CD-206: 3.2)
  const botR = (lv, th) => LV[lv].bot.map(s => th ? s * BOT_TH : s);
  const FLAG_OK = 2, FLAG_BAD = -1;
  // v17b (JM CD-189: C1–C3, 1.5.1): three rules that get stricter with the Challenge Level: gentle at 1–3, strictest at 10
  const LVW = lv => Math.max(0, Math.min(1, (lv - 3) / 7));                 // 0 at levels 1–3 … 1 at level 10
  const WAIT = lv => Math.round(8 - 7 * LVW(lv));                           // the Bot waits this many seconds (at most) while the Player types a lock guess: 8 … 1
  const SLIP = lv => 0.5 + 0.5 * LVW(lv);                                   // letters that make no word are free when at least this share of the new ones is right: half … all (so never, at 10)
  const KEEP = (lv, right) => Math.round(right * (1 - LVW(lv)));            // so many of the right letters stay in the LOCK word after a wrong guess: all … none
  const KIND = ['Literal clues', 'Literal clues', 'Literal clues', 'Literal clues', 'Literal clues', 'some Indirect clues', 'some Indirect clues', 'mostly Indirect clues', 'mostly Indirect clues', 'Indirect clues'];
  const LV_NAMES = { 1: '1 · Apprentice', 10: '10 · Master' };
  const lvName = l => LV_NAMES[l] || String(l);
  const rival = lv => (UI.OPP && UI.OPP[(lv || 3) - 1]) || { n: 'The Bot', a: '🤖' };
  const botNm = () => rival(M.lv).n, botAv = () => rival(M.lv).a, botFirst = () => botNm().split(' ')[0];
  const HINT_CAP_DUEL = 3, WIN = 10, DRAW = 5, SOLO_BEST = 10, SPEED_PER_MIN = 10, BOT_PTS = 2, LOCK_PTS = 2, LOCK_COINS = 5, TRIES = 3;
  const PRICE = { c2: 1, let: 1, row: 2 };
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const plural = (n, w) => `${UI.fmtN(n)} ${w}${n === 1 ? '' : 's'}`;
  const tries = n => `${n} ${n === 1 ? 'try' : 'tries'}`;
  const locksOf = s => s.locks === 'auto' ? 1 : +s.locks;
  const lastLine = () => `${xs.kind === 'themes' ? `Themes: ${xs.theme === 'rand' ? 'Random' : xs.theme} · ` : ''}${xs.play === 'solo' ? 'Solo' : 'Duel'} · Challenge Level ${xs.lv} · ${timerName(xs.timer)} · ${plural(locksOf(xs), 'lock')}`;

  // =====================================================================
  // THE LEVEL BUILDER (proven in Phase A: planning/proto/crosslock-builder.js)
  // =====================================================================
  const LEFT = 4, RIGHT = 4; // boxes left and right of the gold column: the grid is at most 9 wide
  const rnd = n => Math.floor(Math.random() * n);
  const shuffled = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let B = null;
  // made on first use, never before keyrings.js is in: no block list, no puzzles
  function builder() {
    if (B) return B;
    const K = window.KR_DATA, BLOCK = new Set(String((K && K.block) || '').split(' ').filter(Boolean));
    if (BLOCK.size < 100 || !window.VAULT_GUESS) throw new Error('CrossLock: the word data is not loaded');
    const REAL = {};
    for (let n = 3; n <= 8; n++) { const s = String((n === 3 ? K.three : window.VAULT_GUESS[n]) || ''), o = new Set(); for (let i = 0; i + n <= s.length; i += n) { const w = s.slice(i, i + n); if (!BLOCK.has(w)) o.add(w); } REAL[n] = o; }
    // the clue filters are KeySteps' (and KeyMates'): no clue set for a code, nothing that gives the word away
    const CODE = /\bairport\b|\bcurrency\b|\babbr\b|abbreviation|acronym\b/i;
    const splitC = t => String(t || '').split(';').map(s => s.trim()).filter(Boolean);
    const norm = c => String(c).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/_+/g, '___').trim();
    const toks = U => U.split(/[^A-Z]+/).filter(Boolean);
    const near = (x, w) => x === w || (x.length >= 4 && w.length >= 4 && x.slice(0, 4) === w.slice(0, 4)) || (x.length >= 3 && w.length >= 3 && (w.startsWith(x) || x.startsWith(w)));
    const clueOk = (n, w) => { if (!n || n.length > 24 || !/^[A-Za-z0-9 '"&.,!?:%$+()/_-]+$/.test(n) || !/[A-Za-z]{2}/.test(n)) return false; const T = toks(n.toUpperCase()); return !T.some(x => BLOCK.has(x) || near(x, w)); };
    const words = [], by = {}, LEX = E.lexicon().filter(e => e.w.length >= 3 && e.w.length <= 8); // by: LENGTH/CLUE → the words that have it
    for (const e of LEX) for (const s of [e].concat(e.alts || [])) for (const t of [s.e, s.h]) for (const c of splitC(t)) { const k = e.w.length + '/' + norm(c).toUpperCase(); (by[k] = by[k] || new Set()).add(e.w); }
    for (const e of LEX) {
      const n = e.w.length; if (!REAL[n].has(e.w)) continue; // not a real word (a name, a code), or blocked
      const L = [], I = [];
      for (const s of [e].concat(e.alts || [])) {
        if (CODE.test(s.e) || (n === 3 && /\bcode$/i.test(s.e))) continue;
        for (const [t, to] of [[s.e, L], [s.h, I]]) for (const c0 of splitC(t)) { const c = norm(c0); if (!L.includes(c) && !I.includes(c) && clueOk(c, e.w) && by[n + '/' + c.toUpperCase()].size === 1) to.push(c); }
      }
      if (L.length && L.length + I.length >= 2) words.push({ w: e.w, l: e.l, L, I }); // two clues at least, so 💬 Clue 2 always has one to show
    }
    // a secret word is never a plain inflection (LAMPS, BAKED, BAKING, WIDEST): the lock should feel like one clean word
    const R = x => !!REAL[x.length] && REAL[x.length].has(x);
    const inflected = w => {
      const c = w.slice(0, -3), z = w.length;
      if (/[^S]S$/.test(w) && (R(w.slice(0, -1)) || (/ES$/.test(w) && R(w.slice(0, -2))) || (/IES$/.test(w) && R(c + 'Y')))) return true;
      if (/ED$/.test(w) && (R(w.slice(0, -2)) || R(w.slice(0, -1)) || (w[z - 3] === w[z - 4] && R(c)) || (/IED$/.test(w) && R(c + 'Y')))) return true;
      if (/EST$/.test(w) && (R(c) || R(w.slice(0, -2)) || R(w.slice(0, -4)))) return true;
      return /ING$/.test(w) && z > 5 && (R(c) || R(c + 'E') || (w[z - 4] === w[z - 5] && R(w.slice(0, -4))));
    };
    const SEC_ = {}, secrets = (n, cap) => SEC_[n + '/' + cap] || (SEC_[n + '/' + cap] = words.filter(e => e.w.length === n && e.l <= cap && !inflected(e.w)));
    // every place a word can take: its gold letter at index i, inside the 9-wide grid
    const IDX = {};
    function index(t) {
      const k = t.len + '/' + t.cap; if (IDX[k]) return IDX[k];
      const o = {}; for (const e of words) if (e.l <= t.cap && e.w.length >= t.len[0] && e.w.length <= t.len[1]) for (let i = 0; i < e.w.length; i++) if (i <= LEFT && e.w.length - 1 - i <= RIGHT) (o[e.w[i]] = o[e.w[i]] || []).push([e, i]);
      return (IDX[k] = o);
    }
    const take = (a, k) => a.splice(k, 1)[0];
    function cluesFor(e, ind) {
      const L = e.L.slice(), I = e.I.slice(), isI = I.length > 0 && Math.random() < ind, main = isI ? take(I, rnd(I.length)) : take(L, rnd(L.length)), two = L.concat(I);
      return [main, two[rnd(two.length)]];
    }
    // one lock: a secret word not seen lately, then the best of up to 40 random words for every row
    function build(lv, rec) {
      const t = LV[lv], ix = index(t), S = secrets(t.rows, t.cap), rw = new Set(rec.w), rs = new Set(rec.s), fresh = S.filter(e => !rs.has(e.w)), pool = fresh.length ? fresh : S;
      for (let a = 0; a < 80; a++) {
        const s = pool[rnd(pool.length)], rows = [], used = [], lens = {}; let ad = 0, first = 0;
        for (const ch of s.w) {
          let best = null, bs = 1e9; const C = ix[ch] || [];
          for (let k = 0; k < 40 && C.length; k++) {
            const [e, i] = C[rnd(C.length)];
            if (near(e.w, s.w) || used.some(x => near(x, e.w))) continue;
            // prefer: not seen lately, a new length, the gold letter not always first, not a pile of A–D words (the Lexicon's harder words lean to A–D)
            const sc = (rw.has(e.w) ? 4 : 0) + (lens[e.w.length] || 0) * 0.8 + (i === 0 && first ? 1.5 : 0) + (/^[A-D]/.test(e.w) && ad > 1 ? ad * 0.9 : 0) + Math.random();
            if (sc < bs) { bs = sc; best = [e, i]; }
          }
          if (!best) break;
          const [e, i] = best, c = cluesFor(e, t.ind);
          rows.push({ w: e.w, i, c: c[0], c2: c[1] }); used.push(e.w); lens[e.w.length] = (lens[e.w.length] || 0) + 1; if (/^[A-D]/.test(e.w)) ad++; if (!i) first++;
        }
        if (rows.length !== s.w.length) continue;
        const all = used.concat(s.w), names = (c, not) => { const T = toks(c.toUpperCase()); return all.some(w => w !== not && T.includes(w)); }; // no clue may name another word of the lock
        if (rows.some(r => names(r.c, r.w) || names(r.c2, r.w))) continue;
        const sc = s.L.find(c => !names(c)); if (sc) return { lv, s: s.w, sc, rows };
      }
      return null;
    }
    return (B = { words, secrets, index, build, REAL, BLOCK, LV });
  }
  const isWord = w => { const s = builder().REAL[w.length]; return (!!s && s.has(w)) || !!(M && M.th && themes().words.has(w)); }; // real, and not on the block list (v21: in Themes also the names in the facts)

  // =====================================================================
  // v21 THEMES: the facts, the themes that are full enough, and the lock builder (proven in the CD-206 mockup)
  // =====================================================================
  const TH_IC = { 'Animals': '🐾', 'Anthropology': '🗿', 'Astronomy': '🔭', 'Classical Music': '🎻', 'Food': '🍎', 'General Knowledge': '💡', 'Geography': '🗺️', 'History: Ancient': '🏛️', 'History: Modern': '📜', 'Holidays': '🎉', 'International Stats': '📊', 'Inventions': '⚙️',
    'Literature': '📚', 'Movie Stars & Their Films': '🌟', 'Movies': '🎬', 'Music': '🎵', 'Nature': '🌿', 'Oceans': '🌊', 'Psychology': '🧠', 'Science': '🔬', 'Sociology': '👥', 'Space': '🪐', 'Taiwan': '🧋', 'Technology': '💻', 'TV Shows': '📺', 'World Places': '📍', 'World War 2 & Interwar': '🕊️' };
  const thIc = t => TH_IC[t] || '🔖';
  const TH_MIN = 40, TH_LOCKS = 6; // a theme shows in Setup once it has this many facts, and this many lock words of 6 and of 7 letters (ease 1-2)
  let TH = null;
  function themes() {
    if (TH) return TH;
    const toks = s => s.toUpperCase().replace(/['\u2019]S\b/g, '').split(/[^A-Z]+/);
    const facts = String((window.XL_FACTS && window.XL_FACTS.f) || '').split('\n').filter(Boolean).map(l => { const [w, c, s, t, d, a, b, m] = l.split('|'); return { w, c, s, t, d: +d, src: [a, b], more: m || b, k: new Set(toks(c).concat(toks(s))) }; });
    const by = {}; for (const f of facts) (by[f.t] = by[f.t] || []).push(f);
    const lk = (t, n, e) => by[t].filter(f => f.w.length === n && f.d <= e).length;
    const list = Object.keys(by).filter(t => by[t].length >= TH_MIN && lk(t, 6, 2) >= TH_LOCKS && lk(t, 7, 2) >= TH_LOCKS).sort((a, b) => a.localeCompare(b));
    return (TH = { facts, by, list, words: new Set(facts.map(f => f.w)) });
  }
  const names = (f, w) => f.k.has(w) || f.k.has(w + 'S') || f.k.has(w + 'ES') || (w.endsWith('S') && f.k.has(w.slice(0, -1)));
  const clash = (a, b) => a.w === b.w || a.w.startsWith(b.w) || b.w.startsWith(a.w) || names(a, b.w) || names(b, a.w); // no clue may name another answer of the lock
  const spots = (w, ch) => { const o = []; for (let i = 0; i < w.length; i++) if (w[i] === ch && i <= LEFT && w.length - 1 - i <= RIGHT) o.push(i); return o; };
  // rec: { w: the answers of late, s: the secret words of late } (the newest last): what was seen lately comes back last
  function buildTh(lv, theme, rec) {
    const L = LVT[lv], T = themes(), even = f => f.t === theme || T.by[f.t].length <= 80 || Math.random() < 60 / T.by[f.t].length, // v21b: a very big theme (Taiwan) lends the other themes no more rows than any other does
      pool = T.facts.filter(f => f.d <= L.e && f.w.length >= L.len[0] && f.w.length <= L.len[1] && even(f));
    const age = (a, w) => { const i = a.lastIndexOf(w); return i < 0 ? 0 : i + 1; }, half = Math.floor(L.n / 2), want = 2 + rnd(2), lately = new Set(rec.w.slice(-30)), lkAge = w => age(rec.s, w) + (lately.has(w) ? 1e4 : 0);
    const locks = shuffled((T.by[theme] || []).filter(f => f.w.length === L.n && f.d <= L.le)).sort((a, b) => lkAge(a.w) - lkAge(b.w)); // a word that was a row in the last few locks waits too
    const near = new Set(rec.w.slice(-80)), seen = new Map(); rec.w.forEach((w, i) => seen.set(w, i + 1));
    // v21a (JM CD-210: 5.1): two or three rows from the lock's own theme, as long as facts are left that rested for some 30 locks
    const theirs = f => f.t === theme && !near.has(f.w) && (f.w.length !== L.n || f.d > L.le);
    const rest = new Set(rec.w.slice(-230));
    const cost = (f, own) => own < want && theirs(f) && !rest.has(f.w) ? Math.random() * 40 - 60 : (seen.has(f.w) ? 100 + seen.get(f.w) * 3 : 0) + Math.random() * 40 - (L.e > 1 && f.d === L.e ? 22 : L.e > 1 && f.d === 1 ? -8 : 0);
    const pick = a => a[rnd(a.length)], isW = w => T.words.has(w) || !!(builder().REAL[w.length] && builder().REAL[w.length].has(w));
    let back = null, tried = 0; // the last ten or so locks: a lock that would bring one of their rows back is kept only as a fallback
    for (const s of locks) {
      const free = pool.filter(f => f !== s && !clash(f, s)), C = {}; for (const ch of s.w) C[ch] = C[ch] || free.filter(f => spots(f.w, ch).length);
      for (let t = 0; t < 30; t++) {
        const rows = Array(L.n).fill(null), take = []; let own = 0, miss = false;
        const ok = f => take.every(x => !clash(x, f)) && (f.t !== theme || own < half);
        for (const i of shuffled([...s.w].map((c, k) => k)).sort((a, b) => C[s.w[a]].length - C[s.w[b]].length)) {
          let f = null, fc = 1e9; for (const x of C[s.w[i]]) if (ok(x)) { const k = cost(x, own); if (k < fc) { fc = k; f = x; } }
          if (!f) { miss = true; break; }
          rows[i] = { f, i: pick(spots(f.w, s.w[i])) }; take.push(f); if (f.t === theme) own++;
        }
        if (miss) continue;
        let ff = -1;
        if (L.ff) { // the false flag: its letter never matches a neighbor, and leaving out any other row never spells a word
          let done = false;
          for (const [, f] of free.filter(ok).map(x => [cost(x), x]).sort((a, b) => a[0] - b[0])) {
            const o = [];
            for (let p = 0; p <= L.n; p++) for (let i = 0; i < f.w.length; i++) {
              if (i > LEFT || f.w.length - 1 - i > RIGHT) continue;
              const col = s.w.slice(0, p) + f.w[i] + s.w.slice(p); if (col[p - 1] === col[p] || col[p + 1] === col[p]) continue;
              let u = true; for (let k = 0; k <= L.n && u; k++) if (k !== p && isW(col.slice(0, k) + col.slice(k + 1))) u = false;
              if (u) o.push([p, i]);
            }
            if (!o.length) continue;
            const [p, i] = pick(o); rows.splice(p, 0, { f, i }); ff = p; done = true; break;
          }
          if (!done) continue;
        }
        const P = { lv, th: true, theme, s: s.w, sc: s.c, sl: s.src, sm: s.more, ff, rows: rows.map(x => ({ w: x.f.w, i: x.i, c: x.f.c, c2: x.f.s, t: x.f.t, sl: x.f.src, m: x.f.more })) };
        if (!P.rows.some(x => near.has(x.w))) return P;
        back = back || P; if (++tried > 7) return back; break;
      }
    }
    return back;
  }

  // ---------- the game (M) and the lock being worked on (R) ----------
  let M = null, R = null;
  function load() { // v21: Classic and Themes each keep their own unfinished game; M and R always belong to the kind picked in Setup
    M = R = null; const s = store.get(SAVE_KEYS[xs.kind], null);
    if (s && s.M && s.R && s.R.P && Array.isArray(s.R.P.rows) && Array.isArray(s.R.by) && s.R.by.length === s.R.P.rows.length) { M = s.M; R = s.R; R.paused = false; R.keep = R.keep || R.P.rows.map(() => []); R.lkeep = R.lkeep || []; if (R.flag === undefined) R.flag = -1; if (R.P.ff === undefined) R.P.ff = -1; }
  }
  if (!SAVE_KEYS[xs.kind]) xs.kind = 'classic';
  load();
  function setKind(k) { if (k === xs.kind) return; save(); xs.kind = k; saveXs(); load(); }
  const unfinished = () => !!(M && !M.done);
  function save() { if (!M || M.done) { store.set(SAVE_KEYS[xs.kind], null); return; } store.set(SAVE_KEYS[xs.kind], { M, R }); }

  // where things stand
  const nR = () => R.P.rows.length, W = r => R.P.rows[r].w, gi = r => R.P.rows[r].i;
  const openRows = () => { const o = []; for (let r = 0; r < nR(); r++) if (!R.by[r]) o.push(r); return o; };
  const left = () => R.by.filter(x => !x).length, doneN = () => nR() - left(), need = () => Math.ceil(nL() / 2);
  // v21, the false flag: FF = this lock has one; ffKnown = which row it is may show; canFlag = the Player can still use 🚩
  const nL = () => R.P.s.length, FF = () => R.P.ff >= 0, ffKnown = () => FF() && (R.over || !!R.lock || R.flag === R.P.ff), canFlag = () => FF() && R.flag < 0 && !R.lock && !R.over;
  // the lock's letters: which row each one stands in; fixed = a solved row shows it; lkIx = the ones still to type
  const rowOf = i => FF() && i >= R.P.ff ? i + 1 : i, fixed = i => (!FF() || R.flag === R.P.ff) && !!R.by[rowOf(i)], lkIx = () => [...R.P.s].map((c, i) => i).filter(i => !fixed(i));
  const mineN = () => R.by.filter(x => x === 'me' || x === 'hint').length;
  const known = (r, j) => !!R.by[r] || R.shown[r].includes(j) || (j === gi(r) && !!R.lock && r !== R.P.ff); // the letter shows
  const openB = r => [...W(r)].map((c, j) => j).filter(j => !known(r, j));
  const clueOn = () => M.clue === 'start' || !!R.lock || (M.clue === 'half' && doneN() >= need());
  const curAt = () => { if (R.act < 0) return -1; const o = openB(R.act); if (R.cu >= 0 && o.includes(R.cu)) return R.cu; const e = o.filter(j => !R.ty[R.act][j]); return e.length ? e[0] : -1; };
  const lockCur = () => { const o = lkIx().find(r => !R.lty[r]); return o === undefined ? -1 : o; };
  const nextRow = r => { const o = openRows(); if (!o.length) return -1; const k = o.find(x => x > r); return k === undefined ? o[0] : k; };
  const jammed = () => R.ltry.length >= TRIES;
  const lentN = () => M.lent === 'auto' ? LV[M.lv].lent : +M.lent;

  const lockTxt = () => M.rounds > 1 ? ` · lock ${M.no} of ${M.rounds}` : '';
  const unfText = () => M.mode === 'solo' ? `Unfinished ${M.th ? 'Themes ' : ''}game${lockTxt()} · ${doneN()} of ${plural(nR(), 'row')}`
    : `Unfinished ${M.th ? 'Themes ' : ''}Duel${lockTxt()} · You ${UI.fmtN(M.me + (R.over ? 0 : R.me))} – ${botFirst()} ${UI.fmtN(M.bot + (R.over ? 0 : R.bot))}`;
  function newMatch() {
    M = { th: xs.kind === 'themes', theme: xs.theme, mode: xs.play, lv: xs.lv, timer: +xs.timer, clue: xs.clue, lent: xs.lent, wrong: xs.wrong, sHint: xs.sHint, rounds: locksOf(xs), no: 0, me: 0, bot: 0, hints: 0, time: 0, list2: [], done: false, histT: 0, coins: 0 };
  }
  function newRound() {
    const RK = M.th ? RECENT_TH : RECENT_KEY, rec = Object.assign({ w: [], s: [], t: [] }, store.get(RK, null) || {}); let P = null;
    if (M.th) {
      const all = themes().list, fresh = all.filter(t => !rec.t.slice(-Math.min(4, all.length - 1)).includes(t)); // 🎲 Random: never one of the last four themes
      const theme = all.includes(M.theme) ? M.theme : shuffled(fresh)[0];
      P = buildTh(M.lv, theme, rec); for (const t of shuffled(all)) { if (P) break; P = buildTh(M.lv, t, rec); }
      rec.t = rec.t.concat(P.theme).slice(-8);
      store.set(RK, { w: rec.w.filter(w => w !== P.s && !P.rows.some(r => r.w === w)).concat(P.s, P.rows.map(r => r.w)).slice(-RECENT_F), s: rec.s.filter(w => w !== P.s).concat(P.s).slice(-RECENT_F), t: rec.t });
    } else {
      for (let k = 0; k < 5 && !P; k++) P = builder().build(M.lv, rec);
      if (!P) P = builder().build(3, { w: [], s: [] });
      P.ff = -1;
      store.set(RK, { w: rec.w.concat(P.rows.map(r => r.w)).slice(-RECENT_W), s: rec.s.concat(P.s).slice(-RECENT_S) });
    }
    M.no++; const n = P.rows.length, each = f => P.rows.map(f);
    R = { P, by: Array(n).fill(null), pts: Array(n).fill(0), miss: each(() => []), c2: Array(n).fill(false), shown: each(() => []), ty: each(r => Array(r.w.length).fill('')), raw: each(() => []), bad: Array(n).fill(false), keep: each(() => []), lkeep: [],
      flag: -1, flagBy: '', fpts: 0, fin: false, act: 0, cu: -1, lk: false, lraw: [], lty: Array(P.s.length).fill(''), lbad: false, ltry: [], lock: null, lockN: 0, lockCoins: 0,
      el: 0, over: false, paused: false, hints: 0, hintCoins: 0, me: 0, bot: 0, botNext: 0, botFrom: 0, holds: 0 };
    // starter letters, never a gold one
    for (const r of shuffled([...P.rows.keys()]).slice(0, Math.round(n * LV[M.lv].give))) { const o = openB(r).filter(j => j !== gi(r)); if (o.length > 1) R.shown[r].push(o[rnd(o.length)]); }
    if (M.mode === 'duel') botSchedule();
  }
  function later(fn, ms) { const r = R; setTimeout(() => { if (R === r) fn(); }, ms); } // a step that waits a moment belongs to this lock only

  // ---------- typing: only the missing letters, or the whole word (letters already showing are skipped) ----------
  // v17a (JM CD-188: 1.4.4, 1.4.5): every key shows at once and Backspace always takes back the last letter you see; after a
  // wrong word only the wrong letters go, the right ones stay (kept) and count as filled in
  const canPlay = () => !!(R && !R.over && !R.paused);
  const kept = (r, j) => (R.keep[r] || []).includes(j), filled = (r, j) => known(r, j) || kept(r, j);
  const fillB = r => openB(r).filter(j => !kept(r, j)), typedB = r => fillB(r).filter(j => R.ty[r][j]); // the boxes still to solve; the ones with a typed letter
  const lkOf = i => fixed(i) || R.lkeep.includes(i), lkTyped = () => lkIx().filter(i => R.lty[i] && !R.lkeep.includes(i));
  let eatS = null; // the last letters of a whole word typed over shown letters: the row may be solved before they arrive
  let style = '', lastKey = 0, gapMs = 300; // how this Player types ('whole' / 'miss', learned from solved rows), and how fast
  // the keys typed so far can be read two ways: a1 = only the missing letters, a2 = the whole word over the shown letters. The
  // reading that fits the word better wins; when both are as good, the visible one (a1), unless the whole word is clearly meant
  function read(raw, word, isK) { let t; for (let n = 1, two = false; n <= Math.max(1, raw.length); n++) { t = read1(raw.slice(0, n), word, isK, two); two = t.two; } return t; } // letter by letter: a whole word, once seen, stays one while it fits
  function read1(raw, word, isK, was) {
    const all = [...word], open = all.map((c, j) => j).filter(j => !isK(j)); let k = 0;
    const a1 = all.map((c, j) => isK(j) ? '' : raw[k++] || ''), a2 = all.map((c, j) => isK(j) ? '' : raw[j] || '');
    const over = raw.filter((c, j) => j < all.length && isK(j)).length, fits = over > 0 && raw.length <= all.length && raw.every((c, j) => !isK(j) || c === all[j]);
    const hit = a => open.filter(j => a[j] === all[j]).length, h = hit(a2) - hit(a1), full = raw.length === open.length, ok1 = hit(a1) === open.length, ok2 = fits && hit(a2) === open.length;
    let two = fits && !ok1 && (ok2 || raw.length > open.length || (was && style !== 'miss') || (full && word.startsWith(raw.join(''))) || h > 0 || (!h && (over > 1 || style === 'whole')));
    if (fits && !two && !ok1 && !h && full && !isWord(all.map((c, j) => isK(j) ? c : a1[j]).join(''))) two = true; // a full row of nonsense: more likely a whole word on its way
    return { a: two ? a2 : a1, two, ok: ok1 || ok2, whole: ok2 && !ok1, miss: ok1 && !ok2 && open.some(j => j > all.findIndex((c, x) => isK(x)) && all.some((c, x) => isK(x))), tail: fits || word.startsWith(raw.join('')) || all.every((c, j) => j < raw.length || isK(j)) ? word.slice(raw.length) : '' }; // v17b: also when only shown letters are left to type (SEAT over HEAT with A and T showing)
  }
  const eat = s => { eatS = s ? { s, t: Date.now() + (style === 'miss' ? Math.max(300, Math.min(900, gapMs * 1.5)) : Math.max(500, Math.min(2500, gapMs * 2.5))) } : null; };
  const rowTy = (r, a) => a.map((c, j) => kept(r, j) ? W(r)[j] : c), lockTy = a => a.map((c, i) => R.lkeep.includes(i) && !fixed(i) ? R.P.s[i] : c);
  function typeL(c) {
    if (!canPlay()) return;
    const now = Date.now(); if (now - lastKey < 3000) gapMs = Math.max(120, now - lastKey); lastKey = now;
    if (eatS) { const e = eatS; eatS = null; if (now < e.t) { if (c === e.s[0]) { style = 'whole'; eat(e.s.slice(1)); return; } style = 'miss'; } }
    msg('');
    if (R.lk) { typeLock(c); return; }
    const r = R.act; if (r < 0) return;
    if (R.by[r]) { nudge(R.fin ? 'Every row is solved: flag the false one' : 'This row is solved', 1600, 'dup'); return; } // v21: with a false flag, solved rows can be picked too
    if (R.bad[r]) settle(r);
    snd('key'); let pop = null;
    if (R.raw[r]) {
      const isK = j => filled(r, j), was = read(R.raw[r], W(r), isK), raw = R.raw[r].concat(c), t = read(raw, W(r), isK);
      if (t.ok) { if (t.whole) style = 'whole'; else if (t.miss) style = 'miss'; eat(t.tail); solve(r, 'me', ptsOf(r)); return; }
      if (was.two && !t.two) { putAt(r, c, R.raw[r].length); } // it was a whole word, and this letter doesn't match the letter showing there: on to the next box
      else { R.raw[r] = raw; R.ty[r] = rowTy(r, t.a); if (t.two && isK(raw.length - 1)) pop = [r + '/' + (raw.length - 1)]; if (openB(r).every(j => R.ty[r][j])) eat(t.tail); }
    } else putAt(r, c, -1); // a box was picked by hand (or a letter taken back): letters go in one box at a time
    render(pop); if (openB(r).every(j => R.ty[r][j])) tryRow(r);
  }
  function putAt(r, c, from) {
    const e = fillB(r).filter(j => !R.ty[r][j]), j = from >= 0 ? e.find(x => x > from) ?? e[0] : curAt(); if (j === undefined || j < 0) return;
    R.raw[r] = null; R.ty[r][j] = c; R.keep[r] = R.keep[r].filter(x => x !== j);
    const n = openB(r).filter(x => !R.ty[r][x]); R.cu = n.find(x => x > j) ?? -1;
  }
  const ptsOf = r => [3, 2, 1][Math.min(R.miss[r].length, 2)];
  function clearRow(r) { R.bad[r] = false; R.keep[r] = R.keep[r].filter(j => !known(r, j)); R.ty[r] = rowTy(r, [...W(r)].map(() => '')); R.raw[r] = []; if (r === R.act) R.cu = -1; }
  function clearLock() { R.lbad = false; R.lkeep = R.lkeep.filter(i => !fixed(i)); R.lraw = []; R.lty = lockTy([...R.P.s].map(() => '')); }
  const keepRight = () => M.wrong !== 'all'; // Setup › More options › After a wrong word
  function settle(r) { if (keepRight()) R.keep[r] = openB(r).filter(j => R.ty[r][j] === W(r)[j]); clearRow(r); } // the wrong letters go
  // v17b (JM CD-189: C3.1): in the lock word, fewer right letters stay as the level rises (picked at random when the guess is made)
  function lockStay() { const had = R.lkeep.filter(i => !fixed(i)), right = lkIx().filter(i => R.lty[i] === R.P.s[i] && !had.includes(i)); return keepRight() ? had.concat(shuffled(right).slice(0, KEEP(M.lv, right.length))) : []; }
  function settleLock() { R.lkeep = keepRight() ? (R.lstay || lockStay()) : []; R.lstay = null; clearLock(); }
  // v19b (JM CD-199: AP 2): the ✕ at the end of the row (or Esc) takes back every letter typed; given, lent and kept letters stay
  const clrRow = () => !canPlay() ? -1 : R.lk ? (R.lbad ? -1 : lkTyped().pop() ?? -1) : R.act >= 0 && !R.bad[R.act] && typedB(R.act).length ? R.act : -1; // the row that shows it
  function clearTyped() { if (clrRow() < 0) return; eatS = null; msg(''); snd('key'); if (R.lk) clearLock(); else clearRow(R.act); render(); }
  let badN = 0;
  function settleSoon(f) { const n = ++badN; later(() => { if (n === badN && !R.over) { f(); render(); } }, 1000); } // the wrong letters show red for a second (or until the next key)
  function back() {
    if (!canPlay()) return;
    msg(''); eatS = null;
    if (R.lk) {
      if (R.lbad) { settleLock(); render(); return; }
      const t = lkTyped(), last = t.length ? t.pop() : lkIx().filter(i => R.lkeep.includes(i)).pop();
      if (last === undefined) { clearLock(); render(); return; }
      R.lkeep = R.lkeep.filter(r => r !== last); R.lty[last] = ''; R.lraw = null; if (!lkTyped().length) clearLock(); render(); return;
    }
    const r = R.act; if (r < 0 || R.by[r]) return;
    if (R.bad[r]) { settle(r); render(); return; }
    const f = typedB(r), at = R.cu >= 0 && R.ty[r][R.cu] && !known(r, R.cu) ? R.cu : undefined;
    const j = at ?? f.filter(x => R.raw[r] || R.cu < 0 || x < R.cu).pop() ?? f.pop() ?? openB(r).filter(x => kept(r, x)).pop();
    if (j === undefined) { clearRow(r); render(); return; }
    R.keep[r] = R.keep[r].filter(x => x !== j); R.ty[r][j] = ''; R.raw[r] = null; R.cu = j; if (!typedB(r).length && at === undefined) clearRow(r); render();
  }
  // a slip (letters that make no word) is free while enough of the letters just typed are right: half at levels 1–3, more and
  // more after (v17b, JM CD-189: C2.1); at level 10 every one counts. A blocked word gets the same answer
  const slip = (w, right, n) => !isWord(w) && !(keepRight() && (M.lv >= 10 || right < n * SLIP(M.lv) - 0.001));
  function tryRow(r) {
    const w = [...W(r)].map((c, j) => known(r, j) ? c : R.ty[r][j]).join('');
    if (w === W(r)) { solve(r, 'me', ptsOf(r)); return; }
    const n = fillB(r), ok = n.filter(j => R.ty[r][j] === W(r)[j]).length;
    R.bad[r] = true; R.cu = -1; render(); shake(r); settleSoon(() => { if (R.bad[r] && !R.by[r]) settle(r); });
    if (slip(w, ok, n.length)) { nudge(`${w} isn't in our word list (no penalty)`, 2400, 'dup'); return; }
    if (R.miss[r].includes(w)) { nudge(`You tried ${w} already (no penalty)`, 2400, 'dup'); return; }
    R.miss[r].push(w); nudge(isWord(w) ? `${w} doesn't fit the clue` : `${w} is no word${M.lv >= 10 ? '' : ', and too far off'}: it counts`, 2600); save();
  }
  // a solved row lends some of its letters, one each to other rows that have the same letter, the emptiest rows first: never into
  // a gold box, never the last open box of a row, and (when the Bot solved it) never into the row the Player is typing
  function lend(r, skip) {
    const cap = lentN(), own = new Set(W(r)), got = [];
    const rows = shuffled(openRows().filter(k => k !== r && k !== skip)).sort((a, b) => R.shown[a].length / W(a).length - R.shown[b].length / W(b).length);
    for (const k of rows) {
      if (got.length >= cap) break;
      const o = fillB(k).filter(j => j !== gi(k)); if (fillB(k).length < 2) continue;
      const can = o.filter(j => own.has(W(k)[j])); if (!can.length) continue;
      const j = can[rnd(can.length)]; R.shown[k].push(j); R.ty[k][j] = '';
      if (R.bad[k]) settle(k); else if (!typedB(k).length || openB(k).every(x => R.ty[k][x])) clearRow(k); else R.raw[k] = null;
      got.push(k + '/' + j);
    }
    return got;
  }
  function solve(r, who, p) {
    const had = clueOn(), busy = who === 'bot' ? typing() : -1;
    R.by[r] = who; R.pts[r] = p; if (who === 'bot') R.bot += p; else R.me += p;
    plus(who === 'bot' ? '#xlBotPlus' : '#xlMePlus', '+' + p); snd(who === 'bot' ? 'oppword' : 'word');
    if (R.lk && !FF()) clearLock(); // with a false flag no gold letter was filled in, so the Player's guess stays
    const got = lend(r, busy === r ? -1 : busy);
    if (R.act === r) { R.act = nextRow(r); R.cu = -1; }
    if (FF() && R.flag === R.P.ff && !R.lock && left() && lkIx().length < 1) { R.lock = 'rows'; R.lk = false; clearLock(); } // the false row is known, and every other row is solved
    const all = !left(); R.fin = all && canFlag(); // v21: every row is solved, but the false flag is still out there: one last step
    const last = all && !R.fin; if (last && !R.lock) { R.lock = 'rows'; R.lk = false; }
    if (R.fin) { R.act = r; R.lk = false; clearLock(); if (M.mode === 'duel') botSchedule(); }
    render([...W(r)].map((c, j) => r + '/' + j).concat(got));
    const l = got.length ? ` · lent ${plural(got.length, 'letter')}` : '', cl = !had && clueOn() && !last ? ' · 🔒 clue is out!' : '';
    if (who === 'me') msg(`✔ ${W(r)} +${p}${l}${cl}`, 'good', 3000);
    else if (who === 'hint') msg(`🔑 ${W(r)} +${p}${l}${cl}`, 'clue', 3000);
    else msg(`<span class="e">${botAv()}</span> ${esc(botFirst())} took ${W(r)} +${p}${cl}`, 'botm', 3000);
    if (R.fin) msg('🚩 Last step: which row is the false flag?', 'clue', 3600);
    save(); if (last) endRound('done');
  }
  // v21: 🚩 the Player marks a row (once a lock), or the Bot finds it on the last step of a Duel
  function flagIt(r, who) {
    if (!canFlag()) return;
    const ok = r === R.P.ff; R.flag = r; R.flagBy = who;
    if (who === 'bot') { R.bot += FLAG_OK; plus('#xlBotPlus', '+' + FLAG_OK); snd('oppword'); msg(`<span class="e">${botAv()}</span> ${esc(botFirst())} found the false flag: +${FLAG_OK}`, 'botm', 3200); }
    else {
      const was = R.me; R.me = Math.max(0, R.me + (ok ? FLAG_OK : FLAG_BAD)); R.fpts = R.me - was; if (ok) { st.flags++; saveSt(); }
      if (R.fpts) plus('#xlMePlus', R.fpts > 0 ? '+' + R.fpts : '−' + -R.fpts); snd(ok ? 'win' : 'bounce');
      msg(ok ? `🚩 Yes! Row ${r + 1} is the false flag: +${FLAG_OK}` : `Row ${r + 1} belongs to the lock${R.fpts ? ': −1' : ''}`, ok ? 'good' : 'bad', 3200);
    }
    if (R.fin) { R.fin = false; R.lock = 'rows'; render([r + '/' + gi(r)]); save(); endRound('done'); return; }
    if (ok && !lkIx().length) { R.lock = 'rows'; }
    if (R.by[R.act]) { R.act = nextRow(R.act); R.cu = -1; }
    clearLock(); render([r + '/' + gi(r)]); if (!ok) shake(r); save();
  }

  // ---------- 🔒 the lock: the secret word goes straight into the gold column ----------
  function lockMode(on) {
    if (!canPlay()) return;
    eatS = null;
    if (on && R.lock) { nudge('The lock is open already', 1600, 'dup'); return; }
    if (on && R.fin) { nudge('Every row is solved: flag the false one', 2000, 'dup'); return; }
    if (on && jammed()) { nudge('The lock is jammed: solve the rows to open it', 2400, 'dup'); return; }
    if (!on && R.by[R.act] && !canFlag()) R.act = nextRow(R.act);
    R.lk = !!on; clearLock(); msg(''); render(); save();
  }
  function typeLock(c) {
    if (R.lbad) settleLock();
    snd('key'); let pop = null;
    if (R.lraw) {
      const was = read(R.lraw, R.P.s, lkOf), raw = R.lraw.concat(c), t = read(raw, R.P.s, lkOf);
      if (t.ok) { if (t.whole) style = 'whole'; else if (t.miss) style = 'miss'; eat(t.tail); openLock('me'); return; }
      if (was.two && !t.two) putLock(c, R.lraw.length);
      else { R.lraw = raw; R.lty = lockTy(t.a); if (!FF() && t.two && lkOf(raw.length - 1)) pop = [(raw.length - 1) + '/' + gi(raw.length - 1)]; if (lockCur() < 0) eat(t.tail); }
    } else putLock(c, -1);
    render(pop); if (lockCur() < 0) tryLock();
  }
  function putLock(c, from) { const e = lkIx().filter(r => !R.lty[r]), r = e.find(x => x > from) ?? e[0]; if (r === undefined) return; R.lraw = null; R.lty[r] = c; }
  function tryLock() {
    const w = [...R.P.s].map((c, i) => fixed(i) ? c : R.lty[i]).join('');
    if (w === R.P.s) { openLock('me'); return; }
    const n0 = lkTyped(), ok = n0.filter(r => R.lty[r] === R.P.s[r]).length;
    R.lbad = true; R.lstay = lockStay(); const st0 = R.lstay.length; render(); if (FF()) { const e = $('#xlCt .xl-lw'); if (e) e.classList.add('shake'); } else openRows().forEach(shake); settleSoon(() => { if (R.lk && R.lbad) settleLock(); });
    if (slip(w, ok, n0.length)) { nudge(`${w} isn't in our word list (no penalty)`, 2400, 'dup'); return; }
    if (R.ltry.includes(w)) { nudge(`You tried ${w} already (no penalty)`, 2400, 'dup'); return; }
    R.ltry.push(w); const n = TRIES - R.ltry.length;
    if (!n) { R.lk = false; R.lstay = null; clearLock(); render(); }
    nudge(n ? `${w} isn't the lock word · ${tries(n)} left${keepRight() && M.lv > 3 ? ` · ${st0 ? plural(st0, 'letter') + (st0 === 1 ? ' stays' : ' stay') : 'no letter stays'}` : ''}` : `${w} isn't it · lock jammed: solve the rows`, 2800); save();
  }
  function openLock(who) {
    const o = openRows(), c = o.length, p = c * LOCK_PTS; R.lock = who; R.lk = false; R.lockN = c; clearLock(); o.forEach(clearRow); if (R.act >= 0 && R.by[R.act]) { R.act = nextRow(R.act); R.cu = -1; }
    if (who === 'me') {
      R.me += p; st.early++; saveSt();
      if (paid() || !R.hints) { R.lockCoins = Math.min(LOCK_COINS, c); M.coins += R.lockCoins; if (UI.coins) UI.coins.add(R.lockCoins, `${NM.xl}: lock opened early`); }
    } else R.bot += p;
    plus(who === 'bot' ? '#xlBotPlus' : '#xlMePlus', '+' + p); snd(who === 'bot' ? 'oppword' : 'win');
    render(o.filter(r => r !== R.P.ff).map(r => r + '/' + gi(r)));
    if (who === 'me') { msg(`🔓 ${R.P.s}! ${plural(c, 'row')} early: +${p}${R.lockCoins ? ` · 🪙${R.lockCoins}` : ''}`, 'good', 3200); if (!night() && !reduceMotion()) confetti(); }
    else msg(`<span class="e">${botAv()}</span> ${esc(botFirst())} opened the lock: ${R.P.s} · +${p}`, 'botm', 3200);
    save();
    for (const r of o) if (!R.by[r] && !fillB(r).length) { if (openB(r).length) solve(r, 'me', ptsOf(r)); else solve(r, who, 1); if (R.over) return; } // a row whose last open box was the gold one
  }

  // ---------- picking a row ----------
  function pickRow(r, cu) { if (r < 0 || (R.by[r] && !canFlag())) return; if (R.lk) { R.lk = false; clearLock(); } R.act = r; R.cu = cu === undefined ? -1 : cu; eatS = null; }
  function step(d) {
    const o = canFlag() ? R.by.map((b, r) => r) : openRows(); if (!o.length || !canPlay()) return;
    const x = d > 0 ? o.find(r => r > R.act) : o.slice().reverse().find(r => r < R.act);
    pickRow(x === undefined ? (d > 0 ? o[0] : o[o.length - 1]) : x); msg(''); render();
  }

  // ---------- the Bot (Duel) ----------
  const typing = () => !R.lk && R.act >= 0 && !R.bad[R.act] && openB(R.act).some(j => R.ty[R.act][j]) ? R.act : -1; // the row the Player has started
  function botSchedule() { const s = R.el / 1000; R.botFrom = s; const [a, b] = botR(M.lv, M.th); R.botNext = s + a + Math.random() * (b - a); R.holds = 0; }
  // returns false when it waits a moment (the Player is in the middle of a lock guess: WAIT seconds at most, by level)
  function botMove() {
    const o = openRows(), busy = typing(), bl = LV[M.lv].bl; if (!o.length) { if (R.fin) flagIt(R.P.ff, 'bot'); return true; }
    if (R.lk && lkTyped().length && !R.lbad && R.holds < WAIT(M.lv)) { R.holds++; R.botNext = R.el / 1000 + 1; return false; }
    if (!R.lock && bl && o.length <= bl && busy < 0 && !R.lk && Math.random() < 0.5) { openLock('bot'); return true; }
    const c = o.filter(r => r !== busy), from = c.length ? c : o;
    solve(shuffled(from).sort((a, b) => openB(a).length / W(a).length - openB(b).length / W(b).length)[0], 'bot', BOT_PTS); // the fullest row first
    return true;
  }

  // ---------- screens ----------
  const screenOn = () => !SEC.hidden;
  const playOn = () => screenOn() && !$('#xlPlay').hidden;
  const modalOpen = () => { const m = $('#modal'); return m && !m.hidden; };
  const wide = () => innerWidth >= 700 && innerWidth > innerHeight;
  const thOn = () => !!(R && R.P.th);
  let sideV = false, dens = 0, vKey = ''; // v21a (JM): fit() picks the view (the board left and the rest right, or all in one column) and how tight the parts around the board are
  const side = () => sideV, sideBig = () => sideV && innerWidth >= 900 && innerHeight >= 600;
  function setHead(sub) { $('#xlSub').textContent = sub; document.title = `${NM.xl} · ${NM.suite} ${UI.APP_VER}`; }
  function part(id) { for (const p of ['xlSetup', 'xlPlay', 'xlRes']) $('#' + p).hidden = p !== id; }
  function showSetup() { UI.showScreen('crosslock'); part('xlSetup'); setHead('Setup'); paintSetup(); $('#xlSetup').scrollTop = 0; }
  function showPlay() {
    if (!R) return;
    if (R.over) { showRes(); return; }
    UI.showScreen('crosslock'); part('xlPlay');
    setHead(`${M.mode === 'solo' ? 'Solo' : 'Duel'} · ${innerWidth < 500 ? 'Level ' + M.lv : lvName(M.lv)}${M.rounds > 1 ? ` · ${M.no} of ${M.rounds}` : ''}`);
    eatS = null; for (const r of openRows()) if (R.bad[r]) settle(r); if (R.lbad) settleLock(); paintGame(); render(); tick(0);
    fit(); requestAnimationFrame(fit); msg('');
  }
  function goLobby() { save(); document.title = `${NM.suite} · ${UI.APP_VER}`; UI.goHome(); }
  function start() {
    openModal('<div class="loading">Building the lock…</div>', '', { close: false });
    setTimeout(() => {
      closeModal();
      try { builder(); } catch (e) { openModal(`<h2>${NM.xl} isn't ready</h2><p>Its word data didn't load. Close the app, open it again and try once more.</p><div class="row"><button class="btn primary" data-a="close">OK</button></div>`); $('#sheet').onclick = ev => { if (ev.target.closest('[data-a="close"]')) closeModal(); }; return; }
      newMatch(); newRound(); save(); UI.lobby(); showPlay();
    }, 30);
  }
  function newGame() {
    if (!unfinished()) { start(); return; }
    openModal(`<h2>Start a new ${NM.xl} game?</h2><p>Your unfinished ${M.mode === 'solo' ? 'game' : 'Duel'} will end${M.mode === 'duel' ? ' and count as a Duel lost' : ''}.</p>
      <div class="row"><button class="btn" data-a="no">Cancel</button><button class="btn primary" data-a="yes">Start new</button></div>`);
    $('#sheet').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; closeModal(); if (b.dataset.a === 'yes') { abandon(); start(); } };
  }
  function abandon() {
    if (!unfinished()) return;
    if (M.mode === 'duel') st.matches++;
    st.games++; M.done = true; saveSt(); store.set(SAVE_KEYS[xs.kind], null);
  }

  // ---------- Setup ----------
  function paintThemes() { // 🎲 Random first, then A–Z; only the themes that are full enough
    const L = themes().list; if (xs.theme !== 'rand' && !L.includes(xs.theme)) xs.theme = 'rand';
    $('#xlTh').innerHTML = `<option value="rand">🎲 Random (default)</option>` + L.map(t => `<option value="${esc(t)}">${thIc(t)} ${esc(t)}</option>`).join(''); $('#xlTh').value = xs.theme;
    $('#xlKindS button[data-v="themes"]').disabled = !L.length;
  }
  if (xs.kind === 'themes' && !themes().list.length) { xs.kind = 'classic'; load(); }
  $('#xlLv').innerHTML = Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}">${lvName(i + 1)}</option>`).join('');
  $('#xlTm').innerHTML = TIMERS.map(([v, l]) => `<option value="${v}">${l}${v === 0 ? ' (default)' : ' per lock'}</option>`).join('');
  $('#xlCl').innerHTML = '<option value="half">Halfway (default)</option><option value="start">From the start</option><option value="end">Only at the end</option>';
  $('#xlLk').innerHTML = '<option value="auto">Auto: 1 lock</option><option value="1">1 lock</option><option value="3">3 locks</option>';
  if (UI.btnOpts) $('#xlBs').innerHTML = UI.btnOpts();
  $('#xlTs').innerHTML = UI.tileOpts();
  $('#xlWr').innerHTML = '<option value="keep">Take out the wrong letters (default)</option><option value="all">Clear the whole word</option>';
  function paintLooks() { if (UI.setLook) UI.setLook(SEC, xs.bs); UI.setTiles(SEC, xs.ts); }
  const bestKey = s => s.lent === 'auto' && s.clue !== 'start' ? `${s.th || s.kind === 'themes' ? 'T' : ''}${s.lv}x${s.rounds || locksOf(s)}` : ''; // Solo bests: the level's own lent letters, and no lock clue from the start
  const bestTxt = b => b ? plural(b.pts, 'pt') : '–';
  function paintSetup() {
    for (const b of $$('#xlPlayS button')) { const on = b.dataset.v === xs.play; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    const th = xs.kind === 'themes'; for (const b of $$('#xlKindS button')) { const on = b.dataset.v === xs.kind; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    $('#xlThF').hidden = !th; paintThemes();
    const duel = xs.play === 'duel', t = LV[xs.lv], tt = LVT[xs.lv], bs = botR(xs.lv, th).map(Math.round), o = rival(xs.lv), lent = xs.lent === 'auto' ? t.lent : +xs.lent;
    $('#xlLd').innerHTML = `<option value="auto">Auto: ${t.lent > 1 ? 'up to ' : ''}${t.lent}</option><option value="3">Up to 3</option><option value="2">Up to 2</option><option value="1">1</option>`;
    $('#xlTm').value = String(xs.timer); $('#xlLv').value = String(xs.lv); $('#xlBs').value = xs.bs; $('#xlTs').value = xs.ts; $('#xlWr').value = xs.wrong; $('#xlCl').value = xs.clue; $('#xlLd').value = String(xs.lent); $('#xlLk').value = String(xs.locks); $('#xlSh').value = xs.sHint;
    $('#xlShF').hidden = duel;
    const what = th ? `${tt.n + tt.ff} rows, ${tt.n} letters in the lock · ${['well-known facts', 'well-known and less common facts', 'harder facts'][tt.e - 1]}${tt.ff ? ' · one 🚩 false flag row' : ''} · ${plural(locksOf(xs), 'lock')}`
      : `${t.rows} rows · ${t.len[0]}–${t.len[1]} letters · ${KIND[xs.lv - 1]} · ${plural(locksOf(xs), 'lock')}`;
    $('#xlDesc').innerHTML = duel
      ? `<span class="km-rv">${o.a}</span> Challenge Level ${xs.lv}: <b>${esc(o.n)}</b> takes a row every ${bs[0]} to ${bs[1]} sec (+${BOT_PTS} each)${t.bl ? ' and may open the lock near the end' : ''}. ${what}.`
      : `<span class="km-rv">🧩</span> Solo: no Bot, at your own pace. ${what}. Hints ${xs.sHint === 'free' ? 'are free' : `cost coins (a new best pays 🪙${SOLO_BEST})`}.`;
    $('#xlOptsSum').textContent = `Lock clue: ${{ half: 'halfway', start: 'from the start', end: 'at the end' }[xs.clue]} · Lent: ${lent}` + (duel ? '' : ' · Hints: ' + (xs.sHint === 'free' ? 'Free' : 'Paid'));
    const unf = unfinished();
    $('#xlSetUnf').hidden = !unf; if (unf) $('#xlSetUnfTxt').textContent = unfText();
    $('#xlStart').textContent = unf ? '🆕 New Game' : `▶ Start ${NM.xl}`;
    $('#xlStart').classList.toggle('primary', !unf);
    const pct = st.matches ? Math.round(100 * st.won / st.matches) + '%' : '–', bk = bestKey(xs);
    $('#xlStats').innerHTML = st.games
      ? [[UI.fmtN(st.games), 'Games'], [pct, 'Duels won'], [bestL() ? UI.fmtN(bestL()) : '–', 'Best lock score' + (th ? ' (Themes)' : '')], [UI.fmtN(st.early), 'Locks opened early'], [bk ? bestTxt(st.sb[bk]) : '–', `Solo best, level ${xs.lv}`]].map(([v, l]) => `<div class="vt-st"><b>${v}</b><span>${l}</span></div>`).join('')
      : '<p class="vt-none">No games played yet. Pick your settings and start.</p>';
    paintLooks();
  }
  const bestL = () => xs.kind === 'themes' ? st.bestT : st.best; // Themes keeps its own bests
  $('#xlKindS').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b || b.disabled) return; setKind(b.dataset.v); paintSetup(); UI.lobby(); });
  $('#xlPlayS').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; xs.play = b.dataset.v; saveXs(); paintSetup(); UI.lobby(); });
  const onCh = (id, f) => $(id).addEventListener('change', e => { f(e.target.value); saveXs(); paintSetup(); UI.lobby(); });
  const numOr = v => v === 'auto' ? v : +v;
  onCh('#xlTh', v => { xs.theme = v; });
  onCh('#xlTm', v => { xs.timer = +v; });
  onCh('#xlLv', v => { xs.lv = +v; });
  onCh('#xlBs', v => { xs.bs = v; });
  onCh('#xlTs', v => { xs.ts = v; });
  onCh('#xlWr', v => { xs.wrong = v; if (M && !M.done) M.wrong = v; }); // also for the game under way
  onCh('#xlCl', v => { xs.clue = v; });
  onCh('#xlLd', v => { xs.lent = numOr(v); });
  onCh('#xlLk', v => { xs.locks = numOr(v); });
  onCh('#xlSh', v => { xs.sHint = v; });
  $('#xlStart').addEventListener('click', newGame);
  $('#xlSetResume').addEventListener('click', () => { if (unfinished()) showPlay(); });
  paintLooks();

  // ---------- drawing the lock ----------
  const clueT = t => esc(t).replace(/_+/g, '<span class="bl">___</span>');
  const SHACKLE = open => { const d = open ? 'M9 27V13a11 11 0 0 1 22 0v30' : 'M9 42V20a11 11 0 0 1 22 0v22'; return `<svg viewBox="0 0 40 40" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="${d}" fill="none" stroke="#56616d" stroke-width="7.5"/><path d="${d}" fill="none" stroke="#dfe5eb" stroke-width="5"/></svg>`; };
  const leftCols = () => Math.max(...R.P.rows.map(r => r.i)), cols = () => leftCols() + 1 + Math.max(...R.P.rows.map(r => r.w.length - 1 - r.i));
  function render(pop) {
    const P = R.P, ps = new Set(pop || []), cu = R.lk || R.over ? -1 : curAt(), lc = R.lk && !R.lbad ? lockCur() : -1, on = clueOn(), gl = leftCols(), more = need() - doneN(), cr = clrRow();
    const tag = R.lock ? '<b>Lock open</b>' : jammed() ? `<b>Lock jammed</b><br>${nL()} letters` : `<b>Lock word</b><br>${nL()} letters`;
    const info = P.th ? (FF() && !ffKnown() ? `<b>${nL()} of ${nR()}</b><br>gold letters` : '') : on ? `<b>${clueT(P.sc)}</b>` : M.clue === 'end' ? 'Its clue shows<br>at the end' : `Clue after ${more}<br>more row${more === 1 ? '' : 's'}`;
    let h = `<div class="xl-band"></div><div class="xl-head"><div class="xl-sd xsl">${tag}</div><button class="xl-shk" type="button" tabindex="-1" data-lock title="The lock" aria-label="The lock">${SHACKLE(!!R.lock)}</button><div class="xl-sd xsr">${info}</div></div>`;
    P.rows.forEach((x, r) => {
      const by = R.by[r]; let b = '';
      [...x.w].forEach((ch, j) => {
        const k = known(r, j), gold = j === x.i, ff = gold && r === P.ff && ffKnown(), t = k ? ch : R.lk ? (gold && !FF() ? R.lty[r] : '') : R.ty[r][j]; let cls = gold ? ' xg' : '';
        if (ff) cls += ' xf'; if (k) cls += ff ? '' : gold ? ' xk' : by ? '' : ' xs'; else if (t) cls += R.lk && R.lbad ? (!keepRight() || M.lv <= 3 ? (!keepRight() || t !== ch ? ' xw' : ' xt') : (R.lstay || R.lkeep).includes(r) ? ' xt' : ' xq') : !R.lk && R.bad[r] && (!keepRight() || t !== ch) ? ' xw' : ' xt'; // xq: goes back out, right or wrong (the lock word, levels 4–10)
        if ((!R.lk && r === R.act && j === cu) || (gold && r === lc && !FF())) cls += ' xc';
        if (ps.has(r + '/' + j)) cls += ' xp';
        b += `<span class="xl-b${cls}" data-j="${j}" style="grid-column:${gl - x.i + j + 2}${k && !by && !gold ? ';' + UI.tileSt(xs.ts, ch) : ''}">${t || ''}</span>`;
      });
      if (r === cr) b += `<button class="btn mk-clr" type="button" tabindex="-1" data-clr style="grid-column:${gl - x.i + x.w.length + 2}" title="Clear the letters you typed" aria-label="Clear the letters you typed">✕</button>`;
      const cl = `<div class="xl-c"><span class="xl-t">${clueT(x.c)}${R.c2[r] && !P.th ? ` <small>or: ${clueT(x.c2)}</small>` : ''}</span>${by ? `<span class="pts">${by === 'bot' ? `<span class="e">${botAv()}</span> ` : by === 'hint' ? '🔑 ' : ''}+${R.pts[r]}</span>` : ''}</div>`;
      h += `<div class="xl-r ${by || ''}${!R.lk && r === R.act && (!by || canFlag()) && !R.over ? ' xa' : ''}${canFlag() ? ' xpk' : ''}" data-r="${r}"${by && !canFlag() ? '' : ` role="button" aria-label="Row ${r + 1}, ${x.w.length} letters: ${esc(x.c)}"`}><span class="xl-n" style="grid-column:${gl - x.i + 1}" aria-hidden="true">${(R.flag === r && R.flagBy === 'me') || (r === P.ff && ffKnown()) ? '<span class="xl-fl">🚩</span>' : `[${x.w.length}]`}</span>${b}${cl}</div>`;
    });
    boardEl.classList.toggle('lockopen', !!R.lock);
    bd.innerHTML = `<div class="xl-grid${R.lk ? ' lk' : ''}">${h}</div>`;
    paintStrip(); paintClue(); paintScores(); paintBtns();
    if (playOn()) fit();
  }
  function keepInView() { const a = bd.querySelector('.xl-r.xa'); if (a && bd.scrollHeight > bd.clientHeight + 2) bd.scrollTop = Math.max(0, a.offsetTop - bd.clientHeight / 2); }
  function shake(r) { const e = bd.querySelector(`.xl-r[data-r="${r}"]`); if (e) { e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); } }
  function paintStrip() { // v21: the theme is a real clue to the lock, so it always shows; after half the rows the lock's own fact joins it
    const e = $('#xlStrip'); e.hidden = !R.P.th; SEC.classList.toggle('xl-th', !!R.P.th); $('#xlBtns').classList.toggle('five', FF()); $('#xlBtns [data-h="flag"]').hidden = !FF(); if (!R.P.th) return;
    const m = need() - doneN(), t = R.P.theme;
    e.innerHTML = `<span class="th"><i>${thIc(t)}</i>${esc(t)}</span><span class="tx">` + (clueOn() || R.over ? `<b>${R.lock || R.over ? '🔓 ' + R.P.s : 'Lock'}:</b> ${esc(R.P.sc)}`
      : `${FF() ? '<span class="lng">The lock word fits this theme. </span>One row is a 🚩 false flag.' : 'The lock word fits this theme<span class="lng">, and so do a few of the rows</span>.'} <b>${M.clue === 'end' ? 'The lock’s clue shows at the end.' : `The lock’s clue comes after ${m} more row${m === 1 ? '' : 's'}.`}</b>`) + '</span>';
  }
  let idleT = ''; // what the small line under the clue shows when there is no message
  function paintNote() { if (!msg.on) $('#xlMsg').innerHTML = idleT; }
  function paintClue() {
    const c = $('#xlCt'), r = R.act, cb = $('#xlCb'); cb.classList.toggle('lk', R.lk); idleT = '';
    $('#xlPrev').style.visibility = $('#xlNextR').style.visibility = R.over || R.lk || (left() < 2 && !canFlag()) ? 'hidden' : '';
    if (R.over || (r < 0 && !R.lk)) c.innerHTML = '';
    else if (R.lk) {
      if (FF()) { const lc = R.lbad ? -1 : lockCur(); c.innerHTML = `<span class="xl-lw">${[...R.P.s].map((ch, i) => { const f = fixed(i), v = f ? ch : R.lty[i]; return `<i class="${f ? 'k' : v ? (R.lbad ? ((R.lstay || R.lkeep).includes(i) ? 't' : 'q') : 't') : ''}${i === lc ? ' c' : ''}">${v || ''}</i>`; }).join('')}</span>`; }
      else c.innerHTML = `<span>🔒 ${clueOn() ? clueT(R.P.sc) : 'Guess the lock word'} <span class="xl-ln">(${nR()})</span></span>`;
      idleT = `+${left() * LOCK_PTS} now · ${tries(TRIES - R.ltry.length)} · tap a row: back`;
    } else {
      c.innerHTML = `<span>${clueT(R.P.rows[r].c)} <span class="xl-ln">(${W(r).length})</span></span>`;
      if (R.fin) idleT = '🚩 Last step: pick the false flag row, then tap Flag twice';
      else if (R.c2[r]) idleT = `or: ${clueT(R.P.rows[r].c2)}`;
      else if (R.by[r]) idleT = 'Solved · 🚩 Flag it if its gold letter is not in the lock word';
    }
    paintNote(); fitClue();
  }
  function fitClue() { // v21a (JM): the clue is as large as its card allows
    const c = $('#xlCt'), sp = c.firstElementChild; c.style.fontSize = ''; if (!sp || !playOn()) return;
    UI.fitText(sideBig() ? (innerHeight >= 900 ? 48 : 34) : side() ? 22 : innerWidth >= 700 ? 30 : 21, innerHeight < 340 ? 11 : 14, f => { c.style.fontSize = f + 'px'; }, () => sp.offsetHeight <= c.clientHeight - (side() ? 4 : 0) && sp.scrollWidth <= c.clientWidth);
  }
  bd.addEventListener('click', e => {
    if (!canPlay()) return;
    if (e.target.closest('[data-clr]')) { clearTyped(); return; }
    if (e.target.closest('[data-lock]')) { lockMode(!R.lk); return; }
    const row = e.target.closest('.xl-r'); if (!row) return;
    const r = +row.dataset.r; if (R.by[r] && !canFlag()) return;
    const b = e.target.closest('.xl-b'), j = b ? +b.dataset.j : -1, hand = j >= 0 && !R.lk && r === R.act && !known(r, j); // a second tap picks one box
    msg(''); if (r === R.act && R.bad[r]) settle(r); if (hand) R.raw[r] = null; pickRow(r, hand ? j : -1); render();
  });
  $('#xlPrev').addEventListener('click', () => step(-1));
  $('#xlNextR').addEventListener('click', () => step(1));

  // ---------- the buttons (coin buttons: two taps to buy, as in every game) and the drawn keyboard ----------
  const CB = (id, ic, nm, x) => `<button class="btn coinbtn${x || ''}" type="button" data-h="${id}"><span class="ic">${ic}</span><span class="nm">${nm}</span><span class="cp"></span></button>`;
  $('#xlBtns').innerHTML = CB('c2', '💬', 'Clue 2') + CB('let', '🔤', 'Letter') + CB('row', '🔑', 'Row') + CB('flag', '🚩', 'Flag', ' flagb') + CB('lock', '🔒', 'Lock', ' lockb');
  $('#xlTip').innerHTML = '<kbd>↑</kbd><kbd>↓</kbd> pick the row · <kbd>←</kbd><kbd>→</kbd> pick the box · <kbd>Enter</kbd> the lock · <kbd>Esc</kbd> clear, or back to the rows · <kbd>Space</kbd> pause';
  $('#xlKb').innerHTML = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM⌫'].map(r => `<div class="kd-kr">${[...r].map(c => `<button class="kd-k${c === '⌫' ? ' wide' : ''}" type="button" tabindex="-1" data-k="${c}"${c === '⌫' ? ' aria-label="Backspace"' : ''}>${c}</button>`).join('')}</div>`).join('');
  $('#xlKb').addEventListener('click', e => { const k = e.target.closest('[data-k]'); if (!k) return; if (k.dataset.k === '⌫') back(); else typeL(k.dataset.k); });
  const paid = () => M.mode === 'duel' || M.sHint === 'paid';
  const capLeft = () => M.mode === 'duel' ? HINT_CAP_DUEL - R.hints : Infinity;
  const price = id => paid() ? PRICE[id] : 0;
  function paintBtns() {
    if (!R || !M) return;
    const cl = capLeft();
    $$('#xlBtns [data-h]').forEach(b => {
      const id = b.dataset.h, cp = b.querySelector('.cp');
      if (id === 'lock') { cp.textContent = R.lock ? 'open' : R.fin ? 'solved' : jammed() ? 'jammed' : `+${left() * LOCK_PTS}`; b.classList.toggle('on', R.lk); b.classList.toggle('lit', !!R.lock || jammed()); b.disabled = R.over; return; }
      if (b.classList.contains('armed')) return;
      if (id === 'flag') { cp.textContent = R.flag >= 0 ? (R.flag === R.P.ff ? 'found' : 'used') : R.lock ? 'known' : `+${FLAG_OK} / −1`; b.disabled = !canFlag(); b.classList.toggle('on', R.fin); return; }
      const p = price(id);
      cp.innerHTML = p ? `🪙${p}${cl === Infinity ? '' : ` · ${cl}<span class="lf"> left</span>`}` : 'free';
      b.disabled = R.over || cl <= 0 || (R.act >= 0 && !!R.by[R.act]) || (id === 'c2' && R.act >= 0 && R.c2[R.act]);
    });
  }
  const HINT_TXT = { c2: '💬 A second clue', let: '🔤 One letter of this row', row: '🔑 Places this word (scores 1)' };
  const doHint = { // each returns what to run on the second tap, or null when the hint can't help here
    c2: r => () => { R.c2[r] = true; msg(''); render(); },
    let: r => {
      const o = fillB(r).filter(j => j !== gi(r)); if (!o.length || fillB(r).length < 2) { nudge('Only one box is left in this row', 1800, 'dup'); return null; }
      return () => { const j = o[rnd(o.length)]; R.shown[r].push(j); if (R.bad[r]) settle(r); else clearRow(r); render([r + '/' + j]); msg(`🔤 ${W(r)[j]} is in place`, 'clue', 1800); };
    },
    row: r => () => solve(r, 'hint', 1)
  };
  let armRow = -1;
  $('#xlBtns').addEventListener('click', e => {
    const b = e.target.closest('[data-h]'); if (!b || !canPlay()) return;
    const id = b.dataset.h, r = R.act;
    if (id === 'lock') { lockMode(!R.lk); return; }
    if (R.lk) { nudge('Go back to a row first (tap it)', 1800, 'dup'); return; }
    if (r < 0) return;
    if (id === 'flag') { // two taps, the second one for the same row; it is free, and there is one flag a lock
      if (!canFlag()) return;
      if (!b.classList.contains('armed') || armRow !== r) {
        if (b.classList.contains('armed')) UI.armTap(b, 0);
        armRow = r; UI.armTap(b, 0); const lab = b.querySelector('.arm-lab .al'); if (lab) lab.textContent = `Tap again\nrow ${r + 1}`;
        msg(`🚩 Flag row ${r + 1}? Right +${FLAG_OK}, wrong −1`, 'clue', 2800); return;
      }
      UI.armTap(b, 0); flagIt(r, 'me'); return;
    }
    if (R.by[r]) { nudge('Pick an open row first', 1600, 'dup'); return; }
    if (capLeft() <= 0) { nudge(`No hints left (${HINT_CAP_DUEL} per lock in a Duel)`, 2000, 'dup'); return; }
    const run = doHint[id](r); if (!run) { if (b.classList.contains('armed')) UI.armTap(b, 0); paintBtns(); return; }
    const p = price(id);
    if (!b.classList.contains('armed') || armRow !== r) { // the second tap must be for the same row
      if (b.classList.contains('armed')) UI.armTap(b, 0);
      if (p && UI.coins && UI.coins.bal < p) { UI.coins.spend(p, `${NM.xl} hint`); return; }
      armRow = r; UI.armTap(b, p);
      if (!p) { const lab = b.querySelector('.arm-lab .al'); if (lab) lab.textContent = 'Tap again\nfree'; }
      msg(`${HINT_TXT[id]} · tap again${p ? ` (🪙${p})` : ' (free)'}`, 'clue', 2600); return;
    }
    UI.armTap(b, 0);
    if (p && UI.coins && !UI.coins.spend(p, `${NM.xl} ${{ c2: 'Clue 2', let: 'Letter', row: 'Row' }[id]} hint`)) return;
    R.hints++; R.hintCoins += p; M.coins -= p;
    run(); paintBtns(); if (!R.over) save();
  });

  // ---------- the bar and the messages (one small line under the clue) ----------
  function paintGame() {
    const solo = M.mode === 'solo';
    $('#xlBot').classList.toggle('solo', solo);
    $('#xlBotAv').innerHTML = UI.avC(solo ? '🔒' : botAv());
    $('#xlBotNm').innerHTML = solo ? '<span class="t">Rows</span>' : `<span class="t">${esc(botNm())}</span><span class="lvl-pill" title="Challenge Level">${M.lv}</span>`;
    $('#xlBotNm').title = solo ? '' : `${botNm()}, Challenge Level ${M.lv}`;
    $('#xlMeAv').innerHTML = UI.meWin().av || '🙂';
    $('#xlMeNm').textContent = (UI.settings().name || '').trim() || 'You';
    $('#xlBotBp').hidden = solo;
    for (const p of ['#xlMePlus', '#xlBotPlus']) $(p).classList.remove('go'); // an old +points bubble must not replay
    paintPause();
  }
  function paintScores() {
    if (!R || !M) return;
    const duel = M.mode === 'duel', multi = M.rounds > 1;
    $('#xlMeSc').innerHTML = `${UI.fmtN(multi ? M.me + (R.over ? 0 : R.me) : R.me)}<small>pts</small>`;
    $('#xlBotSc').innerHTML = duel ? `${UI.fmtN(multi ? M.bot + (R.over ? 0 : R.bot) : R.bot)}<small>pts</small>` : `${doneN()}<small>of ${nR()}</small>`;
    $('#xlMeRd').textContent = multi ? `Lock ${M.no}: ${UI.fmtN(R.me)}` : '';
    $('#xlBotRd').textContent = multi && duel ? `Lock ${M.no}: ${UI.fmtN(R.bot)}` : '';
    $('#xlBar').classList.toggle('multi', multi);
    paintBotBar();
  }
  function paintBotBar() {
    const i = $('#xlBotBp i'); if (!i || !R || M.mode !== 'duel') return;
    const s = R.el / 1000, f = R.botNext > R.botFrom ? Math.max(0, Math.min(1, (s - R.botFrom) / (R.botNext - R.botFrom))) : 0;
    i.style.width = (R.over ? 0 : f * 100).toFixed(1) + '%';
  }
  function msg(html, kind, ms) { // v17a (JM CD-188: 1.4.3): under the clue, never on top of it
    const m = $('#xlMsg'); clearTimeout(msg.t); msg.on = !!html;
    if (html) m.innerHTML = `<span class="kc-mt ${kind || ''}"><span>${html}</span></span>`; else paintNote(); fitMsg();
    if (html && ms) msg.t = setTimeout(() => { msg.on = false; paintNote(); }, ms);
  }
  function fitMsg() { // v21a: a long message gets a smaller letter instead of a cut-off end
    const t = $('#xlMsg .kc-mt > span'); if (!t) return; const b = t.parentNode; b.style.fontSize = ''; b.classList.remove('two');
    for (let f = parseFloat(getComputedStyle(b).fontSize); t.scrollWidth > t.clientWidth + 1; f -= 0.5) { if (f < 11) { b.classList.add('two'); break; } b.style.fontSize = f + 'px'; }
  }
  function nudge(t, ms, kind) { msg(t, kind || 'bad', ms || 1600); snd('bounce'); }
  function plus(sel, t) { const e = $(sel); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }

  // ---------- ⏸ Pause (in the clock, as in every game) ----------
  function setPause(on) {
    if (!R || R.over) return;
    R.paused = !!on;
    if (on) $$('#crosslock .btn.armed').forEach(b => UI.armTap(b, 0));
    paintPause();
  }
  function paintPause() {
    const p = !!(R && R.paused);
    boardEl.classList.toggle('paused', p); $('#xlCb').classList.toggle('paused', p); $('#xlStrip').classList.toggle('paused', p); $('#xlPz').hidden = !p;
    $('#xlClkIco').textContent = p ? '▶️' : '⏸️';
    const b = $('#xlClock'); b.title = p ? 'Resume' : 'Pause: tap the clock (the clock stops and the lock is hidden)'; b.setAttribute('aria-label', (p ? 'Resume, ' : 'Pause, ') + 'clock');
  }
  $('#xlClock').addEventListener('click', () => setPause(!(R && R.paused)));
  $('#xlPz').addEventListener('click', () => setPause(false));

  // ---------- the clock; the Bot ----------
  let lastT = performance.now(), lastSec = -1, flashSec = 0;
  function tick(dt) {
    if (!R || !M) return;
    if (dt && playOn() && !R.over && !R.paused && !modalOpen() && !document.hidden) R.el += dt;
    const sec = Math.floor(R.el / 1000), T = M.timer, rem = T ? Math.max(0, T - sec) : sec;
    if (!playOn()) return;
    $('#xlClk').textContent = fmt(rem);
    const c = $('#xlClock'); c.classList.toggle('y', !!T && rem <= 15 && rem > 10 && !R.over); c.classList.toggle('r', !!T && rem <= 10 && !R.over);
    if (M.mode === 'duel' && !R.over && !R.paused && !modalOpen() && R.botNext && R.el / 1000 >= R.botNext) { if (botMove() && !R.over) botSchedule(); }
    if (T && !R.over && rem !== lastSec && rem > 0 && rem <= 15 && dt && !R.paused) snd(rem <= 10 ? 'tock' : 'tick');
    setFlash(T && !R.over && !R.paused ? rem : 0);
    lastSec = rem;
    paintBotBar();
    if (T && rem <= 0 && !R.over) { setFlash(0); msg("⏱ Time's up", 'bad'); endRound('time'); }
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

  // ---------- the end of a lock (and of the game) ----------
  function endRound(why) {
    if (!R || R.over) return;
    R.over = true; R.paused = false; R.lk = false; clearLock(); setFlash(0);
    $$('#crosslock .btn.armed').forEach(b => UI.armTap(b, 0));
    const duel = M.mode === 'duel', T = M.timer, sec = Math.floor(R.el / 1000), rem = T ? Math.max(0, T - sec) : 0;
    R.all = why === 'done'; R.win = Math.sign(R.me - R.bot);
    M.me += R.me; M.bot += R.bot; M.hints += R.hints; M.time += sec;
    M.list2.push({ me: R.me, bot: R.bot, mine: mineN(), all: nR(), ok: R.all, early: R.lock === 'me' ? R.lockN : 0, nm: R.P.s, th: R.P.theme });
    R.earn = 0; R.speed = 0; R.newBest = false; R.time = sec;
    if (T && R.all && rem > 0 && (duel ? R.win > 0 : M.sHint === 'paid')) R.speed = Math.min(rem, Math.floor(SPEED_PER_MIN * T / 60));
    if (M.no >= M.rounds) M.done = true;
    st.rows += mineN(); if (!R.hints) { if (M.th) st.bestT = Math.max(st.bestT, R.me); else st.best = Math.max(st.best, R.me); }
    if (M.done) {
      st.games++;
      if (duel) {
        st.matches++; if (M.me > M.bot) st.won++; else if (M.me === M.bot) st.drawn++;
        R.earn = M.me > M.bot ? WIN : M.me === M.bot ? DRAW : 0;
        if (R.earn && UI.coins) UI.coins.add(R.earn, `${NM.xl}: Duel ${R.earn === WIN ? 'won' : 'drawn'}`);
      } else {
        if (!M.hints) st.clean++;
        const key = bestKey(M), old = st.sb[key], now = { pts: M.me, t: M.time };
        if (key && !M.hints && M.list2.every(r => r.ok) && (!old || now.pts > old.pts || (now.pts === old.pts && now.t < old.t))) { st.sb[key] = now; R.newBest = true; }
        if (R.newBest && M.sHint === 'paid') { R.earn = SOLO_BEST; if (UI.coins) UI.coins.add(SOLO_BEST, `${NM.xl}: Solo new best`); }
      }
    }
    if (R.speed && UI.coins) UI.coins.add(R.speed, `${NM.xl}: speed (${rem} sec left)`);
    M.coins += R.earn + R.speed;
    saveSt(); history(); save(); UI.lobby();
    const won = duel ? (M.done ? M.me > M.bot : R.win > 0) : R.all;
    if (!M.done) snd('word'); else snd(won ? 'win' : duel && M.me === M.bot ? 'draw' : 'lose');
    paintClue(); paintScores(); paintBtns();
    if (won && M.done && !night() && !reduceMotion()) confetti();
    later(() => { if (playOn()) showRes(); }, 1900);
  }
  function confetti() {
    const c = document.createElement('div'); c.className = 'kr-confetti';
    c.innerHTML = Array.from({ length: 40 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:${['#f5b300', '#2c6bd8', '#1e9e4a', '#e0457b', '#7b4fc4'][k % 5]};animation-delay:${(Math.random() * 0.5).toFixed(2)}s"></i>`).join('');
    document.body.appendChild(c); setTimeout(() => c.remove(), 2600);
  }
  const midGame = () => !M.done && M.rounds > 1;
  function winHtml() {
    const a = M.me, b = M.bot, duel = M.mode === 'duel', hi = `${UI.fmtN(Math.max(a, b))}–${UI.fmtN(Math.min(a, b))}`;
    if (midGame()) {
      const lab = `<span class="r">Lock ${M.no} of ${M.rounds}</span>`;
      return `<span class="kc-lead" role="status">${lab}<b>${!duel ? `So far: ${plural(a, 'point')}` : `${a > b ? 'You lead' : a < b ? `${esc(botNm())} leads` : 'Tied'}: ${hi}`}</b></span>`;
    }
    if (duel) {
      if (a === b) return UI.winLine({ draw: true, score: hi });
      return UI.winLine(a > b ? Object.assign(UI.meWin(), { score: hi }) : { av: botAv(), who: esc(botNm()), score: hi });
    }
    const whole = M.list2.every(r => r.ok), n = M.list2.length, big = R.newBest ? 'NEW BEST!' : whole ? (n > 1 ? 'ALL LOCKS OPEN!' : 'LOCK OPENED!') : "TIME'S UP", sc = plural(a, 'pt');
    return `<span class="ob-h" role="status" aria-label="${big}, ${sc}"><span class="ob-line" aria-hidden="true"><span class="ob-av">${UI.meWin().av || ''}</span><b class="ob-v">${big}</b><span class="ob-sym">${R.newBest ? '🏆' : whole ? '🔓' : '🔒'}</span><span class="ob-sc">${sc}</span></span></span>`;
  }
  const goldWord = x => [...x.w].map((c, j) => j === x.i ? `<i>${c}</i>` : c).join('');
  const lockLine = () => R.lock === 'me' ? `you opened it ${plural(R.lockN, 'row')} early: +${R.lockN * LOCK_PTS}` : R.lock === 'bot' ? `${esc(botFirst())} opened it ${plural(R.lockN, 'row')} early: +${R.lockN * LOCK_PTS}` : R.all ? 'opened by the last row (no bonus)' : 'still locked';
  const flagLine = () => R.flagBy === 'bot' ? `🚩 ${esc(botFirst())} found the false flag: +${FLAG_OK}` : R.flagBy === 'me' ? (R.flag === R.P.ff ? `🚩 You found the false flag: +${FLAG_OK}` : `🚩 Wrong flag (row ${R.flag + 1})${R.fpts ? ': −1' : ''}`) : '🚩 Flag not used';
  function history() {
    if (!UI.history) return;
    const duel = M.mode === 'duel', multi = M.rounds > 1;
    const rows = M.list2.map(r => `<tr><td>${r.nm}${r.early ? ' 🔓' : ''}${r.th ? ` <small>${thIc(r.th)} ${esc(r.th)}</small>` : ''}</td><td>${UI.fmtN(r.me)}</td>${duel ? `<td>${UI.fmtN(r.bot)}</td>` : ''}<td>${r.mine} of ${r.all}</td></tr>`).join('');
    const lastL = R.P.rows.map((x, r) => `<b>${x.w}</b> (${clueT(x.c)}${R.by[r] === 'bot' ? ' ' + botAv() : R.by[r] === 'hint' ? ' 🔑' : R.by[r] ? '' : ' ✗'}${r === R.P.ff ? ' 🚩 false flag' : ''})`).join(' · ');
    const body = `<div class="${midGame() ? 'kc-hist-over' : 'overbar kc-hist-over'}">${winHtml()}</div>
      <table class="score-table kc-hist-t"><tr><th>Lock</th><th>You</th>${duel ? `<th>${esc(botFirst())}</th>` : ''}<th>Your rows</th></tr>${rows}
      ${multi ? `<tr class="total"><td>Game</td><td>${UI.fmtN(M.me)}</td>${duel ? `<td>${UI.fmtN(M.bot)}</td>` : ''}<td></td></tr>` : ''}</table>
      <p class="help-note">${multi ? 'Last lock' : 'The lock'}: <b>${R.P.s}</b> (${clueT(R.P.sc)}), ${lockLine()}</p><p class="help-note">${lastL}${FF() ? ` · ${flagLine()}` : ''}${M.hints ? ` · 💡 ${plural(M.hints, 'hint')}` : ''}</p>`;
    const res = duel ? (M.me > M.bot ? 'won' : M.me === M.bot ? 'drawn' : 'lost') : '', no = `Lock ${M.no} of ${M.rounds}`;
    const entry = {
      g: 'xl', win: duel ? (M.done ? M.me > M.bot : M.me >= M.bot) : M.list2.every(r => r.ok),
      title: `${NM.xl} · ${duel ? (M.done ? 'Duel ' + res : no) : M.done ? 'Solo' : no}`,
      sub: [duel ? `vs ${botNm()} · Challenge Level ${M.lv}` : `Solo · Challenge Level ${M.lv}`, M.th ? `Themes: ${multi ? 'mixed' : R.P.theme}` : '', plural(M.rounds, 'lock'), timerName(M.timer)].filter(Boolean).join(' · '),
      score: (duel ? `${UI.fmtN(M.me)}–${UI.fmtN(M.bot)}` : plural(M.me, 'point')) + (!duel && M.hints ? ` · ${plural(M.hints, 'hint')}` : ''),
      coins: M.coins, html: body, pts: M.me, res: duel && M.done && M.me === M.bot ? 'tie' : undefined
    };
    if (!M.histT || !UI.history.put) M.histT = UI.history.add(entry) || 0;
    else UI.history.put(M.histT, entry);
  }

  // ---------- results ----------
  function showRes() {
    if (!R || !R.over) return;
    UI.showScreen('crosslock'); part('xlRes');
    const duel = M.mode === 'duel', multi = M.rounds > 1;
    setHead(multi ? `Results · ${M.no} of ${M.rounds}` : `${duel ? 'Duel' : 'Solo'} · results`);
    $('#xlWin').classList.toggle('overbar', !midGame());
    $('#xlWin').innerHTML = winHtml();
    $('#xlScore').hidden = !multi; if (multi) $('#xlScore').innerHTML = scoreCard();
    const host = u => u.split('/')[0].replace(/^(www|en)\./, ''), srcs = a => a ? `<span class="xl-src">Sources: ${a.map(u => `<a href="https://${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(host(u))}</a>`).join(' · ')}</span>` : '';
    const more = (u, w, inner, say) => `<a class="xl-more" href="https://${esc(u)}" target="_blank" rel="noopener noreferrer" aria-label="Read more about ${w} (opens a website in a new tab)">${inner}<span class="rm">Read more${say || ''} <span aria-hidden="true">↗</span></span></a>`; // v21a (JM): one page about the answer itself
    const lm = R.P.th && (R.P.sm || (R.P.sl && R.P.sl[1])); $('#xlRMore').innerHTML = lm ? more(lm, R.P.s, '', ' about ' + R.P.s) : ''; const til = [...R.P.s].map(c => `<i>${c}</i>`).join('');
    $('#xlRLock').innerHTML = lm ? `<a href="https://${esc(lm)}" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true">${til}</a>` : til; $('#xlRMore').hidden = !lm; $('#xlRTip').hidden = !lm;
    $('#xlRClue').innerHTML = `${R.P.th ? `<span class="xl-rth">${thIc(R.P.theme)} ${esc(R.P.theme)}</span>` : ''}<b>${clueT(R.P.sc)}</b> · ${lockLine()}${srcs(R.P.sl)}`;
    const coinsTxt = [R.earn ? (duel ? `Duel ${R.earn === WIN ? 'win' : 'draw'} +${R.earn}` : `New best +${R.earn}`) : duel && M.done ? 'No win coins' : '', R.lockCoins ? `Lock +${R.lockCoins}` : '', R.speed ? `Speed +${R.speed}` : '', R.hintCoins ? `Hints −${R.hintCoins}` : ''].filter(Boolean).join(' · ')
      || (duel ? 'Win coins come at the end of the game' : M.sHint === 'paid' ? 'No coins this lock' : 'Solo with free hints: only an early lock pays');
    const bk = bestKey(M), pill = (e, t, mk) => `<span class="kc-pill${mk ? ' mk' : ''}"><span class="e">${e}</span> ${t}</span>`;
    $('#xlSum').innerHTML = pill('⏱', fmt(R.time) + (M.timer ? ' of ' + fmt(M.timer) : '')) + pill('🔤', `${mineN()} of ${plural(nR(), 'row')}`)
      + pill('✔', `${R.pts.filter((p, r) => p === 3 && R.by[r] === 'me').length} on the first try`)
      + (!duel && bk ? pill('🏆', `Best, level ${M.lv} (no hints): ${bestTxt(st.sb[bk])}`, R.newBest) : '')
      + (FF() ? `<span class="kc-pill">${flagLine()}</span>` : '') + pill('💡', plural(R.hints, 'hint')) + `<span class="kc-pill">🪙 ${coinsTxt}</span>` + UI.coinBal();
    const who = b => b === 'bot' ? `<span class="e">${botAv()}</span> ${esc(botFirst())}` : b ? `<span class="e">${UI.meWin().av || '🙂'}</span> You` : 'Nobody';
    $('#xlRList').innerHTML = R.P.rows.map((x, r) => {
      const b = R.by[r], nt = b === 'hint' ? ' · 🔑 Row' : R.miss[r].length ? ` · ${b === 'me' ? tries(R.miss[r].length + 1) : 'tried'}: ${R.miss[r].join(', ')}` : '';
      return `<div class="km-rp ks-rp ${b === 'hint' ? 'me' : b || 'none'}"><span class="wh"><b>${R.pts[r]}</b>${who(b)}</span><span class="an">${x.sl ? more(x.m || x.sl[1], x.w, `<span class="w">${goldWord(x)}</span>`) : goldWord(x)}${r === R.P.ff ? ' <small>🚩 false flag: its gold letter is not in the lock word</small>' : ''}</span><span class="cl">${clueT(x.c)}${R.c2[r] ? ` · or: ${clueT(x.c2)}` : ''}${nt}${x.t ? ` <span class="xl-rt">${thIc(x.t)} ${esc(x.t)}</span>` : ''}${srcs(x.sl)}</span></div>`;
    }).join('');
    $('#xlNext').textContent = M.done ? '🆕 New Game' : '▶ Next lock';
    requestAnimationFrame(() => UI.fitOver($('#xlWin')));
    $('#xlRMain').scrollTop = 0;
  }
  function scoreCard() {
    const duel = M.mode === 'duel', big = duel ? `<div class="kc-big"><div class="me"><span>You</span><b>${UI.fmtN(M.me)}</b></div><span class="lab">${M.done ? 'Final game total' : 'Game total'}</span><div class="them"><b>${UI.fmtN(M.bot)}</b><span>${esc(botFirst())}</span></div></div>` : '';
    let a = 0, b = 0, h = '';
    for (let k = 0; k < M.rounds; k++) {
      const r = M.list2[k], g = on => duel && on ? ' class="rb"' : '';
      if (!r) { h += `<tr class="todo"><td>Lock ${k + 1}</td><td>–</td>${duel ? '<td>–</td>' : ''}<td></td></tr>`; continue; }
      a += r.me; b += r.bot;
      h += `<tr class="${k === M.list2.length - 1 ? 'now' : ''}"><td>${r.nm}</td><td${g(r.me > 0 && r.me >= r.bot)}>${UI.fmtN(r.me)}</td>${duel ? `<td${g(r.bot > 0 && r.bot >= r.me)}>${UI.fmtN(r.bot)}</td><td>${UI.fmtN(a)}–${UI.fmtN(b)}</td>` : `<td>${r.mine} of ${r.all}</td>`}</tr>`;
    }
    return big + `<table class="score-table kc-rtab"><tr><th>Lock</th><th>You</th>${duel ? `<th>${esc(botFirst())}</th><th>Running</th>` : '<th>Rows</th>'}</tr>${h}<tr class="total"><td>Game total</td><td>${UI.fmtN(M.me)}</td>${duel ? `<td>${UI.fmtN(M.bot)}</td>` : ''}<td></td></tr></table>`;
  }
  $('#xlNext').addEventListener('click', () => { if (M && !M.done) { newRound(); save(); showPlay(); } else start(); });
  $('#xlResLobby').addEventListener('click', goLobby);
  $('#xlResSetup').addEventListener('click', showSetup);

  // ---------- keys (computers) ----------
  const inField = e => e.target && e.target.closest && e.target.closest('input, select, textarea');
  document.addEventListener('keydown', e => { // on the results, Enter twice = ▶ Next lock (or 🆕 New Game), the suite standard
    if (e.key !== 'Enter' || !screenOn() || $('#xlRes').hidden || modalOpen() || e.repeat || inField(e)) return;
    e.preventDefault();
    if (UI.armEnter) UI.armEnter($('#xlNext')); else $('#xlNext').click();
  });
  document.addEventListener('keydown', e => { if (screenOn() && !$('#xlRes').hidden && !modalOpen() && UI.scrollList) UI.scrollList(e, $('#xlRList')); });
  document.addEventListener('keydown', e => {
    if (!playOn() || !R || R.over || modalOpen() || e.ctrlKey || e.metaKey || e.altKey || inField(e)) return;
    const k = e.key;
    if (k === ' ') { e.preventDefault(); if (!e.repeat) setPause(!R.paused); return; }
    if (R.paused) return;
    if (k === 'Enter') { e.preventDefault(); if (!e.repeat) lockMode(!R.lk); return; }
    if (k === 'Escape') { if (R.lk) { e.preventDefault(); lockMode(false); } else if (clrRow() >= 0) { e.preventDefault(); clearTyped(); } return; }
    if (k === 'Backspace') { e.preventDefault(); back(); return; }
    if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); if (R.lk) lockMode(false); else step(k === 'ArrowUp' ? -1 : 1); return; }
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault(); const r = R.act; if (R.lk || r < 0) return;
      if (R.bad[r]) settle(r); const o = openB(r), i = o.indexOf(curAt()), n = o.length; if (!n) return; R.raw[r] = null;
      R.cu = o[k === 'ArrowLeft' ? (i <= 0 ? n - 1 : i - 1) : (i + 1) % n]; msg(''); render(); return;
    }
    if (/^[a-z]$/i.test(k) && !e.repeat) {
      e.preventDefault(); const c = k.toUpperCase(), b = $(`#xlKb [data-k="${c}"]`);
      if (b) { b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 120); }
      typeL(c);
    }
  });

  // ---------- layout: rows as tall and boxes as wide as the board allows ----------
  // v21a (JM: "the PLAY GRID is getting squashed"): the board comes first. Every row shows in full, with tiles as close to square as the window allows
  function fitGrid() { // returns the tile's shorter side
    if (!R) return 0;
    const big = SEC.classList.contains('xl-big'), hd = dens > 1 || innerHeight < 660 ? (big ? 39 : 31) : big ? 40 : 34, gut = big ? 48 : 37, xw = big ? 42 : innerWidth < 340 ? 26 : 32, bw = bd.clientWidth - 16 - gut - xw, bh = bd.clientHeight - 14 - hd, C = cols();
    const top = big ? (innerHeight >= 900 ? 78 : 60) : 46, rowH = Math.max(18, Math.min(top, Math.floor(bh / nR()))), wide1 = Math.floor(bw / C), wide2 = Math.floor((bw - Math.max(200, bw * 0.32)) / C), cl = big && wide2 >= Math.min(38, rowH); // the clues beside the rows show only when the tiles stay wide enough
    const bx = Math.min(rowH + 6, cl ? wide2 : wide1), rh = Math.min(rowH, Math.round(bx * 1.25)), cw = cl ? Math.max(0, Math.min(400, bw - bx * C - 6)) : 0, set = (k, v) => bd.style.setProperty(k, v);
    set('--rh', rh + 'px'); set('--bx', bx + 'px'); set('--cols', C); set('--gut', gut + 'px'); set('--xw', xw + 'px'); set('--gc', leftCols()); set('--hd', hd + 'px'); set('--cw', cw + 'px'); SEC.classList.toggle('xl-cn', cw < 300); SEC.classList.toggle('xl-nc', !cl);
    return Math.min(rh, bx);
  }
  function view(sd, d) {
    const c = SEC.classList; sideV = sd; dens = d; $('#xlCb').style.minHeight = '';
    c.toggle('km-wide', wide() && !sd); c.toggle('xl-side', sd); c.toggle('xl-big', innerWidth >= 700 && (!sd || sideBig())); c.toggle('xl-short', sd && innerHeight < 760);
    for (let k = 1; k < 4; k++) c.toggle('xl-d' + k, d >= k);
    return fitGrid();
  }
  function column(from) { // one column: tighten the parts around the board, step by step, until the tiles are large enough
    const goal = Math.min(innerWidth >= 700 ? 46 : 32, Math.floor((innerWidth - (innerWidth >= 700 ? 130 : 105)) / cols()));
    for (let d = from || 0; ; d++) { const t = view(false, d); if (t >= goal || d === 3) return t; }
  }
  let rcKey = '', rcF = 17, rcSm = {};
  function fitRows() { // the clues beside the rows: one size that fits the usual ones; a long clue gets its own
    if (SEC.classList.contains('xl-nc') || !SEC.classList.contains('xl-big')) return;
    const T = [...bd.querySelectorAll('.xl-c .xl-t')], h = parseFloat(bd.style.getPropertyValue('--rh')) - 1, k = [h, bd.style.getPropertyValue('--cw'), ...T.map(t => t.parentNode.textContent.length)].join(), fits = t => t.offsetHeight <= h;
    if (k !== rcKey) {
      rcKey = k; rcSm = {}; T.forEach(t => { t.style.fontSize = ''; });
      rcF = UI.fitText(innerHeight >= 900 ? 19 : 17, 13, f => bd.style.setProperty('--ct', f + 'px'), () => T.every(t => t.textContent.length > 46 || fits(t)));
      T.forEach((t, i) => { if (!fits(t)) rcSm[i] = UI.fitText(rcF - 1, 10, f => { t.style.fontSize = f + 'px'; }, () => fits(t)); });
    } else { bd.style.setProperty('--ct', rcF + 'px'); for (const i in rcSm) T[i].style.fontSize = rcSm[i] + 'px'; }
  }
  function spare() { // height the board cannot use (its tiles are as wide as they can be) goes to the clue
    const cb = $('#xlCb'), v = n => parseFloat(bd.style.getPropertyValue(n)) || 0, x = Math.min(innerWidth >= 700 ? 60 : 34, bd.clientHeight - 14 - v('--hd') - v('--rh') * nR() - 4);
    if (x > 5) { cb.style.minHeight = cb.offsetHeight + x + 'px'; fitGrid(); }
  }
  function fit() {
    if (!screenOn()) return;
    const c = SEC.classList; c.toggle('km-phone', innerWidth < 500); c.toggle('xl-th', thOn()); c.toggle('xl-tiny', innerWidth < 340);
    if (!$('#xlPlay').hidden && R) {
      const k = [innerWidth, innerHeight, nR(), cols(), thOn()].join();
      const same = k === vKey, was = same && !sideV ? dens : 0; if (!same) { vKey = k; const can = innerWidth >= 540 && innerWidth > innerHeight * 0.9, one = can ? column() : 0; sideV = can && ((innerWidth >= 1000 && innerWidth > innerHeight) || view(true, 0) >= one * 0.9); }
      if (sideV) view(true, 0); else { column(was); spare(); } // during a round it never loosens again, so nothing jumps
      fitRows(); fitClue(); fitMsg(); keepInView();
    } else { sideV = false; vKey = ''; c.toggle('km-wide', wide()); c.toggle('xl-big', innerWidth >= 700); for (const x of ['xl-side', 'xl-short', 'xl-d1', 'xl-d2', 'xl-d3']) c.remove(x); }
    if (!$('#xlRes').hidden && R && R.over) UI.fitOver($('#xlWin'));
  }
  window.addEventListener('resize', fit);

  // ---------- header and Lobby ----------
  $('#xlMenu').addEventListener('click', goLobby);
  $('#xlNewG').addEventListener('click', newGame);
  $('#xlSet').addEventListener('click', () => { save(); showSetup(); });
  $('#xlHelp').addEventListener('click', help);
  $('#xlCard').addEventListener('click', e => { if (!e.target.closest('button')) showSetup(); });
  $('#xlResumeBtn').addEventListener('click', () => { if (unfinished()) showPlay(); });
  $('#xlNewBtn').addEventListener('click', newGame);
  $('#xlSetupBtn').addEventListener('click', showSetup);

  // ---------- How To Play ----------
  function help() {
    const sec = UI.helpSec;
    openModal(`<h2 class="mk-title">How To Play ${NM.xl} <span class="chip">${UI.APP_VER}</span></h2>
      <p>Every row hides a word with its own clue. The <b>gold column</b> that runs down through the rows is a <b>lock</b>: it spells a <b>secret word</b>. Solve all the rows, and open the lock early if you can.</p>
      <p class="help-note">Tap a heading to open it.</p>
      ${sec('The Basics', `
        <li>Open ${NM.xl} from its card in the ${NM.suite} Lobby: <b>🆕 New Game</b> starts at once with your last settings, <b>⚙ Setup</b> (or a tap on the card) shows the settings first, and <b>▶ Resume</b> appears while a game is unfinished.</li>
        <li><b>Solving a row:</b> tap a row, and its clue shows in the clue bar (on a tablet or a computer, every clue also sits beside its row). <b>‹</b> and <b>›</b> step through the open rows.</li>
        <li><b>Typing:</b> type only the missing letters, or simply the whole word. It is checked as soon as the last box is filled. If a word is wrong, only the <b>wrong letters</b> come out and the right ones stay (Setup › More options can clear the whole word instead). Tap a box of the row you are on to fill just that box. <b>⌫</b> takes back one letter, the <b>✕</b> at the end of the row takes back all you typed.</li>
        <li><b>[5]</b> beside a row is its number of letters. <b>Colors:</b> your Tile Color (cream by default) = given or lent, blue = you are typing, green = your row, purple = the Bot's row, gold = the lock.</li>`)}
      ${sec('🪐 Themes: fact clues', `
        <li><b>Setup › Clues › Themes</b> plays the same game with a twist: every clue is a <b>true fact</b>, and the lock word always fits a <b>theme</b>, such as Space or Food. Pick one, or leave it on <b>🎲 Random</b>.</li>
        <li>The <b>gold strip</b> above the rows shows the theme. Once half the rows are solved, it also shows the lock word's own fact.</li>
        <li>Most locks also have <b>two or three rows</b> from the lock's theme, and never more. The other rows can be about anything.</li>
        <li><b>💬 Clue 2</b> shows a short second clue of one to three words.</li>
        <li><b>Read more:</b> on the results, tap the lock word or any answer to open a page about it. The two sources of every fact are listed too. They open in a new tab and need the internet.</li>
        <li>In a Duel the Bot takes 25% longer for each row, because facts take longer to read. Themes keeps its own unfinished game and its own bests.</li>`)}
      ${sec('🚩 The false flag (Themes, Challenge Levels 8–10)', `
        <li>These locks have one extra row. Its fact is true, but its gold letter is <b>not</b> part of the lock word: 8 gold letters, 7 of them real.</li>
        <li><b>🚩 Flag:</b> tap the row you suspect (solved rows too), then tap Flag twice. Right: <b>+${FLAG_OK}</b>. Wrong: <b>−1</b> (never below 0). You have one flag a lock.</li>
        <li>For the lock, type the word into its own boxes in the clue bar, because you can't yet know which gold letter is extra.</li>
        <li>Once the lock opens, the false letter turns gray and the flag is over. If every row is solved first, finding the false flag is the last step; in a Duel the Bot may find it before you.</li>`)}
      ${sec('Lent letters', `
        <li>A solved row <b>lends</b> some of its letters to other rows that have the same letter, the emptiest rows first. So every row you solve helps with the next.</li>
        <li>Up to 3 letters at Challenge Levels 1–3, up to 2 at levels 4–9, and 1 at level 10 (Setup › More options changes it).</li>
        <li>The gold boxes never get a lent letter, and the last open box of a row is always yours to fill.</li>`)}
      ${sec('🔒 Opening the lock', `
        <li>Tap <b>🔒 Lock</b> (or the lock itself) at any time and type the secret word straight into the gold column. It is free.</li>
        <li><b>Right:</b> <b>${LOCK_PTS} points</b> for every row still open, plus <b>🪙1</b> a row (${LOCK_COINS} at most), and every gold box fills in. Then you go on with the rows.</li>
        <li><b>Wrong:</b> you have <b>${TRIES} tries</b>. After the last one the lock jams, and only the rows can open it.</li>
        <li><b>Right letters in a wrong guess:</b> at Challenge Levels 1–3 all of them stay in place. From level 4 fewer and fewer stay, and at level 10 none do. The message says how many; the letters that go back out turn gray, right or wrong.</li>
        <li><b>Letters that make no word</b> cost no try when enough of the ones you just typed are right: half at levels 1–3, more as the level rises. At level 10 every guess counts.</li>
        <li>The secret word's <b>own clue</b> shows once half the rows are solved (Setup › More options: from the start, or only at the end).</li>
        <li>When the last row opens the lock, there is no bonus.</li>`)}
      ${sec('Solo and Duel', `
        <li><b>🧩 Solo</b>, the calm default: no Bot, at your own pace (Untimed unless you pick a timer). Your best at each Challenge Level is kept, for games with no hints.</li>
        <li><b>⚔ Duel:</b> you and the Bot work on the <b>same rows</b>. A row the Bot takes turns purple and scores ${BOT_PTS} for the Bot; its lent letters help you too. More points win.</li>
        <li>The Bot never takes the row you have started typing, unless it is the last one. From level 4 it may open the lock when few rows are left.</li>
        <li>Each Challenge Level has its own rival (Benny Bear at 1 … Professor Hoot at 10); the thin purple line under it fills toward its next move. How long it waits changes every time: ${LV[1].bot.join(' to ')} seconds at level 1, ${LV[3].bot.join(' to ')} at level 3, ${LV[7].bot.join(' to ')} at level 7 and ${LV[10].bot.join(' to ')} at level 10. While you type a guess at the lock, it waits for you: up to ${WAIT(3)} seconds at levels 1–3, ${WAIT(7)} at level 7 and ${WAIT(10)} at level 10.</li>`)}
      ${sec('Challenge Levels', `
        <li><b>1 · Apprentice</b> to <b>10 · Master</b> (3 is the standard). The level sets the number of rows (6 to 8), the word lengths (3–5 letters at first, 5–8 at the top), how hard the words and clues are, the letters given at the start (none from level 6), the letters lent, and the Bot's pace.</li>
        <li>Solo bests count only with Auto lent letters and without the lock clue from the start.</li>`)}
      ${sec('Points', `
        <li>A row solved on the first try scores <b>3</b>, after one wrong word <b>2</b>, then <b>1</b>. Letters that make no word cost nothing when enough of the ones you just typed are right (half at levels 1–3, more as the level rises; at level 10 they always count). The same wrong word twice costs nothing.</li>
        <li>A row placed with 🔑 scores 1. The Bot scores ${BOT_PTS} a row. The lock scores ${LOCK_PTS} for every row still open.</li>`)}
      ${sec('Hints', `
        <li>Hint buttons take <b>two taps</b>, as every coin button does: the first shows the price, the second uses it. They work on the row you are on.</li>
        <li><b>💬 Clue 2</b> (🪙${PRICE.c2}) shows a second clue. <b>🔤 Letter</b> (🪙${PRICE.let}) opens one letter. <b>🔑 Row</b> (🪙${PRICE.row}) places the word.</li>
        <li>A Duel allows <b>${HINT_CAP_DUEL} hints per lock</b>. In Solo, hints are <b>free</b> (Setup › More options › Solo Hints: Paid makes them cost coins).</li>`)}
      ${sec('Timer and Pause', `
        <li><b>Untimed</b> by default (the clock counts up). Pick 2, 3 or 5 minutes per lock for a challenge: in the last 15 seconds the board flashes <b>yellow</b> (15 to 11), then <b>red</b> (10 to 1), with a tick each second. When time runs out, the lock ends.</li>
        <li><b>⏸ Pause lives in the clock</b>: tap the clock (or press <b>Space</b>) to stop it (and the Bot) and hide the lock. Tap anywhere on the board to resume.</li>`)}
      ${sec('Coins', `
        <li>In a Duel: a game won pays <b>🪙${WIN}</b>, a draw <b>🪙${DRAW}</b>.</li>
        <li><b>Opening the lock early</b> pays 🪙1 for every row still open (${LOCK_COINS} at most). In Solo with free hints it pays only if you used no hint on that lock.</li>
        <li><b>Speed coins</b>: finish a timed lock early (and ahead of the Bot in a Duel), and every second left pays <b>🪙1</b> (never more than ${SPEED_PER_MIN} per minute of the clock). In Solo, only with Paid hints.</li>
        <li>Solo with <b>Paid</b> hints: a new best pays <b>🪙${SOLO_BEST}</b>.</li>`)}
      ${sec('Setup', `
        <li><b>Clues</b> (Classic or Themes), <b>Play</b> (Solo or Duel), <b>Challenge Level</b>, <b>Timer</b>, <b>Tile Colors</b> (nine looks for the given and lent letters) and <b>Button Colors</b>.</li>
        <li>Under <b>▸ More options</b>: Lock word's clue, Letters lent per row, Locks per game (1 or 3), After a wrong word and Solo Hints (Free / Paid).</li>
        <li>Every lock is made fresh from our Lexicon, and a secret word doesn't come back for at least ${RECENT_S} locks. In Themes, the words you saw longest ago come back first.</li>`)}
      ${sec('Keys (computers)', `
        <li>Type the letters · <b>↑</b> / <b>↓</b> pick the row · <b>←</b> / <b>→</b> pick the box · <b>Backspace</b> deletes · <b>Enter</b> goes to the lock · <b>Esc</b> clears what you typed (in the lock: goes back to the rows) · <b>Space</b> pause · on the results, <b>Enter twice</b> = the next lock or a New Game.</li>`)}
      ${sec('Results and Your Stats', `
        <li>The results show the one-row win report, the secret word with its clue, your time, hints and coins, and every row with its clue and who got it.</li>
        <li>Games, Duels won, your best lock score (without hints), locks opened early and your Solo bests are kept on this device. Every game also goes into <b>📜 Game History</b>.</li>`)}
      <div class="row"><button class="btn primary" data-a="close">OK</button></div>`);
    $('#sheet').onclick = e => { if (UI.helpClick && UI.helpClick(e)) return; if (e.target.closest('[data-a="close"]')) closeModal(); };
  }

  window.CrossLock = {
    setup: showSetup,
    newGame,
    help,
    lobby: () => ({
      games: st.games, played: st.matches, pct: st.matches ? Math.round(100 * st.won / st.matches) : 0, best: bestL(),
      unf: unfinished() ? unfText() : '', last: lastLine(), fresh: !st.games
    }),
    _M: () => M, _R: () => R, _builder: builder, _bot: () => botMove(), _end: w => endRound(w), _isWord: isWord, _themes: themes, _buildTh: buildTh, _flag: flagIt, _xs: xs, _type: typeL, _lock: lockMode // for checks only
  };
  if (UI.lobby) UI.lobby();
})();
