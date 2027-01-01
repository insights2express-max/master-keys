/* Master Keys — TopiKeys (v23, Game Plan C09; JM CD-217: "2", Go with comments; v24: JM CD-218). Plan: planning/scatterkeys-plan.md. Built under the working name
   ScatterKeys; the name on screen lives in names.js (topi).
   One Key Letter, five categories: name one thing for each category that starts with the letter. Three rounds, three letters.
   Play: 🧩 Solo · ⚔ Duel (the Player and the Bot work on the same list at the same time) · 🔄 Rally (JM CD-217, edit 1.2: one letter and one category;
   the two sides take turns until one runs dry; first to three rounds).
   ✋ Your Call: an answer that is not on the list counts if the Player says so (JM CD-217: 1.1); it then joins the TopiKeys Custom Words and is accepted
   from then on (1.1.1).
   Data: topikeys-data.js (87 categories, built by tools/build-topikeys-data.js). Real words = lockwords.js; block list = KR_DATA.block.
   Storage: settings 'cd.tk.settings', stats 'cd.tk.stats', the unfinished game 'cd.tk.save', letter + category pairs played 'cd.tk.recent',
   the Player's own words 'cd.tk.words' = { category: [[WORD, time], …] }. */
'use strict';
(function () {
  const UI = window.CDUI;
  if (!UI || !document.getElementById('topikeys')) return;
  const { $, esc, store, openModal, closeModal } = UI;
  const NM = Object.assign({ suite: 'Master Keys', topi: 'TopiKeys' }, window.MK_NAMES || {});
  const snd = n => { if (UI.sound) UI.sound.play(n); };
  const $$ = s => [...document.querySelectorAll(s)];
  const SEC = $('#topikeys'), boardEl = $('#tkBoard');
  const night = () => document.documentElement.dataset.screen === 'night';
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = n => Math.floor(Math.random() * n), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const plural = (n, w) => `${UI.fmtN(n)} ${w}${n === 1 ? '' : 's'}`;

  // ---------- settings and stats ----------
  const DEF = { play: 'solo', lv: 3, timer: '90', bs: 'b', ts: 'cream', keep: true };
  const cs = Object.assign({}, DEF, store.get('cd.tk.settings', {}));
  const saveCs = () => store.set('cd.tk.settings', cs);
  const st = Object.assign({ games: 0, matches: 0, won: 0, drawn: 0, rallies: 0, rwon: 0, best: 0, full: 0, rare: 0, ans: 0, sb: {} }, store.get('cd.tk.stats', {}));
  const saveSt = () => store.set('cd.tk.stats', st);
  const SAVE_KEY = 'cd.tk.save', RECENT_KEY = 'cd.tk.recent', WORDS_KEY = 'cd.tk.words';
  const PLAYS = { solo: 'Solo', duel: 'Duel', rally: 'Rally' }; // cs.play can also be 'table': 2 to 6 Players on one device (v26, topikeys-mp.js)
  const MP = () => window.TopiKeysMP || null, table = () => cs.play === 'table' && !!MP();
  if (!PLAYS[cs.play] && cs.play !== 'table') cs.play = 'solo';
  const TIMERS = [['30', '30 sec'], ['45', '45 sec'], ['60', '60 sec'], ['90', '90 sec'], ['120', '2 min'], ['180', '3 min'], ['240', '4 min'], ['0', 'Untimed']]; // JM CD-217, edit 1.1
  if (!TIMERS.some(t => t[0] === cs.timer)) cs.timer = DEF.timer;
  const timerName = t => (TIMERS.find(x => x[0] === String(t)) || TIMERS[3])[1];
  const NC = 5, NR = 3, PTS = 10, SHARED = 5, RARE = 5, FULL = 10; // categories a round, rounds a game; points: an answer, a shared one, a rare find's extra, a full list
  const WIN = 20, DRAW = 10, SOLO_MAX = 25, PER_COIN = 10, SPEED_MAX = 10, HOLD = 5000;
  const RALLY_WIN = 3, RALLY_MAX = 5; // first to three
  // tk = taken words a category (JM CD-217: 3.1: one at levels 4–6, two at 7–9, three at 10) · p = how often the Bot finds an answer · s = its average
  // seconds per category · d = how far down the list it looks (1 = always the obvious answer) · day = how much its form varies · r = answers it knows in a Rally
  const LV = [null,
    { tk: 0, p: .50, s: 17, d: 1.0, day: .10, r: 2.6 }, { tk: 0, p: .56, s: 16, d: 1.2, day: .10, r: 3.2 }, { tk: 0, p: .62, s: 15, d: 1.4, day: .10, r: 3.7 },
    { tk: 1, p: .68, s: 14, d: 1.7, day: .12, r: 3.5 }, { tk: 1, p: .74, s: 13, d: 2.1, day: .12, r: 3.8 }, { tk: 1, p: .79, s: 12, d: 2.6, day: .14, r: 4.1 },
    { tk: 2, p: .83, s: 11.2, d: 3.0, day: .25, r: 4.5 }, { tk: 2, p: .85, s: 10.5, d: 3.2, day: .25, r: 4.5 }, { tk: 2, p: .88, s: 9.8, d: 3.5, day: .25, r: 5 }, { tk: 3, p: .91, s: 9, d: 3.9, day: .25, r: 5.5 }];
  const lvName = l => ({ 1: '1 · Apprentice', 10: '10 · Master' })[l] || String(l);
  const rival = lv => (UI.OPP && UI.OPP[(lv || 3) - 1]) || { n: 'The Bot', a: '🤖' };
  const botNm = () => rival(M.lv).n, botAv = () => rival(M.lv).a, botFirst = () => botNm().split(' ')[0], botE = () => `<span class="e">${botAv()}</span> `;
  const lastLine = () => table() ? MP().lastLine() : `${PLAYS[cs.play] || 'Solo'} · Challenge Level ${cs.lv} · ${timerName(cs.timer)}`;

  // =====================================================================
  // THE WORDS
  // =====================================================================
  const norm = s => String(s).toUpperCase().replace(/[^A-Z]/g, '');
  // one word and its plural give the same key: COOKIE COOKIES, HORSE HORSES, BUS BUSES, BERRY BERRIES
  const sing = w => { if (w.length < 4) return w.replace(/IE$/, 'Y'); if (/[^S]S$/.test(w)) w = w.slice(0, -1); w = w.replace(/IE$/, 'Y').replace(/(S|X|Z|CH|SH)E$/, '$1'); return w.length > 3 ? w.replace(/S+$/, 'S') : w; };
  const ODD = { MICE: 'MOUSE', GEESE: 'GOOSE', LICE: 'LOUSE', OXEN: 'OX', WOLVES: 'WOLF', CALVES: 'CALF', LOAVES: 'LOAF', KNIVES: 'KNIFE', SHELVES: 'SHELF', ELVES: 'ELF', DWARVES: 'DWARF', FEET: 'FOOT', TEETH: 'TOOTH', SCARVES: 'SCARF', LEAVES: 'LEAF', CACTI: 'CACTUS', FUNGI: 'FUNGUS', POLICEMEN: 'POLICEMAN', FIREMEN: 'FIREMAN', PEOPLE: 'PERSON', CHILDREN: 'CHILD' };
  const key = s => { const w = norm(s); return ODD[w] || sing(w); };
  // two names for one thing are one answer (PINE = PINE TREE, KABOB = KEBAB): for 🔒 taken, used twice, and the same answer from both sides
  const TWIN = {}; 'KEBAB KABOB|DONUT DOUGHNUT|YOGURT YOGHURT|GRAY GREY|PAJAMAS PYJAMAS PJS|CHILI CHILLI|OMELET OMELETTE|WHISKEY WHISKY|PLOW PLOUGH|AIRPLANE AEROPLANE PLANE|HIPPO HIPPOPOTAMUS|RHINO RHINOCEROS|BIKE BICYCLE|LIMO LIMOUSINE|CHIMP CHIMPANZEE|KYIV KIEV|SAX SAXOPHONE|UKE UKULELE|KETTLEDRUM TIMPANI|VET VETERINARIAN|TAXI TAXICAB CAB|GATOR ALLIGATOR|CROC CROCODILE|NEW_YORK NEW_YORK_CITY|SUB SUBMARINE|COPTER HELICOPTER CHOPPER|FRIDGE REFRIGERATOR|TEE T_SHIRT TEE_SHIRT|FRIES FRENCH_FRIES|SAINT_PATRICK_S_DAY ST_PATRICK_S_DAY|PHONE TELEPHONE|TV TELEVISION|TRASH_CAN TRASHCAN|MOVIE_THEATER MOVIE_THEATRE|THEATER THEATRE|MYNA MYNAH|LADYBUG LADYBIRD|MARIACHI MARIACHI_BAND|STREETLIGHT STREET_LIGHT|LAMPPOST LAMP_POST|CHICKENPOX CHICKEN_POX|SMORE S_MORE|BLUEJAY BLUE_JAY|BIRDFEEDER BIRD_FEEDER|JACK_O_LANTERN JACKOLANTERN|FOURTH_OF_JULY JULY_FOURTH INDEPENDENCE_DAY|LINGUINE LINGUINI|MARRAKESH MARRAKECH|EDINBURGH EDINBURG|DIETITIAN DIETICIAN|OCHRE OCHER|DARK_GRAY DARK_GREY|LIGHT_GRAY LIGHT_GREY|MUSTACHE MOUSTACHE|VERTEBRA VERTEBRAE|ARBOR ARBOUR|CRAWFISH CRAYFISH|MACAU MACAO|JAWS_HARP JAW_HARP|ROBINS_EGG_BLUE ROBIN_EGG_BLUE ROBIN_S_EGG_BLUE|GLADIOLUS GLADIOLA|GERBERA_DAISY GERBER_DAISY|POTTERY_WHEEL POTTER_S_WHEEL|T_REX TYRANNOSAURUS_REX TYRANNOSAURUS'.split('|').forEach(g => { const a = g.split(' ').map(key); a.forEach(w => { TWIN[w] = a[0]; }); });
  const same = w => { const k = key(String(w).replace(/_(TREE|PLANT|FLOWER|BUSH)S?$/, '')); return TWIN[k] || k; };
  // how a word is written on the screen
  const NICE = { T_SHIRT: 'T-SHIRT', T_SHIRTS: 'T-SHIRTS', V_NECK: 'V-NECK', X_RAY: 'X-RAY', X_RAY_MACHINE: 'X-RAY MACHINE', X_RAY_TECHNICIAN: 'X-RAY TECHNICIAN', GO_KART: 'GO-KART', YO_YO: 'YO-YO', TIC_TAC_TOE: 'TIC-TAC-TOE', T_REX: 'T. REX', T_BONE_STEAK: 'T-BONE STEAK', T_SQUARE: 'T-SQUARE', U_BOLT: 'U-BOLT', U_BOAT: 'U-BOAT', X_AXIS: 'X-AXIS', Y_AXIS: 'Y-AXIS', JACK_IN_THE_BOX: 'JACK-IN-THE-BOX', MERRY_GO_ROUND: 'MERRY-GO-ROUND', ST_BERNARD: 'ST. BERNARD', ST_LOUIS: 'ST. LOUIS', ST_PAUL: 'ST. PAUL', ST_PATRICK_S_DAY: 'ST. PATRICK\'S DAY', FORGET_ME_NOT: 'FORGET-ME-NOT', BABYS_BREATH: 'BABY\'S BREATH', ADAMS_APPLE: 'ADAM\'S APPLE', SHEPHERDS_PIE: 'SHEPHERD\'S PIE', ROBINS_EGG_BLUE: 'ROBIN\'S-EGG BLUE', QUEEN_ANNES_LACE: 'QUEEN ANNE\'S LACE', JAWS_HARP: 'JAW\'S HARP', LADYS_SLIPPER: 'LADY\'S SLIPPER', DEVILS_IVY: 'DEVIL\'S IVY', TEACHERS_AIDE: 'TEACHER\'S AIDE', SMORE: 'S\'MORE', SMORES: 'S\'MORES', PINA_COLADA: 'PIÑA COLADA', PINATA: 'PIÑATA', JALAPENO: 'JALAPEÑO', PRESIDENT_S_DAY: 'PRESIDENTS\' DAY', VETERAN_S_DAY: 'VETERANS DAY', HORS_DOEUVRES: 'HORS D\'OEUVRES', O_CLOCK: 'O\'CLOCK', NINE_O_CLOCK: 'NINE O\'CLOCK', TWO_O_CLOCK: 'TWO O\'CLOCK', ONE_O_CLOCK: 'ONE O\'CLOCK', JACK_O_LANTERN: 'JACK-O\'-LANTERN', WASHINGTON_DC: 'WASHINGTON, D.C.', CREME_BRULEE: 'CRÈME BRÛLÉE', THREE_D_GLASSES: '3-D GLASSES' };
  const say1 = w => NICE[w] || w.replace(/_S(?=_|$)/g, '\'S').replace(/_/g, ' '), ABBR = /^(USB|CPU|RAM|ROM|URL|SUV|ATV|UFO|DNA|RNA|USA|UK|BBQ|LED|ID|IO|MRI|ICU|AM|AD|OK|UV|PE|EMT|CEO|AC|AA|IPA)$/, cap = s => s.split(' ').map(w => ABBR.test(w) || (/^[A-Z]{2,5}$/.test(w) && !/[AEIOUY]/.test(w)) ? w : w.toLowerCase().replace(/(^|-)\S/g, c => c.toUpperCase())).join(' ');

  // Categories whose answers overlap never stand in one round, and no more than two of one kind (two about food, two about animals…)
  const GROUP = {}, CLASH = new Set(); [['ani', 'animals birds sea bugs pets reptiles farm'], ['eat', 'produce food dessert drinks spice bakery meat cooking taste grocery kitchen'], ['home', 'kitchen house rooms bath tools electric containers baby garden'], ['geo', 'places cities capitals usa waters landforms languages nations taiwan landmarks'], ['who', 'names famous heroes people history'], ['out', 'camping beach travel'], ['wear', 'wear jewelry fabrics'], ['green', 'plants trees flowers garden produce'], ['sci', 'science subjects shapes units computer'], ['art', 'music musicwords dances theater hobbies art'], ['fun', 'fair party toys baby holidays'], ['desk', 'office school reading subjects'], ['self', 'feelings people names mind'], ['road', 'vehicles ships car travel street']].forEach(([g, s]) => s.split(' ').forEach(c => (GROUP[c] = GROUP[c] || []).push(g)));
  'animals birds|animals sea|animals bugs|animals pets|animals reptiles|animals farm|pets birds|pets reptiles|food produce|food dessert|food bakery|food meat|food grocery|food drinks|food spice|grocery produce|grocery dessert|grocery drinks|grocery spice|grocery bakery|grocery meat|dessert bakery|produce spice|cooking taste|cooking kitchen|cooking food|cooking meat|taste food|taste dessert|taste spice|kitchen house|house rooms|house bath|house electric|tools garden|tools school|places cities|places capitals|places nations|places languages|places usa|cities capitals|cities usa|capitals usa|nations languages|waters landforms|camping beach|camping travel|beach travel|wear jewelry|wear fabrics|plants trees|plants flowers|plants garden|plants produce|trees flowers|trees garden|flowers garden|science subjects|shapes units|time units|music musicwords|music theater|musicwords dances|dances movement|movement sounds|dances theater|hobbies art|hobbies camping|fair party|party holidays|toys baby|toys fair|office school|office computer|school reading|school subjects|school art|feelings people|vehicles ships|vehicles car|vehicles travel|car street|town street|town rooms|body health|bath health|space weather|space science|electric computer|gems jewelry|gems landforms|taiwan places|taiwan cities|taiwan capitals|taiwan nations|taiwan landmarks|taiwan food|landmarks places|landmarks cities|landmarks capitals|landmarks usa|landmarks town|landmarks waters|landmarks landforms|landmarks history|history famous|history nations|history time|history heroes|famous names|famous heroes|famous reading|famous jobs|heroes fantasy|heroes reading|heroes theater|heroes names|inventions electric|inventions tools|inventions computer|inventions kitchen|inventions science|inventions vehicles|inventions history|inventions office|mind feelings|mind people|mind subjects|mind health'.split('|').forEach(p => { const [a, b] = p.split(' '); CLASH.add(a + b); CLASH.add(b + a); });
  const near2 = (a, b) => CLASH.has(a + b), fits = (id, out) => !out.some(o => near2(id, o)) && !(GROUP[id] || []).some(g => out.filter(o => (GROUP[o] || []).includes(g)).length > 1);
  const ALSO = { food: ['produce', 'dessert', 'drinks', 'bakery', 'meat'], plants: ['produce', 'trees', 'flowers'], grocery: ['food', 'produce', 'dessert', 'drinks', 'bakery', 'meat', 'spice'], animals: ['birds', 'sea', 'bugs', 'reptiles'], cities: ['capitals'], music: [], wear: ['jewelry'], vehicles: ['ships'], colors: [], musicwords: ['music'], garden: ['flowers', 'trees'], beach: [], jewelry: [], house: [], electric: [], inventions: ['electric', 'tools', 'computer'], mind: ['feelings'], landmarks: ['waters', 'landforms'] }; // a list that also counts here: every fruit is a food and a plant too

  let CATS = null, HOME = null, IDS = [], REAL = null, BLOCK = null;
  function builder() { // the lists are unpacked once, at the first game
    if (CATS) return CATS;
    const K = window.KR_DATA; BLOCK = new Set((String((K && K.block) || '') + ' KKK NAZI NAZIS NAZISM').split(' ').filter(Boolean).map(w => w.toUpperCase()));
    if (!window.TOPIKEYS_DATA || BLOCK.size < 100 || !window.VAULT_GUESS) throw new Error('TopiKeys: the word data is not loaded');
    const C = {}, H = new Map();
    window.TOPIKEYS_DATA.split('\n\n').forEach(b => {
      const [h, ...ls] = b.trim().split('\n'), [id, name] = h.split('|'), c = C[id] = { id, name, L: {}, m: new Map() };
      ls.forEach(l => { const t = l.slice(2).split('/').map(s => s ? s.split(' ') : []); c.L[l[0]] = t; t.forEach((a, i) => a.forEach(w => { const k = key(w); if (!c.m.has(k)) c.m.set(k, [w, i]); if (i < 3 && !H.has(k)) H.set(k, id); })); });
    });
    HOME = H; IDS = Object.keys(C); return (CATS = C);
  }
  const isReal = w => { if (!REAL) { REAL = new Set(); for (let n = 4; n <= 8; n++) { const s = String(window.VAULT_GUESS[n] || ''); for (let i = 0; i + n <= s.length; i += n) REAL.add(s.slice(i, i + n)); } } return REAL.has(w); };
  const catName = id => (CATS && CATS[id] ? CATS[id].name : id);

  // ---------- the Player's own words: TopiKeys Custom Words (JM CD-217: 1.1.1) ----------
  let MY = store.get(WORDS_KEY, {}); if (!MY || typeof MY !== 'object' || Array.isArray(MY)) MY = {};
  for (const id of Object.keys(MY)) MY[id] = Array.isArray(MY[id]) ? MY[id].filter(x => Array.isArray(x) && /^[A-Z]+(_[A-Z]+)*$/.test(x[0])) : [];
  const saveMy = () => store.set(WORDS_KEY, MY), myN = () => Object.values(MY).reduce((n, a) => n + a.length, 0);
  const myHit = (id, k) => { const x = (MY[id] || []).find(a => key(a[0]) === k); return x ? x[0] : null; };
  function addMine(id, w, at) { if (look(id, key(w))) return false; (MY[id] = MY[id] || []).push([w, at || Date.now()]); saveMy(); return true; }

  // ---------- which letter goes with which category ----------
  const band = lv => lv < 4 ? 0 : lv < 7 ? 1 : lv < 8 ? 2 : lv < 10 ? 3 : 4; // levels that play the same letters and categories
  function playable(id, l, lv) { // enough answers are left after the taken words
    const t = CATS[id].L[l]; if (!t) return false; const [e, c, r] = t.map(a => a.length), k = LV[lv].tk;
    return lv < 4 ? e >= 2 && e + c >= 4 && e + c + r >= 6 : lv < 8 ? e + c - k >= 3 && e + c + r >= 6 : e + c + r - k >= 5;
  }
  const rallyOk = (id, l, lv) => { const t = CATS[id].L[l]; if (!t) return false; const [e, c, r] = t.map(a => a.length), k = LV[lv].tk; return (lv < 4 ? e >= 3 : e + c - k >= 3) && e + c + r - k >= 9; }; // a Rally needs a long list
  const PAIRS = {}, pairsOf = (lv, rally) => { builder(); const x = band(lv) + (rally ? 'r' : ''); if (PAIRS[x]) return PAIRS[x]; const o = {}; for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') { const a = IDS.filter(id => (rally ? rallyOk : playable)(id, l, lv)); if (a.length >= (rally ? 1 : NC + 2)) o[l] = a; } return (PAIRS[x] = o); };
  const listOf = k => { const u = store.get(k, []); return Array.isArray(u) ? u : []; };
  // THE MEMORY: every letter + category pair is played once before one comes back (about 60 games), then the ones played longest ago come first.
  // fresh = never played, or, when too few of those are left for a choice, among the oldest
  function dealer(lv, rally) {
    const P = pairsOf(lv, rally), used = listOf(RECENT_KEY), at = new Map(); used.forEach((p, i) => at.set(p, i + 1)); // the later, the higher
    const age = p => at.get(p) || 0, ages = Object.entries(P).flatMap(([l, a]) => a.map(id => age(l + id))).sort((a, b) => a - b), need = rally ? 1 : NC;
    let cut = 0; const rounds = l => Math.floor(P[l].filter(id => age(l + id) <= cut).length / need);
    for (let q = .02; q < 1; q += .02) { const r = Object.keys(P).map(rounds).filter(Boolean); if (r.length >= 5 && r.reduce((a, b) => a + b, 0) >= 7) break; cut = Math.max(cut, ages[Math.floor(ages.length * q)]); }
    return { P, age, rounds, fresh: p => age(p) <= cut, last: used.slice(-NR * NC).map(p => p[0]) };
  }
  // five categories for a letter: none close to another, none twice in a game, fresh ones first; those with many close relatives still to come go
  // first, so that no letter is left with five that can't share a round
  function pickCats(D, l, busy) {
    const F = D.P[l].filter(id => D.fresh(l + id)), kin = id => F.filter(o => near2(id, o) || (GROUP[id] || []).some(g => (GROUP[o] || []).includes(g))).length; let best = [], cost = 1e9;
    for (let n = 0; n < 40; n++) {
      const rank = new Map(D.P[l].map(id => [id, (D.fresh(l + id) ? 0 : 1000 + D.age(l + id)) - kin(id) * (n < 20 ? 1 : .3) + Math.random() * (3 + n / 3) + (busy.has(id) ? 1e5 : 0)])), out = [];
      for (const id of [...rank.keys()].sort((a, b) => rank.get(a) - rank.get(b))) if (out.length < NC && fits(id, out)) out.push(id);
      const c = (NC - out.length) * 1e7 + out.reduce((s, id) => s + (busy.has(id) ? 1e5 : 0) + (D.fresh(l + id) ? 0 : 1000 + D.age(l + id)), 0); if (c < cost) { cost = c; best = out; if (!c) break; }
    }
    return { ids: mix(best), cost };
  }
  const shownPool = (id, l, lv) => { const t = CATS[id].L[l]; return lv < 4 ? t[0] : lv < 8 ? [...t[0], ...t[1]] : [...t[0], ...t[1], ...t[2]]; };
  const obvious = (id, l, lv) => { const p = shownPool(id, l, lv), s = p.filter((w, i) => w.length < (LV[lv].tk > 2 ? 10 : LV[lv].tk > 1 ? 11 : 13) && p.findIndex(x => same(x) === same(w)) === i); return (s.length > LV[lv].tk ? s : p).slice(0, Math.max(4, LV[lv].tk + 1)); }; // the words that can be taken: the first that come to mind
  const lenOf = a => a.reduce((n, w) => n + w.length, 0), ROOM = 25; // three taken words must fit beside the category's name on a phone
  function takenOf(id, l, lv) {
    const k = LV[lv].tk, a = obvious(id, l, lv); for (let n = 0; n < 12; n++) { const t = mix(a).slice(0, k); if (lenOf(t) <= ROOM) return t; }
    return shownPool(id, l, lv).filter((w, i, p) => p.findIndex(x => same(x) === same(w)) === i).slice(0, 10).sort((x, y) => x.length - y.length).slice(0, k);
  }
  function pickLetters(D, n) { // letters by the rounds they still have, so all run out together; not the ones just played
    const all = Object.keys(D.P), few = all.filter(l => D.rounds(l)).length < n + 5, w = all.filter(l => few || !D.last.includes(l)).map(l => [l, Math.pow(D.rounds(l), 1.6) + (D.last.includes(l) ? 0 : .0001)]), out = [];
    while (w.length) { let x = Math.random() * w.reduce((s, a) => s + a[1], 0), j = 0; while (j < w.length - 1 && (x -= w[j][1]) > 0) j++; out.push(w.splice(j, 1)[0][0]); }
    return out; // all of them, the best first
  }
  function remember(ps) { store.set(RECENT_KEY, listOf(RECENT_KEY).filter(p => !ps.includes(p)).concat(ps).slice(-2600)); }
  function deal(lv) {
    const D = dealer(lv), busy = new Set(), rs = [], put = (l, ids) => { ids.forEach(id => busy.add(id)); rs.push({ l, cats: ids.map(id => ({ id, taken: takenOf(id, l, lv), me: null, bot: null })) }); }, spare = [];
    for (const l of pickLetters(D, NR)) { if (rs.length === NR) break; const c = pickCats(D, l, busy); if (!c.cost) put(l, c.ids); else spare.push([l, c.cost]); } // a letter that can't give five fresh ones waits for the next time
    spare.sort((a, b) => a[1] - b[1]); while (rs.length < NR) { const l = spare.shift()[0]; put(l, pickCats(D, l, busy).ids); }
    remember(rs.flatMap(r => r.cats.map(c => r.l + c.id))); return rs;
  }
  function dealRally(lv) {
    const D = dealer(lv, true), busy = [], rs = pickLetters(D, RALLY_MAX).slice(0, RALLY_MAX).map(l => { const ids = mix(D.P[l]).sort((a, b) => (busy.includes(a) || busy.some(x => near2(x, a)) ? 1e5 : 0) + D.age(l + a) - (busy.includes(b) || busy.some(x => near2(x, b)) ? 1e5 : 0) - D.age(l + b)), id = ids[0]; busy.push(id); return { l, id, taken: takenOf(id, l, lv), turns: [], by: '', left: null, who: '' }; });
    return rs;
  }

  // ---------- judging an answer ----------
  function near(a, b) { // one slip in a word of 5 letters or more is read as the word on the list
    if (a === b) return true; const la = a.length, lb = b.length; if (Math.abs(la - lb) > 1 || la < 5 || lb < 5) return false;
    let i = 0; while (i < la && i < lb && a[i] === b[i]) i++; let x = la - 1, y = lb - 1; while (x >= i && y >= i && a[x] === b[y]) { x--; y--; }
    if (la === lb) return x === i || (x === i + 1 && a[i] === b[x] && a[x] === b[i]); return la > lb ? x === i && y < i : y === i && x < i;
  }
  function look(id, k) { const h = CATS[id].m.get(k); if (h) return h; const w = myHit(id, k); if (w) return [w, 1, true]; for (const a of ALSO[id] || []) { const o = CATS[a].m.get(k); if (o) return [o[0], 1]; } return null; }
  const isTaken = (list, k) => list.some(t => same(t) === k);
  // ok · taken · used · call (not on the list: the Player decides) · short · no (a word that has no place in a family game)
  function judge(id, l, taken, usedW, typed) {
    const raw = norm(typed), forms = [...new Set(raw[0] === l ? [raw, l + raw] : [l + raw])]; let hit = null, w = forms[0], fixed = false;
    for (const f of forms) { hit = look(id, key(f)); if (hit) { w = f; break; } }
    if (!hit) for (const f of forms) if (f.length >= 5 && !HOME.has(key(f)) && !isReal(f)) { // a slip: only when the typed word is no other word we know, and only one word fits
      const c = []; for (const x of [id, ...(ALSO[id] || [])]) (CATS[x].L[l] || []).forEach((a, t) => { if (t < 3) a.forEach(y => { if (near(key(f), key(y))) c.push(y); }); });
      const u = c.filter((y, i) => c.findIndex(z => same(z) === same(y)) === i); if (u.length === 1) { hit = look(id, key(u[0])); w = f; fixed = true; break; }
    }
    const k = same(hit ? hit[0] : w);
    if (isTaken(taken, k)) return { r: 'taken', w: hit ? hit[0] : w };
    if (usedW.some(x => same(x) === k)) return { r: 'used', w: hit ? hit[0] : w };
    if (hit) return { r: 'ok', w: hit[0], t: hit[1], own: !!hit[2], fixed };
    if (w.length < 3) return { r: 'short', w };
    if (BLOCK.has(w) || BLOCK.has(raw)) return { r: 'no', w };
    return { r: 'call', w, home: HOME.get(k) || null };
  }
  const judgeRow = (r, i, typed) => judge(r.cats[i].id, r.l, r.cats[i].taken, r.cats.filter((c, j) => j !== i && c.me).map(c => c.me.w), typed);

  // ---------- the Bot. It knows the lists, never the Player's answers ----------
  const dayOf = lv => 1 + (Math.random() + Math.random() - 1) * 2 * LV[lv].day;
  function pickWord(pool, d) { const wt = pool.map((_, j) => Math.exp(-j / d)); let x = Math.random() * wt.reduce((a, b) => a + b, 0), j = 0; while (j < pool.length - 1 && (x -= wt[j]) > 0) j++; return pool[j]; }
  function botPlan(r, lv, day) { // a round: what it will write and when, decided at the start
    const v = LV[lv], used = new Set(); let t = 0;
    return mix(r.cats.map((_, i) => i)).map(i => {
      const row = r.cats[i], tk = row.taken.map(same), pool = shownPool(row.id, r.l, lv).filter(w => !tk.includes(same(w)) && !used.has(same(w)));
      t += v.s * day * (.6 + Math.random() * .8); if (!pool.length || Math.random() > v.p) return { i, at: t, w: null };
      const w = pickWord(pool, v.d); used.add(same(w)); return { i, at: t, w, t: look(row.id, key(w))[1] };
    });
  }
  const rallyLeft = (r, lv) => { const no = [...r.taken, ...r.turns.map(t => t.w)].map(same); return shownPool(r.id, r.l, lv).filter((w, i, a) => !no.includes(same(w)) && a.findIndex(x => same(x) === same(w)) === i); };
  const rallyN = (lv, day) => Math.max(1, Math.round(LV[lv].r / day * (.35 + (Math.random() + Math.random()) * .65))); // how many answers it knows in this Rally
  // points for one round. bare = as if the Player's own calls were not there (coins and records)
  function roundPts(r, duel, bare) {
    const out = { me: 0, bot: 0, rows: [], full: {} }, mine = c => c.me && !(bare && c.me.call) ? c.me : null;
    r.cats.forEach(c => {
      const m = mine(c), b = duel ? c.bot : null, eq = m && b && same(m.w) === same(b.w), p = a => !a ? 0 : eq ? SHARED : PTS + (a.t === 2 && !a.call ? RARE : 0);
      out.rows.push({ me: p(m), bot: p(b), same: !!eq }); out.me += p(m); out.bot += p(b);
    });
    out.full.me = r.cats.every(c => !!mine(c)); out.full.bot = duel && r.cats.every(c => !!c.bot); if (out.full.me) out.me += FULL; if (out.full.bot) out.bot += FULL;
    return out;
  }

  // =====================================================================
  // THE GAME (M). Solo and Duel: M.rs = three rounds of five rows. Rally: M.rs = up to five Rallies, each a list of turns
  // =====================================================================
  let M = null, paused = false, resT = 0, revT = 0;
  const R = () => M.rs[M.i], duel = () => M.mode === 'duel', rally = () => M.mode === 'rally', vs = () => M.mode !== 'solo', row = () => R().cats[M.a];
  (function load() {
    const s = store.get(SAVE_KEY, null), g = s && s.M, okR = r => r && typeof r.l === 'string' && (g.mode === 'rally' ? typeof r.id === 'string' && Array.isArray(r.taken) && Array.isArray(r.turns) : Array.isArray(r.cats) && r.cats.length === NC && r.cats.every(c => c && c.id && Array.isArray(c.taken)));
    if (g && LV[g.lv] && PLAYS[g.mode] && Array.isArray(g.rs) && g.rs[g.i] && g.rs.every(okR) && /^(play|reveal)$/.test(g.phase)) M = g;
  })();
  const unfinished = () => !!(M && !M.done);
  function save() { if (unfinished()) M.at = Date.now(); store.set(SAVE_KEY, unfinished() ? { M } : null); }
  const unfText = () => rally() ? `Unfinished Rally · Round ${M.i + 1} · You ${M.me} – ${botFirst()} ${M.bot}` : `Unfinished ${duel() ? 'Duel' : 'game'} · Round ${M.i + 1} of ${NR} · ` + (duel() ? `You ${M.me} – ${botFirst()} ${M.bot}` : plural(M.me, 'point'));
  const screenOn = () => !SEC.hidden, playOn = () => screenOn() && !$('#tkPlay').hidden;
  const modalOpen = () => { const m = $('#modal'); return m && !m.hidden; };
  const live = () => !!M && !M.done && !paused && playOn() && !modalOpen() && !document.hidden;

  function newMatch() {
    const lv = cs.lv, mode = PLAYS[cs.play] ? cs.play : 'solo';
    M = { mode, lv, T: +cs.timer * 1000, rs: mode === 'rally' ? dealRally(lv) : deal(lv), i: 0, me: 0, bot: 0, bare: 0, bareBot: 0, day: dayOf(lv), time: 0, sp: 0, hints: 0, spent: 0, coins: 0, calls: 0, phase: 'play', a: 0, typed: '', call: null, hold: 0, first: rnd(2) ? 'me' : 'bot', done: false };
    startRound();
  }
  function startRound() {
    const r = R(); Object.assign(M, { phase: 'play', a: 0, typed: '', el: 0, hold: 0, call: null, bell: false, hint: {}, letters: 0, swapped: false, plan: [], open: 0 }); clearTimeout(revT);
    if (rally()) { remember([r.l + r.id]); r.left = { me: M.T, bot: M.T }; r.botN = rallyN(M.lv, M.day); r.who = (M.i % 2 ? M.first !== 'me' : M.first === 'me') ? 'me' : 'bot'; M.wait = r.who === 'bot' ? botWait() + 900 : 0; }
    else if (duel()) M.plan = botPlan(r, M.lv, M.day);
  }
  const myTurn = () => !rally() || R().who === 'me';
  const canType = () => live() && M.phase === 'play' && !M.call && myTurn();
  function typeL(c) { if (!canType() || M.typed.length >= 29) return; M.typed += c; disarmAll(); snd('key'); paintCur(); paintKeys(); }
  function back() { if (canType() && M.typed) { M.typed = M.typed.slice(0, -1); paintCur(); paintKeys(); } }
  function clearT() { if (canType() && M.typed) { M.typed = ''; snd('key'); paintCur(); paintKeys(); } }
  function wipe() { if (!M || M.phase !== 'play' || !live()) return; if (M.call) rule(false); if (M.typed) clearT(); }
  const live0 = () => M.phase === 'play' && myTurn();
  const shown = () => { const t = M.typed, l = R().l; return !t ? '' : t[0] === l ? t : l + t; }; // the Key Letter is there already; typing it again does no harm
  function go(i) { if (rally() || !live() || M.phase !== 'play' || M.call || i === M.a) return; M.a = i; M.typed = ''; disarmAll(); render(); }
  function step(d) { if (rally()) return; const cs5 = R().cats, all = cs5.every(c => c.me); let i = M.a; for (let n = 0; n < NC; n++) { i = (i + d + NC) % NC; if (all || !cs5[i].me) break; } snd('key'); go(i); }
  const openN = () => R().cats.filter(c => !c.me).length;
  function submit() {
    if (!canType()) return; const r = R(); if (!M.typed) { if (!rally()) tapDone(true); return; }
    const j = rally() ? judge(r.id, r.l, r.taken, r.turns.map(t => t.w), M.typed) : judgeRow(r, M.a, M.typed), W = say1(j.w), bad = t => { say(t, 'dup', 2600); shake(); snd('bounce'); };
    if (j.r === 'ok') return accept({ w: j.w, t: j.t }, j.fixed ? `Read as ${W} ✓` : j.t === 2 && !rally() ? `💎 Rare find: ${W}` : j.own ? `✋ ${W}: one of your own words` : `${W} counts ✓`);
    if (j.r === 'taken') return bad(`🔒 ${W} is taken this round. Think of another`);
    if (j.r === 'used') return bad(rally() ? `${W} was said already. Think of another` : `You already used ${W} this round`);
    if (j.r === 'short') return bad('Too short: 3 letters or more');
    if (j.r === 'no') return bad('That word has no place in this game');
    M.call = { w: j.w, home: j.home, at: Date.now() }; M.hold = HOLD; snd('tick'); render(); // the clock waits up to 5 seconds for the answer
  }
  const askText = () => M.call.home && CATS[M.call.home] ? `${M.call.w}? I know it from ${catName(M.call.home)}. Does it count here?` : `${M.call.w} isn't on my list. Does it count?`;
  function rule(yes) { // ✋ the Player decides
    if (!M || !M.call || !live()) return; const w = M.call.w, bell = M.bell; M.call = null; M.hold = 0; M.bell = false;
    if (!yes) { snd('key'); if (bell) { M.typed = ''; timeUp(); return; } M.typed = ''; say('Cleared: type another answer', 'info', 1800); render(); return; } // v25 (JM CD-220, edit 1.3): Change it empties the answer box
    const id = rally() ? R().id : row().id; M.calls++; const kept = cs.keep && addMine(id, w); accept({ w, t: 1, call: true }, `✋ Your call: ${w} counts${kept ? ', now and in later games' : ''}`); if (bell && !rally()) timeUp();
  }
  function accept(a, t) {
    M.typed = ''; st.ans++; if (rally()) { rallySay('me', a, t); return; }
    row().me = a; snd('word'); say(t, a.call ? 'dup' : 'good', 2600); if (a.t === 2 && !a.call) st.rare++;
    if (openN()) { let i = M.a; do i = (i + 1) % NC; while (R().cats[i].me); M.a = i; } disarmAll(); render(); save();
  }
  function timeUp() { endRound(); if (!rally()) say(R().pts.full.me ? `🗝 Full List: +${FULL} points!` : '⏱ Time! Let\'s see', 'info', 4000); }
  function finish() { if (!live() || M.phase !== 'play' || M.call || rally()) return; endRound(); }
  function endRound() {
    const r = R(); setFlash(0); disarmAll(); if (rally()) { rallyOver(r.who === 'me' ? 'bot' : 'me', 'time'); return; }
    M.call = null; M.hold = 0; const all = !openN(), lim = all ? M.el : (M.T || 120000); if (all && M.T) M.sp += Math.floor(Math.max(0, M.T - M.el) / 1000);
    if (duel()) M.plan.forEach(b => { if (b.w && b.at * 1000 <= lim && !r.cats[b.i].bot) r.cats[b.i].bot = { w: b.w, t: b.t }; });
    const p = roundPts(r, duel()), q = roundPts(r, duel(), true); r.pts = p; M.me += p.me; M.bot += p.bot; M.bare += q.me; M.bareBot += q.bot; M.phase = 'reveal'; M.open = 0; M.typed = ''; if (p.full.me) st.full++; saveSt();
    say(p.full.me ? `🗝 Full List: +${FULL} points!` : 'What did you find?', p.full.me ? 'good' : 'info', 4000); render(); snd(p.full.me ? 'win' : 'word'); plus('#tkMePlus', '+' + p.me); if (duel()) plus('#tkBotPlus', '+' + p.bot); save(); revGo();
  }
  function revGo() { clearTimeout(revT); const g = M, nx = () => { if (M !== g || M.phase !== 'reveal' || rally()) return; if (M.open < NC) { M.open++; if (playOn()) paintRows(); revT = setTimeout(nx, 420); } }; revT = setTimeout(nx, 350); }
  function next() {
    if (!live() || M.phase !== 'reveal') return; clearTimeout(revT); if (!rally()) M.open = NC;
    if (rally() ? M.me < RALLY_WIN && M.bot < RALLY_WIN && M.i < RALLY_MAX - 1 : M.i < NR - 1) { M.i++; startRound(); snd('key'); say(''); if (rally()) sayTurn(); render('new'); save(); } else endGame();
  }

  // ---------- 🔄 Rally: the turns ----------
  const botWait = () => { const lv = M.lv; return (1500 + 260 * (10 - lv) + Math.random() * (2600 - 120 * lv)) * clamp(M.day, .8, 1.2); };
  const sayTurn = () => { if (R().who === 'me') say(R().turns.length ? 'Your turn' : 'You start', 'info', 1800); else say(`${botE()}${esc(botFirst())} ${R().turns.length ? 'is thinking…' : 'starts…'}`, 'botm', 0); };
  function rallySay(who, a, t) {
    const r = R(), me = who === 'me'; r.turns.push({ w: a.w, by: who, t: a.t, call: !!a.call }); r.who = me ? 'bot' : 'me'; M.hint = {}; disarmAll(); snd(me ? 'word' : 'oppword'); setFlash(0);
    if (me) M.wait = botWait() * (r.turns.filter(x => x.by === 'bot').length >= r.botN ? 1.5 : 1);
    render(); say(me ? t : `${botE()}${esc(botFirst())}: ${say1(a.w)}. Your turn`, me ? (a.call ? 'dup' : 'good') : 'botm', me ? 1500 : 3000); save();
  }
  function botTurn() {
    const r = R(), pool = rallyLeft(r, M.lv); if (r.turns.filter(t => t.by === 'bot').length >= r.botN || !pool.length) { rallyOver('me', 'dry'); return; }
    const w = pickWord(pool, LV[M.lv].d * 1.3); rallySay('bot', { w, t: look(r.id, key(w))[1] });
  }
  function rallyOver(by, why) { // the other side ran dry, ran out of time, or gave up
    const r = R(); r.by = by; r.why = why; M.call = null; M.hold = 0; M.typed = ''; M.phase = 'reveal'; setFlash(0); disarmAll(); const me = by === 'me';
    if (me) { M.me++; if (!r.turns.some(t => t.call)) M.bare++; } else { M.bot++; M.bareBot++; }
    const w = why === 'time' ? (me ? `${esc(botFirst())} ran out of time` : '⏱ Your time is up') : why === 'pass' ? 'You passed' : `${esc(botFirst())} runs dry`; render(); say(`${w}: this round goes to ${me ? 'you!' : esc(botFirst())}`, me ? 'good' : 'botm', 0); snd(me ? 'win' : 'oppword'); plus(me ? '#tkMePlus' : '#tkBotPlus', '+1'); save();
  }

  // =====================================================================
  // DRAWING
  // =====================================================================
  function render(why) {
    const r = R(), rev = M.phase === 'reveal', ry = rally(), L = $('#tkL'); SEC.classList.toggle('tk-rev', rev); SEC.classList.toggle('tk-rally', ry);
    L.textContent = r.l; L.style.cssText = UI.tileSt(cs.ts, r.l); if (why === 'new') { L.classList.remove('pop'); void L.offsetWidth; L.classList.add('pop'); }
    $('#tkHT').textContent = ry ? catName(r.id) : rev ? `Round ${M.i + 1}: ${duel() ? 'both lists' : 'your list'}` : `Everything starts with ${r.l}`;
    $('#tkHS').innerHTML = ry ? (r.taken.length ? `<span class="tk">🔒 <s>${r.taken.map(say1).join('</s> · <s>')}</s></span>` : rev ? 'The list goes on below' : `Take turns: name one that starts with ${r.l}`) : rev ? (duel() ? 'The same answer from both sides pays 5 each' : 'Tap Next when you are ready') : LV[M.lv].tk ? `One answer each. The 🔒 words are taken` : 'One answer for each category';
    $('#tkHR').innerHTML = `Round<br>${ry ? M.i + 1 : `${M.i + 1} of ${NR}`}`;
    paintRows(); paintBar(); paintBtns(); paintKeys(); if (M.call) say(askText(), 'dup', 0);
  }
  // ✕ (v24, JM CD-218: 1.1.1): clears what is typed but not sent yet; on a ✋ question it answers "no" and clears
  const xBtn = () => M.typed && live0() ? '<button class="tk-x" type="button" tabindex="-1" data-x aria-label="Clear what you typed" title="Clear">✕</button>' : '';
  const ptTxt = p => p ? '+' + p : '0';
  const hintTxt = h => `<span class="hint">💡 ${say1(h.w).split('').map((x, k) => /[A-ZÀ-Ý]/.test(x) ? (h.w.replace(/_/g, ' ').slice(0, k + 1).replace(/[^A-Z]/g, '').length <= h.n ? x : '·') : x).join('')}</span>`;
  function more(l, id, no, n) { const used = no.map(same), t = CATS[id].L[l] || [[], [], []]; return [...t[0], ...t[1], ...t[2]].filter((w, i, a) => !used.includes(same(w)) && w.length < 15 && a.findIndex(x => same(x) === same(w)) === i).slice(0, n); }
  function rowHtml(c, i) {
    const r = R(), nm = esc(catName(c.id)), tk = c.taken.length ? `<span class="tk">🔒 <s>${c.taken.map(say1).join('</s> · <s>')}</s></span>` : '<span></span>';
    if (M.phase === 'reveal') {
      const o = i < M.open, p = r.pts.rows[i], cell = (a, q, who) => `<span class="${who} ${p.same ? 'same' : ''} ${o ? i === M.open - 1 ? 'shw' : '' : 'hid'}">${duel() ? `<span class="e">${who === 'me' ? UI.meWin().av || '🙂' : botAv()}</span>` : ''}${a ? `<span class="wd ${duel() && a.w.length > 15 ? 'lg' : ''}">${say1(a.w)}</span>` : '<span class="none">no answer</span>'}<span class="p">${a && a.call ? '✋ ' : ''}${q > PTS ? '💎 ' : ''}${ptTxt(q)}</span></span>`;
      const ex = more(r.l, c.id, [c.me, c.bot].filter(Boolean).map(a => a.w).concat(c.taken), 3); return `<div class="tk-r"><div class="c"><span>${nm}</span>${tk}</div><div class="tk-v ${duel() ? 'two' : ''}">${cell(c.me, p.me, 'me')}${duel() ? cell(c.bot, p.bot, 'bt') : ''}</div>${ex.length ? `<div class="al">Also: ${ex.map(w => cap(say1(w))).join(', ')}</div>` : ''}</div>`;
    }
    const act = i === M.a, t = act ? shown() : '', h = M.hint[i], x = act ? xBtn() : '', tag = act ? 'div' : 'button';
    return `<${tag}${act ? '' : ' type="button" tabindex="-1"'} class="tk-r ${act ? 'tk-on' : ''}${x ? ' has-x' : ''} ${c.me ? c.me.call ? 'call' : 'ok' : ''}" data-i="${i}"><div class="c"><span>${nm}</span>${tk}</div><div class="a"><span class="w">${t ? `${t}<i class="cu"></i>` : c.me ? say1(c.me.w) : `<span class="gh">${r.l}</span>${act ? '<i class="cu"></i>' : '<span class="gh"> …</span>'}`}</span>${h && !c.me ? hintTxt(h) : ''}${c.me && !t ? `<span class="e">${c.me.call ? '✋' : c.me.t === 2 ? '💎' : '✓'}</span>` : ''}</div>${x}</${tag}>`;
  }
  function rallyHtml() {
    const r = R(), rev = M.phase === 'reveal', chip = (t, i) => `<span class="ch ${t.by === 'me' ? 'me' : 'bt'}${!rev && i === r.turns.length - 1 ? ' new' : ''}"><span class="e">${t.by === 'me' ? t.call ? '✋' : UI.meWin().av || '🙂' : botAv()}</span>${say1(t.w)}</span>`;
    const ex = rev ? more(r.l, r.id, r.turns.map(t => t.w).concat(r.taken), 14) : [], me = r.who === 'me', t = shown(), h = M.hint[0];
    return `<div class="tk-chips" id="tkChips">${r.turns.map(chip).join('') || `<span class="none">${me ? 'You name the first one' : `${esc(botFirst())} names the first one`}</span>`}${ex.length ? `<span class="al">Also on the list: <b>${ex.map(w => cap(say1(w))).join(', ')}</b></span>` : ''}</div>`
      + (rev ? '' : `<div class="tk-r tk-on${me ? '' : ' wait'}${me && xBtn() ? ' has-x' : ''}"><div class="c"><span>${me ? 'Your turn' : `${esc(botFirst())}'s turn`}</span><span class="tk2">${plural(r.turns.length, 'answer')} so far</span></div><div class="a"><span class="w">${me ? `${t || `<span class="gh">${r.l}</span>`}<i class="cu"></i>` : `<span class="e">${botAv()}</span> <span class="gh">…</span>`}</span>${h && me ? hintTxt(h) : ''}</div>${me ? xBtn() : ''}</div>`);
  }
  // iPad on its side (JM CD-222, edit 2.1): the answer being typed also stands right above the buttons on top of the keys
  function echo() { const e = $('#tkEcho'), on = M.phase === 'play' && myTurn(); e.classList.toggle('no', !on); if (!on) { e.innerHTML = ''; return; } const t = shown(), h = M.hint[M.a], me = !rally() && row().me; e.innerHTML = `<span class="c">${esc(catName(rally() ? R().id : row().id))}</span><span class="w">${t ? esc(t) : me ? say1(me.w) : `<span class="gh">${R().l}</span>`}${me && !t ? '' : '<i class="cu"></i>'}${h && !me ? hintTxt(h) : ''}</span>${xBtn()}`; e.classList.toggle('x', !!e.querySelector('.tk-x')); $$('#tkEcho > span').forEach(x => shrink(x, 10)); }
  function paintRows() { echo(); const e = $('#tkRows'); e.classList.toggle('ry', rally()); e.innerHTML = rally() ? rallyHtml() : R().cats.map(rowHtml).join(''); fitRows(); const c = $('#tkChips'); if (c) c.scrollTop = M.phase === 'reveal' ? 0 : c.scrollHeight; }
  function paintCur() { if (!rally()) echo(); if (rally()) { paintRows(); return; } const e = $$('#tkRows .tk-r')[M.a], d = document.createElement('div'); d.innerHTML = rowHtml(R().cats[M.a], M.a); e.replaceWith(d.firstElementChild); fitRows(); }
  let barKey = '';
  function paintBar() {
    const v = vs(), ry = rally(), r = R(), cats = ry ? [] : r.cats, n = cats.filter(c => c.bot).length, b = !v && st.sb[bestKey(M)], pips = (k, on) => Array.from({ length: k }, (_, i) => `<i class="${on(i)}"></i>`).join('');
    const k = [M.mode, M.i, M.me, M.bot, n, ry ? r.who + M.phase : cats.map(c => c.me ? c.me.call ? 2 : 1 : 0).join(''), b && b.pts].join(); if (k === barKey) return; barKey = k;
    $('#tkMeSc').innerHTML = `${UI.fmtN(M.me)}<small>${ry ? 'won' : 'pts'}</small>`; $('#tkBotSc').innerHTML = v ? `${UI.fmtN(M.bot)}<small>${ry ? 'won' : 'pts'}</small>` : b ? `${UI.fmtN(b.pts)}<small>pts</small>` : '–';
    $('#tkMePp').innerHTML = ry ? pips(RALLY_WIN, i => i < M.me ? 'on' : '') : pips(NC, i => cats[i].me ? cats[i].me.call ? 'c' : 'on' : ''); $('#tkBotPp').innerHTML = ry ? pips(RALLY_WIN, i => i < M.bot ? 'on' : '') : duel() ? pips(NC, i => i < n ? 'on' : '') : '';
    $('#tkMeBox').classList.toggle('turn', ry && M.phase === 'play' && r.who === 'me'); $('#tkBot').classList.toggle('turn', ry && M.phase === 'play' && r.who === 'bot');
  }
  function paintGame() {
    const v = vs(); $('#tkBotAv').innerHTML = UI.avC(v ? botAv() : '🏆'); $('#tkBotNm').innerHTML = v ? `<span class="t">${esc(botNm())}</span><span class="lvl-pill" title="Challenge Level">${M.lv}</span>` : '<span class="t">Your best</span>'; $('#tkBotNm').title = v ? `${botNm()}, Challenge Level ${M.lv}` : `Your best Solo score at Challenge Level ${M.lv}, ${timerName(M.T / 1000)}`;
    $('#tkMeAv').innerHTML = UI.meWin().av || '🙂'; $('#tkMeNm').textContent = (UI.settings().name || '').trim() || 'You'; for (const p of ['#tkMePlus', '#tkBotPlus']) $(p).classList.remove('go'); paintPause();
  }

  // ---------- the buttons (coin buttons: two taps to buy, as in every game) and the keyboard ----------
  const cl50 = v => clamp(Math.round(v), 10, 50);
  const price = h => h === 'let' ? cl50((10 + 24 * (M.lv - 1) / 9 + 5 * ((M.hint[M.a] || {}).n || 1)) * (1 + .25 * M.letters)) : cl50(12 + 24 * (M.lv - 1) / 9);
  function hintWord() {
    const r = R(), i = M.a, h = M.hint[i], id = rally() ? r.id : r.cats[i].id, no = (rally() ? [...r.taken, ...r.turns.map(t => t.w)] : [...r.cats[i].taken, ...r.cats.filter(x => x.me).map(x => x.me.w)]).map(same); if (h && !no.includes(same(h.w))) return h;
    const p = shownPool(id, r.l, Math.min(7, M.lv)), f = x => !no.includes(same(x)) && norm(x).length > 2, w = p.filter(x => f(x) && x.length < 12), z = w.length ? w : [...CATS[id].L[r.l][1], ...CATS[id].L[r.l][2]].filter(f); return z.length ? { w: z[rnd(Math.min(5, z.length))], n: 1 } : null;
  }
  const CB = (h, ic, nm, x, cp) => `<button class="btn coinbtn${x ? ' ' + x : ''}" type="button" data-h="${h}"><span class="ic">${ic}</span><span class="nm">${nm}</span><span class="cp">${cp || ''}</span></button>`;
  const disarmAll = () => $$('#topikeys .btn.armed').forEach(b => { UI.armTap(b, 0); b.classList.remove('ent-arm'); });
  let btnKey = '';
  function paintBtns() {
    const k = M.phase === 'reveal' ? 'rev' : M.call ? 'call' + (M.bell ? 'b' : '') : rally() ? 'ry' : 'play', b = $('#tkBtns');
    if (btnKey !== k) {
      btnKey = k; b.className = 'clu-btns ' + (k === 'rev' ? 'n1' : k === 'play' ? '' : 'n2');
      b.innerHTML = k === 'rev' ? '<button class="btn primary go" type="button" data-h="next"></button>' : k.startsWith('call') ? `<button class="btn go yes" type="button" data-h="yes">✋ It counts</button><button class="btn go" type="button" data-h="no">${M.bell ? '✕ Leave it out' : '✎ Change it'}</button>`
        : k === 'ry' ? CB('let', '🔤', 'Letter') + CB('pass', '🏳', 'Give up', '', 'this round') : CB('let', '🔤', 'Letter') + CB('swap', '🔁', 'Swap') + CB('skip', '⏭', 'Skip', '', 'free') + CB('done', '✓', 'Done', 'done', 'free');
    }
    if (k === 'rev') { const x = b.firstElementChild, last = rally() ? M.me >= RALLY_WIN || M.bot >= RALLY_WIN || M.i >= RALLY_MAX - 1 : M.i >= NR - 1; if (!x.classList.contains('armed')) x.textContent = last ? '🏁 Results' : `▶ Next round (letter ${M.rs[M.i + 1].l})`; return; }
    if (k.startsWith('call')) return; const set = (h, off) => { const e = b.querySelector(`[data-h=${h}]`); if (!e.classList.contains('armed')) { e.dataset.p = price(h); e.querySelector('.cp').innerHTML = '🪙' + e.dataset.p; } e.classList.toggle('off', !!off); };
    const h = M.hint[M.a]; if (k === 'ry') { const me = R().who === 'me'; set('let', !me || (h && h.n >= norm(h.w).length - 1)); b.querySelector('[data-h=pass]').classList.toggle('off', !me); return; }
    set('let', !!row().me || (h && h.n >= norm(h.w).length - 1)); set('swap', M.swapped || !!row().me); b.querySelector('[data-h=done]').classList.toggle('lit', !openN());
  }
  function tapDone(enter) { // ✓ Done ends the round; with open categories it asks for a second tap
    if (!live() || M.phase !== 'play' || M.call || rally()) return; const b = $('#tkBtns [data-h=done]'), n = openN(); if (!n && !enter) { finish(); return; } arm2(b, n ? `${n} still open.\n${enter ? 'Enter' : 'Tap'} again` : 'Enter again:\nDone', finish);
  }
  function arm2(b, text, fn) { if (!b) return; const was = b.classList.contains('armed'); if (UI.armTap(b, 0) && was) { fn(); return; } const l = b.querySelector('.arm-lab .al'); if (l) l.textContent = text; }
  function pay(p, what) { if (UI.coins && UI.coins.bal < p) { disarmAll(); say(`Not enough coins: ${what} costs 🪙${p}, you have 🪙${UI.fmtN(UI.coins.bal)}`, 'dup', 2800); snd('bounce'); return false; } return true; }
  $('#tkBtns').addEventListener('click', e => {
    const b = e.target.closest('[data-h]'); if (!b || !live()) return; const h = b.dataset.h;
    if (h === 'next') { disarmAll(); next(); return; } if (h === 'yes' || h === 'no') { rule(h === 'yes'); return; } if (M.phase !== 'play' || M.call) return;
    if (h === 'skip') { step(1); return; } if (h === 'done') { tapDone(); return; }
    if (rally() && R().who !== 'me') { say(`Wait for ${esc(botFirst())}`, 'dup', 1400); return; }
    if (h === 'pass') { arm2(b, 'Tap again\nto give up', () => rallyOver('bot', 'pass')); return; }
    if (!rally() && row().me) { say('This category has an answer already', 'dup', 1800); snd('bounce'); return; }
    const p = +b.dataset.p, r = R();
    if (h === 'let') {
      const x = hintWord(); if (!x) { say('No hint left here' + (rally() ? '' : ': try 🔁 Swap'), 'dup', 1800); snd('bounce'); return; } if (x.n >= norm(x.w).length - 1) { say('Only one letter is left to find', 'dup', 1800); snd('bounce'); return; }
      if (!pay(p, 'Letter')) return; if (!UI.armTap(b, p)) { say(`🔤 Opens the next letter of a possible answer · tap again (🪙${p})`, 'info', 2600); return; } if (UI.coins && !UI.coins.spend(p, `${NM.topi} Letter hint`)) return;
      M.hint[M.a] = { w: x.w, n: x.n + 1 }; M.letters++; bought(p); render(); say(`One answer starts with ${norm(x.w).slice(0, x.n + 1)}`, 'info', 2600); save(); return;
    }
    if (M.swapped) { say('One Swap a round', 'dup', 1800); snd('bounce'); return; }
    const have = r.cats.map(c => c.id), busy = M.rs.flatMap(x => x.cats.map(c => c.id)), D = dealer(M.lv), left = mix(D.P[r.l]).filter(id => !have.includes(id) && fits(id, have.filter(o => o !== row().id))).sort((a, c) => (busy.includes(a) ? 1e5 : 0) + D.age(r.l + a) - (busy.includes(c) ? 1e5 : 0) - D.age(r.l + c));
    if (!left.length) { say(`No other category fits ${r.l}`, 'dup', 1800); snd('bounce'); return; }
    if (!pay(p, 'Swap')) return; if (!UI.armTap(b, p)) { say(`🔁 Another category instead of ${esc(catName(row().id))} · tap again (🪙${p})`, 'info', 2600); return; } if (UI.coins && !UI.coins.spend(p, `${NM.topi} Swap`)) return;
    const id = left[0], old = row().id; r.cats[M.a] = { id, taken: takenOf(id, r.l, M.lv), me: null, bot: null }; delete M.hint[M.a]; M.swapped = true; M.typed = ''; bought(p); remember([r.l + id]);
    if (duel()) { const n = botPlan({ l: r.l, cats: [r.cats[M.a]] }, M.lv, M.day)[0]; M.plan = M.plan.filter(x => x.i !== M.a).concat({ ...n, i: M.a, at: M.el / 1000 + n.at }); }
    render(); say(`${esc(catName(old))} is now ${esc(catName(id))}`, 'info', 2400); save();
  });
  function bought(p) { M.hints++; M.spent += p; M.coins -= p; }
  $('#tkEcho').addEventListener('click', e => { if (e.target.closest('[data-x]')) wipe(); }); // the same ✕ as in the list (v26a, JM CD-223: 4.1.1)
  $('#tkRows').addEventListener('click', e => { if (e.target.closest('[data-x]')) { wipe(); return; } const b = e.target.closest('[data-i]'); if (b) go(+b.dataset.i); });
  $('#tkKb').innerHTML = ['QWERTYUIOP', 'ASDFGHJKL', '⌫ZXCVBNM✓'].map(r => `<div class="kd-kr">${[...r].map(c => c === '✓' ? '<button class="kd-k en" type="button" tabindex="-1" data-k="✓">ENTER</button>' : `<button class="kd-k${c === '⌫' ? ' wide' : ''}" type="button" tabindex="-1" data-k="${c}"${c === '⌫' ? ' aria-label="Backspace; hold to clear" title="Hold to clear the whole word"' : ''}>${c}</button>`).join('')}</div>`).join('');
  $('#tkKb').addEventListener('click', e => { const k = e.target.closest('[data-k]'); if (!k) return; if (k.dataset.k === '⌫') back(); else if (k.dataset.k === '✓') submit(); else typeL(k.dataset.k); });
  // hold ⌫ to clear the whole entry (v24, JM CD-218: 1.1.2). One small helper for every game's keyboard:
  //   TopiKeys._holdClear(el, clearFn[, sel])   el = the ⌫ key, or the keyboard with sel = its ⌫ key ('[data-k="⌫"]')
  // A short tap works as before. After half a second clearFn runs, the key shows .held, and the click that follows is swallowed.
  function holdClear(el, clearFn, sel) {
    let t = 0, done = false, key = null, x = 0, y = 0; const stop = () => { clearTimeout(t); t = 0; if (key) key.classList.remove('held'); key = null; };
    el.style.webkitTouchCallout = 'none'; el.style.webkitUserSelect = el.style.userSelect = 'none';
    el.addEventListener('pointerdown', e => {
      stop(); done = false; const k = sel ? e.target.closest(sel) : el; if (!k || (e.button !== undefined && e.button > 0) || e.isPrimary === false) return; key = k; x = e.clientX; y = e.clientY;
      t = setTimeout(() => { t = 0; done = true; if (key) key.classList.add('held'); try { if (navigator.vibrate) navigator.vibrate(15); } catch (_) { /* not allowed */ } clearFn(); }, 500);
    });
    el.addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - x, e.clientY - y) > 24) stop(); });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, stop);
    el.addEventListener('contextmenu', e => { if (key || done) e.preventDefault(); });
    el.addEventListener('click', e => { if (!done) return; done = false; if (sel ? e.target.closest(sel) : true) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  }
  holdClear($('#tkKb'), wipe, '[data-k="⌫"]');
  function paintKeys() { $('#tkKb').classList.toggle('wait', M.phase !== 'play' || !!M.call || !myTurn()); $('#tkKb .en').classList.toggle('lit', !!M.typed || (!rally() && !openN())); }
  const shake = () => { const e = rally() ? $('#tkRows .tk-r') : $$('#tkRows .tk-r')[M.a]; if (e) { e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); } };

  // ---------- the notices (their own line, so they never cover a category) ----------
  let msgKind = '', msgT = 0;
  function say(html, kind, ms) {
    clearTimeout(msgT); msgKind = html ? kind : ''; const m = $('#tkMsg'), idle = !html;
    if (idle) html = !M || M.phase !== 'play' ? '' : rally() && R().who !== 'me' ? '' : SEC.classList.contains('km-wide') ? `<kbd>Enter</kbd> answer · ${rally() ? '' : '<kbd>↓</kbd> <kbd>↑</kbd> category · '}<kbd>Esc</kbd> clear · <kbd>Space</kbd> pause` : 'Type an answer, then ENTER';
    m.innerHTML = html ? `<span class="kc-mt ${idle ? 'idle' : kind}">${html}</span>` : ''; const t = m.firstChild;
    if (t) { let f = parseFloat(getComputedStyle(t).fontSize); while ((m.scrollHeight > m.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1) && f > 10) { f -= 0.5; t.style.fontSize = f + 'px'; } }
    if (!idle && ms) msgT = setTimeout(() => { if (M && M.call) say(askText(), 'dup', 0); else say(''); }, ms);
  }
  function plus(sel, t) { const e = $(sel); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }

  // ---------- ⏸ Pause (in the clock, as in every game), the clocks and the last-15-seconds flash ----------
  function setPause(on) { if (!M || M.done || M.phase !== 'play') return; paused = !!on; if (on) { disarmAll(); setFlash(0); save(); } paintPause(); }
  function paintPause() {
    boardEl.classList.toggle('paused', paused); $('#tkPz').hidden = !paused; $('#tkClkIco').textContent = paused ? '▶️' : '⏸️';
    const b = $('#tkClock'); b.title = paused ? 'Resume' : 'Pause: tap the clock (the clock stops and the game is hidden)'; b.setAttribute('aria-label', (paused ? 'Resume, ' : 'Pause, ') + 'clock');
  }
  $('#tkClock').addEventListener('click', () => setPause(!paused)); $('#tkPz').addEventListener('click', () => setPause(false));
  let lastT = performance.now(), lastSec = -1, flashSec = 0;
  function tick(dt) {
    if (!M || !playOn() || M.done) return; const run = live() && M.phase === 'play' && !M.bell;
    if (dt && run) {
      if (M.call && M.hold > 0) M.hold -= dt; // ✋ the clock waits up to 5 seconds
      else {
        M.time += dt; M.el += dt; const r = R();
        if (rally()) {
          if (M.T) r.left[r.who] = Math.max(0, r.left[r.who] - dt);
          if (r.who === 'bot' && (M.wait -= dt) <= 0) { botTurn(); return; }
          if (M.T && r.left[r.who] <= 0) { bell(); return; }
        } else {
          if (duel()) { let f = false; M.plan.forEach(b => { if (b.w && !r.cats[b.i].bot && b.at * 1000 <= M.el) { r.cats[b.i].bot = { w: b.w, t: b.t }; f = true; } }); if (f) { paintBar(); plus('#tkBotPlus', '✓'); } }
          if (M.T && M.el >= M.T) { M.el = M.T; bell(); return; }
        }
      }
    }
    paintClock(run && !!dt);
  }
  function bell() { // a finished word still counts at the bell, and an open ✋ question stays until it is answered
    paintClock(false); setFlash(0); if (myTurn() && M.typed && !M.call) { const i = M.i, n = rally() ? R().turns.length : 0; submit(); if (M.i !== i || M.phase !== 'play' || (rally() && R().turns.length > n)) return; }
    if (M.call) { M.bell = true; render(); return; } M.typed = ''; timeUp();
  }
  function paintClock(run) {
    const T = M.T, ms = rally() ? (M.phase === 'play' ? R().left[R().who] : 0) : T - M.el, rem = T ? Math.ceil(Math.max(0, ms) / 1000) : Math.floor((rally() ? M.time : M.el) / 1000), c = $('#tkClock'), h = run && T && rem <= 15 && myTurn();
    $('#tkClk').textContent = fmt(rem); c.classList.toggle('y', !!h && rem > 10); c.classList.toggle('r', !!h && rem <= 10);
    if (h && rem !== lastSec && rem > 0) snd(rem <= 10 ? 'tock' : 'tick'); setFlash(h ? rem : 0); lastSec = rem;
  }
  function setFlash(s) {
    if (s === flashSec) return; flashSec = s; boardEl.classList.remove('tf-y', 'tf-r', 'tf-a', 'tf-b'); if (!s) $('#tkClock').classList.remove('y', 'r');
    if (s >= 1) { void boardEl.offsetWidth; boardEl.classList.add(s > 10 ? 'tf-y' : 'tf-r', s % 2 ? 'tf-a' : 'tf-b'); }
  }
  let hush = false; // for checks only: stops the real clock
  setInterval(() => { const now = performance.now(), d = Math.min(1000, now - lastT); lastT = now; if (!hush) tick(d); }, 100);
  let saveT = 0;
  setInterval(() => { if (unfinished() && playOn() && Date.now() - saveT > 4000) { saveT = Date.now(); save(); } }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && unfinished()) save(); });

  // =====================================================================
  // THE END OF A GAME
  // =====================================================================
  const bestKey = g => `${g.lv}t${g.T === undefined ? g.timer : g.T / 1000}`; // Solo bests: per Challenge Level and timer
  const myWords = g => g.mode === 'rally' ? g.rs.flatMap(r => r.turns.filter(t => t.by === 'me').map(t => ({ w: t.w, call: t.call, id: r.id, l: r.l }))) : g.rs.flatMap(r => r.cats.filter(c => c.me).map(c => ({ w: c.me.w, call: c.me.call, id: c.id, l: r.l })));
  function endGame() {
    if (!M || M.done) return; M.done = true; setFlash(0); disarmAll(); clearTimeout(revT); const v = vs(), ry = rally(); st.games++; M.rs = M.rs.slice(0, M.i + 1);
    M.win = v ? Math.sign(M.me - M.bot) : 0; const wb = v ? Math.sign(M.bare - M.bareBot) : 0; M.best = false; M.byCall = v && M.win > 0 && wb <= 0; // a win that rests on the Player's own calls pays no win coins
    if (duel()) { st.matches++; if (M.win > 0) st.won++; else if (!M.win) st.drawn++; } else if (ry) { st.rallies++; if (M.win > 0) st.rwon++; }
    else if (!M.hints && !M.calls && M.me) { st.best = Math.max(st.best, M.me); const k = bestKey(M), o = st.sb[k]; if (!o || M.me > o.pts) { st.sb[k] = { pts: M.me }; M.best = true; } }
    M.earn = v ? (M.win > 0 ? (wb > 0 ? WIN : 0) : !M.win && M.me ? DRAW : 0) : Math.min(SOLO_MAX, Math.floor(M.bare / PER_COIN)); M.speed = ry || (v && M.win <= 0) ? 0 : Math.min(SPEED_MAX, Math.floor(M.sp / 6));
    if (UI.coins) { if (M.earn) UI.coins.add(M.earn, `${NM.topi}: ${v ? `${PLAYS[M.mode]} ${M.win > 0 ? 'won' : 'drawn'}` : plural(M.me, 'point')}`); if (M.speed) UI.coins.add(M.speed, `${NM.topi}: speed`); }
    M.coins += M.earn + M.speed; saveSt(); save(); history(); UI.lobby(); const good = v ? M.win > 0 : M.best || M.me >= 150; snd(good ? 'win' : v ? (M.win ? 'lose' : 'draw') : 'word'); showRes(); if (good && !night() && !reduceMotion()) confetti();
  }
  function confetti() {
    const c = document.createElement('div'); c.className = 'kr-confetti';
    c.innerHTML = Array.from({ length: 40 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:${['#f5b300', '#2c6bd8', '#1e9e4a', '#e0457b', '#7b4fc4'][k % 5]};animation-delay:${(Math.random() * 0.5).toFixed(2)}s"></i>`).join('');
    document.body.appendChild(c); setTimeout(() => c.remove(), 2600);
  }
  function winHtml() {
    if (vs()) { const hi = M.win < 0 ? `${M.bot}–${M.me}` : `${M.me}–${M.bot}`; return M.win ? UI.winLine(M.win > 0 ? Object.assign(UI.meWin(), { score: hi }) : { av: botAv(), who: esc(botNm()), score: hi }) : UI.winLine({ draw: true, score: hi }); }
    const n = myWords(M).length, big = M.best ? 'NEW BEST!' : n === NC * NR ? 'ALL FILLED!' : `${n} OF ${NC * NR} ANSWERS`, sc = plural(M.me, 'pt');
    return `<span class="ob-h" role="status" aria-label="${big}, ${sc}"><span class="ob-line" aria-hidden="true"><span class="ob-av">${UI.meWin().av || ''}</span><b class="ob-v">${big}</b><span class="ob-sym">${M.best ? '🏆' : '🗝️'}</span><span class="ob-sc">${sc}</span></span></span>`;
  }
  const WHY = { dry: 'ran dry', time: 'ran out of time', pass: 'gave up' };
  function history() {
    if (!UI.history) return; const v = vs(), ry = rally();
    const body = ry ? M.rs.map(r => `<tr><td><b>${r.l}</b> · ${esc(catName(r.id))}</td><td>${r.turns.filter(t => t.by === 'me').map(t => say1(t.w)).join(', ') || '–'}</td><td>${r.turns.filter(t => t.by === 'bot').map(t => say1(t.w)).join(', ') || '–'}</td><td>${r.by === 'me' ? 'You' : esc(botFirst())}</td></tr>`).join('')
      : M.rs.map(r => r.cats.map((c, i) => `<tr><td><b>${r.l}</b> · ${esc(catName(c.id))}</td><td>${c.me ? `${say1(c.me.w)} ${ptTxt(r.pts.rows[i].me)}` : '–'}</td>${v ? `<td>${c.bot ? `${say1(c.bot.w)} ${ptTxt(r.pts.rows[i].bot)}` : '–'}</td>` : ''}</tr>`).join('')).join('') + `<tr class="total"><td>Points (Full Lists included)</td><td>${M.me}</td>${v ? `<td>${M.bot}</td>` : ''}</tr>`;
    const html = `<div class="overbar kc-hist-over">${winHtml()}</div><table class="score-table kc-hist-t"><tr><th>Letter and category</th><th>You</th>${v ? `<th>${esc(botFirst())}</th>` : ''}${ry ? '<th>Won by</th>' : ''}</tr>${body}</table><p class="help-note">⏱ ${fmt(Math.round(M.time / 1000))}${M.hints ? ` · 💡 ${plural(M.hints, 'hint')}` : ''}${M.calls ? ` · ✋ ${plural(M.calls, 'call')}` : ''}</p>`;
    const res = M.win > 0 ? 'won' : M.win ? 'lost' : 'drawn', n = myWords(M).length;
    UI.history.add({ g: 'topi', win: v ? M.win > 0 : M.best || n === NC * NR, title: `${NM.topi} · ${v ? `${PLAYS[M.mode]} ${res}` : 'Solo'}`, sub: [v ? `vs ${botNm()}` : 'Solo', `Challenge Level ${M.lv}`, timerName(M.T / 1000)].join(' · '),
      score: v ? `${M.me}–${M.bot}` : `${plural(M.me, 'point')} · ${n} of ${NC * NR} answers`, coins: M.coins, html, pts: ry ? n : M.me, res: v && !M.win ? 'tie' : undefined });
  }
  function showRes() {
    if (!M || !M.done) return; try { builder(); } catch (e) { notReady(); return; } const v = vs(), ry = rally(), all = myWords(M), calls = all.filter(x => x.call);
    UI.showScreen('topikeys'); part('tkRes'); setHead(innerWidth < 420 ? 'Results' : `${PLAYS[M.mode]} · results`); $('#tkWin').innerHTML = winHtml(); disarmAll();
    const pill = (e, t, mk) => `<span class="kc-pill${mk ? ' mk' : ''}"><span class="e">${e}</span> ${t}</span>`, b = !v && st.sb[bestKey(M)], rows = ry ? [] : M.rs.flatMap(r => r.pts.rows), rare = rows.filter(x => x.me > PTS).length, full = ry ? 0 : M.rs.filter(r => r.pts.full.me).length;
    const coins = [v ? (M.earn ? `${PLAYS[M.mode]} ${M.win > 0 ? 'win' : 'draw'} +${M.earn}` : 'No win coins') : `Points +${M.earn}`, M.speed ? `Speed +${M.speed}` : '', M.spent ? `Hints −${M.spent}` : ''].filter(Boolean).join(' · ');
    $('#tkSum').innerHTML = pill('⏱', fmt(Math.round(M.time / 1000))) + pill('✏️', ry ? plural(all.length, 'answer') : `${all.length} of ${NC * NR} answers`) + (rare ? pill('💎', plural(rare, 'rare find')) : '') + (full ? pill('🗝️', plural(full, 'Full List')) : '') + (b ? pill('🏆', `Best, level ${M.lv}: ${plural(b.pts, 'pt')}`, M.best) : '') + pill('💡', plural(M.hints, 'hint')) + `<span class="kc-pill">🪙 ${coins}</span>` + (M.byCall ? pill('✋', 'Your calls decided it, so no win coins', 1) : '') + UI.coinBal();
    $('#tkMine').innerHTML = calls.length ? `<div class="tk-mine"><b>✋ Your calls:</b> ${calls.map(x => `${say1(x.w)} (${esc(catName(x.id))})`).join(', ')}. ${cs.keep ? `${calls.length > 1 ? 'They are' : 'It is'} in your ${NM.topi} Custom Words now, and later games accept ${calls.length > 1 ? 'them' : 'it'}.` : `${calls.length > 1 ? 'They' : 'It'} counted for this game only.`}<br><button class="btn" type="button" data-cw>📖 Custom Words</button></div>` : '';
    const L = l => `<span class="tk-L" style="${UI.tileSt(cs.ts, l)}">${l}</span>`, meA = UI.meWin().av || '🙂';
    $('#tkRList').innerHTML = M.rs.map((r, n) => {
      if (ry) { const ex = more(r.l, r.id, r.turns.map(t => t.w).concat(r.taken), 12); return `<details class="tk-rr" open><summary><span class="cv" aria-hidden="true"></span>${L(r.l)}<span class="tt">${esc(catName(r.id))}</span><span class="s">${r.by === 'me' ? `<span class="e">${meA}</span> You` : `${botE()}${esc(botFirst())}`}</span></summary><div class="rl">${r.taken.length ? `<div class="n">🔒 <s>${r.taken.map(say1).join('</s>, <s>')}</s></div>` : ''}${r.turns.length ? r.turns.map(t => `<span class="ch ${t.by === 'me' ? 'me' : 'bt'}"><span class="e">${t.by === 'me' ? t.call ? '✋' : meA : botAv()}</span>${say1(t.w)}</span>`).join('') : ''}<div class="al">${r.by === 'me' ? esc(botFirst()) : 'You'} ${WHY[r.why] || ''}.${ex.length ? ` Also on the list: <b>${ex.map(w => cap(say1(w))).join(', ')}</b>` : ''}</div></div></details>`; }
      const line = (a, q, eq, who) => `<div class="o"><span class="e">${who}</span><span>${a ? `<b>${say1(a.w)}</b> ` : ''}<i>${!a ? 'no answer' : eq ? 'the same answer' : a.call ? 'your call' : q > PTS ? 'rare find' : ''}</i></span><span class="q">${ptTxt(q)}</span></div>`;
      return `<details class="tk-rr" open><summary><span class="cv" aria-hidden="true"></span>${L(r.l)}<span class="tt">${r.pts.full.me ? `🗝️ Full List +${FULL}` : `Round ${n + 1}`}</span><span class="s">${r.pts.me}${v ? ' – ' + r.pts.bot : ''} pts</span></summary>${r.cats.map((c, i) => { const p = r.pts.rows[i], ex = more(r.l, c.id, [c.me, c.bot].filter(Boolean).map(a => a.w).concat(c.taken), 4); return `<div class="rl"><div class="n">${esc(catName(c.id))}${c.taken.length ? ` · 🔒 <s>${c.taken.map(say1).join('</s>, <s>')}</s>` : ''}</div>${line(c.me, p.me, p.same, meA)}${v ? line(c.bot, p.bot, p.same, botAv()) : ''}${ex.length ? `<div class="al">Also on the list: <b>${ex.map(w => cap(say1(w))).join(', ')}</b></div>` : ''}</div>`; }).join('')}</details>`;
    }).join('');
    requestAnimationFrame(() => UI.fitOver($('#tkWin'))); $('#tkRMain').scrollTop = 0; fit();
  }

  // =====================================================================
  // TOPIKEYS CUSTOM WORDS (JM CD-217: 1.1.1): every ✋ word, to look over, change, move, delete or add
  // =====================================================================
  // the search (v24, JM CD-218: 3.1.1–3.1.2) is the shared one (UI.finder: 📑 Sections, 🔎 Instances, green words). The old box looked only at the words the
  // Player had let in, so a word from the game's own lists found nothing. Now it reads your words and, between games, the game's lists too
  const typedOnly = v => { // how many words fit that count when typed but are never shown (the finder can't know them)
    const s = v.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), whole = /^["“”].*["“”]$/.test(s.trim()), t = s.replace(/[^A-Z?*]/g, ''); if (t.replace(/[?*]/g, '').length < 2) return 0;
    const re = new RegExp((whole ? '^' : '') + t.replace(/\*+/g, '.*').replace(/\?/g, '.') + (whole ? '$' : '')), shown = new Set(), out = new Set();
    for (const id of IDS) for (const l in CATS[id].L) CATS[id].L[l].forEach((a, i) => a.forEach(w => { const k = norm(w); if (re.test(k)) (i > 2 ? out : shown).add(k); })); for (const k of shown) out.delete(k); for (const id in MY) for (const x of MY[id]) out.delete(norm(x[0])); return out.size;
  };
  const inGame = () => !!M && !M.done && playOn(), LIST_MAX = 80;
  const day = t => new Date(t).toISOString().slice(0, 10);
  function customWords() {
    try { builder(); } catch (e) { notReady(); return; }
    const byName = IDS.slice().sort((a, b) => catName(a).localeCompare(catName(b))), opts = (sel, all) => (all ? `<option value="">ANY CATEGORY</option>` : '') + byName.map(id => `<option value="${id}"${id === sel ? ' selected' : ''}>${esc(catName(id))}</option>`).join(''); let cat = '', ed = null, del = '', view = null;
    openModal(`<h2>📖 ${NM.topi} Custom Words</h2><p class="help-note">The words you let in with ✋. Every game accepts them from now on, in their category. Change, move or delete them here. The search reads the game's own lists too.</p>
      <div class="tk-cwt" style="grid-template-columns:minmax(0,1fr)"><select id="tkCwC" aria-label="Category">${opts('', true)}</select></div>
      <div class="tk-cwn" id="tkCwN"></div><div class="tk-cwl" id="tkCwL"></div>
      <div class="tk-cwa"><input type="text" id="tkCwW" placeholder="Add a word" maxlength="28" autocomplete="off" autocapitalize="characters" spellcheck="false"><select id="tkCwK" aria-label="Category of the new word">${opts('')}</select><button class="btn" type="button" data-a="add">➕ Add</button></div><p class="tk-cwm" id="tkCwM" aria-live="polite"></p>
      <div class="row"><button class="btn" type="button" data-a="copy">📋 Copy for Claude</button><button class="btn primary" type="button" data-a="close">Close</button></div>`, 'tk-cw', { close: () => { if (screenOn() && !$('#tkSetup').hidden) paintSetup(); } });
    const msg = (t, bad) => { $('#tkCwM').textContent = t; $('#tkCwM').classList.toggle('bad', !!bad); };
    const clean = s => String(s).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]S\b/g, '_S').replace(/['’.]/g, '').replace(/[^A-Z]+/g, '_').replace(/^_+|_+$/g, '');
    const check = (w, id, skip) => norm(w).length < 3 ? 'Three letters or more, please' : BLOCK.has(norm(w)) ? 'That word has no place in this game' : CATS[id].m.has(key(w)) ? `${say1(w)} is on the ${catName(id)} list already` : (MY[id] || []).some(x => x !== skip && key(x[0]) === key(w)) ? `${say1(w)} is one of your words already` : '';
    const green = (t, re) => { let o = '', a = 0; re.lastIndex = 0; for (const m of t.matchAll(re)) { if (!m[0]) continue; o += esc(t.slice(a, m.index)) + '<mark class="hps-m">' + esc(m[0]) + '</mark>'; a = m.index + m[0].length; } return o + esc(t.slice(a)); };
    const shownOf = id => Object.keys(CATS[id].L).sort().flatMap(l => CATS[id].L[l].slice(0, 3).flat().map(say1).sort());
    const listHtml = () => { // a category of the game's lists, opened from the search: the words that fit, or all of them
      const fits = t => { view.re.lastIndex = 0; return view.re.test(t); }, all = shownOf(view.id), hit = fits(catName(view.id)) ? [] : all.filter(fits), // found by the category's name: all its words
         ws = hit.length ? hit : all, more = ws.length - LIST_MAX;
      return `<div id="tkCwV" style="margin:0 4px"><p class="tk-cwh"><b>${esc(catName(view.id))}, on the game's lists: ${plural(ws.length, 'word')}${hit.length ? ' found' : ''}</b> (always accepted; no need to add them)</p><p class="tk-cwh">${ws.slice(0, LIST_MAX).map(w => green(w, view.re)).join(' · ')}${more > 0 ? ` … and ${UI.fmtN(more)} more` : ''}</p></div>`;
    };
    const paint = () => {
      const rows = byName.filter(id => !cat || id === cat).flatMap(id => (MY[id] || []).map((x, i) => ({ id, i, x }))).sort((a, b) => a.x[0].localeCompare(b.x[0])); const n = myN();
      $('#tkCwN').textContent = n ? (rows.length === n ? plural(n, 'word') : `${rows.length} of ${plural(n, 'word')}`) : 'No custom words yet. Say "✋ It counts" in a game, or add one below.';
      $('#tkCwL').innerHTML = rows.map(r => { const k = r.id + '|' + r.x[0]; return ed === k ? `<div class="r ed" data-k="${esc(k)}"><input type="text" id="tkCwE" value="${esc(say1(r.x[0]))}" maxlength="28" autocomplete="off" autocapitalize="characters" spellcheck="false"><select id="tkCwEc">${opts(r.id)}</select><button class="btn" type="button" data-a="save">✓ Save</button><button class="btn" type="button" data-a="cancel">✕</button></div>`
        : `<div class="r" data-k="${esc(k)}"><b>${esc(say1(r.x[0]))}</b><span>${esc(catName(r.id))} · ${day(r.x[1])}</span><button class="btn" type="button" data-a="edit" aria-label="Edit ${esc(say1(r.x[0]))}">✎</button><button class="btn${del === k ? ' sure' : ''}" type="button" data-a="del" aria-label="Delete ${esc(say1(r.x[0]))}">${del === k ? 'Delete?' : '🗑'}</button></div>`; }).join('') + (view ? listHtml() : '');
    };
    const flash = el => { if (!el) return; el.scrollIntoView({ block: 'center' }); el.classList.remove('hps-hit'); void el.offsetWidth; el.classList.add('hps-hit'); setTimeout(() => el.classList.remove('hps-hit'), 2600); };
    const words = () => byName.flatMap(id => (MY[id] || []).slice().sort((a, b) => a[0].localeCompare(b[0])).map(x => ({ g: 'cw', gh: '✋ Your Custom Words', s: id, title: catName(id), t: say1(x[0]), solo: 1,
      go: z => { cat = ''; $('#tkCwC').value = ''; $('#tkCwC').classList.remove('on'); ed = null; view = null; paint(); const el = [...$('#tkCwL').querySelectorAll('.r')].find(r => r.dataset.k === id + '|' + x[0]); if (el) { const t = el.querySelector('b'); t.innerHTML = green(t.textContent, z.re); } flash(el); } })));
    const lists = () => inGame() ? [] : byName.flatMap(id => Object.keys(CATS[id].L).sort().map(l => ({ g: 'li', gh: "📖 On the game's lists", s: id, title: catName(id), t: CATS[id].L[l].slice(0, 3).flat().map(say1).join(' · '), // no peeking at answers during a game
      go: z => { view = { id, re: z.re }; paint(); flash($('#tkCwV')); } })).filter(r => r.t));
    const fnd = UI.finder({ host: $('#sheet'), scroll: $('#sheet'), after: $('#sheet h2'), ph: 'Search Custom Words', rows: () => [...words(), ...lists()] }), fq = fnd.bar.querySelector('.hps-q'), res = fnd.bar.nextElementSibling;
    Object.assign(fq.style, { border: '0', background: 'transparent', padding: '0', borderRadius: '0' }); // not this window's own look for a text box
    const note = () => { // what the finder can't say itself
      const o = res.querySelector('.tk-cwh'); if (o) o.remove(); if (res.hidden) { if (!fq.value.trim() && view) { view = null; paint(); } return; } const n = inGame() ? 0 : typedOnly(fq.value), p = document.createElement('p'); p.className = 'tk-cwh';
      p.textContent = inGame() ? "The game's own lists can be searched between games." : n ? `${plural(n, 'less common name')} not shown here also ${n === 1 ? 'fits' : 'fit'}. ${n === 1 ? 'It counts' : 'They count'} when typed.` : ''; if (p.textContent) res.appendChild(p);
    };
    for (const [el, ev] of [[fq, 'input'], [fq, 'keydown'], [res, 'click'], [fnd.bar, 'click']]) el.addEventListener(ev, () => setTimeout(note, 0), true);
    paint();
    $('#tkCwC').addEventListener('change', e => { cat = e.target.value; e.target.classList.toggle('on', !!cat); if (cat) $('#tkCwK').value = cat; paint(); });
    const add = () => { const w = clean($('#tkCwW').value), id = $('#tkCwK').value, bad = check(w, id); if (bad) { msg(bad, 1); return; } (MY[id] = MY[id] || []).push([w, Date.now()]); saveMy(); fnd.fresh(); $('#tkCwW').value = ''; msg(`${say1(w)} added to ${catName(id)}`); paint(); };
    const saveE = () => { const [id, w0] = ed.split('|'), x = MY[id].find(a => a[0] === w0), w = clean($('#tkCwE').value), to = $('#tkCwEc').value, bad = check(w, to, x); if (bad) { msg(bad, 1); return; } MY[id] = MY[id].filter(a => a !== x); (MY[to] = MY[to] || []).push([w, x[1]]); saveMy(); fnd.fresh(); ed = null; msg(`Saved: ${say1(w)}, ${catName(to)}`); paint(); };
    $('#sheet').onkeydown = e => { if (e.key !== 'Enter' || !e.target.id) return; if (e.target.id === 'tkCwW') { e.preventDefault(); e.stopPropagation(); add(); } else if (e.target.id === 'tkCwE') { e.preventDefault(); e.stopPropagation(); saveE(); } };
    $('#sheet').onclick = e => {
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, r = b.closest('.r'), k = r && r.dataset.k; if (a !== 'del') del = '';
      if (a === 'close') { closeModal(); $('#sheet').onkeydown = null; if (screenOn() && !$('#tkSetup').hidden) paintSetup(); } else if (a === 'add') add(); else if (a === 'edit') { ed = k; paint(); $('#tkCwE').focus(); } else if (a === 'cancel') { ed = null; paint(); } else if (a === 'save') saveE();
      else if (a === 'del') { if (del !== k) { del = k; paint(); return; } const [id, w] = k.split('|'); MY[id] = MY[id].filter(x => x[0] !== w); saveMy(); fnd.fresh(); del = ''; msg(`${say1(w)} deleted`); paint(); }
      else if (a === 'copy') { const t = `${NM.topi.toUpperCase()} CUSTOM WORDS (${plural(myN(), 'word')})\n` + byName.filter(id => (MY[id] || []).length).map(id => `${catName(id)}: ${MY[id].map(x => say1(x[0])).join(', ')}`).join('\n'); copy(t).then(ok => msg(ok ? '✓ Copied: paste it in the chat' : 'The browser blocked copying', !ok)); }
    };
  }
  async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { const a = document.createElement('textarea'); a.value = t; $('#sheet').appendChild(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) { /* blocked */ } a.remove(); return ok; } }

  // =====================================================================
  // SCREENS, SETUP AND THE LOBBY
  // =====================================================================
  function setHead(sub) { $('#tkSub').textContent = sub; document.title = `${NM.topi} · ${NM.suite} ${UI.APP_VER}`; }
  function part(id) { if (id !== 'tmPlay' && MP()) MP().leave(); for (const p of ['tkSetup', 'tkPlay', 'tkRes', 'tmPlay', 'tmRes']) { const e = $('#' + p); if (e) e.hidden = p !== id; } }
  function notReady() { openModal(`<h2>${NM.topi} isn't ready</h2><p>Its word data didn't load. Close the app, open it again and try once more.</p><div class="row"><button class="btn primary" data-a="close">OK</button></div>`); $('#sheet').onclick = ev => { if (ev.target.closest('[data-a="close"]')) closeModal(); }; }
  function showSetup() { UI.showScreen('topikeys'); part('tkSetup'); setHead('Setup'); paintSetup(); $('#tkSetup').scrollTop = 0; fit(); }
  function showPlay() {
    if (!M) return; if (M.done) { showRes(); return; } try { builder(); } catch (e) { notReady(); return; }
    if (!M.rs.every(r => rally() ? CATS[r.id] : r.cats.every(c => CATS[c.id]))) { M = null; save(); UI.lobby(); showSetup(); return; } // a category that no longer exists
    if (cs.play === 'table') { cs.play = M.mode; saveCs(); }
    paused = false; btnKey = ''; barKey = ''; lastSec = -1; UI.showScreen('topikeys'); part('tkPlay'); setHead(`${PLAYS[M.mode]} · ${innerWidth < 340 ? M.lv : innerWidth < 500 ? 'Level ' + M.lv : lvName(M.lv)}`);
    fit(); paintGame(); say(''); render(); if (rally() && M.phase === 'play') sayTurn(); if (M.phase === 'reveal' && !rally() && M.open < NC) revGo(); tick(0); requestAnimationFrame(fit);
  }
  function goLobby() { if (MP()) MP().leave(); setFlash(0); clearTimeout(revT); save(); document.title = `${NM.suite} · ${UI.APP_VER}`; UI.goHome(); }
  function start() {
    openModal('<div class="loading">Picking the letters…</div>', '', { close: false });
    setTimeout(() => { closeModal(); try { builder(); } catch (e) { notReady(); return; } clearTimeout(resT); newMatch(); save(); UI.lobby(); showPlay(); render('new'); if (!rally()) say(LV[M.lv].tk ? 'The 🔒 words are taken: think of others' : `One answer for each, all starting with ${R().l}`, 'info', 3500); }, 30);
  }
  // a tap on Resume: the game that was played last (a single-player game and a table's game can both wait)
  const mpUnf = () => !!MP() && MP().unfinished(), mpNewer = () => mpUnf() && (!unfinished() || MP().at() >= (M.at || 0));
  function resume() { if (mpNewer()) { cs.play = 'table'; saveCs(); MP().showPlay(); } else if (unfinished()) showPlay(); }
  function resumeHere() { if (table()) { if (mpUnf()) MP().showPlay(); } else if (unfinished()) showPlay(); }
  function newGame() {
    if (MP() && (MP().on() || (table() && $('#tkPlay').hidden))) { MP().newGame(); return; }
    if (!unfinished()) { start(); return; }
    openModal(`<h2>Start a new ${NM.topi} game?</h2><p>Your unfinished ${rally() ? 'Rally game will end and count as lost' : duel() ? 'Duel will end and count as a Duel lost' : 'game will end'}.</p>
      <div class="row"><button class="btn" data-a="no">Cancel</button><button class="btn primary" data-a="yes">Start new</button></div>`);
    $('#sheet').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; closeModal(); if (b.dataset.a === 'yes') { abandon(); start(); } };
  }
  function abandon() { if (!unfinished()) return; if (duel()) st.matches++; if (rally()) st.rallies++; st.games++; M.done = true; saveSt(); store.set(SAVE_KEY, null); }

  $('#tkLv').innerHTML = Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}">${lvName(i + 1)}</option>`).join('');
  $('#tkTm').innerHTML = TIMERS.map(([v, l]) => `<option value="${v}">${l}${v === DEF.timer ? ' (default)' : ''}</option>`).join('');
  if (UI.btnOpts) $('#tkBs').innerHTML = UI.btnOpts();
  $('#tkTs').innerHTML = UI.tileOpts();
  function paintLooks() { if (UI.setLook) UI.setLook(SEC, cs.bs); UI.setTiles(SEC, cs.ts); }
  function paintSetup() {
    const tb = table(); $('#tmF').hidden = !tb; $('#tkTmF').hidden = tb; $('#tmO').hidden = !tb;
    for (const b of $$('#tkPlayS button')) { const on = b.dataset.v === cs.play; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    $('#tkTm').value = cs.timer; $('#tkLv').value = String(cs.lv); $('#tkBs').value = cs.bs; $('#tkTs').value = cs.ts; $('#tkKeep').value = cs.keep ? 'y' : 'n'; $('#tkTmL').textContent = cs.play === 'rally' ? 'Timer per side' : 'Timer per round';
    if (tb) MP().paintSetup(); const l = LV[cs.lv], o = rival(cs.lv), tk = l.tk ? `${plural(l.tk, 'obvious answer')} ${l.tk > 1 ? 'are' : 'is'} taken in each category.` : 'No taken words.', w = cs.lv < 4 ? 'Easy letters.' : cs.lv < 8 ? 'Everyday and common words.' : 'Harder letters too.';
    if (!tb) $('#tkDesc').innerHTML = cs.play === 'solo' ? `<span class="km-rv">🧩</span> Solo: three letters, five categories each, for as many points as you can. ${tk} ${w}` : cs.play === 'duel' ? `<span class="km-rv">${o.a}</span> Challenge Level ${cs.lv}: <b>${esc(o.n)}</b> works on the same list at the same time. ${tk} ${w}` : `<span class="km-rv">${o.a}</span> Challenge Level ${cs.lv}: you and <b>${esc(o.n)}</b> take turns naming answers for one category, until one side runs dry. First to ${RALLY_WIN} rounds. ${tk}${+cs.timer ? ' Your clock runs only on your turns.' : ''}`;
    $('#tkOptsSum').textContent = `${plural(myN(), 'custom word')}`; $('#tkCwB').textContent = `📖 ${NM.topi} Custom Words (${UI.fmtN(myN())})`;
    const unf = tb ? mpUnf() : unfinished(); $('#tkSetUnf').hidden = !unf; if (unf) $('#tkSetUnfTxt').textContent = tb ? MP().unfText() : unfText(); $('#tkStart').textContent = unf ? '🆕 New Game' : `▶ Start ${NM.topi}`; $('#tkStart').classList.toggle('primary', !unf);
    const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '–', b = st.sb[bestKey(cs)];
    $('#tkStats').innerHTML = st.games ? [[UI.fmtN(st.games), 'Games'], [pct(st.won, st.matches), 'Duels won'], [pct(st.rwon, st.rallies), 'Rally games won'], [st.best ? UI.fmtN(st.best) : '–', 'Best Solo'], [UI.fmtN(st.full), 'Full Lists'], [UI.fmtN(st.rare), 'Rare finds'], ...(cs.play === 'solo' ? [[b ? plural(b.pts, 'pt') : '–', `Best: level ${cs.lv}, ${timerName(cs.timer)}`]] : [])].map(([v, t]) => `<div class="vt-st"><b>${v}</b><span>${t}</span></div>`).join('') : '<p class="vt-none">No games played yet. Pick your settings and start.</p>';
    paintLooks();
  }
  $('#tkPlayS').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b || (b.dataset.v === 'table' && !MP())) return; cs.play = b.dataset.v; saveCs(); paintSetup(); UI.lobby(); });
  const onCh = (id, f) => $(id).addEventListener('change', e => { f(e.target.value); saveCs(); paintSetup(); UI.lobby(); });
  onCh('#tkTm', v => { cs.timer = v; }); onCh('#tkLv', v => { cs.lv = +v; }); onCh('#tkBs', v => { cs.bs = v; }); onCh('#tkTs', v => { cs.ts = v; }); onCh('#tkKeep', v => { cs.keep = v === 'y'; });
  SEC.addEventListener('click', e => { if (e.target.closest('[data-cw]')) customWords(); });
  $('#tkStart').addEventListener('click', newGame);
  $('#tkSetResume').addEventListener('click', resumeHere);
  $('#tkNext').addEventListener('click', start);
  $('#tkResLobby').addEventListener('click', goLobby);
  $('#tkResSetup').addEventListener('click', showSetup);
  $('#tkMenu').addEventListener('click', goLobby);
  $('#tkNewG').addEventListener('click', newGame);
  $('#tkSet').addEventListener('click', () => { setFlash(0); save(); showSetup(); });
  $('#tkHelp').addEventListener('click', help);
  $('#tkCard').addEventListener('click', e => { if (!e.target.closest('button')) showSetup(); });
  $('#tkResumeBtn').addEventListener('click', resume);
  $('#tkNewBtn').addEventListener('click', newGame);
  $('#tkSetupBtn').addEventListener('click', showSetup);
  paintLooks();

  // ---------- keys (computers) ----------
  const inField = e => e.target && e.target.closest && e.target.closest('input, select, textarea');
  document.addEventListener('keydown', e => { // on the results, Enter twice = 🆕 New Game, the suite standard
    if (!screenOn() || $('#tkRes').hidden || modalOpen()) return;
    if (e.key === 'Enter' && !e.repeat && !inField(e)) { e.preventDefault(); if (UI.armEnter) UI.armEnter($('#tkNext')); else $('#tkNext').click(); return; }
    if (UI.scrollList) UI.scrollList(e, $('#tkRList'));
  });
  document.addEventListener('keydown', e => {
    if (!playOn() || !M || M.done || modalOpen() || e.ctrlKey || e.metaKey || e.altKey || inField(e)) return; const k = e.key;
    if (paused) { if (k === ' ' || k === 'Enter' || k === 'Escape') { e.preventDefault(); if (!e.repeat) setPause(false); } return; }
    if (M.phase === 'reveal') { if (k === 'Enter') { e.preventDefault(); if (!e.repeat) { const b = $('#tkBtns [data-h=next]'); if (UI.armEnter) UI.armEnter(b); else next(); } } return; }
    if (M.call) { if (Date.now() - M.call.at < 350 || e.repeat) return; if (/^y$/i.test(k)) rule(true); else if (/^n$/i.test(k) || k === 'Escape' || k === 'Backspace') rule(false); else return; e.preventDefault(); return; } // Y or N; a quick second Enter does nothing
    if (/^[a-z]$/i.test(k)) { if (e.repeat) return; const c = k.toUpperCase(), b = $(`#tkKb [data-k="${c}"]`); if (b) { b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 120); } typeL(c); }
    else if (k === 'Backspace') back(); else if (k === 'Escape') { if (!M.typed) return; clearT(); } else if (k === 'Enter') { if (!e.repeat) submit(); } else if (k === 'ArrowDown' || (k === 'Tab' && !e.shiftKey)) step(1); else if (k === 'ArrowUp' || k === 'Tab') step(-1); else if (k === ' ') { if (!e.repeat && !M.typed) setPause(true); } else return;
    e.preventDefault(); if (document.activeElement && document.activeElement !== document.body && document.activeElement.closest('#topikeys')) document.activeElement.blur();
  });

  // ---------- layout ----------
  const side = () => innerHeight < 560 && innerWidth > innerHeight && innerWidth >= 540; // a phone on its side: the list left, the keys right
  // text that is too wide gets smaller, never cut off
  const shrink = (e, min) => { e.style.fontSize = ''; let f = parseFloat(getComputedStyle(e).fontSize), n = 0; while (e.scrollWidth > e.clientWidth + .5 && f > min && n++ < 80) { f -= .5; e.style.fontSize = f + 'px'; } };
  function fitRows() {
    if (!M || !playOn()) return; const box = $('#tkRows'), H = box.clientHeight, n = M.phase === 'reveal' ? NC : NC + .5, h = rally() ? clamp(H * .3, 40, 84) : (H - 4 * parseFloat(getComputedStyle(box).rowGap || 5)) / n, big = innerWidth >= 700 && !side(); // the text follows the height of a row
    box.style.setProperty('--h', clamp(h, 26, document.documentElement.classList.contains('mk-tab') ? 150 : big ? 96 : 76) + 'px'); box.classList.toggle('noal', M.phase === 'reveal' && !rally() && h < 47);
    $$('#tkRows .c').forEach(e => shrink(e, 8)); $$('#tkRows .a').forEach(e => shrink(e, 9)); $$('#tkRows .tk-v > span').forEach(e => shrink(e, 7)); $$('#tkRows .tk-r .al').forEach(e => shrink(e, 8.5)); ['#tkHT', '#tkHS'].forEach(q => shrink($(q), 9));
  }
  function fit() {
    if (!screenOn()) return; const w = innerWidth, h = innerHeight, sd = side(), wide = w >= 700 && w > h && !sd, t = (c, on) => SEC.classList.toggle(c, on);
    t('km-wide', wide); t('km-phone', w < 500); t('clu-side', sd); t('clu-big', w >= 700 && !sd); t('clu-low', wide && h < 820); t('clu-tab', w >= 700 && !wide && !sd); t('clu-short', h < 700 && !sd); t('clu-xs', h < 600); t('clu-tiny', w < 340); t('tk-vlow', sd && h < 345);
    if (MP() && MP().on()) MP()._t.fit(); if (!$('#tkPlay').hidden && M) fitRows(); if (!$('#tkRes').hidden && M && M.done) UI.fitOver($('#tkWin'));
  }
  window.addEventListener('resize', fit);

  // ---------- How To Play ----------
  function help() {
    const sec = UI.helpSec, p = LV.slice(1).map(v => v.tk);
    openModal(`<h2 class="mk-title">How To Play ${NM.topi} <span class="chip">${UI.APP_VER}</span></h2>
      <p>You get one <b>Key Letter</b> and five categories. Name <b>one thing for each category</b> that starts with the letter: for K and Animals, KOALA. A game has three rounds with three different letters.</p>
      <p>Play alone, against the Bot, or with <b>2 to 6 Players on one device</b>.</p>
      <p class="help-note">Tap a heading to open it.</p>
      ${sec('The Basics', `
        <li>Open ${NM.topi} from its card in the ${NM.suite} Lobby: <b>🆕 New Game</b> starts at once with your last settings, <b>⚙ Setup</b> (or a tap on the card) shows the settings first, and <b>▶ Resume</b> appears while a game is unfinished.</li>
        <li>The gold edge marks the category you are answering. Tap another one to go there, or <b>⏭ Skip</b> to the next open one. You can change an answer: tap its category and type another.</li>
        <li><b>✓ Done</b> ends the round early. With open categories it asks for a second tap.</li>
        <li>There are 87 categories, Taiwan and World History among them. A letter and a category come back together only after about 60 games.</li>`)}
      ${sec('Typing', `
        <li>The Key Letter is there already. Type the rest, or the whole word: both work. Leave out spaces, hyphens and apostrophes. <b>ENTER</b> sends the answer.</li>
        <li>One slip in a longer word is fine: GIRAFE is read as GIRAFFE.</li>
        <li><b>✕</b> in the answer box clears everything you typed and haven't sent. So does <b>holding ⌫</b> for half a second.</li>
        <li><b>On a computer:</b> <kbd>Enter</kbd> answers, <kbd>↓</kbd> <kbd>↑</kbd> change the category, <kbd>Esc</kbd> clears, <kbd>Space</kbd> pauses, and <kbd>Enter</kbd> twice is Done or Next. On a ✋ question: <kbd>Y</kbd> or <kbd>N</kbd>.</li>`)}
      ${sec('Scoring', `
        <li>An answer pays <b>${PTS} points</b>. A <b>💎 rare find</b>, one of the less common answers, pays <b>${PTS + RARE}</b>.</li>
        <li><b>Duel:</b> if both sides give the <b>same answer</b>, it pays ${SHARED} each. So the first thing that comes to mind isn't always the best.</li>
        <li><b>🗝️ Full List:</b> all five categories filled pays <b>${FULL}</b> more.</li>
        <li>A Solo record counts per Challenge Level and timer, for games without hints and without ✋ calls.</li>`)}
      ${sec('✋ Your Call and Custom Words', `
        <li>No list knows everything. If your answer isn't on it, the game asks: <b>does it count? You decide.</b> The clock waits up to 5 seconds, and if time runs out meanwhile, the question stays until you answer. <b>✎ Change it</b> empties the box, ready for another answer.</li>
        <li>Your call pays ${PTS} points like any other answer, but it earns no coins in that game.</li>
        <li>The word joins your <b>📖 ${NM.topi} Custom Words</b>, and every later game accepts it like any other word. Look the list over in Setup › More options: you can change, move, delete or add words there, or choose to let your calls count for one game only.</li>`)}
      ${sec('🔒 Taken words', `
        <li>From level 4 the most obvious answers are taken, and nobody can use them: <b>one</b> in each category at levels 4–6, <b>two</b> at levels 7–9 and <b>three</b> at level 10.</li>
        <li>Another name for the same thing is taken too (PINE and PINE TREE).</li>`)}
      ${sec('⚔ Duel', `
        <li>You and the Bot work on the <b>same list at the same time</b>. The little bars show how many answers it has, never which ones.</li>
        <li>Fill all five and tap Done: the round stops at once, and the Bot loses the rest of its time. If you leave a gap, the Bot may finish its list.</li>
        <li>Each Challenge Level has its own rival (Benny Bear at 1 … Professor Hoot at 10). It has good and bad days, above all from level 7.</li>`)}
      ${sec('🔄 Rally', `
        <li>One letter, <b>one category</b>. You and the Bot <b>take turns</b> naming answers, and nothing may be said twice.</li>
        <li>Whoever runs dry, runs out of time or gives up loses the round. <b>First to ${RALLY_WIN} rounds</b> wins the game. The sides take turns starting.</li>
        <li>The timer is <b>your thinking time for one round</b>: your clock runs only on your turns, the Bot's only on its turns.</li>
        <li>Afterwards you see more answers from the list.</li>`)}
      ${sec('Timer and Pause', `
        <li><b>Per round:</b> 30, 45, 60 or 90 sec (90 is the default), 2, 3 or 4 min, or Untimed.</li>
        <li>In the last 15 seconds the board flashes <b>yellow</b> (15 to 11), then <b>red</b> (10 to 1). A finished word that you haven't sent yet still counts at the bell.</li>
        <li><b>⏸ Pause lives in the clock</b>: tap the clock (or press <b>Space</b>) to stop it (and the Bot) and hide the game. Tap anywhere on the board to resume.</li>`)}
      ${sec('Challenge Levels', `
        <li><b>1 · Apprentice</b> to <b>10 · Master</b> (3 is the standard). Higher levels bring taken words, harder letters and a quicker Bot that knows more answers.</li>
        <li><b>The words</b> shown stay everyday and common ones up to level 7; the hard ones come only from level 8. Whatever you type is checked against the whole list at every level.</li>`)}
      ${sec('Hints and Coins', `
        <li><b>🔤 Letter</b> opens the next letter of one possible answer (🪙10–50, more with every Letter you buy). <b>🔁 Swap</b> changes the category, once a round (🪙12–36). Two taps to buy. Rally has 🔤 Letter only.</li>
        <li><b>A Duel or a Rally game won pays 🪙${WIN}</b>, a drawn Duel 🪙${DRAW}. Solo pays 🪙1 for every ${PER_COIN} points, ${SOLO_MAX} at most.</li>
        <li><b>Speed coins:</b> a Full List before the clock runs out adds 🪙1 for every 6 seconds left, ${SPEED_MAX} a game at most (in a Duel only if you win).</li>
        <li>If only your ✋ calls made the difference, the win counts, but it pays no win coins.</li>`)}
      ${MP() ? MP().help(sec) : ''}
      <div class="row"><button class="btn primary" type="button" data-a="close">Close</button></div>`, 'help');
    $('#sheet').onclick = e => { if (UI.helpClick && UI.helpClick(e)) return; if (e.target.closest('[data-a="close"]')) closeModal(); };
  }

  window.TopiKeys = {
    setup: showSetup, newGame, help, words: customWords, _holdClear: holdClear,
    lobby: () => ({ games: st.games + (MP() ? MP().games() : 0), played: st.matches + st.rallies, pct: st.matches + st.rallies ? Math.round(100 * (st.won + st.rwon) / (st.matches + st.rallies)) + '%' : '–', best: st.best || '–', unf: mpNewer() ? MP().unfText() : unfinished() ? unfText() : '', last: st.games || (MP() && MP().games()) ? lastLine() : '', fresh: !st.games && !M && !(MP() && (MP().games() || MP().unfinished())) }),
    // for topikeys-mp.js: the lists and the answer checker, and this section's frame
    _x: { deal: (...a) => { builder(); return deal(...a); }, dealRally: (...a) => { builder(); return dealRally(...a); }, judge, same, pool: shownPool, catName, say1, cap: w => cap(w), more, addMine },
    _head: setHead, _part: part, _fit: fit, _paint: paintSetup, _lobbyGo: goLobby, _ready: () => { try { builder(); return true; } catch (e) { notReady(); return false; } },
    _t: { get M() { return M; }, set M(v) { M = v; }, get CATS() { return builder(); }, LV, cs, st, MY: () => MY, judge, judgeRow, deal, dealRally, pairsOf, playable, rallyOk, botPlan, roundPts, dayOf, rallyN, rallyLeft, shownPool, obvious, takenOf, key, same, near, near2, fits, look, say1, tick, bell, typeL, submit, rule, go, step, finish, next, start, newMatch, showPlay, showRes, showSetup, setPause, render, fit, builder, hush: v => { hush = v; } }
  };
  UI.lobby();
})();
