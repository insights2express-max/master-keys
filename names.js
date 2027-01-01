/* Master Keys — the game names, kept in ONE place (v09, JM CD-46: 3.1–3.3b; CD-58; CD-59: 3.1).
   Change a name here and every screen, window title, How To Play text and button follows (the Lexicon page reads
   this file too when tools/build-lexicon-table.ps1 rebuilds it). The installed-app name in manifest.webmanifest is the
   one exception: it holds the suite name as plain text.
   fka (formerly known as): Master Keys = the app formerly called Clue Duel; CrossKeys = Clue Duel; LockWord = Word Vault.
   v11: KeyRing, the word builder (JM CD-87: 1.1). */
window.MK_NAMES = {
  suite: 'Master Keys', // the whole app (the menu title, the browser tab, the installed icon)
  cross: 'CrossKeys',   // the crossword tile game against the Bot (was Clue Duel)
  lock: 'LockWord',     // the word-guessing game (was Word Vault)
  ring: 'KeyRing',      // v11: the word builder (spell words from a ring of letters)
  cubes: 'KeyCubes',    // v12: the letter-cube word hunt (JM CD-103, CD-109)
  hidden: 'Hidden Keys', // v13: the clue word search (JM CD-130: 1.1.1)
  code: 'KeyCode',      // v14: the clue cryptogram (JM CD-167: 1.1a, CD-172)
  mates: 'KeyMates',    // v15: the meaning game, Pairs and Meaning (Game Plan G4; JM CD-179)
  steps: 'KeySteps',    // v16: the word ladder, Clue Ladder and Open Ladder (Game Plan C01; JM CD-184)
  rekey: 'ReKey',       // v18: KeyRing's fast mode, Ten Rounds and Survival (JM CD-191: 5.1–5.5)
  xl: 'CrossLock',      // v17: clued rows that open a lock with a secret word (Game Plan J2; JM CD-187)
  clues: 'PassKeys',     // v19: one hidden word, ten one-word clues (Game Plan G6; JM CD-195). Named Key Clues until v19a
  plus: 'KeyPlus',      // v22: PassKeys' second game, five words that point to one puzzle (Game Plan G8; JM CD-212)
  alpha: 'AlphaKeys',   // v20: ten words in alphabetical order against one clock (Game Plan G7; JM CD-202)
  topi: 'TopiKeys',     // v23: one letter, five categories (Game Plan C09; JM CD-217: 5.1). Its working name was ScatterKeys
  stax: 'KeyStax',      // v25: build words and stack them, 2 to 6 Players on one device (Game Plan J1; JM CD-220: 3.1.1). Its working name was KeyStack
  bluff: 'BluffKeys'    // v27: a rare word, made-up meanings and one real one, 1 to 6 Players on one device (JM CD-223: AP1, CD-224: AP1)
};
// Fills every element marked data-mk="suite" / "cross" / "lock" / "ring" / "cubes" / "hidden" / "code" / "mates" / "steps" / "xl" / "clues" / "plus" / "alpha" / "topi" / "stax" / "bluff" with its name (the static HTML holds the same text),
// plus aria-label / title text marked data-mk-aria="…{cross}…". This file loads first, at the end of <body>, so the
// page is already there; app.js and lockword.js then add the player's own LockWord name, if one was set.
(function () {
  const N = window.MK_NAMES, put = s => s.replace(/\{(suite|cross|lock|ring|cubes|hidden|code|mates|steps|xl|rekey|clues|plus|alpha|topi|stax|bluff)\}/g, (m, k) => N[k]);
  document.querySelectorAll('[data-mk]').forEach(el => { const n = N[el.dataset.mk]; if (n) el.textContent = n; });
  document.querySelectorAll('[data-mk-aria]').forEach(el => { const s = put(el.dataset.mkAria); el.setAttribute('aria-label', s); });
  document.title = document.title.replace(/^[^·]*·/, N.suite + ' ·');
  const at = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (at) at.content = N.suite;
})();
