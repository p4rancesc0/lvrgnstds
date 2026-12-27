/* Invented games, to see the page with something in it: open it with "?example" at the end of the address.
   They live only while the page is open. The archive of this browser is neither read nor changed (see EXAMPLE in page.js).

   Always the same games, counted back from today, so the last 7, 30 and 90 days all have something to show.
   The player is not a real person: writes better than speaks, finds long words, quick words and groups of letters hard, and gets better by practising. */
const Example = (() => {
  'use strict';

  const DAYS = 80;
  // what this player reads, in lang/<language>/example.js: the word, its category and level, how hard it is, and wrong answers that could really happen
  const list = text => (text || '').split(/[|\n]/).filter(l => l.trim()).map(entry), { player: PLAYER, words, syllables } = Lang.get('example');
  const WORDS = list(words), SYLLABLES = list(syllables);
  function entry(l) { const [word, cat, level, hard, ...wrong] = l.trim().split(' '); return { word, cat, level: +level, hard: +hard, wrong }; }
  const DEVICES = { keyboard: { kind: 'Windows', browser: 'Chrome', screen: '1920x1080', frame: 16.7 }, mic: { kind: 'iPad', browser: 'Safari', screen: '820x1180', frame: 16.7 } };
  const FRAME = 1000 / 60;

  const games = () => [
    ...make({ bank: WORDS, exercise: 'reading/flash', GAMES: 60, seed: 20, hand: 'keyboard', id: 'example-', hour: 17, levels: k => k < 8 ? [2] : [2, 3, 3], pieces: w => Lang.get('rules').syllables(w.word).length }),
    ...!SYLLABLES.length ? [] : make({ bank: SYLLABLES, exercise: 'syllables/flash', GAMES: 40, seed: 7, hand: 'screen', id: 'example-s', hour: 14, levels: k => k < 8 ? [1] : [2, 2, 3], pieces: () => 1 }),
  ].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));

  // seed: the same "chance" every time
  function make({ bank, exercise, GAMES, seed, hand, id, hour, levels, pieces }) {
    const chance = () => (seed = seed * 16807 % 2147483647) / 2147483647, between = (a, b) => Math.round(a + chance() * (b - a)), pick = l => l[Math.floor(chance() * l.length)];
    const seen = { keyboard: new Map(), mic: new Map() };            // word -> the answers so far, true is right. Writing and saying apart, as in the game

    // like games/reading/choose.js, only simpler: 30 words at random, then some that went wrong and some easy ones
    function choose(by, level) {
      const past = seen[by], words = bank.filter(w => w.level <= level), played = [...past.values()].flat().length;
      const plan = played < 30 ? Array(10).fill('random') : ['sure', 'random', 'again', 'sure', 'random', 'again', 'random', 'again', 'random', 'sure'], out = [];
      for (const why of plan) {
        const free = words.filter(w => !out.some(o => o.w === w)), last = w => (past.get(w.word) || []).slice(-2);
        const fit = why === 'again' ? free.filter(w => last(w).includes(false)) : why === 'sure' ? free.filter(w => last(w).length === 2 && !last(w).includes(false)) : free;
        out.push(fit.length ? { w: pick(fit), why } : { w: pick(free), why: 'random' });
      }
      return out;
    }

    function answer({ w, why }, by, want, at) {
      const past = seen[by].get(w.word) || [], frames = Math.round(want / FRAME), shown = Math.round(frames * FRAME * 10) / 10;
      const skill = 2.9 - w.hard * .8 - Math.max(0, pieces(w) / (shown / 1000) - 2) * .4 + past.length * .15 - (by === 'mic' ? .3 : 0);
      const ok = chance() < 1 / (1 + Math.exp(-skill)), nothing = !ok && chance() < .1, fits = hand === 'screen' && by !== 'mic' ? w.wrong.filter(x => x.length <= w.word.length) : w.wrong,       // CI has two boxes: CHI can be said, not written
        got = ok ? w.word : nothing ? '' : pick(fits);
      seen[by].set(w.word, [...past, ok]);
      const a = { word: w.word, cat: w.cat, level: w.level, at, want, shown, frames, by: by === 'mic' ? by : hand, got, ok, first: nothing ? null : between(600, 1500), total: 0, why };
      if (by === 'mic') {
        // sometimes the device understands only at the second try, or only as its second guess
        const wrong = pick(w.wrong).toLowerCase(), hear = guesses => { const open = a.mic.length ? a.mic.at(-1).end + between(700, 1200) : between(250, 450); a.mic.push({ open, end: open + between(900, 1700), guesses }); };
        a.mic = [];
        if (!nothing) { if (ok && chance() < .15) hear([wrong]); hear(ok ? chance() < .1 ? [wrong, got.toLowerCase()] : [got.toLowerCase()] : [got.toLowerCase()]); a.first = a.mic[0].end; }
        a.total = (nothing ? 3000 : a.mic.at(-1).end) + between(500, 1200);
      } else if (nothing) a.total = between(2500, 5000);
      else {
        // sometimes a wrong key is seen and deleted
        const slip = ok && chance() < .12 && got.length > 1 ? between(1, got.length - 1) : 0, key = hand === 'screen' ? fits[0][slip] || fits[0].at(-1) : got[slip] === 'E' ? 'A' : 'E';
        a.keys = slip ? `${got.slice(0, slip)}${key}<${got.slice(slip)}` : got;
        let t = a.first; a.key_at = [...a.keys].map((_, i) => t += i ? between(160, 420) : 0);
        a.total = t + between(400, 900);
      }
      return a;
    }

    return Array.from({ length: GAMES }, (_, k) => {
      const by = k % 5 < 2 ? 'mic' : 'keyboard', level = levels(k).length > 1 ? pick(levels(k)) : levels(k)[0], time = [700, 500, 900, 700, 1200, 700, 300][k % 7], half = k === GAMES - 7;
      const day = new Date(); day.setDate(day.getDate() - Math.round(DAYS - k * (DAYS - 1) / (GAMES - 1))); day.setHours(hour + k % 3, between(0, 59), between(0, 59), 0);
      let at = 4000; const answers = choose(by, level).slice(0, half ? 6 : 10).map(c => { const a = answer(c, by, time, at); at += Math.round(a.shown) + a.total + 5200; return a; });
      return { v: 1, id: `${id}${String(k).padStart(3, '0')}`, exercise, app: 'esempio', player: PLAYER, start: Results.now(day), end: half ? null : Results.now(new Date(+day + at)), device: DEVICES[hand === 'screen' ? 'mic' : by],
        settings: { theme: ['original', 'neon-arcade', 'gameboy', 'snes'][k % 4], level, category: 'all', words: 10, time, input: by === 'mic' ? by : hand }, answers };
    });
  }

  return { games, WORDS, SYLLABLES };
})();
