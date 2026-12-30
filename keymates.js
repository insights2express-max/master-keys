/* Master Keys — KeyMates (v15, Game Plan G4; JM CD-179: "1" = the Phase A plan's recommended answers; v15a: Groups of 4, CD-183).
   Words have mates. Three modes:
   🔗 Pairs (JM's design): gold LOCK tiles (Lexicon answers, fixed, left) and steel KEY tiles (their mates, right, shuffled).
      Drag a key onto another row, or tap two keys, and they SWAP. ✔ Check locks every right row (3 points on the 1st Check,
      2 on the 2nd, then 1). Checks are the lives. A game is 3 rounds (Auto).
   🎯 Meaning: a word and 4 meanings; tap the right one (1 point). A game is 10 words (Auto). The wrong meanings are other
      Lexicon words' mates of a similar word level, never one of the word's own clues.
   🗂️ Groups of 4 (v15a): 16 word tiles hide 4 groups of 4 (JM's reviewed Sets in keymates-groups.js, made by
      tools/build-keymates-groups.ps1). Pick 4, ✔ Submit; a right group rises as a key-metal band (Bronze 1, Silver 2, Gold 3,
      Master 4 points); a wrong four costs a mistake (Auto 5 / 4 / 3 by level; "3 of 4: so close!" when one is off).
      Board tier by level: Easy 1–3, Medium 4–7, Hard 8–10. Recently played Sets wait their turn ('cd.km.recentSets').
   🚩 False flags (v17b, JM CD-189 add. 2; on by default, Setup › More options): extra words that belong to no pair and no group: 2 at
      Challenge Levels 1–2 … 6 at level 10. From level 7 each one would fit just as well as the game's own choice, but it isn't it.
   🗝️ Final Key (v17b): with no false flags, the last four words of a Groups board are obvious, so you name their link instead.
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
  const DEF = { mode: 'pairs', play: 'solo', lv: 3, timer: 0, bs: 'b', ts: 'cream', rounds: 'auto', pairs: 'auto', ck: 'auto', words: 'auto', sHint: 'free', boards: 'auto', ms: 'auto', near: 'on', ff: 'auto' };
  const ks = Object.assign({}, DEF, store.get('cd.km.settings', {}));
  // Groups of 4 opens with 24 reviewed Sets (CD-179: 2.3a): the boards are keymates-groups.js (window.KM_GROUPS)
  const GSETS = () => (Array.isArray(window.KM_GROUPS) ? window.KM_GROUPS.filter(s => s && s.g && s.g.length === 4) : []);
  const GROUPS_NEED = 24, groupsReady = () => GSETS().length;
  if (ks.mode === 'groups' && groupsReady() < GROUPS_NEED) ks.mode = 'pairs';
  const saveKs = () => store.set('cd.km.settings', ks);
  const blankSt = () => ({ games: 0, matches: 0, won: 0, drawn: 0, bestPairs: 0, pairsLocked: 0, meanRight: 0, clean: 0, gFound: 0, gBoards: 0, sb: {} });
  const st = Object.assign(blankSt(), store.get('cd.km.stats', {}));
  const saveSt = () => store.set('cd.km.stats', st);
  const SAVE_KEY = 'cd.km.save', RECENT_KEY = 'cd.km.recent', RECENT_N = 60, RSETS_KEY = 'cd.km.recentSets';
  const TIMERS = [[0, 'Untimed'], [60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min']];
  const timerName = t => (TIMERS.find(x => x[0] === +t) || TIMERS[0])[1];
  const MODES = { pairs: ['🔗', 'Pairs'], groups: ['🗂️', 'Groups of 4'], mean: ['🎯', 'Meaning'] };
  // Groups of 4: the group tiers are key metals (our own names), with their points; the board tier follows the Challenge Level
  const TIERS = [['Bronze', 't-b', 1], ['Silver', 't-s', 2], ['Gold', 't-g', 3], ['Master', 't-m', 4]];
  const LV_MISS = [5, 5, 5, 4, 4, 4, 4, 3, 3, 3]; // mistakes allowed (Auto)
  const BOT_GROUP = [100, 90, 80, 75, 70, 62, 55, 45, 38, 30]; // the Bot finds a group about every … seconds
  const boardTier = lv => lv <= 3 ? 'Easy' : lv <= 7 ? 'Medium' : 'Hard';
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
  const HINT_CAP_DUEL = 3, WIN = 10, DRAW = 5, SOLO_BEST = 10, SPEED_PER_MIN = 10, P_KEY = 2, P_CHECK = 2, P_FIFTY = 1, BOT_PTS = 2, P_LINK = 2, P_MATES = 1;
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const plural = (n, w) => `${UI.fmtN(n)} ${w}${n === 1 ? '' : 's'}`;
  const pairsOf = s => s.pairs === 'auto' ? LV_PAIRS[s.lv - 1] : +s.pairs;
  const checksOf = s => s.ck === 'auto' ? LV_CHECKS[s.lv - 1] : +s.ck;
  const roundsOf = s => s.mode === 'mean' ? 1 : s.mode === 'groups' ? (s.boards === 'auto' ? 1 : +s.boards) : s.rounds === 'auto' ? 3 : +s.rounds;
  const wordsOf = s => s.words === 'auto' ? 10 : +s.words;
  // false flags: Auto = 2 at levels 1–2, then half a word more per level, up to 6 at level 10; from level FIT_FROM they fit
  const FIT_FROM = 7, lvFlags = lv => Math.round(2 + Math.max(0, lv - 2) / 2);
  const flagsOf = s => s.mode === 'mean' || s.ff === 'off' ? 0 : s.ff === 'auto' || s.ff === undefined ? lvFlags(s.lv) : +s.ff;
  const autoMiss = s => LV_MISS[s.lv - 1] + (s.mode === 'groups' && s.lv >= FIT_FROM && flagsOf(s) ? 1 : 0); // one more mistake when the flags really fit
  const missOf = s => s.ms === 'auto' ? autoMiss(s) : +s.ms;
  const modeTail = s => s.mode === 'pairs' ? plural(roundsOf(s), 'round') : s.mode === 'groups' ? `${plural(roundsOf(s), 'board')} · ${plural(missOf(s), 'mistake')}` : wordsOf(s) + ' words';
  const lastLine = () => `${MODES[ks.mode][1]} · ${ks.play === 'solo' ? 'Solo' : 'Duel'} · Challenge Level ${ks.lv} · ${timerName(ks.timer)} · ${modeTail(ks)}`;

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
  // v17b: nf extra keys for a round. Levels 1–6: mates of other words, which fit no lock of the round. From level 7: other mates of
  // the round's own words (one per lock), just as good as the game's choice; any still missing are filled with the plain kind
  let BYW = null;
  function flagKeys(out, C, lv, nf) {
    if (!BYW) BYW = new Map(pool().map(e => [e.w, e]));
    const fl = [], mx = LV_MAXW[lv - 1], taken = U => out.some(o => o.MU === U || o.a === U) || fl.some(f => f.m.toUpperCase() === U);
    const fits = (U, not) => out.some((o, i) => i !== not && (o.all.has(U) || gives(U, o.a)));
    if (lv >= FIT_FROM) for (const i of shuffled([...out.keys()])) {
      if (fl.length >= nf) break;
      const e = BYW.get(out[i].a), c = e && shuffled(e.L.concat(e.I).filter(m => m.n <= mx)).find(m => { const U = m.c.toUpperCase(); return !taken(U) && !fits(U, i) && !toks(U).some(x => toks(out[i].MU).includes(x)); });
      if (c) fl.push({ m: c.c, v: i });
    }
    for (const e of shuffled(C)) {
      if (fl.length >= nf) break;
      if (out.some(o => o.a === e.w || o.all.has(e.w) || e.all.has(o.a) || e.all.has(o.MU))) continue;
      const m = mateFor(e, lv); if (!m) continue;
      const U = m.c.toUpperCase(), x = BYW.get(U);
      if (taken(U) || fits(U, -1) || (x && out.some(o => x.all.has(o.a) || x.all.has(o.MU)))) continue; // nothing a lock of this round could fairly claim
      fl.push({ m: m.c, v: -1 });
    }
    return fl;
  }
  // a Pairs round of n pairs: different answers, and no mate that also fits another answer of the round
  function buildPairs(lv, n, nf) {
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
      if (out.length >= n) { const P = out.map(o => ({ a: o.a, m: o.m, ind: o.ind })); P.flags = nf ? flagKeys(out, C, lv, nf) : []; return P; }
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
  // a Groups of 4 board: a Set of the level's board tier, never one played in this game, and the least recently played first
  function pickSet(lv, used) {
    const all = GSETS(), recent = store.get(RSETS_KEY, []) || [], tier = boardTier(lv);
    let c = all.filter(s => s.b === tier && !used.includes(s.id));
    if (!c.length) c = all.filter(s => !used.includes(s.id));
    if (!c.length) c = all.slice();
    const fresh = c.filter(s => !recent.includes(s.id));
    if (fresh.length) return pick(fresh);
    return c.slice().sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id))[0]; // all played lately: the one played longest ago
  }
  // v17b: the false flags of each board: x = fit none of its groups (levels 1–6), v = "WORD:group" that fit one of them (0 Bronze …
  // 3 Master) just as well as the game's own words (from level 7). Words by Claude for JM CD-189 add. 2.1; a Set not listed gets none
  const GF = {
    S001: ['CABBAGE CHESS BISCUIT PENCIL', 'LEMON:0 BANANA:0 CRIMSON:1 VIOLET:1 HEARTS:2 SPONGE:3'],
    S002: ['PILLOW SPOON LADDER CANDLE', 'DUCK:0 HORSE:0 FINCH:1 EAGLE:1 JACKET:2 FISH:3'],
    S003: ['CARPET LAMP RIVER PUZZLE', 'SOCCER:0 BOXING:0 BEETLE:1 HORNET:1 PENCIL:2 BASKET:3'],
    S004: ['PIZZA SUNSET LADDER GLOVE', 'OATMEAL:0 SAUSAGE:0 AZURE:1 COBALT:1 EYELET:2 BULLDOG:3'],
    S005: ['WIZARD CHECKERS COTTAGE FOREST', 'DUCHESS:1 SULTAN:1 DUNGEON:2 GATE:2 CAT:3 GOLD:3'],
    S006: ['ELBOW SINGER RAKE PEARL', 'VIOLIN:0 CELLO:0 SPLEEN:1 BRAIN:1 BROOM:3 YARD:3'],
    S007: ['SINGER WINTER NOODLE SPOON', 'RYE:0 FOCACCIA:0 FOXTROT:1 MAMBO:1 KETCHUP:2 CLEANING:3'],
    S008: ['VELVET SILVER TICKET MIRROR', 'DEALER:0 EMERALD:1 SAPPHIRE:1 MAROON:2 BURGUNDY:2 CHARM:3'],
    S009: ['LITER JAW SOON INCH', 'CARAT:0 KILOGRAM:0 PREMOLAR:1 MONTHLY:2 NIGHTLY:2 PHONE:3'],
    S010: ['SPOON BAT TOWEL MITTEN', 'ROBIN:0 STORK:0 COFFEE:1 LEMONADE:1 LAGOON:2 EYE:3'],
    S011: ['NAPKIN HAMMER ORCHARD PILLOW', 'CABBAGE:0 BROCCOLI:0 TOFFEE:1 LOLLIPOP:1 PRINTER:2 TORTILLA:3'],
    S012: ['TIGER PENCIL HAMMER GUITAR', 'PARROT:0 RABBIT:0 TOWEL:1 SHAMPOO:1 LURE:2 CHOCOLATE:3'],
    S013: ['RABBIT HELMET DOCTOR PUDDLE', 'THORN:0 BUD:0 BIFOCALS:1 FRACTURE:2 SCRAPE:2 SET:3'],
    S014: ['VIOLET NOODLE SPOON GARAGE', 'SAUSAGE:0 BACON:0 FOREST:1 PARSLEY:2 ROSEMARY:2 POT:3'],
    S015: ['SADDLE GARDEN SOFA CEREAL', 'TIARA:0 PENDANT:0 UPPERCUT:1 KNOCKOUT:1 TEXT:2 OVER:3'],
    S016: ['OUNCE NEEDLE PUZZLE TEACHER', 'FURLONG:0 VELVET:1 FLANNEL:1 MEMOIR:2 GLOW:3 TAPE:3'],
    S017: ['OUNCE COMMA CIRCLE CANDLE', 'MANGO:0 GRAPE:0 INCH:1 ADVERB:2 ARTICLE:2 TABLE:3'],
    S018: ['PENCIL HAPPY NEVER QUICKLY', 'FLEW:0 SPOKE:0 BETWEEN:1 BEHIND:1 MOREOVER:2 FORE:3'],
    S019: ['SINGER SALAD HAMMER TROUSERS', 'WALTZ:0 BASIL:1 TARRAGON:1 PAINTER:2 GLAZIER:2 MARIGOLD:3'],
    S020: ['RAZOR SPOON GATHER MIRROR', 'BRISTLES:0 BARREL:1 BUCKET:1 DIFFUSE:2 EDUCATE:3 PLANT:3'],
    S021: ['PIANO STAPLER WINDOW PILLOW', 'ELEPHANT:0 LLAMA:0 TROWEL:1 SPADE:1 BUCKET:2 LION:3'],
    S022: ['SPOON PENGUIN VIOLIN HONEY', 'CHIMNEY:0 ATTIC:0 CAMEL:1 SCORPION:1 DRAMA:2 TOILET:3'],
    S023: ['VELVET OCEAN SERVANT CLOUD', 'METEOR:0 NEBULA:0 TARTAN:1 GINGHAM:1 MANAGER:2 CANDLE:3'],
    S024: ['PENCIL CHESS POTATO WINDOW', 'OTTOMAN:0 WARDROBE:0 HEARTS:1 CRIBBAGE:1 LOGIC:2 PLANE:3']
  };
  const GF_ANY = ['ELEVATOR', 'ALPHABET', 'TUESDAY']; // fit no group of any board: only for 5 or 6 false flags at levels 1–6
  function flagWords(S, lv, nf) {
    const f = GF[S.id], on = new Set(S.g.flatMap(g => g.w)); if (!f || !nf) return [];
    const plain = shuffled(f[0].split(' ')).concat(shuffled(GF_ANY)).map(w => ({ w, v: -1 })), fit = shuffled(f[1].split(' ')).map(x => { const [w, v] = x.split(':'); return { w, v: +v }; });
    return (lv >= FIT_FROM ? fit.concat(plain) : plain).filter((x, i, a) => !on.has(x.w) && a.findIndex(y => y.w === x.w) === i).slice(0, nf);
  }
  // the Final Key: the last group's link among links of other boards. Links of the same kind (___ ones, hidden words) come first,
  // and never a link that would be true for the four words too
  const FIN_NOT = [['UNITS OF LENGTH', 'DISTANCES'], ['COLORS', 'SHADES OF'], ['ROYALTY', 'IN CHARGE'], ['ROYALTY', 'CHESS PIECES'], ['BODY ORGANS', 'HIDDEN BODY'], ['BREADS', 'BREAKFAST'], ['EYEWEAR', 'CLOTHING'], ['JEWELRY', 'CLOTHING'], ['JEWELRY', 'GEMSTONES'], ['JEWELRY', 'EYEWEAR'],
    ['PARTS OF A HOUSE', 'PARTS OF A CASTLE'], ['DRINKS', 'BREAKFAST'], ['HERBS', 'PIZZA'], ['HERBS', 'IN THE GARDEN'], ['VEGETABLES', 'IN THE GARDEN'], ['VEGETABLES', 'PIZZA'], ['PARTS OF A PLANT', 'IN THE GARDEN'], ['FRUITS', 'PARTS OF A PLANT'], ['CARD GAMES', 'IN A CASINO'], ['CARD SUITS', 'IN A CASINO'],
    ['SPORTS', 'ON TV'], ['INJURIES', 'BOXING'], ['WATER', 'AT THE BEACH'], ['FARM ANIMALS', 'ANIMALS YOU'], ['PETS', 'FARM ANIMALS'], ['BIRDS', 'FARM ANIMALS'], ['BIRDS', 'PETS'], ['IN THE GARDEN', 'INSECTS'], ['PENCIL CASE', 'READING'], ['FRUITS', 'BREAKFAST'], ['FURNITURE', 'PARTS OF A HOUSE'], ['CANDY', 'BREAKFAST']];
  // the near misses for the Final Key, three per group (Bronze / Silver / Gold / Master): each fits some of its four words, never all
  // four. Written by Claude for JM CD-189 add. 2.2
  const NEAR = {
    S001: 'BERRIES|TROPICAL FRUITS|FRUITS WITH A BIG PIT/SHADES OF GREEN|PALE COLORS|FRUITS/BETTING GAMES|PLAYED IN TWO TEAMS|THINGS TO CROSS/___ BREAD|KITCHEN ITEMS|___ HOLDER',
    S002: 'ANIMALS WITH HORNS|MILK GIVERS|FOUR-LEGGED ANIMALS/SONGBIRDS|NIGHT BIRDS|BLACK BIRDS/COME IN PAIRS|WORN ON THE FEET|UNDERWEAR/FARM ANIMALS|HAIRSTYLES|CLOTHING',
    S003: 'TEAM SPORTS|PLAYED WITH A RACKET|INDOOR SPORTS/INSECTS THAT STING|NIGHT INSECTS|SPORTS/MADE OF WAX|MEASURING TOOLS|COLORING TOOLS/BODY PARTS|TEAM SPORTS|WINTER THINGS',
    S004: 'MADE FROM BATTER|SERVED WITH SYRUP|MEATS/DARK COLORS|SHADES OF PINK|MILITARY WORDS/PARTS OF THE FOOT|PARTS OF THE MOUTH|FABRICS/BREAKFAST FOODS|BRASS INSTRUMENTS|AIR ___',
    S005: 'ROYALTY|CHURCH RANKS|BIRDS/WOMEN WHO RULE|CHESS PIECES|RUSSIAN RULERS/TALL BUILDINGS|CHESS PIECES|FILLED WITH WATER/WEAPONS|THINGS IN THE SKY|SHELLFISH',
    S006: 'WIND INSTRUMENTS|STRING INSTRUMENTS|BODY PARTS/COME IN PAIRS|KINDS OF BEAN|USED FOR BREATHING/GARDEN TOOLS|GEMSTONES|BODY ORGANS/PARTS OF THE FACE|INSTRUMENTS|FEELINGS',
    S007: 'FLATBREADS|FRENCH PASTRIES|HAVE A HOLE/LATIN DANCES|BALLROOM DANCES|DANCES FROM CUBA/MADE WITH TOMATOES|ITALIAN SAUCES|DANCES/LUNCH ___|KINDS OF BREAD|___ GAME',
    S008: 'HAVE SPOTS|USE A WHEEL|PLAYED WITH COINS/GREEN STONES|SHADES OF YELLOW|FOSSILS/GEMSTONES|FRUITS|SHADES OF PINK/HIDDEN METALS|HIDDEN ANIMALS|HIDDEN FOODS',
    S009: 'METRIC UNITS|UNITS OF MONEY|UNITS OF LENGTH/ELEPHANT PARTS|HUMAN TEETH|MADE OF IVORY/NEWSPAPERS|ONCE A MONTH|SHORTER THAN A DAY/HIDDEN METALS|UNITS OF WEIGHT|HIDDEN TOOLS',
    S010: 'BIRDS OF PREY|NIGHT BIRDS|SONGBIRDS/HOT DRINKS|FIZZY DRINKS|MADE FROM APPLES/SALT WATER|HORSE COLORS|PARTS OF THE SEA/HOT DRINKS|SOUND LIKE NUMBERS|BLUE THINGS',
    S011: 'ROOT VEGETABLES|LEAFY GREENS|ORANGE FOODS/MADE WITH CHOCOLATE|SHADES OF BROWN|BLACK CANDY/SMALL ANIMALS|INSTRUMENTS|THINGS YOU TYPE ON/VEGETABLES|___ CAKE|COLORS',
    S012: 'RODENTS|LIVE IN A TANK|HAVE FUR/MADE OF GLASS|IN THE KITCHEN|CLEANING PRODUCTS/PUNCHES|MOVIE WORDS|PARTS OF A ROD/FISHING GEAR|PETS|BATH___',
    S013: 'PARTS OF A TOOTH|GROW UNDERGROUND|PARTS OF A BOOK/SWIMMING GEAR|HAVE TWO LENSES|WORN ON ONE EYE/BROKEN BONES|SKIN INJURIES|MAKE YOU BLEED/PARTS OF A PLANT|INJURIES|MOON___',
    S014: 'MEATS|FRUITS|VEGETABLES/GEMSTONES|FRUITS|PIZZA TOPPINGS/KINDS OF PICKLE|MINT FAMILY PLANTS|WISE PEOPLE/HERBS|VEGETABLES|WIND___',
    S015: 'WORN ON THE WRIST|COME IN PAIRS|HAVE A PIN/PUNCHES|FISHING GEAR|CLOTHING/DANCES|WAYS TO PAY|OLD PAPERS/JEWELRY|PHONE PARTS|SUN___',
    S016: 'METRIC UNITS|BODY PARTS|RUNNING RACES/FROM SHEEP|FROM PLANTS|USED FOR JEANS/COME OUT DAILY|ALWAYS FICTION|HAVE CHAPTERS/UNITS OF LENGTH|FABRICS|PLANETS',
    S017: 'MADE INTO PRUNES|SHADES OF PURPLE|FRUITS WITH A PIT/METRIC UNITS|USED AT SEA|LONGER THAN A MILE/ACTION WORDS|NAMING WORDS|PUNCTUATION/FRUITS|UNITS OF LENGTH|LOSE THE 1ST LETTER',
    S018: 'PRESENT TENSE VERBS|DONE IN WATER|DONE WITH THE VOICE/HIGHER THAN|PRONOUNS|SOUND LIKE NUMBERS/MATH SIGNS|NEXT TO|INSTEAD/PAST TENSE VERBS|PREPOSITIONS|SOUND LIKE LETTERS',
    S019: 'BRAZILIAN DANCES|DANCED ON TIPTOE|PATTERNS/SMELL OF ONION|DANCES|SPICES/WORK WITH WOOD|WORK WITH METAL|WORK WITH STONE/DANCES|HIDDEN ANIMALS|HERBS',
    S020: 'ON THE CHIN|CAT PARTS|ABOVE THE LIP/KEEP DRINKS HOT|SCIENCE LAB GEAR|MADE OF CLAY/RAIN WORDS|BED COVERS|GATHER TOGETHER/FACIAL HAIR|HIDDEN NUMBERS|CONTAINERS',
    S021: 'DESERT ANIMALS|SMALL HORSES|HAVE A HUMP/TOOLS WITH A HANDLE|USED FOR WATERING|CLOTHING/IN THE BATHROOM|KEEP YOU DRY|HAIRSTYLES/ANIMALS YOU CAN RIDE|BIRDS|EGG___',
    S022: 'MADE OF GLASS|THINGS YOU OPEN|COVERED IN TILES/DESERT PLANTS|MADE OF SAND|PLACES TO DRINK/FUNNY SHOWS|DRAWN BY HAND|DAILY NEWS/PARTS OF A HOUSE|ON TV|___STONE',
    S023: 'ORBIT THE SUN|HAVE A TAIL|MADE OF STARS/MADE OF LINES|SCOTTISH PATTERNS|WAYS TO PAY/ON A SHIP|MILITARY RANKS|ROYALTY/IN SPACE|BODY PARTS|SUN___',
    S024: 'THINGS TO SIT ON|HAVE DRAWERS|CLOTHING/PLAYED ALONE|BETTING GAMES|FIREPLACE TOOLS/CLEVER PEOPLE|KINDS OF TOOTH|COME WITH AGE/FURNITURE|CARD GAMES|BODY PARTS'
  };
  function finalLinks(l, lv, sid, g) {
    const near = ((NEAR[sid] || '').split('/')[g] || '').split('|').filter(Boolean);
    const kind = x => /___/.test(x) ? 'b' : /^(HIDDEN|SOUND|ADD|LOSE)/.test(x) ? 'w' : 'c', pure = x => x.replace(/[^A-Z]/g, ''), bad = x => FIN_NOT.some(([a, b]) => (l.startsWith(a) && x.startsWith(b)) || (l.startsWith(b) && x.startsWith(a)) || (l.startsWith('SHADES') && x.startsWith('SHADES') && l === x));
    const all = [...new Set(GSETS().flatMap(s => s.g.map(g => g.l)))].filter(x => pure(x) !== pure(l) && !bad(x)), n = lv >= FIT_FROM ? 5 : 3;
    return shuffled([l].concat([...shuffled(near), ...shuffled(all.filter(x => kind(x) === kind(l))), ...shuffled(all.filter(x => kind(x) !== kind(l)))].filter((x, i, a) => pure(x) !== pure(l) && a.findIndex(y => pure(y) === pure(x)) === i).slice(0, n)));
  }
  function rememberSet(id) { store.set(RSETS_KEY, (store.get(RSETS_KEY, []) || []).filter(x => x !== id).concat(id).slice(-40)); }

  // ---------- the game (M) and the round (R) ----------
  let M = null, R = null;
  (function load() {
    const s = store.get(SAVE_KEY, null);
    if (s && s.M && s.R && (Array.isArray(s.R.P) || Array.isArray(s.R.Q) || Array.isArray(s.R.G))) { M = s.M; R = s.R; R.paused = false; R.wait = false; }
  })();
  const unfinished = () => !!(M && !M.done);
  const pLocked = who => R.lock.filter(x => who ? (who === 'me' ? x === 'me' || x === 'hint' : x === who) : x && x !== 'miss').length;
  const meanBy = who => R.Q.filter(q => who ? q.by === who : q.by).length;
  const gFound = who => R.found.filter(f => who ? f.by === who : f.by !== 'none').length;
  const progTxt = () => R.kind === 'pairs' ? `${pLocked()} of ${R.P.length} pairs locked` : R.kind === 'groups' ? `${gFound()} of 4 groups` : `word ${Math.min(R.qi + 1, R.Q.length)} of ${R.Q.length}`;
  const unfText = () => M.mode === 'solo' ? `Unfinished ${MODES[M.kind][1]}${M.rounds > 1 ? ` · ${rw().toLowerCase()} ${M.no} of ${M.rounds}` : ''} · ${progTxt()}`
    : `Unfinished Duel${M.rounds > 1 ? ` · ${rw().toLowerCase()} ${M.no} of ${M.rounds}` : ''} · You ${UI.fmtN(M.me + (R.over ? 0 : R.me))} – ${esc(botFirst())} ${UI.fmtN(M.bot + (R.over ? 0 : R.bot))}`;
  function save() { if (!M || M.done) { store.set(SAVE_KEY, null); return; } store.set(SAVE_KEY, { M, R }); }
  function newMatch() {
    const kind = ks.mode === 'groups' && groupsReady() >= GROUPS_NEED ? 'groups' : ks.mode === 'mean' ? 'mean' : 'pairs';
    M = { kind, mode: ks.play, lv: ks.lv, timer: +ks.timer, n: pairsOf(ks), checks: checksOf(ks), words: wordsOf(ks), sHint: ks.sHint,
      miss: missOf(Object.assign({}, ks, { mode: kind })), ff: flagsOf(Object.assign({}, ks, { mode: kind })), near: ks.near !== 'off', sets: [],
      rounds: roundsOf(Object.assign({}, ks, { mode: kind })), no: 0, me: 0, bot: 0, hints: 0, time: 0, list2: [], done: false, histT: 0, coins: 0 };
  }
  const blankRound = () => ({ el: 0, over: false, paused: false, started: false, hints: 0, hintCoins: 0, me: 0, bot: 0, botNext: 0, botFrom: 0, sel: -1, cur: 0 });
  function newRound() {
    M.no++;
    if (M.kind === 'pairs') {
      const nf = M.ff || 0, src = buildPairs(M.lv, M.n, nf) || buildPairs(M.lv, Math.max(4, M.n - 1), nf) || buildPairs(Math.max(1, M.lv - 2), 4, nf);
      const n = src.length, fl = src.flags || [];
      let o; do { o = shuffled([...Array(n + fl.length).keys()]); } while (o.some((v, i) => v === i && i < n)); // no key starts in its own row
      R = Object.assign(blankRound(), { kind: 'pairs', P: src.slice(), fl, order: o, lock: Array(n).fill(null), pts: Array(n).fill(0), max: M.checks, used: 0 }); // keys n, n + 1, … are the false flags; the places from n on are the spare ones
      remember(src.map(p => p.a));
    } else if (M.kind === 'groups') {
      const S = pickSet(M.lv, M.sets || (M.sets = []));
      M.sets.push(S.id); rememberSet(S.id);
      const G = S.g.map((g, i) => ({ t: i, l: g.l, w: g.w.slice() })); // the groups in tier order: Bronze, Silver, Gold, Master
      const fl = flagWords(S, M.lv, M.ff || 0);
      R = Object.assign(blankRound(), { kind: 'groups', sid: S.id, sb: S.b, G, fl, tiles: shuffled(G.flatMap(g => g.w.map(w => ({ w, g: g.t }))).concat(fl.map(f => ({ w: f.w, g: -1, v: f.v })))),
        pick: [], found: [], max: M.miss, used: 0, tried: [], link: -1, mates: [] });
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
  const botPace = () => R.kind === 'pairs' ? BOT_PAIR[M.lv - 1] : R.kind === 'groups' ? BOT_GROUP[M.lv - 1] : BOT_MEAN[M.lv - 1];
  function botSchedule() { const s = R.el / 1000; R.botFrom = s; R.botNext = s + botPace() * (0.75 + Math.random() * 0.5); }
  function botMove() {
    if (R.kind === 'groups') { // the Bot finds the easiest group not found yet, as a person usually does
      const g = R.G.findIndex(x => !R.found.some(f => f.g === x.t)); if (g < 0) return;
      foundGroup(g, 'bot'); snd('oppword');
      renderGroups({ flash: g }); paintAll();
      msg(`${botAv()} ${esc(botFirst())} found ${TIERS[g][0]}: ${esc(R.G[g].l)} · +${TIERS[g][2]}`, 'botm', 2600);
      save();
      if (R.found.length === 4) later(() => endRound('done'), 900);
      return;
    }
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
  const wide = () => UI.low() || (innerWidth >= 700 && innerWidth > innerHeight);
  function setHead(sub) { $('#kmSub').textContent = sub; document.title = `${NM.mates} · ${NM.suite} ${UI.APP_VER}`; }
  function part(id) { for (const p of ['kmSetup', 'kmPlay', 'kmRes']) $('#' + p).hidden = p !== id; }
  function showSetup() { UI.showScreen('keymates'); part('kmSetup'); setHead('Setup'); paintSetup(); $('#kmSetup').scrollTop = 0; }
  function showPlay() {
    if (!R) return;
    if (R.over) { showRes(); return; }
    if (R.kind === 'pairs' && R.lock.every(Boolean)) { endRound(R.lock.includes('miss') ? 'checks' : 'done'); return; } // saved just before the round ended
    if (R.kind === 'groups' && R.used >= R.max && R.found.length < 4) R.G.forEach(g => { if (!R.found.some(f => f.g === g.t)) foundGroup(g.t, 'none'); }); // left during the last mistake
    if (R.kind === 'groups' && R.found.length === 4) { endRound(R.found.some(f => f.by === 'none') ? 'miss' : 'done'); return; }
    UI.showScreen('keymates'); part('kmPlay');
    setHead(`${M.kind === 'groups' ? 'Groups' : MODES[M.kind][1]} · ${M.mode === 'solo' ? 'Solo' : 'Duel'}${M.rounds > 1 ? ` · ${M.no} of ${M.rounds}` : ''}`);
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
  $('#kmTs').innerHTML = UI.tileOpts('candy'); // no Candy here: a color per word would look like a clue to the groups
  function paintLooks() { if (UI.setLook) UI.setLook(SEC, ks.bs); UI.setTiles(SEC, ks.ts); }
  function paintSetup() {
    const seg = (id, v) => { for (const b of document.querySelectorAll(`#${id} button`)) { const on = b.dataset.v === String(v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
    const gr = groupsReady(), gOk = gr >= GROUPS_NEED;
    const gb = $('#kmMode button[data-v="groups"]');
    gb.classList.toggle('soon', !gOk); gb.querySelector('small').textContent = gOk ? 'find 4 groups' : `coming soon · ${gr} of ${GROUPS_NEED} boards`;
    seg('kmMode', ks.mode); seg('kmPlayS', ks.play);
    const duel = ks.play === 'duel', pairs = ks.mode === 'pairs', groups = ks.mode === 'groups';
    $('#kmTm').value = String(ks.timer); $('#kmLv').value = String(ks.lv); $('#kmBs').value = ks.bs; $('#kmTs').value = ks.ts;
    $('#kmRd').innerHTML = `<option value="auto">Auto: 3 rounds</option><option value="1">1 round</option><option value="5">5 rounds</option>`;
    $('#kmPr').innerHTML = `<option value="auto">Auto: ${LV_PAIRS[ks.lv - 1]} (by level)</option>` + [4, 5, 6, 7, 8].map(v => `<option value="${v}">${v} pairs</option>`).join('');
    $('#kmCk').innerHTML = `<option value="auto">Auto: ${LV_CHECKS[ks.lv - 1]} (by level)</option>` + [3, 4, 5].map(v => `<option value="${v}">${v} Checks</option>`).join('');
    $('#kmWd').innerHTML = `<option value="auto">Auto: 10 words</option><option value="20">20 words</option>`;
    $('#kmGb').innerHTML = `<option value="auto">Auto: 1 board</option><option value="2">2 boards</option><option value="3">3 boards</option>`;
    $('#kmFf').innerHTML = `<option value="auto">Auto: ${lvFlags(ks.lv)} (by level)</option>` + [1, 2, 3, 4, 5, 6].map(v => `<option value="${v}">${plural(v, 'false flag')}</option>`).join('') + '<option value="off">Off</option>';
    $('#kmFf').value = String(ks.ff); $('#kmFfF').hidden = ks.mode === 'mean';
    $('#kmMs').innerHTML = `<option value="auto">Auto: ${autoMiss(ks)} (by level)</option>` + [3, 4, 5].map(v => `<option value="${v}">${v} mistakes</option>`).join('');
    $('#kmRd').value = String(ks.rounds); $('#kmPr').value = String(ks.pairs); $('#kmCk').value = String(ks.ck); $('#kmWd').value = String(ks.words); $('#kmSh').value = ks.sHint;
    $('#kmGb').value = String(ks.boards); $('#kmMs').value = String(ks.ms); $('#kmNr').value = ks.near === 'off' ? 'off' : 'on';
    $('#kmRdF').hidden = !pairs; $('#kmPrF').hidden = !pairs; $('#kmCkF').hidden = !pairs; $('#kmWdF').hidden = ks.mode !== 'mean'; $('#kmShF').hidden = duel;
    $('#kmGbF').hidden = !groups; $('#kmMsF').hidden = !groups; $('#kmNrF').hidden = !groups;
    const o = rival(ks.lv);
    const ffn = flagsOf(ks), ffT = ffn ? ` · ${plural(ffn, 'false flag')}${ks.lv >= FIT_FROM ? ' that could fit' : ''}` : ' · no false flags';
    const what = pairs ? `${plural(pairsOf(ks), 'pair')} a round${ffT} · ${LV_KIND[ks.lv - 1]} · ${plural(checksOf(ks), 'Check')} · ${plural(roundsOf(ks), 'round')}`
      : groups ? `${boardTier(ks.lv)} boards${ffT} · ${plural(missOf(ks), 'mistake')} allowed · ${plural(roundsOf(ks), 'board')} a game`
      : `${wordsOf(ks)} words · wrong meanings from words of a similar level`;
    const pace = pairs ? `claims a pair about every ${BOT_PAIR[ks.lv - 1]} sec (+${BOT_PTS} each)` : groups ? `finds a group about every ${BOT_GROUP[ks.lv - 1]} sec, easiest first`
      : `answers in about ${BOT_MEAN[ks.lv - 1]} sec and is right ${Math.round(BOT_RIGHT[ks.lv - 1] * 100)}% of the time`;
    $('#kmDesc').innerHTML = duel
      ? `<span class="km-rv">${o.a}</span> Challenge Level ${ks.lv}: <b>${esc(o.n)}</b> ${pace}. ${what}.`
      : `<span class="km-rv">🧩</span> Solo: no Bot, at your own pace. ${what}. Hints ${ks.sHint === 'free' ? 'are free' : `cost coins (a new best pays 🪙${SOLO_BEST})`}.`;
    $('#kmOptsSum').textContent = (pairs ? `${plural(roundsOf(ks), 'round')} · ${plural(pairsOf(ks), 'pair')} · ${plural(checksOf(ks), 'Check')}`
      : groups ? `${plural(roundsOf(ks), 'board')} · ${plural(missOf(ks), 'mistake')}${ks.near === 'off' ? ' · "3 of 4" off' : ''}` : `${wordsOf(ks)} words`) + (ks.mode === 'mean' ? '' : ` · False flags: ${ffn || 'Off'}`) + (duel ? '' : ' · Hints: ' + (ks.sHint === 'free' ? 'Free' : 'Paid'));
    const unf = unfinished();
    $('#kmSetUnf').hidden = !unf; if (unf) $('#kmSetUnfTxt').textContent = unfText();
    $('#kmStart').textContent = unf ? '🆕 New Game' : `▶ Start ${NM.mates}`;
    $('#kmStart').classList.toggle('primary', !unf);
    const pct = st.matches ? Math.round(100 * st.won / st.matches) + '%' : '–', b = st.sb[ks.mode + ks.lv];
    $('#kmStats').innerHTML = st.games
      ? [[UI.fmtN(st.games), 'Games'], [pct, 'Duels won'], groups ? [UI.fmtN(st.gBoards || 0), 'Groups boards solved'] : [UI.fmtN(st.bestPairs), 'Best Pairs round'], groups ? [UI.fmtN(st.gFound || 0), 'Groups found'] : [UI.fmtN(st.pairsLocked), 'Pairs locked'], [b ? UI.fmtN(b.pts) : '–', `Solo best, ${MODES[ks.mode][1]} ${ks.lv}`]].map(([v, l]) => `<div class="vt-st"><b>${v}</b><span>${l}</span></div>`).join('')
      : '<p class="vt-none">No games played yet. Pick your settings and start.</p>';
    paintLooks();
  }
  const segPick = (id, f) => $(id).addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; if (f(b.dataset.v) === false) return; saveKs(); paintSetup(); UI.lobby(); });
  segPick('#kmMode', v => {
    if (v === 'groups' && groupsReady() < GROUPS_NEED) { UI.toast(`🗂️ Groups of 4 needs ${GROUPS_NEED} reviewed boards (${groupsReady()} ready)`, 'info', 3600); return false; }
    ks.mode = v;
  });
  segPick('#kmPlayS', v => { ks.play = v; });
  const onCh = (id, f) => $(id).addEventListener('change', e => { f(e.target.value); saveKs(); paintSetup(); UI.lobby(); });
  onCh('#kmTm', v => { ks.timer = +v; });
  onCh('#kmLv', v => { ks.lv = +v; });
  onCh('#kmBs', v => { ks.bs = v; });
  onCh('#kmTs', v => { ks.ts = v; });
  onCh('#kmRd', v => { ks.rounds = v === 'auto' ? v : +v; });
  onCh('#kmPr', v => { ks.pairs = v === 'auto' ? v : +v; });
  onCh('#kmCk', v => { ks.ck = v === 'auto' ? v : +v; });
  onCh('#kmWd', v => { ks.words = v === 'auto' ? v : +v; });
  onCh('#kmSh', v => { ks.sHint = v; });
  onCh('#kmGb', v => { ks.boards = v === 'auto' ? v : +v; });
  onCh('#kmMs', v => { ks.ms = v === 'auto' ? v : +v; });
  onCh('#kmNr', v => { ks.near = v; });
  onCh('#kmFf', v => { ks.ff = v === 'auto' || v === 'off' ? v : +v; }); // v17b
  $('#kmStart').addEventListener('click', newGame);
  $('#kmSetResume').addEventListener('click', () => { if (unfinished()) showPlay(); });
  paintLooks();

  // ---------- drawn bits: a small key (lives), the keyhole on a lock tile, the link mark, the closed padlock ----------
  const KEY = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="12" r="5.2" fill="#f5b300" stroke="#8f6200" stroke-width="1"/><circle cx="7" cy="12" r="2" fill="#3b2a0b"/><path d="M11.6 10.6h10.2v2.8h-1.8v3h-2.2v-3h-1.6v2.2H14v-2.2h-2.4z" fill="#f5b300" stroke="#8f6200" stroke-width=".8"/></svg>';
  const KH = '<svg class="kh" viewBox="0 0 12 18" aria-hidden="true"><circle cx="6" cy="5.5" r="4.2" fill="currentColor"/><path d="M3.4 8h5.2l1.4 9H2z" fill="currentColor"/></svg>';
  const LINK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h20" stroke="rgba(213,229,247,.45)" stroke-width="2" stroke-dasharray="2 3" stroke-linecap="round"/><circle cx="12" cy="12" r="3" fill="rgba(213,229,247,.6)"/></svg>';
  const LOCKED = c => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/><rect x="4.5" y="10" width="15" height="11" rx="3" fill="${c}"/><circle cx="12" cy="15.5" r="1.8" fill="#fff"/></svg>`;

  // ---------- 🔗 Pairs ----------
  function render() { if (R.kind === 'pairs') renderPairs(); else if (R.kind === 'groups') renderGroups(); else renderMean(); paintAll(); }
  const keyAt = id => id < R.P.length ? R.P[id] : R.fl[id - R.P.length]; // a mate, or a false flag
  function renderPairs(fx) {
    fx = fx || {};
    const nP = R.P.length, spare = R.order.slice(nP).map((id, i) => {
      const r = nP + i, k = keyAt(id), ended = R.over || pLocked() === nP || R.lock.every(Boolean);
      return `<div class="km-spare${ended ? ' ended' : ''}" data-r="${r}"><div class="km-key${R.sel === r ? ' sel' : ''}${R.cur === r && !ended ? ' cur' : ''}${(fx.pop || []).includes(r) ? ' pop' : ''}" data-r="${r}" role="button" tabindex="-1" aria-label="Spare key ${esc(k.m)}"><span>${esc(k.m)}</span></div></div>`;
    }).join('');
    const rows = R.P.map((p, r) => {
      const k = keyAt(R.order[r]), lk = R.lock[r];
      const cls = ['km-row', lk || '', lk ? 'locked' : '', (fx.shake || []).includes(r) ? 'shake' : '', fx.flash === r ? (lk === 'bot' ? 'bflash' : 'flash') : ''].join(' ');
      const kc = ['km-key', R.sel === r ? 'sel' : '', R.cur === r && !lk ? 'cur' : '', (fx.pop || []).includes(r) ? 'pop' : ''].join(' ');
      const mark = lk === 'me' || lk === 'hint' ? LOCKED('#1e9e4a') : lk === 'bot' ? LOCKED('#7b4fc4') : lk === 'miss' ? LOCKED('#cf3f3f') : LINK;
      const pts = lk ? `<span class="pts">${lk === 'miss' ? '0' : (lk === 'bot' ? '<span class="e">' + botAv() + '</span> +' : '+') + R.pts[r]}</span>` : '';
      return `<div class="${cls}" data-r="${r}"><div class="km-lock">${KH}<span>${p.a}</span></div><div class="km-link">${mark}</div><div class="${kc}" data-r="${r}" role="button" tabindex="-1" aria-label="Key ${esc(k.m)}"><span>${esc(k.m)}</span></div>${pts}</div>`;
    }).join('');
    bd.innerHTML = `<div class="km-pairs" id="kmPairs"><div class="km-head"><span>Locks</span><span></span><span>Keys: drag${spare ? '' : ' or tap'} to swap</span></div>${rows}${spare ? `<div class="km-sph"><span class="e">🚩</span> Spare keys: ${R.order.length - nP} belong to no lock</div><div class="km-spares">${spare}</div>` : ''}</div>`;
    bd.classList.toggle('dense', nP + Math.ceil((R.order.length - nP) / 2) > 8);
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
      R.order = R.order.map((_, i) => i); shake.forEach(r => { R.lock[r] = 'miss'; R.pts[r] = 0; });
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
    D = { r, k, x0: e.clientX, y0: e.clientY, s0: bd.scrollTop, drag: false, tgt: -1 };
  });
  // v17b: near the top or bottom edge the list scrolls by itself while a key is dragged, so a spare key reaches any row
  function edgeKeys() {
    if (!D || !D.drag) return; const rc = bd.getBoundingClientRect(), Z = 44, up = D.e.clientY - rc.top, dn = rc.bottom - D.e.clientY, was = bd.scrollTop;
    const v = up < Z ? -(Z - Math.max(0, up)) / 5 : dn < Z ? (Z - Math.max(0, dn)) / 5 : 0;
    if (v) { bd.scrollTop = Math.max(0, Math.min(D.max, was + v)); if (bd.scrollTop !== was) moveKey(D.e); }
    requestAnimationFrame(edgeKeys);
  }
  bd.addEventListener('pointermove', e => {
    if (!D) return; const first = !D.drag; D.e = { clientX: e.clientX, clientY: e.clientY }; moveKey(D.e);
    if (first && D.drag) { D.max = bd.scrollHeight - bd.clientHeight; requestAnimationFrame(edgeKeys); }
  });
  function moveKey(e) {
    const dy = e.clientY - D.y0 + bd.scrollTop - D.s0, dx = R.fl && R.fl.length ? e.clientX - D.x0 : 0; // with spare keys, a key also moves sideways
    if (!D.drag && Math.hypot(dx, dy) > 6) { D.drag = true; D.k.classList.add('drag'); }
    if (!D.drag) return;
    D.k.style.transform = `translate(${dx}px, ${dy}px)`;
    let t = -1; $$('#kmPairs .km-row, #kmPairs .km-spare').forEach(row => { const rc = row.getBoundingClientRect(); if (e.clientY >= rc.top - 4 && e.clientY <= rc.bottom + 4 && (row.classList.contains('km-row') || (e.clientX >= rc.left - 4 && e.clientX <= rc.right + 4))) t = +row.dataset.r; });
    if (t >= 0 && R.lock[t]) t = -1;
    D.tgt = t; $$('#kmPairs .km-row, #kmPairs .km-spare').forEach(row => row.classList.toggle('tgt', +row.dataset.r === t && t !== D.r));
  }
  const dragEnd = () => {
    if (!D) return; const d = D; D = null;
    d.k.classList.remove('drag'); d.k.style.transform = ''; $$('#kmPairs .tgt').forEach(x => x.classList.remove('tgt'));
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
  bd.addEventListener('click', e => {
    if (!R) return;
    const c = e.target.closest('.km-ch'); if (c) { answer(+c.dataset.c); return; }
    const f = e.target.closest('[data-fin]'); if (f) { answerFinal(+f.dataset.fin); return; }
    const t = e.target.closest('.km-tile'); if (t) tapTile(+t.dataset.i);
  });

  // ---------- 🗂️ Groups of 4 ----------
  // a found group: a key-metal band with its link, its 4 words, and who found it (none = shown when the board ended)
  function bandHtml(f, fl) {
    const [tn, tc, tp] = TIERS[f.g], g = R.G[f.g];
    const who = f.by === 'me' ? `<span class="e">${UI.meWin().av || '🙂'}</span>+${tp}` : f.by === 'bot' ? `<span class="e">${botAv()}</span>+${tp}` : '<span class="e">🔓</span>0';
    return `<div class="km-band ${tc} ${f.by}${fl ? ' flash' : ''}"><span class="tr">${tn}<br>${tp} pt${tp > 1 ? 's' : ''}</span><b>${esc(g.l)}</b><span class="ws">${g.w.map(esc).join(' · ')}</span><span class="who">${who}</span></div>`;
  }
  // v17b (JM CD-189 add. 2.2): the Final Key. Three groups found and no false flags left: the last four are obvious, so name their link
  const finalOn = () => R.kind === 'groups' && !R.over && R.found.length === 3 && R.tiles.length === 4 && !R.tiles.some(t => t.g < 0);
  function finalKey() {
    if (!finalOn()) return null;
    const g = R.tiles[0].g; if (!R.fin || R.fin.g !== g) R.fin = { g, ch: finalLinks(R.G[g].l, M.lv, R.sid, g), cut: [] };
    return R.fin;
  }
  function answerFinal(i) {
    const f = finalKey(); if (!f || !canPlay()) return;
    const l = f.ch[i]; if (!l || f.cut.includes(l)) return;
    if (l === R.G[f.g].l) {
      foundGroup(f.g, 'me'); snd('word'); renderGroups({ flash: f.g }); paintAll();
      msg(`🗝️ Final Key: ${esc(l)} · +${TIERS[f.g][2]}`, 'good', 2400); save(); later(() => endRound('done'), 900); return;
    }
    f.cut.push(l); R.used++; const left = R.max - R.used; snd('bounce');
    if (left <= 0) { outOfMistakes(); return; }
    renderGroups(); paintAll(); shakeMsg(); msg(`${esc(l)} isn't the link of all four · ${plural(left, 'mistake')} left`, 'bad', 2600); save();
  }
  function renderGroups(fx) {
    fx = fx || {};
    const fin = finalKey(), end = R.found.length === 4;
    const lh = R.link >= 0 && !R.found.some(f => f.g === R.link) ? `<div class="km-lh"><span class="e">💡</span> One link: <b>${esc(R.G[R.link].l)}</b></div>` : '';
    const tiles = R.tiles.map((t, i) => `<button class="km-tile${R.pick.includes(t.w) ? ' pk' : ''}${R.mates.includes(t.w) ? ' mates' : ''}${R.cur === i ? ' cur' : ''}${(fx.shake || []).includes(t.w) ? ' shake' : ''}${end ? ' flag' : ''}${fin ? ' fin' : ''}" type="button" data-i="${i}"${fin || end ? ' tabindex="-1"' : ''}><span>${esc(t.w)}</span></button>`).join('');
    const finH = fin ? `<div class="km-fin"><p><span class="e">🗝️</span> Final Key: which link fits all four?</p><div>${fin.ch.map((l, i) => `<button type="button" data-fin="${i}"${fin.cut.includes(l) ? ' class="cut" disabled' : ''}><b>${i + 1}</b><span>${esc(l)}</span></button>`).join('')}</div></div>` : '';
    bd.innerHTML = `<div class="km-groups" id="kmGroups"><div class="km-bands">${R.found.map(f => bandHtml(f, f.g === fx.flash)).join('')}</div>${fin ? '' : lh}${end && R.tiles.length ? '<p class="km-sph"><span class="e">🚩</span> The false flags</p>' : ''}<div class="km-grid">${tiles}</div>${finH}</div>`;
    if (playOn()) requestAnimationFrame(fitGroups);
  }
  function tapTile(i) {
    if (!canPlay() || R.kind !== 'groups') return;
    if (finalOn()) { msg('🗝️ These four are the last group: pick their link', 'dup', 2200); return; }
    const t = R.tiles[i]; if (!t) return; R.cur = i;
    const k = R.pick.indexOf(t.w);
    if (k >= 0) R.pick.splice(k, 1);
    else if (R.pick.length >= 4) { msg('4 picked: ✔ Submit, or tap one to drop it', 'dup', 1800); renderGroups(); return; }
    else { R.pick.push(t.w); snd('key'); }
    renderGroups(); paintBtns();
    msg(R.pick.length === 4 ? 'Four picked: press ✔ Submit' : '', 'info');
  }
  function foundGroup(g, by) {
    if (by === 'me' && M.mode === 'duel' && g === R.G.findIndex(x => !R.found.some(f => f.g === x.t))) botSchedule(); // the Player took the group the Bot was working on: it starts over on the next one
    R.found.push({ g, by }); R.tiles = R.tiles.filter(t => t.g !== g);
    const left = w => R.tiles.some(t => t.w === w);
    R.pick = R.pick.filter(left); R.mates = R.mates.filter(left);
    const p = TIERS[g][2];
    if (by === 'me') { R.me += p; plus('#kmMePlus', '+' + p); } else if (by === 'bot') { R.bot += p; plus('#kmBotPlus', '+' + p); }
    R.cur = Math.min(R.cur, Math.max(0, R.tiles.length - 1));
  }
  function outOfMistakes(shake) { // the groups not found are shown
    renderGroups({ shake: shake || [] }); paintAll();
    R.wait = true; msg('No mistakes left: the other groups are shown', 'bad'); save();
    later(() => { R.G.forEach(g => { if (!R.found.some(f => f.g === g.t)) foundGroup(g.t, 'none'); }); renderGroups(); paintAll(); save(); later(() => endRound('miss'), 1300); }, 600);
  }
  function submit() {
    if (!canPlay() || R.kind !== 'groups' || finalOn()) return;
    if (R.pick.length < 4) { nudge(`Pick ${4 - R.pick.length} more`, 1400); return; }
    const key = R.pick.slice().sort().join(' ');
    if (R.tried.includes(key)) { msg('You tried those four already (no mistake)', 'dup', 2000); shakeMsg(); return; }
    R.tried.push(key);
    const ts = R.pick.map(w => R.tiles.find(t => t.w === w)), gs = ts.map(t => t.g), cnt = {};
    gs.forEach(g => { if (g >= 0) cnt[g] = (cnt[g] || 0) + 1; }); // a false flag (-1) belongs to no group
    const top = Math.max(0, ...Object.values(cnt));
    if (top === 4) {
      const g = gs[0]; foundGroup(g, 'me'); snd('word');
      renderGroups({ flash: g }); paintAll();
      msg(`✔ ${TIERS[g][0]}: ${esc(R.G[g].l)} · +${TIERS[g][2]}`, 'good', 2400); save();
      if (R.found.length === 4) later(() => endRound('done'), 900);
      return;
    }
    R.used++; const shake = R.pick.slice(), left = R.max - R.used; snd('bounce');
    if (left <= 0) { outOfMistakes(shake); return; }
    renderGroups({ shake }); paintAll(); shakeMsg();
    const near = top === 3 && M.near, fl = gs.filter(g => g < 0).length;
    const fitAll = M.near && fl && top + fl === 4 && ts.every(t => t.g >= 0 || t.v === +Object.keys(cnt)[0]); // every word fits, but some aren't the game's choice
    msg(fitAll ? `All 4 could fit, but ${fl === 1 ? '1 is a false flag' : `${fl} are false flags`} 🚩 · ${plural(left, 'mistake')} left` : near ? `3 of 4: so close! · ${plural(left, 'mistake')} left` : `Not a group · ${plural(left, 'mistake')} left`, near || fitAll ? 'dup' : 'bad', 2600);
    save();
  }
  function shuffleTiles() { if (!canPlay() || R.kind !== 'groups') return; const w = R.tiles[R.cur] && R.tiles[R.cur].w; R.tiles = shuffled(R.tiles); R.cur = Math.max(0, R.tiles.findIndex(t => t.w === w)); renderGroups(); save(); }
  function clearPicks() { if (!canPlay() || R.kind !== 'groups' || !R.pick.length) return; R.pick = []; renderGroups(); paintBtns(); msg(''); save(); }
  $('#kmLives').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; if (b.dataset.g === 'shuf') shuffleTiles(); else clearPicks(); });

  // ---------- the buttons under the board (coin buttons: two taps to buy, as in every game) ----------
  const CB = (id, ic, nm, w2) => `<button class="btn coinbtn${w2 ? ' w2' : ''}" type="button" data-h="${id}"><span class="ic">${ic}</span><span class="nm">${nm}</span><span class="cp"></span></button>`;
  function buildBtns() {
    const b = $('#kmBtns');
    if (M.kind === 'pairs') {
      b.innerHTML = CB('key', '💡', 'Key') + CB('chk', '➕', 'Check') + '<button class="btn primary go" type="button" data-h="check">✔ Check</button>';
      $('#kmTip').innerHTML = '<kbd>↑</kbd><kbd>↓</kbd> pick a key · <kbd>Shift</kbd>+<kbd>↑</kbd><kbd>↓</kbd> move it · <kbd>Enter</kbd> Check · <kbd>Esc</kbd> drop · <kbd>Space</kbd> pause';
    } else if (M.kind === 'groups') {
      b.innerHTML = CB('link', '💡', 'Link') + CB('mates', '🧲', 'Mates') + '<button class="btn primary go" type="button" data-h="submit">✔ Submit</button>';
      $('#kmTip').innerHTML = '<kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> move · <kbd>Enter</kbd> pick / drop (4 picked: Submit) · <kbd>⌫</kbd> drop the last · <kbd>Esc</kbd> clear · <kbd>Space</kbd> pause';
    } else {
      b.innerHTML = CB('fifty', '💡', '50 : 50', true) + '<div class="km-stk" id="kmStk"></div>';
      $('#kmTip').innerHTML = '<kbd>1</kbd>–<kbd>4</kbd> answer · <kbd>Space</kbd> pause';
    }
  }
  const paid = () => M.mode === 'duel' || M.sHint === 'paid';
  const capLeft = () => M.mode === 'duel' ? HINT_CAP_DUEL - R.hints : Infinity;
  const PRICE = { key: P_KEY, chk: P_CHECK, fifty: P_FIFTY, link: P_LINK, mates: P_MATES };
  const price = id => paid() ? PRICE[id] : 0;
  function paintBtns() {
    if (!R || !M) return;
    const left = capLeft();
    $$('#kmBtns [data-h]').forEach(b => {
      const id = b.dataset.h;
      if (id === 'check') { b.disabled = R.over || R.used >= R.max; b.textContent = `✔ Check${R.max - R.used < R.max ? ` (${R.max - R.used} left)` : ''}`; return; }
      if (id === 'submit') { if (finalOn()) { b.disabled = true; b.textContent = '🗝️ Pick the link'; return; } b.disabled = R.over || R.pick.length !== 4; b.textContent = R.pick.length === 4 || R.over ? '✔ Submit' : `✔ Submit (${R.pick.length} of 4)`; return; }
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
      if (t >= R.P.length) t = R.sel >= 0 && R.sel < R.P.length ? R.sel : R.P.findIndex((_, i) => !R.lock[i] && R.order[i] !== i); // a false flag is picked: put the right key in its row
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
    link() { // the link of the easiest group not found yet (one link shows at a time)
      const fin = finalKey();
      if (fin) { const w = shuffled(fin.ch.filter(l => l !== R.G[fin.g].l && !fin.cut.includes(l))); if (w.length < 2) { msg('Only one wrong link is left', 'dup', 1800); return false; } return () => { fin.cut.push(...w.slice(0, 2)); renderGroups(); msg('💡 Two wrong links removed', 'clue', 1800); }; }
      if (R.link >= 0 && !R.found.some(f => f.g === R.link)) { msg('One link is showing: find that group first', 'dup', 1800); return false; }
      const g = R.G.findIndex(x => !R.found.some(f => f.g === x.t)); if (g < 0) return false;
      return () => { R.link = g; renderGroups(); msg(`💡 One link: ${esc(R.G[g].l)}`, 'clue', 2400); };
    },
    mates() { // two tiles of one group light up (the easiest group not found yet; two words not lit before)
      if (finalOn()) { msg('These four are mates already: pick their link', 'dup', 1800); return false; }
      const g = R.G.find(x => !R.found.some(f => f.g === x.t)); if (!g) return false;
      const ws = g.w.filter(w => !R.mates.includes(w));
      if (ws.length < 2) { msg('Those mates are lit: find the rest of their group', 'dup', 1800); return false; }
      return () => { const two = shuffled(ws).slice(0, 2); R.mates = R.mates.concat(two); renderGroups(); msg(`🧲 ${esc(two[0])} and ${esc(two[1])} are in the same group`, 'clue', 2600); };
    },
    fifty() {
      const q = R.Q[R.qi]; if (!q || q.done || q.out || q.cut.length) { msg(q && q.cut.length ? 'Already down to two' : 'Not now', 'dup', 1400); return false; }
      return () => { q.cut = shuffled(q.ch.filter(c => c !== q.ok && c !== q.botp)).slice(0, 2); renderMean(); msg('💡 Two wrong meanings removed', 'clue', 1800); };
    }
  };
  const HINT_TXT = { key: '💡 Key: put one key in its right row and lock it', chk: '➕ Check: one more Check this round', fifty: '💡 50 : 50: remove two wrong meanings', link: '💡 Link: show the link of one group', mates: '🧲 Mates: light two tiles of the same group' };
  const HINT_NM = { key: 'Key', chk: 'Check', fifty: '50 : 50', link: 'Link', mates: 'Mates' };
  $('#kmBtns').addEventListener('click', e => {
    const b = e.target.closest('[data-h]'); if (!b || !canPlay()) return;
    const id = b.dataset.h;
    if (id === 'check') { check(); return; }
    if (id === 'submit') { submit(); return; }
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
    if (p && UI.coins && !UI.coins.spend(p, `${NM.mates} ${HINT_NM[id]} hint`)) return;
    R.hints++; R.hintCoins += p; M.coins -= p;
    run(); paintAll(); save();
  });

  // ---------- the bar, the lives and the message strip ----------
  function paintGame() {
    const solo = M.mode === 'solo';
    $('#kmBot').classList.toggle('solo', solo);
    $('#kmBotAv').innerHTML = UI.avC(solo ? '🧩' : botAv());
    $('#kmBotNm').innerHTML = solo ? `<span class="t">${M.kind === 'pairs' ? 'Pairs locked' : M.kind === 'groups' ? 'Groups' : 'Words'}</span>` : `<span class="t">${esc(botNm())}</span><span class="lvl-pill" title="Challenge Level">${M.lv}</span>`;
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
    $('#kmMeSc').innerHTML = `${UI.fmtN(multi ? M.me + (R.over ? 0 : R.me) : R.me)}<small>pts</small>`;
    $('#kmBotSc').innerHTML = duel ? `${UI.fmtN(multi ? M.bot + (R.over ? 0 : R.bot) : R.bot)}<small>pts</small>`
      : R.kind === 'pairs' ? `${pLocked()}<small>of ${R.P.length}</small>` : R.kind === 'groups' ? `${gFound()}<small>of 4</small>` : `${Math.min(R.qi + 1, R.Q.length)}<small>of ${R.Q.length}</small>`;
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
      : R.kind === 'groups' ? `Mistakes ${keys(R.max, R.used)}<span class="km-gt"><button class="btn km-mini" type="button" data-g="shuf" title="Shuffle the tiles" aria-label="Shuffle the tiles">🔀</button><button class="btn km-mini" type="button" data-g="clr" title="Clear your picks" aria-label="Clear your picks"${R.pick.length ? '' : ' disabled'}>✕</button></span>`
      : `<span class="stk"><span class="e">🔥</span> ${R.streak} in a row</span>`;
  }
  function defMsg() {
    if (!R || R.over) return '';
    if (R.kind === 'pairs') return R.sel >= 0 ? 'Now tap the key to swap it with' : '🔗 Drag a key (or tap two keys) to line it up with its lock, then ✔ Check';
    if (R.kind === 'groups') return finalOn() ? '🗝️ Final Key: tap the link of the last four' : R.fl && R.fl.length ? `🗂️ Pick 4 that belong together, then ✔ Submit · 🚩 ${plural(R.fl.length, 'false flag')}` : '🗂️ Pick 4 words that belong together, then ✔ Submit';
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
    const c = $('#kmClock'); c.classList.toggle('y', !!T && rem <= 15 && rem > 10 && !R.over); c.classList.toggle('r', !!T && rem <= 10 && !R.over);
    if (M.mode === 'duel' && !R.over && !R.paused && !R.wait && R.botNext && R.el / 1000 >= R.botNext) {
      botMove();
      if (!R.over && R.kind !== 'mean') botSchedule(); // v17c (JM CD-190 add. 2): every pair and every group takes the Bot its own full time (the clock used to stop after the first group, so the rest came all at once)
      if (!R.over && R.kind === 'mean') R.botNext = 0; // one try per word; the next word sets its own
    }
    if (T && !R.over && rem !== lastSec && rem > 0 && rem <= 15 && dt && !R.paused) snd(rem <= 10 ? 'tock' : 'tick');
    setFlash(T && !R.over && !R.paused ? rem : 0);
    lastSec = rem;
    paintBotBar();
    if (T && rem <= 0 && !R.over) { setFlash(0); endRound('time'); }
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

  // ---------- the end of a round (and of the game) ----------
  function endRound(why) {
    if (!R || R.over) return;
    R.over = true; R.why = why; R.paused = false; R.wait = false; setFlash(0);
    document.querySelectorAll('#keymates .btn.armed').forEach(b => UI.armTap(b, 0));
    if (R.kind === 'pairs' && why === 'time') { R.P.forEach((_, r) => { if (!R.lock[r]) { R.lock[r] = 'miss'; R.pts[r] = 0; } }); R.order = R.order.map((_, i) => i); }
    if (R.kind === 'mean') R.Q.forEach(q => { if (!q.done) q.done = true; });
    if (R.kind === 'groups') { R.G.forEach(g => { if (!R.found.some(f => f.g === g.t)) foundGroup(g.t, 'none'); }); R.pick = []; R.mates = []; }
    const duel = M.mode === 'duel', T = M.timer, sec = Math.floor(R.el / 1000), rem = T ? Math.max(0, T - sec) : 0;
    R.all = R.kind === 'pairs' ? R.lock.every(x => x && x !== 'miss') : R.kind === 'groups' ? R.found.every(f => f.by !== 'none') : R.Q.every(q => q.by);
    M.me += R.me; M.bot += R.bot; M.hints += R.hints; M.time += sec;
    const mine = R.kind === 'pairs' ? pLocked('me') : R.kind === 'groups' ? gFound('me') : meanBy('me');
    M.list2.push({ me: R.me, bot: R.bot, mine, all: R.kind === 'pairs' ? R.P.length : R.kind === 'groups' ? 4 : R.Q.length });
    R.earn = 0; R.speed = 0; R.newBest = false; R.time = sec;
    const speedCap = Math.floor(SPEED_PER_MIN * T / 60);
    if (T && R.all && rem > 0 && (duel ? R.me > R.bot : M.sHint === 'paid')) R.speed = Math.min(rem, speedCap);
    if (M.no >= M.rounds) M.done = true;
    // stats
    if (R.kind === 'pairs') { st.pairsLocked += mine; st.bestPairs = Math.max(st.bestPairs, R.me); }
    else if (R.kind === 'groups') { st.gFound = (st.gFound || 0) + mine; if (R.all && mine) st.gBoards = (st.gBoards || 0) + 1; } // solved = all 4 groups found, at least one by you
    else st.meanRight += mine;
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
    if (R.speed && UI.coins) UI.coins.add(R.speed, `${NM.mates}: speed (${rem} sec left)`);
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
    if (!duel) return `<span class="kc-lead" role="status"><span class="r">${rw()} ${M.no} of ${M.rounds}</span><b>So far: ${plural(a, 'point')}</b></span>`;
    const s = a >= b ? `${UI.fmtN(a)} – ${UI.fmtN(b)}` : `${UI.fmtN(b)} – ${UI.fmtN(a)}`;
    const t = a > b ? 'You lead' : a < b ? `${esc(botNm())} leads` : 'Tied';
    return `<span class="kc-lead" role="status"><span class="r">${rw()} ${M.no} of ${M.rounds}</span><b>${t}: ${s}</b></span>`;
  }
  function winHtml() {
    if (midGame()) return leadHtml();
    if (M.mode === 'duel') {
      const a = M.me, b = M.bot;
      if (a === b) return UI.winLine({ draw: true, score: `${UI.fmtN(a)}–${UI.fmtN(b)}` });
      return UI.winLine(a > b ? Object.assign(UI.meWin(), { score: `${UI.fmtN(a)}–${UI.fmtN(b)}` }) : { av: botAv(), who: esc(botNm()), score: `${UI.fmtN(b)}–${UI.fmtN(a)}` });
    }
    const pairs = M.kind === 'pairs', groups = M.kind === 'groups', allR = M.list2.every(r => r.mine === r.all);
    const big = R.newBest ? 'NEW BEST!' : pairs || groups ? (allR ? (pairs ? 'ALL PAIRS LOCKED!' : 'ALL GROUPS FOUND!') : R.why === 'time' ? "TIME'S UP" : 'GAME OVER') : `${meanBy('me')} OF ${R.Q.length} RIGHT!`;
    const sc = pairs || groups ? `${UI.fmtN(M.me)} pts` : `🔥 ${R.best}`;
    return `<span class="ob-h" role="status" aria-label="${big}, ${sc}"><span class="ob-line" aria-hidden="true"><span class="ob-av">${UI.meWin().av || ''}</span><b class="ob-v">${big}</b><span class="ob-sym">${R.newBest ? '🏆' : MODES[M.kind][0]}</span><span class="ob-sc">${sc}</span></span></span>`;
  }
  const rw = () => M.kind === 'groups' ? 'Board' : 'Round'; // a Groups game is played in boards
  function history() {
    if (!UI.history) return;
    const duel = M.mode === 'duel', pairs = M.kind === 'pairs', groups = M.kind === 'groups';
    const rows = M.list2.map((r, i) => `<tr><td>${M.rounds > 1 ? rw() + ' ' + (i + 1) : MODES[M.kind][1]}</td><td>${UI.fmtN(r.me)}</td>${duel ? `<td>${UI.fmtN(r.bot)}</td>` : ''}<td>${r.mine} of ${r.all}</td></tr>`).join('');
    const last = pairs ? R.P.map((p, r) => `${p.a} ⟷ <b>${R.lock[r] === 'bot' ? botAv() + ' ' : R.lock[r] === 'miss' ? '✗ ' : ''}${esc(p.m)}</b>`).join(' · ')
      : groups ? R.found.slice().sort((a, b) => a.g - b.g).map(f => `${TIERS[f.g][0]} <b>${f.by === 'bot' ? botAv() + ' ' : f.by === 'none' ? '✗ ' : ''}${esc(R.G[f.g].l)}</b>: ${R.G[f.g].w.map(esc).join(', ')}`).join(' · ')
      : R.Q.map(q => `${q.w} = <b>${q.by === 'bot' ? botAv() + ' ' : q.by === 'me' ? '' : '✗ '}${esc(q.ok)}</b>`).join(' · ');
    const body = `<div class="${midGame() ? 'kc-hist-over' : 'overbar kc-hist-over'}">${winHtml()}</div>
      <table class="score-table kc-hist-t"><tr><th></th><th>You</th>${duel ? `<th>${esc(botFirst())}</th>` : ''}<th>${pairs ? 'Your pairs' : groups ? 'Your groups' : 'Your words'}</th></tr>${rows}
      ${M.rounds > 1 ? `<tr class="total"><td>Game</td><td>${UI.fmtN(M.me)}</td>${duel ? `<td>${UI.fmtN(M.bot)}</td>` : ''}<td></td></tr>` : ''}</table>
      <p class="help-note">${pairs ? 'Last round' : groups ? 'Last board' : 'The words'}: ${last}${flagTxt() ? ` · 🚩 ${flagTxt()}` : ''}${M.hints ? ` · 💡 ${plural(M.hints, 'hint')}` : ''}</p>`;
    const res = duel ? (M.me > M.bot ? 'won' : M.me === M.bot ? 'drawn' : 'lost') : '';
    const entry = {
      g: 'mates', win: duel ? (M.done ? M.me > M.bot : M.me >= M.bot) : R.all,
      title: `${NM.mates} · ${MODES[M.kind][1]} · ${duel ? (M.done ? 'Duel ' + res : `${rw()} ${M.no} of ${M.rounds}`) : M.done ? 'Solo' : `${rw()} ${M.no} of ${M.rounds}`}`,
      sub: [duel ? `vs ${botNm()} · Challenge Level ${M.lv}` : `Solo · Challenge Level ${M.lv}`, pairs ? plural(M.rounds, 'round') : groups ? plural(M.rounds, 'board') : plural(R.Q.length, 'word'), timerName(M.timer)].join(' · '),
      score: duel ? `${UI.fmtN(M.me)}–${UI.fmtN(M.bot)}` : `${plural(M.me, 'point')}` + (M.hints ? ` · ${plural(M.hints, 'hint')}` : ''),
      coins: M.coins, html: body, pts: M.me, res: duel && M.done && M.me === M.bot ? 'tie' : undefined
    };
    if (!M.histT || !UI.history.put) M.histT = UI.history.add(entry) || 0;
    else UI.history.put(M.histT, entry);
  }

  // the false flags of the round, each with the lock or the group it could have joined
  const flagTxt = () => (R.fl || []).map(f => R.kind === 'pairs' ? `<b>${esc(f.m)}</b>${f.v >= 0 ? ` (could fit ${R.P[f.v].a})` : ''}` : `<b>${esc(f.w)}</b>${f.v >= 0 ? ` (could fit ${esc(R.G[f.v].l)})` : ''}`).join(' · ');

  // ---------- results ----------
  function showRes() {
    if (!R || !R.over) return;
    UI.showScreen('keymates'); part('kmRes');
    const duel = M.mode === 'duel', pairs = R.kind === 'pairs', groups = R.kind === 'groups';
    setHead(`${M.kind === 'groups' ? 'Groups' : MODES[M.kind][1]} · ${M.rounds > 1 ? `${M.no} of ${M.rounds} · ` : ''}results`);
    $('#kmWin').classList.toggle('overbar', !midGame());
    $('#kmWin').innerHTML = winHtml();
    $('#kmScore').hidden = !duel && M.rounds < 2; if (!$('#kmScore').hidden) $('#kmScore').innerHTML = scoreCard();
    const coinsTxt = [R.earn ? (duel ? `Duel ${R.earn === WIN ? 'win' : 'draw'} +${R.earn}` : `New best +${R.earn}`) : duel && M.done ? 'No win coins' : '', R.speed ? `Speed +${R.speed}` : '', R.hintCoins ? `Hints −${R.hintCoins}` : ''].filter(Boolean).join(' · ')
      || (duel ? 'Win coins come at the end of the game' : M.sHint === 'paid' ? 'No coins this round' : 'Solo with free hints: no coins');
    const b = st.sb[M.kind + M.lv];
    $('#kmSum').innerHTML = `<span class="kc-pill"><span class="e">⏱</span> ${fmt(R.time)}${M.timer ? ' of ' + fmt(M.timer) : ''}</span>`
      + (pairs ? `<span class="kc-pill"><span class="e">🔗</span> ${pLocked('me')} of ${R.P.length} pairs</span><span class="kc-pill"><span class="e">✔</span> ${R.used} of ${R.max} Checks</span>`
        : groups ? `<span class="kc-pill"><span class="e">🗂️</span> ${gFound('me')} of 4 groups</span><span class="kc-pill"><span class="e">❌</span> ${R.used} of ${R.max} mistakes</span>`
        : `<span class="kc-pill"><span class="e">🎯</span> ${meanBy('me')} of ${R.Q.length} right</span><span class="kc-pill"><span class="e">🔥</span> best streak ${R.best}</span>`)
      + (duel ? `<span class="kc-pill"><span class="e">${botAv()}</span> ${pairs ? plural(pLocked('bot'), 'pair') : groups ? plural(gFound('bot'), 'group') : plural(meanBy('bot'), 'word')}</span>` : `<span class="kc-pill${R.newBest ? ' mk' : ''}"><span class="e">🏆</span> Best, level ${M.lv} (no hints): ${b ? plural(b.pts, 'pt') : '–'}</span>`)
      + `<span class="kc-pill"><span class="e">💡</span> ${plural(R.hints, 'hint')}</span>`
      + `<span class="kc-pill">🪙 ${coinsTxt}</span>` + UI.coinBal();
    const who = by => by === 'me' || by === 'hint' ? `<span class="e">${UI.meWin().av || '🙂'}</span> You` : by === 'bot' ? `<span class="e">${botAv()}</span> ${esc(botFirst())}` : 'Nobody';
    $('#kmRL').textContent = pairs ? 'The pairs' : groups ? 'The groups' : 'The words';
    $('#kmRList').classList.toggle('km-rbands', groups);
    $('#kmRList').innerHTML = groups ? R.found.slice().sort((a, b) => a.g - b.g).map(f => bandHtml(f)).join('') : pairs
      ? R.P.map((p, r) => { const lk = R.lock[r] || 'miss'; return `<div class="km-rp ${lk === 'hint' ? 'me' : lk === 'miss' ? 'none' : lk}"><span class="wh"><b>${R.pts[r]}</b>${who(lk)}</span><span class="an">${p.a}<span class="ar">⟷</span>${esc(p.m)}${p.ind ? '<small> · indirect mate</small>' : ''}${lk === 'hint' ? '<small> · 💡 Key</small>' : ''}</span></div>`; }).join('')
      : R.Q.map(q => `<div class="km-rp ${q.by || 'none'}"><span class="wh"><b>${q.by ? 1 : 0}</b>${who(q.by)}</span><span class="an">${q.w}<span class="ar">=</span>${esc(q.ok)}${q.mine ? `<small> · you picked ${esc(q.mine)}</small>` : ''}</span></div>`).join('');
    if (R.fl && R.fl.length) $('#kmRList').insertAdjacentHTML('beforeend', `<p class="km-rfl"><span class="e">🚩</span> False flags: ${flagTxt()}</p>`);
    $('#kmNext').textContent = M.done ? '🆕 New Game' : `▶ Next ${rw().toLowerCase()}`;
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
      if (r) { a += r.me; b += r.bot; rowsH += `<tr class="${k === M.list2.length - 1 ? 'now' : ''}"><td>${rw()} ${k + 1}</td><td${g(r.me, r.bot)}>${UI.fmtN(r.me)}</td>${duel ? `<td${g(r.bot, r.me)}>${UI.fmtN(r.bot)}</td><td>${UI.fmtN(a)}–${UI.fmtN(b)}</td>` : `<td>${r.mine} of ${r.all}</td>`}</tr>`; }
      else rowsH += `<tr class="todo"><td>${rw()} ${k + 1}</td><td>–</td>${duel ? '<td>–</td><td></td>' : '<td></td>'}</tr>`;
    }
    return big + `<table class="score-table kc-rtab"><tr><th>${rw()}</th><th>You</th>${duel ? `<th>${esc(botFirst())}</th><th>Running</th>` : `<th>${M.kind === 'groups' ? 'Groups' : 'Pairs'}</th>`}</tr>${rowsH}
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
      const free = R.order.map((_, r) => r).filter(r => !R.lock[r]); if (!free.length) return; // the spare keys come after the rows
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
    if (R.kind === 'groups') {
      if (finalOn()) { if (/^[1-6]$/.test(k)) { e.preventDefault(); answerFinal(+k - 1); } return; }
      const n = R.tiles.length; if (!n) return;
      const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[k];
      if (mv) { e.preventDefault(); SEC.classList.add('km-kbd'); const j = R.cur + mv; if (j >= 0 && j < n) R.cur = j; renderGroups(); return; }
      if (k === 'Enter') { e.preventDefault(); SEC.classList.add('km-kbd'); if (R.pick.length === 4) submit(); else tapTile(Math.min(R.cur, n - 1)); return; }
      if (k === 'Backspace') { e.preventDefault(); if (R.pick.length) { R.pick.pop(); renderGroups(); paintAll(); save(); } return; }
      if (k === 'Escape') { clearPicks(); }
    }
  });

  // ---------- layout: rows as tall as the board allows; long mates shrink to fit their tile ----------
  function shrink(sel) {
    $$(sel).forEach(el => { el.style.fontSize = ''; let f = parseFloat(getComputedStyle(el).fontSize), i = 0; while (el.scrollWidth > el.clientWidth + 1 && f > 9 && i++ < 24) { f -= 1; el.style.fontSize = f + 'px'; } });
  }
  function fitPairs() {
    if (!R || R.kind !== 'pairs') return;
    const W = innerWidth, sp = R.order.length - R.P.length, n = R.P.length + Math.ceil(sp / 2), bh = bd.clientHeight - 20 - (sp ? 24 : 0), lo = UI.low() ? 24 : W >= 700 && innerHeight < 700 ? 28 : sp ? 34 : 40, gap = bd.classList.contains('dense') ? 5 : 8;
    let rh = Math.max(lo, Math.min(W >= 700 ? 84 : 58, Math.floor((bh - 24 - gap * n) / n)));
    bd.style.setProperty('--rh', rh + 'px');
    while (rh > lo && bd.scrollHeight > bd.clientHeight + 1) { rh--; bd.style.setProperty('--rh', rh + 'px'); } // the whole round in view when it can be
    shrink('#kmPairs .km-lock > span, #kmPairs .km-key > span');
  }
  // Groups: tiles as tall as the board allows (4 across on every device), bands a little shorter; long words shrink
  function fitGroups() {
    if (!R || R.kind !== 'groups') return;
    const g = $('#kmGroups'); if (!g) return;
    const rows = Math.ceil(R.tiles.length / 4), nb = R.found.length, lh = $('#kmGroups .km-lh') ? 34 : 0;
    const fin = $('#kmGroups .km-fin'), avail = bd.clientHeight - 16 - lh - 6 * (rows + nb) - (fin ? fin.offsetHeight + 6 : 0) - ($('#kmGroups .km-sph') ? 26 : 0);
    const mn = rows > 5 ? 36 : 40; // v19a: six rows (5 or 6 false flags) fit a 320-px phone too
    let th = Math.max(mn, Math.min(innerWidth >= 700 ? 96 : 86, Math.floor(avail / (rows + nb * 0.8 || 1))));
    bd.style.setProperty('--th', th + 'px');
    while (th > mn && bd.scrollHeight > bd.clientHeight + 1) { th--; bd.style.setProperty('--th', th + 'px'); }
    shrink('#kmGroups .km-tile > span');
  }
  function fit() {
    if (!screenOn()) return;
    SEC.classList.toggle('km-wide', wide()); SEC.classList.toggle('km-phone', innerWidth < 500); SEC.classList.toggle('kc-slim', UI.low());
    if (!$('#kmPlay').hidden && R) { fitPairs(); fitGroups(); }
    if (!$('#kmRes').hidden && R && R.over) UI.fitOver($('#kmWin'));
  }
  window.addEventListener('resize', fit);
  if (window.ResizeObserver) new ResizeObserver(() => { if (playOn()) fitGroups(); }).observe(bd); // v19a: a two-line message makes the board lower: fit the tiles again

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
      <p>Words have mates: words that mean the same, or nearly, or that belong together. Line them up in <b>🔗 Pairs</b>, find the hidden groups in <b>🗂️ Groups of 4</b>, or pick the right meaning in <b>🎯 Meaning</b>.</p>
      <p class="help-note">Tap a heading to open it.</p>
      ${sec('The Basics', `
        <li>Open ${NM.mates} from its card in the ${NM.suite} Lobby: <b>🆕 New Game</b> starts at once with your last settings, <b>⚙ Setup</b> (or a tap on the card) shows the settings first, and <b>▶ Resume</b> appears while a game is unfinished.</li>
        <li>Pick the <b>Mode</b> in Setup: <b>🔗 Pairs</b> (the default), <b>🗂️ Groups of 4</b> or <b>🎯 Meaning</b>.</li>`)}
      ${sec('🔗 Pairs', `
        <li>Gold <b>lock</b> tiles on the left (the words) never move. Steel <b>key</b> tiles on the right (their mates) start mixed up.</li>
        <li><b>Drag</b> a key up or down onto another row, or <b>tap</b> a key and then another key: the two keys <b>swap</b>.</li>
        <li>When every key looks right, press <b>✔ Check</b>. Every right row <b>locks</b> green; wrong rows shake and stay movable.</li>
        <li><b>Checks are your lives</b>, drawn as small keys above the board (5 at the easy levels, down to 3 at Master). When they run out, the rows still wrong are shown right, in red, and score nothing.</li>
        <li><b>🚩 Spare keys</b> under the rows hold the <b>false flags</b>: there are more keys than locks, and the extra ones fit nowhere. They start mixed in with the real keys, so swap them out of the rows.</li>
        <li>A game is <b>3 rounds</b> (Setup › More options: 1 or 5), each with fresh words.</li>`)}
      ${sec('🚩 False flags', `
        <li>Extra words that belong to no pair and no group, so the last ones are never obvious: <b>2</b> at Challenge Levels 1 and 2, more as the level rises, <b>6</b> at level 10.</li>
        <li>At levels 1–${FIT_FROM - 1} a false flag fits nothing on the board. From level <b>${FIT_FROM}</b> it <b>could fit just as well</b>, but it isn't the word the game chose: you find out by trying. In Groups of 4, the message says "All 4 could fit" when that happens, and Auto allows one more mistake.</li>
        <li>The results show each false flag, with the lock or the group it could have joined.</li>
        <li>Setup › More options: Auto (by level), any number from 1 to 6, or Off. <b>Meaning</b> has none: its wrong meanings already do that job.</li>`)}
      ${sec('🗂️ Groups of 4', `
        <li><b>16 word tiles</b> hide <b>4 groups of 4</b>. Tap 4 words that belong together, then press <b>✔ Submit</b> (tap a picked tile again to drop it).</li>
        <li>A right group rises to the top as a <b>band</b> with its <b>link</b> (what the 4 words share) and its tier: <b>Bronze</b> (the plainest) · <b>Silver</b> · <b>Gold</b> · <b>Master</b> (the trickiest, often wordplay, such as words that come before or after the same word).</li>
        <li>Watch for <b>red herrings</b>: words that seem to fit two groups. A herring always belongs to another group; a <b>🚩 false flag</b> belongs to none.</li>
        <li><b>🗝️ Final Key:</b> with false flags Off, the last four words are obvious, so you name their <b>link</b> instead: pick it from 4 choices (6 from level ${FIT_FROM}). Careful: the wrong links fit <b>some</b> of the four words, but never all. A wrong pick costs a mistake.</li>
        <li>A wrong four costs a <b>mistake</b>, drawn as small keys above the board (5 at the easy levels, 4 in the middle, 3 at the top). If 3 of your 4 were right, the strip says <b>"3 of 4: so close!"</b> (Setup › More options can turn it off). The same four twice costs nothing.</li>
        <li>Run out of mistakes, and the board ends: the groups you didn't find are shown with a dashed edge and score nothing.</li>
        <li><b>🔀</b> shuffles the tiles and <b>✕</b> clears your picks (both free).</li>
        <li>The boards are made by hand and reviewed: <b>Easy</b> boards at Challenge Levels 1–3, <b>Medium</b> at 4–7, <b>Hard</b> at 8–10. A game is <b>1 board</b> (More options: 2 or 3), and boards you played lately wait their turn.</li>`)}
      ${sec('🎯 Meaning', `
        <li>A word in a gold tile and <b>4 meanings</b>. Tap the one that fits (or press <b>1</b>–<b>4</b>). Right = green and 1 point; wrong = red, and the right one shows.</li>
        <li>A game is <b>10 words</b> (20 in More options). Keep a <b>🔥 streak</b> going.</li>
        <li>The wrong meanings are mates of other words of a similar level, so they look just as likely. They are never true for the word.</li>`)}
      ${sec('Solo and Duel', `
        <li><b>🧩 Solo</b>, the calm default: no Bot, at your own pace (Untimed unless you pick a timer). Your best: the most points in a game with no hints, at each Challenge Level.</li>
        <li><b>⚔ Duel</b>: a Bot rival races you on the <b>same</b> board. Each Challenge Level has its own rival (Benny Bear at 1 … Professor Hoot at 10); the thin purple line under it fills toward its next move.</li>
        <li>In Pairs the Bot <b>claims</b> a pair (its key slides home and locks purple, +2 for the Bot). In Groups of 4 it <b>finds</b> a group, the easiest one left first (its band has a purple edge, and it scores the group's points). In Meaning it answers after a few seconds and is sometimes wrong; the first right answer scores, and a wrong tap puts you out of that word.</li>
        <li>More points at the end of the game wins.</li>`)}
      ${sec('Challenge Levels', `
        <li><b>1 · Apprentice</b> to <b>10 · Master</b> (3 is the standard). The level sets how hard the words are, the mates (1-word Literal at 1–4, up to 2 words from 5, more and more Indirect from 7), the pairs per round (4 at level 1, up to 8 at 9–10), the Checks (5, 4 or 3) and the Bot's pace (a pair about every 22 seconds at 1, every 7 seconds at 10).</li>
        <li>In Groups of 4 it sets the board (Easy, Medium or Hard), the mistakes allowed (5, 4 or 3, and one more from level ${FIT_FROM} with false flags on) and the Bot's pace (a group about every 100 seconds at 1, every 30 seconds at 10).</li>
        <li>Setup › More options can set the rounds, the pairs, the Checks, the boards and the mistakes yourself.</li>`)}
      ${sec('Points', `
        <li><b>Pairs:</b> a pair locked on your <b>1st Check scores 3</b>, on the 2nd <b>2</b>, after that <b>1</b>. So knowing beats guessing. The Bot scores 2 for each pair it claims; a 💡 Key pair scores 1.</li>
        <li><b>Groups of 4:</b> Bronze <b>1</b>, Silver <b>2</b>, Gold <b>3</b>, Master <b>4</b> (10 a board), for whoever finds the group.</li>
        <li><b>Meaning:</b> 1 point per right answer.</li>`)}
      ${sec('Hints', `
        <li>Hint buttons take <b>two taps</b>, as every coin button does: the first shows the price, the second uses it.</li>
        <li><b>Pairs:</b> <b>💡 Key</b> (🪙${P_KEY}) puts one key in its right row and locks it (the picked key, or else the first wrong one). <b>➕ Check</b> (🪙${P_CHECK}) gives one more Check this round.</li>
        <li><b>Groups of 4:</b> <b>💡 Link</b> (🪙${P_LINK}) shows the link of one group you haven't found, the easiest first, above the tiles. <b>🧲 Mates</b> (🪙${P_MATES}) lights two tiles that belong to the same group. At the Final Key, 💡 Link removes two wrong links.</li>
        <li><b>Meaning:</b> <b>💡 50 : 50</b> (🪙${P_FIFTY}) removes two wrong meanings.</li>
        <li>A Duel allows <b>3 hints per round</b>. In Solo, hints are <b>free</b> (Setup › More options › Solo Hints: Paid makes them cost coins).</li>`)}
      ${sec('Timer and Pause', `
        <li><b>Untimed</b> by default (the clock counts up). Pick 1, 2, 3 or 5 minutes per round for a challenge (in Meaning, the round is all its words): in the last 15 seconds the board flashes <b>yellow</b> (15 to 11), then <b>red</b> (10 to 1), with a tick each second. When time runs out, the round ends.</li>
        <li><b>⏸ Pause lives in the clock</b>: tap the clock (or press <b>Space</b>) to stop it (and the Bot) and hide the board. Tap anywhere to resume.</li>`)}
      ${sec('Coins', `
        <li>In a Duel: a game won pays <b>🪙${WIN}</b>, a draw <b>🪙${DRAW}</b>.</li>
        <li><b>Speed coins</b>: finish a timed round early (and ahead of the Bot in a Duel), and every second left pays <b>🪙1</b> (never more than ${SPEED_PER_MIN} per minute of the clock).</li>
        <li>Solo: with free hints, no coins. With <b>Paid</b> hints, a new best pays <b>🪙${SOLO_BEST}</b>, and a timed round finished early pays speed coins.</li>`)}
      ${sec('Setup', `
        <li><b>Mode</b> (Pairs, Groups of 4 or Meaning), <b>Play</b> (Solo or Duel), <b>Challenge Level</b>, <b>Timer</b>, <b>Tile Colors</b> (eight looks for the word tiles) and <b>Button Colors</b>.</li>
        <li>Under <b>▸ More options</b>: False flags (Pairs and Groups of 4), Rounds per game, Pairs per round and Checks (Pairs); Boards per game, Mistakes allowed and the "3 of 4" message (Groups of 4); Words per game (Meaning); and Solo Hints (Free / Paid).</li>
        <li>Every Pairs round and Meaning game is made fresh from our Lexicon, and the words of your last few games don't come back soon.</li>`)}
      ${sec('Keys (computers)', `
        <li><b>Pairs:</b> <b>↑</b> / <b>↓</b> pick a key · <b>Shift + ↑</b> / <b>↓</b> move it up or down · <b>Enter</b> Check · <b>Esc</b> drop the pick. <b>Groups of 4:</b> the arrows move around the tiles · <b>Enter</b> picks or drops a tile (with 4 picked, Enter submits) · <b>Backspace</b> drops the last pick · <b>Esc</b> clears. <b>Meaning:</b> <b>1</b>–<b>4</b> answer. <b>Space</b> pause · on the results, <b>Enter twice</b> = the next round or a New Game.</li>`)}
      ${sec('Results and Your Stats', `
        <li>The results show the one-row win report, the score card (a Duel, or a game of rounds), your time, hints and coins, and every pair or word in plain text with who got it.</li>
        <li>Games, Duels won, your best Pairs round, pairs locked, Groups boards solved, groups found and your Solo bests are kept on this device. Every game also goes into <b>📜 Game History</b>.</li>`)}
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
    _M: () => M, _R: () => R, _pairs: buildPairs, _fin: finalLinks, _mean: buildMean, _set: pickSet, _submit: () => submit(), _tap: i => tapTile(i), _bot: () => botMove(), _end: w => endRound(w) // for checks only
  };
  if (UI.lobby) UI.lobby();
})();
