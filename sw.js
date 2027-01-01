/* Master Keys (fka Clue Duel) — service worker: caches the whole app so it plays offline.
   Bump CACHE whenever any file changes, so players get the update. */
const CACHE = 'master-keys-v27-1'; // v27: BluffKeys; KeyStax: calmer bonus squares, 3× by grid size and lined up; TopiKeys: every Player's own KeyPearls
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
  'topikeys-mp-rules.js', 'topikeys-mp.js',
  'keystax-rules.js',
  'keystax-words.js',
  'keystax.js',
  'bluffkeys-rules.js', 'bluffkeys-data.js', 'bluffkeys.js',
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
  'icons/keystax.svg',
  'icons/bluffkeys.svg',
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
