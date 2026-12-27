/* The language of the site. Every language has its own folder with its texts, words and rules: lang/it/ is Italian.
   A page loads this file first, then the language files it needs. Each of them adds something to its language with Lang.add().

     Lang.id                       'it'
     Lang.locale                   'it-IT': dates, numbers, capital letters, and what the microphone listens for
     Lang.t('game.pool', { n: 3 }) one text. {n} becomes the value, {n|word|words} the first word when n is 1, else the second
     Lang.has('game.pool')         is there such a text?
     Lang.get('words')             everything that is not a text: words, syllables, rules
     Lang.apply()                  writes the texts of the page. In the HTML, data-t="key" is the text of an element and data-t-label="key" its aria-label

   Texts written by apply() can contain simple tags such as <b>. They never contain the player's name or an answer: those go to the page with textContent. */
const Lang = (() => {
  'use strict';

  const id = 'it', all = {};
  const mine = kind => (all[id] || {})[kind];

  function add(lang, parts) {
    const l = all[lang] ||= { texts: {} };
    for (const [kind, data] of Object.entries(parts)) l[kind] = kind === 'texts' ? { ...l.texts, ...data } : data;
  }

  const has = key => Object.hasOwn(mine('texts') || {}, key);
  function t(key, values = {}) {
    if (!has(key)) return key;                                       // tests/lang_review.js finds the missing ones
    return mine('texts')[key].replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, name, one, many) => {
      const v = values[name];
      return one !== undefined ? v === 1 ? one : many : typeof v === 'number' ? v.toLocaleString(Lang.locale) : String(v);
    });
  }

  function apply() {
    document.documentElement.lang = id;
    for (const e of document.querySelectorAll('[data-t]')) e.innerHTML = t(e.dataset.t);
    for (const e of document.querySelectorAll('[data-t-label]')) e.setAttribute('aria-label', t(e.dataset.tLabel));
    show();
  }

  // The page stays empty until its texts are there, or it would appear without them for a moment. Its background is not hidden.
  const wait = document.createElement('style');
  wait.textContent = 'body > * { visibility:hidden !important }';
  document.head.append(wait);
  const show = () => wait.remove();
  addEventListener('DOMContentLoaded', show);                        // whatever happens

  return { id, get locale() { return mine('locale'); }, add, has, t, get: mine, apply };
})();
