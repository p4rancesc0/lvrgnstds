/* What the recorded answers mean: syllables, kinds of mistakes, reading speed. Only calculations, nothing on the screen.
   The recorded data are never changed, so a better rule here also improves the results of the past. */
const Analysis = (() => {
  'use strict';

  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

  /* ════ SYLLABLES ════ */
  // The spelling does not show the stress. In these words an I or a U next to another vowel is a syllable of its own.
  const APART = { PAURA: 'PA-U-RA', ZIO: 'ZI-O', ZIA: 'ZI-A', VIA: 'VI-A', MIO: 'MI-O', MIA: 'MI-A', TUO: 'TU-O', TUA: 'TU-A', SUO: 'SU-O', SUA: 'SU-A',
    DUE: 'DU-E', BUE: 'BU-E', DIO: 'DI-O', PIO: 'PI-O', RIO: 'RI-O', TRIO: 'TRI-O', SCIARE: 'SCI-A-RE', BUGIA: 'BU-GI-A', MAGIA: 'MA-GI-A', FARMACIA: 'FAR-MA-CI-A',
    POESIA: 'PO-E-SI-A', ALLEGRIA: 'AL-LE-GRI-A', FANTASIA: 'FAN-TA-SI-A', ENERGIA: 'E-NER-GI-A', BATTERIA: 'BAT-TE-RI-A', PIZZERIA: 'PIZ-ZE-RI-A', LIBRERIA: 'LI-BRE-RI-A' };
  const VOWEL = /[AEIOUÀÈÉÌÒÓÙ]/, WEAK = /[IU]/;
  // letters that stay together at the beginning of a syllable
  const together = c => c.length === 1 || /^S(?!S).+$/.test(c) && (c.length === 2 || together(c.slice(1))) || /^([BCDFGPTV][LR]|[CG]H[LR]?|GN|QU?)$/.test(c);

  function syllables(word) {
    const w = word.toUpperCase();
    if (APART[plain(w)]) return APART[plain(w)].split('-');
    // 1. the vowels: each strong one (or an accented one) carries a syllable, a weak one leans on its neighbour
    const cores = [];                                                     // [start, end] of every group of vowels said together
    for (let i = 0; i < w.length; i++) {
      if (!VOWEL.test(w[i])) continue;
      let end = i;
      const vowel = k => k < w.length && VOWEL.test(w[k]), weak = k => vowel(k) && WEAK.test(w[k]);
      while (weak(end) && vowel(end + 1)) end++;                          // FIO, GUA, PIU
      if (weak(end + 1) && !vowel(end + 2)) end++;                        // MAI, BUOI. In MA-IA-LE the I goes on
      cores.push([i, end]); i = end;
    }
    // 2. the consonants between two groups: GAT-TO, PON-TE, but CE-SPU-GLIO
    const cuts = [0];
    for (let k = 1; k < cores.length; k++) {
      const from = cores[k - 1][1] + 1, to = cores[k][0];
      let cut = from;
      while (cut < to && !together(w.slice(cut, to)) && !(w.slice(cut, to) === 'GL' && w[to] === 'I')) cut++;
      cuts.push(cut);
    }
    return cuts.map((c, k) => w.slice(c, cuts[k + 1])).filter(Boolean);
  }
  // syllables for each second that the word was on the screen
  // One decimal: 0.5001 s and 0.4999 s are the same time, and must fall in the same group
  const speed = a => a.shown > 0 ? Math.round(syllables(a.word).length / a.shown * 1e4) / 10 : null;

  /* ════ KINDS OF MISTAKES ════ */
  const KINDS = {
    double: 'Doppie (GATTO, GATO)', group: 'Gruppi CH, GH, GN, GL, SC, QU', swap: 'Lettere scambiate di posto', vowel: 'Vocale cambiata',
    similar: 'Consonante simile (B/P, D/T, F/V, M/N)', consonant: 'Altra consonante', missing: 'Lettera mancante', extra: 'Lettera in più', other: 'Tutta un’altra parola', none: 'Nessuna risposta',
  };
  const SIMILAR = ['BP', 'DT', 'FV', 'MN', 'CG', 'SZ', 'BD', 'PQ', 'LR'];
  const GROUP = /CH|GH|GN|GL|SC|QU|CQ/g;
  const alike = (a, b) => SIMILAR.some(p => p.includes(a) && p.includes(b));
  function inGroup(w, i) { for (const m of w.matchAll(GROUP)) if (i >= m.index && i < m.index + 2) return true; return false; }

  // the shortest way to change one word into the other: replace, take away, add, or swap two neighbours
  function steps(a, b) {
    const n = a.length, m = b.length, d = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => i && j ? 0 : i + j));
    const swapped = (i, j) => i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] && a[i - 1] !== a[i - 2];
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (swapped(i, j)) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    const out = [];
    for (let i = n, j = m; i || j;) {
      if (i && j && a[i - 1] === b[j - 1] && d[i][j] === d[i - 1][j - 1]) { i--; j--; }
      else if (swapped(i, j) && d[i][j] === d[i - 2][j - 2] + 1) { out.push({ do: 'swap', i: i - 2, j: j - 2 }); i -= 2; j -= 2; }
      else if (i && j && d[i][j] === d[i - 1][j - 1] + 1) { out.push({ do: 'replace', i: i - 1, j: j - 1 }); i--; j--; }
      else if (i && d[i][j] === d[i - 1][j] + 1) { out.push({ do: 'missing', i: i - 1, j }); i--; }
      else { out.push({ do: 'extra', i, j: j - 1 }); j--; }
    }
    return out.reverse();
  }
  // which kinds of mistakes are in one wrong answer
  function mistakes(word, got) {
    const a = plain(word), b = plain(got || ''), list = steps(a, b), kinds = new Set();
    if (!b) return ['none'];                                  // confirmed with empty boxes
    if (!list.length) return [];
    if (list.length > Math.max(1, a.length / 2)) return ['other'];
    for (const s of list) {
      const x = a[s.i], y = b[s.j];
      if (s.do === 'missing' && (a[s.i - 1] === x || a[s.i + 1] === x)) kinds.add('double');
      else if (s.do === 'extra' && (b[s.j - 1] === y || b[s.j + 1] === y)) kinds.add('double');
      else if (s.do === 'missing' && (x === 'H' || inGroup(a, s.i)) || s.do === 'extra' && (y === 'H' || inGroup(b, s.j))) kinds.add('group');
      else if (s.do === 'replace' && 'CQK'.includes(x) && 'CQK'.includes(y)) kinds.add('group');                     // SQUALO, SCUALO
      else if (s.do === 'replace' && !(VOWEL.test(x) && VOWEL.test(y)) && inGroup(a, s.i) !== inGroup(b, s.j)) kinds.add('group');
      else if (s.do !== 'replace') kinds.add(s.do);
      else if (VOWEL.test(x) && VOWEL.test(y)) kinds.add('vowel');
      else kinds.add(alike(x, y) ? 'similar' : 'consonant');
    }
    return [...kinds];
  }

  /* ════ SYLLABLES MIXED UP ════ (a.single: from the game with letters and syllables) */
  // CHI is CH and I, CIA is CI and A: the beginning with its silent I, and the vowel
  function pieces(s) { const m = /^([^AEIOU]*)(I?)([AEIOU])$/.exec(plain(s)); return m && { start: m[1] + m[2], vowel: m[3] }; }
  // what took the place of what: CHI, CI gives CH and C. Null when the answer is not a syllable: a whole word from the microphone, or nothing
  function swapped(word, got) {
    const a = pieces(word), b = pieces(got || '');
    if (!a || !b || plain(word) === plain(got)) return null;
    if (a.start === b.start) return { from: a.vowel, to: b.vowel };
    return a.vowel === b.vowel && a.start && b.start ? { from: a.start, to: b.start } : { from: plain(word), to: plain(got) };
  }
  // the most frequent first: [{ from, to, n, keyboard, mic, last, examples: [['CHI → CI', 3], …] }], and how many wrong answers are not in it
  function mixed(answers) {
    const map = new Map(); let others = 0;
    for (const a of answers) {
      if (a.ok) continue;
      const s = swapped(a.word, a.got); if (!s) { others++; continue; }
      const k = `${s.from} → ${s.to}`, m = map.get(k) || { ...s, n: 0, keyboard: 0, mic: 0, last: '', examples: new Map() }, e = `${plain(a.word)} → ${plain(a.got)}`;
      m.n++; m[a.by === 'mic' ? 'mic' : 'keyboard']++; if (a.day > m.last) m.last = a.day; m.examples.set(e, (m.examples.get(e) || 0) + 1); map.set(k, m);
    }
    return { others, list: [...map.values()].map(m => ({ ...m, examples: [...m.examples].sort((x, y) => y[1] - x[1]) })).sort((x, y) => y.n - x.n || (x.from + x.to).localeCompare(y.from + y.to)) };
  }

  /* ════ RIGHT ANSWERS AND THEIR UNCERTAINTY ════ */
  // Wilson interval: where the real percentage probably is (95%), also with few answers
  function range(right, n) {
    if (!n) return [0, 1];
    const z = 1.96, p = right / n, c = p + z * z / (2 * n), r = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)), k = 1 + z * z / n;
    return [Math.max(0, (c - r) / k), Math.min(1, (c + r) / k)];
  }
  // groups of answers between two limits of one measure: [{ from, to, n, right, mean }]
  function bins(answers, measure, limits) {
    return limits.slice(0, -1).map((from, i) => {
      const inside = answers.map(a => [measure(a), a.ok]).filter(([v]) => v !== null && v >= from && v < limits[i + 1]);
      return { from, to: limits[i + 1], n: inside.length, right: inside.filter(x => x[1]).length, mean: inside.reduce((s, x) => s + x[0], 0) / (inside.length || 1) };
    });
  }

  /* The highest speed with 80% of right answers. Careful on purpose:
     - faster words are never easier, so the groups are smoothed until the percentage only goes down;
     - with fewer than 30 answers there is no estimate;
     - if even the fastest words are fine it says "at least", if even the slowest are not it says "below". */
  const SPEEDS = [0, 1, 2, 3, 4, 5, 6, 8, 10, 15, 20, Infinity], GOAL = .8, ENOUGH = 30;
  function reading(answers) {
    const n = answers.filter(a => speed(a) !== null).length;
    if (n < ENOUGH) return { kind: 'few', n, need: ENOUGH - n };
    const blocks = [];
    for (const b of bins(answers, speed, SPEEDS).filter(b => b.n)) {
      blocks.push({ n: b.n, right: b.right, parts: [b] });
      while (blocks.length > 1 && blocks.at(-1).right / blocks.at(-1).n > blocks.at(-2).right / blocks.at(-2).n) {
        const last = blocks.pop(), to = blocks.at(-1); to.n += last.n; to.right += last.right; to.parts.push(...last.parts);
      }
    }
    const curve = blocks.flatMap(b => b.parts.map(p => ({ v: p.mean, p: b.right / b.n })));
    const last = curve.findLastIndex(c => c.p >= GOAL);
    if (last < 0) return { kind: 'below', v: curve[0].v, n };
    if (last === curve.length - 1) return { kind: 'at-least', v: curve[last].v, n };
    const a = curve[last], b = curve[last + 1];
    return { kind: 'about', v: a.v + (b.v - a.v) * (a.p - GOAL) / (a.p - b.p), n };
  }

  // Words chosen at random: only they measure the reading, the others were difficult or easy on purpose (see games/reading/choose.js)
  const fair = a => a.why === undefined || a.why === 'random';
  const PRACTICE = { again: 'ripasso', shaky: 'ripasso', sure: 'facile apposta', new: 'mai vista', alike: 'stesso suono' };

  // words that were wrong at least once and right the last two times: won. answers: the oldest first, all written or all said
  function won(answers) {
    const m = new Map();
    for (const a of answers) m.set(a.word, [...(m.get(a.word) || []), a]);
    const was = [...m].filter(([, l]) => l.some(a => !a.ok));
    return { was: was.length, words: was.filter(([, l]) => l.length > 2 && l.at(-1).ok && l.at(-2).ok).map(([word, l]) => ({ word, wrong: l.filter(a => !a.ok).length, day: l.at(-1).day })).sort((a, b) => a.day < b.day ? 1 : -1) };
  }
  // how many times the player spoke before the device understood
  const tries = a => Array.isArray(a.mic) ? a.mic.filter(m => m && Array.isArray(m.guesses) && m.guesses.length).length : 0;

  /* ════ WORDS ════ */
  const byMic = a => a.by === 'mic';
  function words(answers) {
    const map = new Map();
    for (const a of answers) {
      const w = map.get(a.word) || { word: a.word, n: 0, wrong: 0, keyboard: [0, 0], mic: [0, 0], got: new Map(), last: '' };
      const side = byMic(a) ? w.mic : w.keyboard;
      w.n++; side[1]++;
      if (!a.ok) { w.wrong++; side[0]++; const g = (byMic(a) ? '🎤 ' : '') + (a.got || '—'); w.got.set(g, (w.got.get(g) || 0) + 1); }
      if (a.day > w.last) w.last = a.day;
      map.set(a.word, w);
    }
    return [...map.values()].map(w => ({ ...w, got: [...w.got].sort((x, y) => y[1] - x[1]) }))
      .sort((x, y) => y.wrong - x.wrong || y.wrong / y.n - x.wrong / x.n || x.word.localeCompare(y.word));
  }

  /* The recognizer offers up to 5 guesses, and the game accepts the word if one of them is right (micHeard in answer-modes.js).
     Right, but not as the first guess: the player may have said something else. */
  function unsure(a) {
    if (a.by !== 'mic' || !a.ok || !Array.isArray(a.mic)) return false;
    const last = a.mic.filter(m => m && Array.isArray(m.guesses) && m.guesses.length).at(-1);
    if (!last) return false;
    if (a.single) return Hear.place(a.word, last.guesses.map(String)) !== 1;       // for a syllable the sound counts: "c'è" is CE
    const first = plain(String(last.guesses[0])).replace(/[^A-Z\s]/g, ' ').trim().split(/\s+/), word = plain(a.word);
    return !first.includes(word) && first.join('') !== word;
  }

  return { fair, PRACTICE, won, tries, unsure, plain, syllables, speed, KINDS, mistakes, swapped, mixed, range, bins, SPEEDS, GOAL, ENOUGH, reading, byMic, words };
})();
