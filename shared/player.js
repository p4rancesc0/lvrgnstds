/* Player name and favourite cheer, shared by the landing page and every game.
   Both are stored only in this browser (localStorage) and are never sent anywhere.
   Always write it to the page with textContent, never with innerHTML. */
(() => {
  'use strict';

  // Prefixed: on GitHub Pages all sites of one account share localStorage
  const KEY = 'lvrgnstds.player', CHEER_KEY = Lang.id === 'it' ? 'lvrgnstds.cheer' : `lvrgnstds.cheer.${Lang.id}`;       // every language has its own cheers
  const MAX = 12;

  const CHEERS = Lang.get('cheers'), NEUTRAL = Object.keys(CHEERS)[0];       // see lang/<language>/shared.js

  // Keep letters, digits, spaces, apostrophes and hyphens; capitalise each word.
  function clean(raw) {
    const s = String(raw || '').normalize('NFC').replace(/[^\p{L}\p{N}' -]/gu, '').replace(/\s+/g, ' ').trim();
    return Array.from(s).slice(0, MAX).join('').trim()
      .replace(/(^|[ '-])(\p{L})/gu, (_, before, letter) => before + letter.toLocaleUpperCase(Lang.locale));
  }

  let memory = '';                  // used when the browser blocks localStorage
  function get() {
    try { return clean(localStorage.getItem(KEY)) || memory; } catch { return memory; }
  }
  function set(raw) {
    memory = clean(raw);
    try { memory ? localStorage.setItem(KEY, memory) : localStorage.removeItem(KEY); } catch { /* memory only */ }
    return memory;
  }

  let cheerMemory = '';
  function cheerId() {
    let id = cheerMemory;
    try { id = localStorage.getItem(CHEER_KEY) || id; } catch { /* memory only */ }
    return Object.hasOwn(CHEERS, id) ? id : NEUTRAL;
  }
  function setCheer(id) {
    cheerMemory = id;
    try { localStorage.setItem(CHEER_KEY, id); } catch { /* memory only */ }
  }
  const cheer = () => CHEERS[cheerId()];

  const name = () => get() || Lang.t('player.nobody');
  const upper = () => name().toLocaleUpperCase(Lang.locale);
  // Scale factor for big pixel titles, so that long names stay on one line.
  const fit = () => Math.min(1, 7 / Array.from(name()).length);

  window.Player = { MAX, CHEERS, get, set, name, upper, fit, cheer, cheerId, setCheer };
})();
