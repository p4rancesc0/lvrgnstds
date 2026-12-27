/* The language of the site. Every language has its own folder with its texts, words and rules: lang/it/ is Italian, lang/en/ English.
   A page loads this file first, then the files it needs of every language it can show. Each of them adds something to its language with Lang.add().
   One choice, on the landing page, is good for everything: texts, words, microphone and results. A game never changes its language.

     Lang.id                       'it' or 'en', see pick()
     Lang.set('en')                keeps another choice on this device, and loads the page again
     Lang.all()                    the languages of this page and their names: [['it', 'Italiano'], ['en', 'English']]
     Lang.locale                   'it-IT': dates, numbers and capital letters
     Lang.speech                   'it-IT': what the microphone listens for
     Lang.t('game.pool', { n: 3 }) one text. {n} becomes the value, {n|word|words} the first word when n is 1, else the second
     Lang.has('game.pool')         is there such a text?
     Lang.get('words')             everything that is not a text: words, syllables, rules
     Lang.apply()                  writes the texts of the page. In the HTML, data-t="key" is the text of an element and data-t-label="key" its aria-label.
                                   data-lang="it" is a part for this language only: it disappears in the others

   Texts written by apply() can contain simple tags such as <b>. They never contain the player's name or an answer: those go to the page with textContent. */
const Lang = (() => {
  'use strict';

  const FIRST = 'it', KEY = 'lvrgnstds.language', all = {};
  let id = null;
  const mine = kind => (all[id ||= pick()] || {})[kind];

  /* The first that this page has:
       1. what was chosen on the landing page
       2. Italian for who already played: at first the site was only Italian
       3. the languages of the browser
       4. Italian
     The result is kept, so that it does not change by itself later. */
  function pick() {
    const have = l => Object.hasOwn(all, l);
    if (Object.keys(all).length < 2) return Object.keys(all)[0] || FIRST;            // a page with one language, such as the letters and syllables
    let saved = null, played = false;
    try { saved = localStorage.getItem(KEY); played = Object.keys(localStorage).some(k => k.startsWith('lvrgnstds.')); } catch { /* not kept */ }
    if (have(saved)) return saved;
    const l = !played && (navigator.languages || []).map(x => x.slice(0, 2).toLowerCase()).find(have) || FIRST;
    keep(l); return l;
  }
  const keep = l => { try { localStorage.setItem(KEY, l); } catch { /* until the page closes */ } };
  function set(l) { keep(l); location.reload(); }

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
    document.documentElement.lang = Lang.id;
    for (const e of document.querySelectorAll('[data-lang]')) if (e.dataset.lang !== Lang.id) e.remove();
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

  return { get id() { return id ||= pick(); }, get locale() { return mine('locale'); }, get speech() { return mine('speech') || mine('locale'); },
    all: () => Object.entries(all).map(([l, { name }]) => [l, name]), set, add, has, t, get: mine, apply };
})();
