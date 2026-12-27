/* The word bank of the reading game, shared by the four themes. The words themselves are in lang/<language>/words.js.
   Some languages write them with hyphens between the syllables (RAB-BIT): the player never sees those. */
'use strict';

const WORDS = Lang.get('words'), { sameSound = () => [] } = Lang.get('rules');

const BANK = Object.entries(WORDS).flatMap(([cat, levels]) =>
  Object.entries(levels).flatMap(([diff, list]) => list.split(/\s+/).map(w => ({ w: w.replaceAll('-', ''), cat, diff: Number(diff) }))));

// The category is on the screen while the player answers: it must not give the word away (CASA in the category CASA)
function categoryLabel({ w, cat }){
  const start = s => stripAccents(s).toUpperCase().slice(0, 4);
  return start(w) === start(cat) ? '???' : cat.toUpperCase();
}

/* What the shared code must know about this game. The letters and syllables have their own in games/syllables/list.js.
     exercise   its name in the archive of results     noun    what the player reads, for the texts on the screen
     keys       rows of the drawn keyboard             heard   what the microphone understood, or null for nothing */
const GAME = {
  exercise: 'reading/flash',
  noun: () => Lang.t('game.word'),
  keys: () => ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'],
  heard(word, guesses){
    const words = text => stripAccents(text.toUpperCase()).replace(/[^A-Z\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
    const target = stripAccents(word.toUpperCase()), fits = [target, ...sameSound(target)], lists = guesses.map(words).filter(ws => ws.length);
    if(!lists.length) return null;
    // the recognizer offers several guesses: if any of them is the target word, that's what the player said
    const hit = lists.some(ws => ws.some(w => fits.includes(w)) || fits.includes(ws.join('')));
    return { hit, text: hit ? target : lists[0].reduce((a, b) => b.length > a.length ? b : a) };
  },
};

// One button per category in the settings
Object.keys(WORDS).forEach(cat => {
  const pill = document.createElement('div');
  pill.className = 'cat-pill';
  pill.dataset.cat = cat;
  pill.textContent = cat.toUpperCase();
  document.getElementById('cat-row').appendChild(pill);
});
