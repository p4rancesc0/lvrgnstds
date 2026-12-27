/* The game with letters and syllables, shared by the four worlds. The syllables themselves are in lang/<language>/syllables.js. */
'use strict';

const CATEGORIES = Lang.get('syllables').categories;

// a line has whole syllables and their keys, or beginnings and vowels that all go together
const BANK = Lang.get('syllables').list.flatMap(([diff, cat, starts, vowels, keys]) => !keys ? starts.split(' ').map(w => ({ w, cat, diff, keys: vowels })) : starts.split(' ').flatMap(s => vowels.split(' ').map(v => {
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
    noun: word => Lang.t(word.length === 1 ? 'game.letter' : 'game.word'),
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
