/* Player name, shared by the landing page and every game.
   It is stored only in this browser (localStorage) and never sent anywhere.
   Always write it to the page with textContent, never with innerHTML. */
(() => {
  'use strict';

  const KEY = 'lvrgnstds.player';   // prefixed: on GitHub Pages all sites of one account share localStorage
  const MAX = 12;
  const FALLBACK = 'Campione';      // shown when a game is opened directly, without a name

  // Keep letters, digits, spaces, apostrophes and hyphens; capitalise each word.
  function clean(raw) {
    const s = String(raw || '').normalize('NFC').replace(/[^\p{L}\p{N}' -]/gu, '').replace(/\s+/g, ' ').trim();
    return Array.from(s).slice(0, MAX).join('').trim()
      .replace(/(^|[ '-])(\p{L})/gu, (_, before, letter) => before + letter.toLocaleUpperCase('it'));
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

  const name = () => get() || FALLBACK;
  const upper = () => name().toLocaleUpperCase('it');
  // Scale factor for big pixel titles, so that long names stay on one line.
  const fit = () => Math.min(1, 7 / Array.from(name()).length);

  window.Player = { MAX, get, set, name, upper, fit };
})();
