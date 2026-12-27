/* The sounds and letter groups that make a word hard to read or to say. Which ones they are is in lang/<language>/rules.js.
   Used by the reading game to choose words (games/reading/choose.js) and by the page for grown-ups. */
(() => {
  'use strict';

  const GROUPS = Lang.get('rules').sounds;
  const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const cache = new Map();
  // the groups in a word: 'SQUALO' -> ['qu', 's']
  function of(word) {
    if (!cache.has(word)) { const w = plain(word); cache.set(word, Object.keys(GROUPS).filter(k => GROUPS[k].rx.test(w))); }
    return cache.get(word);
  }
  window.Sounds = { of, name: k => GROUPS[k].name, all: Object.keys(GROUPS) };
})();
