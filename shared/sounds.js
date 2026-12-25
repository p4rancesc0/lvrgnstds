/* The sounds and letter groups that make an Italian word hard to read or to say.
   Used by the reading game to choose words (games/reading/choose.js) and by the page for grown-ups. */
(() => {
  'use strict';

  const GROUPS = {
    gn:      { name: 'GN (RAGNO)',                 rx: /GN/ },
    gli:     { name: 'GLI (FOGLIO)',               rx: /GLI/ },
    sci:     { name: 'SCI, SCE (PESCE)',           rx: /SC[IE]/ },
    ch:      { name: 'CH, GH (CHIAVE)',            rx: /[CG]H/ },
    qu:      { name: 'QU (SQUALO)',                rx: /QU/ },
    ci:      { name: 'CI, CE, GI, GE (LUCE)',      rx: /(^|[^S])[CG][IE]/ },
    double:  { name: 'Doppie (GATTO)',             rx: /([BCDFGLMNPRSTVZ])\1|CQ/ },
    r:       { name: 'Gruppi con R (TRENO)',       rx: /[BCDFGPTV]R/ },
    s:       { name: 'Gruppi con S (STELLA)',      rx: /S(?!C[IE])[BCDFGLMNPQRTV]/ },
    cluster: { name: 'Consonanti vicine (MONTE)',  rx: /[LMNR][BCDFGPQSTVZ]/ },
  };
  const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const cache = new Map();
  // the groups in a word: 'SQUALO' -> ['qu', 's']
  function of(word) {
    if (!cache.has(word)) { const w = plain(word); cache.set(word, Object.keys(GROUPS).filter(k => GROUPS[k].rx.test(w))); }
    return cache.get(word);
  }
  window.Sounds = { of, name: k => GROUPS[k].name, all: Object.keys(GROUPS) };
})();
