/* Master Keys (fka Clue Duel) — service worker: caches the whole app so it plays offline.
   Bump CACHE whenever any file changes, so players get the update. */
const CACHE = 'master-keys-v17a-1'; // v17a-1: CrossLock typing, wrong letters only, notes under the clue, letter counts, Bot ranges; Tile Colors in KeyCode, KeyMates, KeySteps and CrossLock; Lobby game count and fuller synopses (JM CD-188); v17-1: CrossLock (J2), clued rows that open a lock with a secret word (crosslock.js, icons/crosslock.svg; JM CD-187), Lexicon: BILLION and HES fixed (CD-187: 2.1, 2.2); v16b-1: LockWord refuses block-list words as guesses (JM CD-186: 2.3); v16a-1: + 46 blocked words (keyrings.js KR06; JM CD-186: 2.1), running total right as a round ends in KeyCode and KeyMates (CD-186: 2.2); v16-1: KeySteps (C01), the word ladder: Clue Ladder and Open Ladder (keysteps.js, icons/keysteps.svg; JM CD-184), + 22 blocked words (keyrings.js); v15a-1: KeyMates Groups of 4 (keymates-groups.js, 24 reviewed Sets; JM CD-183); v15-1: KeyMates (G4), the meaning game: Pairs and Meaning (keymates.js, icons/keymates.svg; JM CD-179); v14-1: KeyCode (C02), the clue cryptogram (keycode.js, icons/keycode.svg; JM CD-167: 1.1a, CD-172); v13p-1: KeyCubes' Bot finds more versions with Repeat Words (JM CD-165: 1.6b); v13o-1: KeyCubes Repeat Words: Count All / Count Once / High to Low (JM CD-164); v13n-1: coin balance in play and results in KeyCubes and Hidden Keys, as in every game (JM CD-162: 1.2.1); v13m-1: Hidden Keys ★ Bonus Keys (JM CD-154: 4.1, CD-157: 1.1 Y); v13l-1: the second copy also brings back name / icon, stats, History and settings one by one, and takes pictures and History at once (JM CD-160: 1.1-1.2); v13k-1: automatic second copy of everything saved (save.js), coins never overwritten by an unreadable start, update check on every return + Check for updates button (JM CD-158: 2.1, 3.1); v13j-1: swipes light in the same frame: ready-drawn lit layers (KeyCubes cubes, KeyRing tiles), trace line / bands on their own layers, a 10 ms buzz per letter on Android (On / Off in ⚙ Master Keys settings) (JM CD-157: 1.1-1.4); v13i-1: KeyCubes swipe: cube places read once per touch, no layout per cube (JM CD-155: 1.1.2); Start new + one Enter in every Start a new … window (CD-155: 3.1a); ⚙ settings › Your progress: backup / restore, persistent storage (CD-155 add. 1, iPad); v13h-1: KeyCubes corner tags edge to edge with a wrap-around look, white keyline, text along the diagonal; Results mini grid fixed (no black squares), points lower-right, spelling order upper-right (JM CD-153: 3.1-3.2, CD-154: 1.1-1.6); KeyRing data KR04 (1,417 new Rings, 1,581 everyday words now with Lexicon clues; CD-154: 3.2); v13g-1: two Enters for every next round / word / game ("Enter again"), one Enter confirms Start new (JM CD-151: 1.1-1.2); Hidden Keys ↑ / ↓ Key list + real word-length range, ↑ / ↓ on Results word lists (CD-151: 2.1-2.3); KeyCubes lower-left / upper-left corner tags (CD-151: 3.1-3.2), pause in the clock (CD-150: 5.2); KeyRing Key grid on a short landscape phone (CD-150: 5.1); v13f-2: Master Keys Lexicon L16.06 (JM CD-147: 1.2b, all 520 drafts accepted: 104 reverse-word clues, 204 L-M lines, 212 new KeyRing words ACTIVE); KeyRing data K03 hand edit: DAMNED / DAMNING / DAMNS blocked (CD-147: 2.1); v13f-1: ONE consolidated build (JM 2026-11-27): color schemes up top + Enter = New Game in every game; Hidden Keys roomier grid (title bar auto-hide, zoom, pause in the clock, short Hint, 1-8 min); KeyCubes outlined bonus tags; KeyRing bigger Key grid on phones, red Missed words, Ring Button preview, ABORTION blocked; v13e-2: Master Keys Lexicon L16.05 (round 10 drafts: L-M + KeyRing tier 2 round 3, 215 ON-DECK rows D + CONDOM; JM CD-135: 2.1 Y); v13e-1: How To Play search in every window, across every game (JM CD-145: 1.2.1); Lexicon L16.04 small fix (T "Golf peg, by sound" removed, CD-145: 2.1); v13d-1: reverse-word clue (drawn rewind icon + the answer spelled backward, Challenge Levels 1-3, every game; JM CD-144: 3.1-3.2) + Master Keys Lexicon L16.04 (CD-144 fixes, Wordplay clean-up, 104 reverse drafts); v13c-7: Master Keys Lexicon L16.03 (JM's Copy Edits from L16.02, CD-143 fixes, economizers '&' / 'Shape of' / possessive); v13c-6: Master Keys Lexicon L16.02 (JM's 2nd L16 paste, CD-142 fixes, bag-tag economizer); v13c-5: Master Keys Lexicon L16.01 (JM's Copy Edits from L16: 56 edits); v13c-4: LockWord 8-letter ordinal edits (CD-141: 2.2; Lexicon stays L16); v13c-3: Master Keys Lexicon L16 (clue-length markers, CD-140; 47 ordinal edits); v13c-2: Master Keys Lexicon L15 (page change: Music Library filters, CD-137; same words and clues); v13c-1: Hidden Keys Words warning + half points in a Duel, Solo speed (wpm / lps) and timed bests; Game History game checkboxes, Sort and Filters (JM CD-136); v13b-2: Master Keys Lexicon L14.12 (JM's CD-135: all 760 drafts accepted, 582 tier-2 KeyRing words ACTIVE); v13b-1: Hidden Keys Auto word count / length by grid and Challenge Level, Clues / Words toggle in the Key list; Lobby A-Z / Z-A sort; Game History dropdown A-Z (JM CD-134); v13a-2: Lexicon L14.11 ICE typo fix (Assassinate; same edition); v13a-1: Hidden Keys Word count + Word length settings, too-short / too-long reminder; Game History game dropdown in every game (JM CD-132); v13-2: Master Keys Lexicon L14.11 (JM's CD-131 edits; J-K drafts + KeyRing tier 2 round 2 C ON-DECK); v13-1: Hidden Keys (G3), the clue word search (hiddenkeys.js, icons/hiddenkeys.svg; JM CD-130: 1.1.1); v12h-3: Master Keys Lexicon L14.10 (JM's CD-129 applied, KeyRing tier 1 done; I drafts + KeyRing tier 2 round 1 A-B ON-DECK); v12h-2: Master Keys Lexicon L14.09 (JM's CD-127 Copy Edits applied, KeyRing round 3 ACTIVE; H drafts + KeyRing round 4 Q-Z ON-DECK); v12h-1: KeyCubes 💡 mark on words a Hint helped (JM CD-126: 2.1.1); v12g-2: Master Keys Lexicon L14.08 (JM's CD-124 fixes: 6 clues); v12g-1: KeyCubes: each word's best path; the Bot takes it more often at higher levels; results and Hints use it (JM CD-125: 2.1); v12f-1: KeyCubes typing takes the highest-scoring path (JM CD-123 add. 1.2); v12e-2: Master Keys Lexicon L14.07 (JM's CD-108 Copy Edits applied, KeyRing round 2 ACTIVE; G drafts + KeyRing round 3 I-P ON-DECK); v12e-1: KeyCubes v12e (JM CD-121, CD-122): Solo best rate (pts/sec) and timed bests, bigger standard pause button, green round bests, 2 and 4 rounds, Button Color in the Setup preview; white level-pill number in every game; v12d-1: KeyCubes v12d (JM CD-119): rivals per Challenge Level, CrossKeys-style score cards, gentler Bot, Enter twice, quicker swipes, results scroll fix, more Cube Colors; Button Colors Ruby / Emerald / Onyx and one Paused panel in every game; v12b-1: one Paused panel in every game (big drawn pause icon), KeyCubes 'Challenge Level', LockWord ENTER X corner to corner, KeyRing Drop numerals + results note (JM CD-115, CD-117; built after v12c, so it includes v12c); v12c-1: KeyCubes v12c (JM CD-112, CD-116): smoother swipes, Bonus cubes, Next cube Hint, Left line, Rotate, game-total score card, word colors, candy-drop cubes; "You WIN!" in every game; v12a-1: new coin rules (balances reset to 100), New Game everywhere, drawn NEW / pause icons, Apprentice, LockWord ENTER states and coin buttons, CrossKeys level pill + NEW, KeyRing fixed Ring / None / colors button / results (JM CD-111, CD-113); v12-1: KeyCubes, the letter-cube word hunt (keycubes.js, keycubes-words.js, icons/keycubes.svg; JM CD-103, CD-109); v11f-1: KeyRing 3-letter Rings fixed, corner text fit, Key grid below the switch, speed coins capped; LockWord Enter / space keys (JM CD-107, CD-110); v11e-3: Master Keys Lexicon L14.06 (KeyRing everyday words round 2: 335 ON-DECK rows D-H with drafts); v11e-2: Master Keys Lexicon L14.05 (JM's CD-104 Copy Edits applied, 315 KeyRing words ACTIVE, letter-F drafts); v11e-1: one 3D gold coin + new coin pill everywhere, Button Colors in every game, glass / 3D relief on every button, KeyRing polish (JM CD-102, CD-105); v11d-2: Master Keys Lexicon L14.04 (KeyRing everyday words round 1: 315 ON-DECK rows A-C with drafts); v11d-1: KeyRing v11d (JM CD-98, CD-100): corner-piece coin buttons (3 looks), Hint skips clue-less words, colors switch in the Key grid, bigger Pause panel; v11c-2: Master Keys Lexicon L14.03 (data-only: drafts round 3, 138 letter-E rows); v11c-1: KeyRing v11c (JM CD-97): everyday words (keyrings.js K03), Key / Bonus Words Quantity, timer flash, speed coins, bigger header icons; v11b-2: install fetches every file fresh (a stale v11a copy was cached as v11b-1); v11b-1: KeyRing v11b (JM CD-90, CD-95), keyrings.js K02, red muted speaker, Coins heading with the balance; v11a-1: one-row win report in every game (CD-93); v11-1: KeyRing, the word builder (keyring.js, keyrings.js, icons/keyring.svg); v10b-1: Hint marks a cell only (no tile picked); v10a-1: Alfa Slab One titles (fonts/alfa-slab-one.woff2), collapsible game cards, New Game fits, striped Hint cell; v10-1: the Lobby (one card per game), CrossKeys Setup screen, Master Keys settings, How To Play split; v09a-3: v09a-3: Master Keys Lexicon L14.02 (data-only: drafts round 2); v09a-2: L14.01; v09a: Night crossing-clue text, quicker tile drops + slow-drop recorder, new icons, code files renamed lockword.js / lockwords.js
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
  'keycubes-words.js',
  'keycubes.js',
  'hiddenkeys.js',
  'keycode.js',
  'keymates-groups.js',
  'keymates.js',
  'keysteps.js',
  'crosslock.js',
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
