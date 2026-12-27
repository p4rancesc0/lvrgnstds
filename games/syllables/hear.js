/* Did the microphone understand a syllable? Speech recognition writes words, so CE comes back as "c'è" and GIA as "già".
   What counts is the sound, not the spelling: both sides are turned into the way they are read in Italian, then compared. */
const Hear = (() => {
  'use strict';

  /* Small letters are read as they are. Capital ones are the sounds that need two or three letters:
     C as in CENA, J as in GELO, S as in SCENA, L as in FOGLIA, N as in GNOMO. K and G are the hard ones, as in CHI and GHI. */
  function sound(text) {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '')
      .replace(/j|y/g, 'i').replace(/w/g, 'v').replace(/x/g, 'ks')
      .replace(/([b-df-hj-np-tv-z])\1+/g, '$1')                    // a double letter alone changes nothing here
      .replace(/sci(?=[aeou])|sc(?=[ei])/g, 'S')
      .replace(/ci(?=[aeou])|c(?=[ei])/g, 'C').replace(/gi(?=[aeou])|g(?=[ei])/g, 'J')
      .replace(/gli(?=[aeou])|gl(?=i)/g, 'L').replace(/gn/g, 'N')
      .replace(/gh?/g, 'G').replace(/ch|c|q|k/g, 'K')
      .replace(/h/g, '');                                           // "ho" and "ha" sound like O and A
  }

  // which guess has the sound of this syllable: 1 is the first guess, 0 is none. "sci sci" and "c'è" are fine too
  function place(syllable, guesses) {
    const want = sound(syllable);
    return 1 + guesses.findIndex(g => sound(g) === want || g.split(/[\s,.]+/).some(w => sound(w) === want));
  }

  return { sound, place };
})();
