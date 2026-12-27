/* The celebration for a word that was wrong the last time and is right now (Choose.lost in choose.js).
   The letters light up one after the other, each with a higher note, then a short fanfare and a rain of stars.
   Nothing moves except the stars, which are drawn on the one canvas of effects.js. */
'use strict';

const Win = (() => {
  const START = 350, STEP = 120, STARS_MS = 2300, NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];
  // the SNES theme has bells, the others one tone
  const note = (f, d, v = .15) => typeof bell === 'function' ? bell(f, d, v) : beep(f, d, undefined, v);

  // returns how long it lasts, in ms
  function show(word){
    showFB(true, word);                            // the usual screen of a right answer, then the differences
    el('fb-icon').textContent = '🏆';
    const area = el('fb-word-area'), big = document.createElement('div'), label = document.createElement('div');
    big.className = 'fb-word-big win-word'; big.style.fontSize = `min(clamp(60px, 12vw, 104px), ${Math.floor(118 / word.length)}vw)`;
    const letters = [...word].map(l => { const s = document.createElement('span'); s.textContent = l; big.append(s); return s; });
    label.className = 'fb-text win-label'; label.textContent = Lang.t('game.won', { noun: GAME.noun(word) }); label.style.color = el('fb-text').style.color;
    area.replaceChildren(big, label);

    letters.forEach((s, i) => setTimeout(() => { s.className = 'lit'; note(NOTES[Math.min(i, NOTES.length - 1)], .16); }, START + i * STEP));
    const end = START + letters.length * STEP + 130;
    for(const i of [0, 1, 2]) setTimeout(() => note(783.99, .09), end + i * 110);
    setTimeout(() => {
      label.classList.add('lit'); fx.party(0, 70);
      note(1046.5, .7); note(783.99, .7, .07); note(659.25, .7, .07);
    }, end + 330);
    return end + 330 + STARS_MS;
  }
  return { show };
})();
