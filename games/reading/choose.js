/* Chooses the words of a game. At first at random; later from what this player did before (shared/results.js).

   What the player did with a word decides its kind:
     sure    the last two answers were right (or the only one)
     again   the last two were wrong (or the only one)
     shaky   one right and one wrong
     new     never seen
   A word is "difficult" when it is again or shaky.

   How the last 20 answers went (the form) decides how many difficult words a game gets: more when it goes well, few when it does not.
   Some words are always drawn at random from the whole pool. They keep the measure honest: only they say how the reading goes,
   because the others are chosen to be difficult or easy. Every answer remembers why its word was there (see record.js).

   A game begins and ends with an easy word, and difficult words are not next to each other. After two mistakes in a row, or a mistake
   with a difficult word, an easy one comes next. The player sees nothing of all this. */
'use strict';

const Choose = (() => {
  const START = 30;               // answers before the choice begins
  const LOOK = 20;                // answers that make the form
  // form below this: [difficult, at random] out of 10 words. The rest are sure ones
  const MIX = [[.55, [1, 3]], [.7, [2, 4]], [.85, [3, 4]], [Infinity, [4, 4]]];
  const SET = 6;                  // difficult words in practice at the same time: a few until they are learned, then the next
  const REST = 10;                // a word does not come back before this many other answers
  const PAUSE = 60;               // the same for a word that was wrong four times in a row
  const NEAR = 1.5;               // see counts()

  const isDifficult = kind => kind === 'again' || kind === 'shaky';
  const shuffled = l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* A mistake with a word shown much faster than now says nothing about now, and neither does a right answer with much more time.
     The other way round it counts: right although it was faster, wrong although it was slower. */
  const counts = (a, time) => a.ok ? a.shown <= time * NEAR : a.shown >= time / NEAR;

  // answers: { word, ok, shown, by }, the oldest first. Returns word -> { kind, n, ago, last }
  function memory(answers, time) {
    const m = new Map();
    answers.forEach((a, i) => {
      if (!counts(a, time)) return;
      const w = m.get(a.word) || { all: [] };
      w.all.unshift(a); w.at = i; m.set(a.word, w);
    });
    for (const w of m.values()) {
      // the recognizer can fail for ever with a word that the player reads well: the keyboard decides
      const typed = w.all.find(a => a.by !== 'mic');
      const last = (typed && typed.ok ? w.all.filter(a => a.ok || a.by !== 'mic') : w.all).map(a => a.ok), [a, b] = last;
      w.last = last.slice(0, 4); w.n = last.length; w.ago = answers.length - w.at;
      w.kind = b === undefined ? (a ? 'sure' : 'again') : a && b ? 'sure' : a || b ? 'shaky' : 'again';
      delete w.all;
    }
    return m;
  }
  function form(answers) { const l = answers.slice(-LOOK); return l.filter(a => a.ok).length / l.length; }

  /* Easy words first and last, difficult ones spread between the others.
     items: { word, why, kind } */
  function arrange(items) {
    const rank = { sure: 0, new: 1 }, easy = shuffled(items.filter(x => !isDifficult(x.kind))).sort((a, b) => rank[a.kind] - rank[b.kind]), hard = shuffled(items.filter(x => isDifficult(x.kind)));
    if (easy.length < 2) return [...easy, ...hard];
    const first = easy.shift(), last = easy.shift(), gaps = Array.from({ length: easy.length + 1 }, () => []);
    for (let order = []; hard.length;) { if (!order.length) order = shuffled(gaps); order.pop().push(hard.pop()); }     // a second one in a gap only when every gap has one
    const between = shuffled(easy);
    return [first, ...gaps.flatMap((g, i) => i ? [between[i - 1], ...g] : g), last];
  }

  // pool: entries of the word bank. Returns the items of one game, and more sure words for bad moments
  function plan(pool, answers, count, time) {
    const by = why => w => ({ word: w, why, kind: 'new' });
    count = Math.min(count, pool.length);
    if (answers.length < START) return { items: shuffled(pool).slice(0, count).map(by('random')), spare: [] };

    const m = memory(answers, time), kind = w => m.has(w.w) ? m.get(w.w).kind : 'new', item = why => w => ({ word: w, why, kind: kind(w) });
    const recent = new Set(answers.slice(-REST).map(a => a.word)), rested = pool.filter(w => !recent.has(w.w)), free = rested.length >= count ? rested : pool;
    const [hard, random] = MIX.find(([f]) => form(answers) < f)[1].map(n => Math.round(n * count / 10));
    const used = new Set(), take = (list, n, why) => { const l = list.filter(w => !used.has(w)).slice(0, n); l.forEach(w => used.add(w)); return l.map(item(why)); };

    const items = take(shuffled(free), random, 'random');            // drawn before all the others, or it would not be random
    const room = Math.max(0, hard - items.filter(x => isDifficult(x.kind)).length);       // a random word can be a difficult one too
    const tired = w => { const x = m.get(w.w); return x.last.length === 4 && !x.last.includes(true) && x.ago < PAUSE; };
    const practice = shuffled(pool.filter(w => isDifficult(kind(w)) && !tired(w))).sort((a, b) => Math.min(m.get(b.w).n, 5) - Math.min(m.get(a.w).n, 5)).slice(0, SET);
    for (const w of shuffled(practice).filter(w => free.includes(w) && !used.has(w)).slice(0, room)) items.push(...take([w], 1, kind(w)));
    const known = shuffled(free.filter(w => kind(w) === 'sure')).sort((a, b) => Math.floor(m.get(b.w).ago / 50) - Math.floor(m.get(a.w).ago / 50));       // those not seen for a long time first
    items.push(...take(known, count - items.length, 'sure'));
    items.push(...take(shuffled(free.filter(w => kind(w) === 'new')), count - items.length, 'new'));       // not enough sure words yet
    for (const w of shuffled(free).filter(w => !used.has(w)).slice(0, count - items.length)) items.push(...take([w], 1, kind(w)));      // a small category: whatever is left
    return { items: arrange(items), spare: known.filter(w => !used.has(w)).map(item('sure')) };
  }

  /* ════ THE GAME BEING PLAYED ════ */
  let answers = [], list = null, items = [], spare = [], row = 0;

  // everything this player ever answered in this browser, also what came from another device
  async function load() {
    try {
      const me = Results.person(Player.name());
      answers = (await Results.all()).filter(g => g.exercise === 'reading/flash' && Results.person(g.player) === me)
        .flatMap(g => g.answers).filter(a => typeof a.word === 'string' && typeof a.ok === 'boolean' && a.shown > 0);
    } catch { answers = []; }                                        // without memory the words are random, as in the first games
  }
  function words(pool, count, time) {
    ({ items, spare } = plan(pool, answers, count, time)); row = 0;
    return list = items.map(x => x.word);
  }
  const mine = () => list !== null && list === G.words;
  const why = i => mine() && items[i] && items[i].word === G.words[i] ? items[i].why : undefined;

  // after every answer: an easy word when it goes wrong
  function answered(a, i) {
    answers.push(a);
    row = a.ok ? 0 : row + 1;
    const next = i + 1, now = items[i];
    if (!mine() || a.ok || next >= items.length || items[next].kind === 'sure' || !(row >= 2 || (now && isDifficult(now.kind)))) return;
    const rest = arrange(items.slice(next));
    // no easy word left: a sure one takes the place of a difficult one, but never of a random one, or the random ones would look better than they are
    for (const k of new Set([0, rest.length - 1])) if (isDifficult(rest[k].kind) && rest[k].why !== 'random' && spare.length) rest[k] = spare.shift();
    items.splice(next, rest.length, ...rest);
    items.forEach((x, k) => { if (k >= next && k < list.length) list[k] = x.word; });
  }

  load();
  addEventListener('pageshow', e => { if (e.persisted) load(); });
  return { words, why, answered, load, plan, memory, form, arrange, START, MIX };
})();
