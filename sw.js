/* Master Keys (fka Clue Duel) — service worker: caches the whole app so it plays offline.
   Bump CACHE whenever any file changes, so players get the update. */
const CACHE = 'master-keys-v23b-1'; // v23b-1: CrossKeys sideways: clocks clear of the buttons in timed games; v23a-1: TopiKeys' word lists cleaned; CrossKeys' More pop-up and ReKey's message fit on a phone held sideways; v23-1: TopiKeys, a new game: one letter, five categories, 80 of them (Solo, Duel, Rally, Custom Words); every timer says sec and min; v22a-1: every game plays sideways on a phone; PassKeys' Lobby line covers KeyPlus; KeyPlus' ? button, Hidden Keys' speed text; one Taiwan fact swapped (facts CT07); v22-1: KeyPlus, PassKeys' second game: five words that point to one puzzle (120 puzzles); v21b-1: Hidden Keys: one large clue on small screens; KeyCode: the whole Code in view; 396 Taiwan answers and Steve Martin / Anthony Hopkins facts (facts CT06); v21a-1: CrossLock: Read more links, a larger board and clue in every window, 154 Taiwan answers (facts CT05); Hidden Keys and KeyMates use the window better; v21-2: 17 more CrossLock themes (facts CT03); v21-1: CrossLock Themes: clues that are true facts, a themed lock, the false flag; v20b-1: AlphaKeys: the Bot no longer drops words just before solving them; v20a-1: AlphaKeys: ten letters in a row up to level 7, a slower Bot with short clue timers, new words; no snails or slugs in any game; v20-1: AlphaKeys, the eleventh game; v19b-1: PassKeys easier up to level 7, a quicker Bot at 7-10, more timers, better pay; score boxes never spill (all games); a clear button in CrossLock; v19a-1: PassKeys (was Key Clues): 1,545 words, scaled hint prices, a clear button; false flags by number in three games; v19-1: Key Clues, the tenth game; v18b-1: ReKey Survival records start fresh, KeyRing's Lobby line covers ReKey; v18a-1: Survival gets harder as you go
const ASSETS = [
  './',
  'index.html',
  'save.js',
  'names.js',
  'style.css',
  'lexicon.js',
  'cluepics.js',
  'wordplay.js',
  'lockwords.js',
  'lockword.js',
  'keyrings.js',
  'keyring.js',
  'rekey.js',
  'keycubes-words.js',
  'keycubes.js',
  'hiddenkeys.js',
  'keycode.js',
  'keymates-groups.js',
  'keymates.js',
  'keysteps.js',
  'crosslock-facts.js',
  'crosslock.js',
  'keyclues-data.js',
  'keyclues.js',
  'keyplus-data.js',
  'keyplus.js',
  'alphakeys.js',
  'topikeys-data.js',
  'topikeys.js',
  'engine.js',
  'app.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/crosskeys.svg',
  'icons/lockword.svg',
  'icons/keyring.svg',
  'icons/keycubes.svg',
  'icons/hiddenkeys.svg',
  'icons/keycode.svg',
  'icons/keymates.svg',
  'icons/keysteps.svg',
  'icons/crosslock.svg',
  'icons/keyclues.svg',
  'icons/alphakeys.svg',
  'icons/topikeys.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png',
  'fonts/alfa-slab-one.woff2'
];

// v11b-2: every file is fetched fresh from the server (cache: 'reload'), never from the browser's own short-term copy; that
// copy could still hold the previous version's files for a few minutes after a release and freeze them under the new name
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && /^(master-keys|clue-duel)-/.test(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // v08j: the owner's defaults file is always read fresh from the network (never cached), so edits reach players
  if (new URL(req.url).pathname.endsWith('/defaults.json')) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      return fetch(req).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => (req.mode === 'navigate' ? caches.match('index.html') : Response.error()));
    })
  );
});
