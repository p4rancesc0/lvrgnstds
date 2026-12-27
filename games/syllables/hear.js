/* Did the microphone understand a syllable? Speech recognition writes words, so CE comes back as "c'è" and NOT as "knot".
   What counts is the sound, not the spelling: both sides are turned into the way they are read, then compared. How to do that is in lang/<language>/syllables.js. */
const Hear = (() => {
  'use strict';

  const { sound } = Lang.get('syllables');

  // which guess has the sound of this syllable: 1 is the first guess, 0 is none. "sci sci" and "a ship" are fine too
  function place(syllable, guesses) {
    const want = sound(syllable);
    return 1 + guesses.findIndex(g => sound(g) === want || g.split(/[\s,.]+/).some(w => sound(w) === want));
  }

  return { sound, place };
})();
