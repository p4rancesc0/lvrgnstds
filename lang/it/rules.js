/* Italian: how words are divided into syllables, which sounds are hard, and what the mistakes are called.
   Used to choose the words (games/reading/choose.js) and by the page for grown-ups.
   The recorded data are never changed, so a better rule here also improves the results of the past. */
Lang.add('it', { rules: (() => {
  'use strict';

  const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

  /* ════ SYLLABLES ════ */
  // The spelling does not show the stress. In these words an I or a U next to another vowel is a syllable of its own.
  const APART = { PAURA: 'PA-U-RA', ZIO: 'ZI-O', ZIA: 'ZI-A', VIA: 'VI-A', MIO: 'MI-O', MIA: 'MI-A', TUO: 'TU-O', TUA: 'TU-A', SUO: 'SU-O', SUA: 'SU-A',
    DUE: 'DU-E', BUE: 'BU-E', DIO: 'DI-O', PIO: 'PI-O', RIO: 'RI-O', TRIO: 'TRI-O', SCIARE: 'SCI-A-RE', BUGIA: 'BU-GI-A', MAGIA: 'MA-GI-A', FARMACIA: 'FAR-MA-CI-A',
    POESIA: 'PO-E-SI-A', ALLEGRIA: 'AL-LE-GRI-A', FANTASIA: 'FAN-TA-SI-A', ENERGIA: 'E-NER-GI-A', BATTERIA: 'BAT-TE-RI-A', PIZZERIA: 'PIZ-ZE-RI-A', LIBRERIA: 'LI-BRE-RI-A' };
  const VOWEL = /[AEIOUÀÈÉÌÒÓÙ]/, WEAK = /[IU]/;
  // letters that stay together at the beginning of a syllable
  const together = c => c.length === 1 || /^S(?!S).+$/.test(c) && (c.length === 2 || together(c.slice(1))) || /^([BCDFGPTV][LR]|[CG]H[LR]?|GN|QU?)$/.test(c);

  function syllables(word) {
    const w = word.toUpperCase();
    if (APART[plain(w)]) return APART[plain(w)].split('-');
    // 1. the vowels: each strong one (or an accented one) carries a syllable, a weak one leans on its neighbour
    const cores = [];                                                     // [start, end] of every group of vowels said together
    for (let i = 0; i < w.length; i++) {
      if (!VOWEL.test(w[i])) continue;
      let end = i;
      const vowel = k => k < w.length && VOWEL.test(w[k]), weak = k => vowel(k) && WEAK.test(w[k]);
      while (weak(end) && vowel(end + 1)) end++;                          // FIO, GUA, PIU
      if (weak(end + 1) && !vowel(end + 2)) end++;                        // MAI, BUOI. In MA-IA-LE the I goes on
      cores.push([i, end]); i = end;
    }
    // 2. the consonants between two groups: GAT-TO, PON-TE, but CE-SPU-GLIO
    const cuts = [0];
    for (let k = 1; k < cores.length; k++) {
      const from = cores[k - 1][1] + 1, to = cores[k][0];
      let cut = from;
      while (cut < to && !together(w.slice(cut, to)) && !(w.slice(cut, to) === 'GL' && w[to] === 'I')) cut++;
      cuts.push(cut);
    }
    return cuts.map((c, k) => w.slice(c, cuts[k + 1])).filter(Boolean);
  }

  return {
    syllables,

    // the sounds and letter groups that make a word hard to read or to say
    sounds: {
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
    },

    /* the kinds of mistakes, and what tells them apart:
         vowel     the vowels
         groups    letters that make one sound together. A letter of them that is missing, too much or changed is a mistake of the group
         mute      a letter that has no sound of its own, only in the groups
         alike     letters that stand for the same sound: SQUALO, SCUALO
         similar   consonants that sound or look alike */
    mistakes: {
      names: {
        double: 'Doppie (GATTO, GATO)', group: 'Gruppi CH, GH, GN, GL, SC, QU', swap: 'Lettere scambiate di posto', vowel: 'Vocale cambiata',
        similar: 'Consonante simile (B/P, D/T, F/V, M/N)', consonant: 'Altra consonante', missing: 'Lettera mancante', extra: 'Lettera in più', other: 'Tutta un’altra parola', none: 'Nessuna risposta',
      },
      vowel: VOWEL, groups: /CH|GH|GN|GL|SC|QU|CQ/g, mute: 'H', alike: 'CQK',
      similar: ['BP', 'DT', 'FV', 'MN', 'CG', 'SZ', 'BD', 'PQ', 'LR'],
    },
  };
})() });
