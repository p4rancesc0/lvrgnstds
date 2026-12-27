/* The letters and syllables of the game, shared by the four worlds. This is the only place to add or remove some.
   They are the ones that a school book for the third year puts next to each other because they look or sound alike.

   Each line: level, category, beginnings, vowels at the end, keys. The mini keyboard shows the keys and the last vowel, in alphabetical order.
   Syllables that can be mistaken for each other MUST have the same keys: CI, CHI, GI and GHI all get C G H I L N.
   If the N came only with CHI, the keyboard would give the answer away.
   Left out: CE and CIE, GE and GIE, SCE and SCIE, CU and QU. They sound the same, only a whole word tells them apart. */
'use strict';

const CATEGORIES = { vowels: 'VOCALI', similar: 'LETTERE SIMILI', 'c-g': 'C · G', 'sc-gl-gn': 'SC · GL · GN', two: 'DUE CONSONANTI', three: 'TRE CONSONANTI' };

const BANK = [
  [1, 'vowels',   '-',                'A E I O U', 'AEIOU'],
  // letters that look or sound alike. The sixth key is a second vowel (see OTHER)
  [1, 'similar',  'B P D T',          'A E I O U', 'BPDT+'],
  [1, 'similar',  'F V S Z',          'A E I O U', 'FVSZ+'],
  [1, 'similar',  'M N',              'A E O U',   'GHIMN'],         // the same as GN, below
  [1, 'similar',  'M',                'I',         'GHLMN'],
  // hard and soft C and G
  [1, 'c-g',      'C G',              'A O U',     'CGHIN'],
  [2, 'c-g',      'CI GI',            'A O U',     'CGHIN'],
  [2, 'c-g',      'C CH G GH',        'E',         'CGHIN'],
  [2, 'c-g',      'C CH G GH',        'I',         'CGHLN'],
  // SC, GLI and GN
  [2, 'sc-gl-gn', 'SC SCI',           'A O U',     'SCGHI'],
  [2, 'sc-gl-gn', 'SC SCH',           'E',         'SCGHI'],
  [2, 'sc-gl-gn', 'SC SCH',           'I',         'SCGHN'],
  [2, 'sc-gl-gn', 'GL L GN N',        'I',         'GHLMN'],
  [2, 'sc-gl-gn', 'GN',               'A E O U',   'GHIMN'],
  // two consonants
  [3, 'two',      'BR PR DR TR',      'A E I O U', 'BPDTR'],
  [3, 'two',      'CR GR',            'A E I O U', 'CGHLR'],
  [3, 'two',      'SB SP SD ST',      'A E I O U', 'BPDTS'],
  [3, 'two',      'SG',               'A O U',     'SCGHI'],
  // three consonants
  [3, 'three',    'SBR SPR',          'A E I O U', 'BPDRS'],
  [3, 'three',    'SDR STR',          'A E I O U', 'BDTRS'],
  [3, 'three',    'SFR',              'A E I O U', 'FVPRS'],
  [3, 'three',    'SCR SGR',          'A E I O U', 'CGHRS'],
].flatMap(([diff, cat, starts, vowels, keys]) => starts.split(' ').flatMap(s => vowels.split(' ').map(v => {
  const OTHER = { A: 'E', E: 'A', I: 'E', O: 'U', U: 'O' };
  return { w: s.replace('-', '') + v, cat, diff, keys: [...new Set(keys.replace('+', OTHER[v]) + v)].sort().join('') };
})));

// The category is on the screen while the player answers: it names letters, never a whole syllable of the list
const categoryLabel = ({ cat }) => CATEGORIES[cat];

// What this game does differently from the reading game (see GAME in games/reading/words.js)
const GAME = (() => {
  const keys = new Map(BANK.map(x => [x.w, x.keys])), letters = s => stripAccents(s).toUpperCase().replace(/[^A-Z\s]/g, '').trim();
  return {
    exercise: 'syllables/flash',
    noun: word => word.length === 1 ? 'LETTERA' : 'SILLABA',
    many: 'sillabe',
    prompt: "Tocca il microfono e di' cosa hai visto",
    keys: word => [keys.get(word) || 'AEIOU'],
    // the sound counts, not the spelling: "c'è" is CE (see hear.js)
    heard(word, guesses) {
      if (Hear.place(word, guesses)) return { hit: true, text: word };
      const first = guesses.map(letters).find(Boolean);
      return first ? { hit: false, text: first.split(/\s+/).reduce((a, b) => b.length > a.length ? b : a) } : null;
    },
  };
})();

// One button per category in the settings
Object.entries(CATEGORIES).forEach(([cat, name]) => {
  const pill = document.createElement('div');
  pill.className = 'cat-pill';
  pill.dataset.cat = cat;
  pill.textContent = name;
  document.getElementById('cat-row').appendChild(pill);
});
