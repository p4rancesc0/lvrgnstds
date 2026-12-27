/* English: how words are divided into syllables, which sounds are hard, and what the mistakes are called.
   Used to choose the words (games/reading/choose.js) and by the page for grown-ups.
   The recorded data are never changed, so a better rule here also improves the results of the past. */
Lang.add('en', { rules: (() => {
  'use strict';

  /* English spelling does not show the syllables: they stand in words.js, with hyphens. A word that is no longer there,
     or that came from a wrong answer, is counted by its groups of vowels: close, but not always right. */
  let table = null;
  function syllables(word) {
    const w = word.toUpperCase();
    table ||= new Map(Object.values(Lang.get('words') || {}).flatMap(levels => Object.values(levels)).flatMap(l => l.split(/\s+/)).map(x => [x.replaceAll('-', ''), x.split('-')]));
    if (table.has(w)) return table.get(w);
    const spoken = w.length > 3 ? w.replace(/([^AEIOUYL])E$/, '$1_') : w, cores = [...spoken.matchAll(/[AEIOUY]+/g)];       // the E of CAKE is not said
    return cores.map((c, k) => w.slice(k ? cut(cores[k - 1], c) : 0, k + 1 < cores.length ? cut(c, cores[k + 1]) : w.length));
  }
  function cut(a, b) { const from = a.index + a[0].length; return from + Math.floor((b.index - from) / 2); }

  /* Words that sound the same. When somebody says SEA, a microphone may write SEE: that is right too, nobody can hear the difference.
     Found with the CMU Pronouncing Dictionary, plus some that sound the same only in Britain. */
  const TWINS = `SUN SON|SEA SEE C|SKY SKYE|WEB WEBB|BAY BEY|LEAF LEIF|RAIN REIGN REIN|WAVE WAIVE|FOREST FORREST|FLOWER FLOUR|PIE PI|TEA T TEE|BREAD BRED|BEAN BEEN|PEAR PAIR PARE|PLUM PLUMB
    CAT KAT|ANT AUNT|BEE BE B|BEAR BARE|WOLF WOLFE|DEER DEAR|HORSE HOARSE|WHALE WAIL WALE|LION LYON|SEAL CEIL|TOE TOW|HAIR HARE|NOSE KNOWS|KNEE NEE|MUSCLE MUSSEL
    KEY QUAY|MAT MATT|PLATE PLAIT|PEN PENN|INK INC|GYM JIM|PAGE PAIGE|BELL BELLE|LESSON LESSEN|WALK WOK|CARRY CARRIE KERRY|FINISH FINNISH|WRITE RIGHT RITE|CLIMB CLIME|KNOCK NOCK
    ILL IL|SWEET SUITE|GEM JEM|BOW BEAU BO BOUGH|PRINCE PRINTS|KNIGHT NIGHT|SWORD SOARED|MAZE MAIZE|JET JETT|WAY WEIGH WHEY|PLANE PLAIN|ROAD RODE ROWED|STREET ST|WHEEL WEAL|PILOT PILATE`;
  const twins = new Map(TWINS.split(/[|\n]/).map(l => l.trim().split(' ')).map(([w, ...same]) => [w, same]));

  return {
    syllables,
    sameSound: word => twins.get(word) || [],

    // the sounds and letter groups that make a word hard to read or to say
    sounds: {
      sh:      { name: 'SH (SHIP)',                        rx: /SH/ },
      ch:      { name: 'CH, TCH (CHIN, CATCH)',            rx: /CH/ },
      th:      { name: 'TH (BATH)',                        rx: /TH/ },
      ck:      { name: 'CK (DUCK)',                        rx: /CK/ },
      qu:      { name: 'QU (QUEEN)',                       rx: /QU/ },
      silent:  { name: 'Silent letters (KNEE, NIGHT)',     rx: /^KN|^WR|^WH|^GH|MB$|[AO]LK$|ALM$|GH|STLE$|STEN$|SWORD|ISLAND|MUSCLE/ },
      magic:   { name: 'E at the end (CAKE)',              rx: /[AEIOU][BCDFGKLMNPRSTVZ]E$/ },
      ee:      { name: 'EE, EA (TREE, LEAF)',              rx: /EE|EA/ },
      oo:      { name: 'OO (MOON)',                        rx: /OO/ },
      pair:    { name: 'AI, AY, OA, OU, OW (RAIN, BOAT)',  rx: /AI|AY|OA|OU|OW/ },
      r:       { name: 'Vowels with R (STAR, BIRD)',       rx: /[AEIOU]R(?![AEIOU])/ },
      double:  { name: 'Double letters (RABBIT)',          rx: /([BCDFGLMNPRSTZ])\1/ },
      start:   { name: 'Two sounds at the start (FROG)',   rx: /^([BCFGPS]L|[BCDFGPT]R|S[CKMNPTW]|TW|THR|SHR)/ },
      end:     { name: 'Two sounds at the end (HAND)',     rx: /(N[DTKG]|M[P]|S[TKP]|L[DTPF]|FT|CT|PT)$/ },
      le:      { name: 'LE at the end (TABLE)',            rx: /[^AEIOU]LE$/ },
    },

    /* the kinds of mistakes, and what tells them apart: see lang/it/rules.js */
    mistakes: {
      names: {
        double: 'Double letters (RABBIT, RABIT)', group: 'Letters that belong together (SH, CH, TH, CK, EE)', swap: 'Letters that changed places', vowel: 'Another vowel',
        similar: 'Similar consonant (B/P, D/T, F/V, M/N)', consonant: 'Another consonant', missing: 'A missing letter', extra: 'A letter too many', other: 'A completely different word', none: 'No answer',
      },
      vowel: /[AEIOU]/, groups: /SH|CH|TH|WH|PH|CK|QU|KN|WR|GH|EE|EA|OO|AI|AY|OA|OU|OW/g, mute: null, alike: 'CKQ',
      similar: ['BP', 'DT', 'FV', 'MN', 'CG', 'SZ', 'BD', 'PQ', 'LR', 'GJ'],
    },
  };
})() });
