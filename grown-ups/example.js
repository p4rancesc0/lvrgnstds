/* Invented games, to see the page with something in it: open it with "?example" at the end of the address.
   They live only while the page is open. The archive of this browser is neither read nor changed (see EXAMPLE in page.js).

   Always the same games, counted back from today, so the last 7, 30 and 90 days all have something to show.
   The player is not a real person: writes better than speaks, finds long words, quick words and groups of letters hard, and gets better by practising. */
const Example = (() => {
  'use strict';

  const PLAYER = 'ESEMPIO', DAYS = 80;
  // word, category and level as in games/reading/words.js, how hard it is for this player (0 to 3), and wrong answers that could really happen
  const WORDS = `CASA casa 1 0 CASO CASSA|LUNA natura 1 0 LUMA LUNO|SOLE natura 1 0 SOLO|PANE cibo 1 0 BANE CANE|CANE animali 1 0 PANE CAME|TOPO animali 1 0 DOPO TOTO|NAVE viaggi 1 1 NEVE NAFE
    MELA cibo 1 0 MELE|LUPO animali 1 0 LUBO|MANO corpo 1 0 NANO MAMO|NASO corpo 1 0 VASO|RANA animali 1 0 LANA RAMA|LUCE casa 1 1 LUCHE LUCI|DADO avventura 1 1 DATO TATO
    GATTO animali 2 2 GATO|PESCE animali 2 2 PESE PECE PESCHE|CHIAVE casa 2 2 CIAVE CHIAVI|FOGLIA natura 2 3 FOLIA FOLLIA|STELLA natura 2 2 STELA TELLA|TRENO viaggi 2 2 TERNO TENO|SQUALO animali 2 3 SCUALO QUALO
    GNOMO avventura 2 3 NOMO GNONO|DRAGO avventura 2 2 DARGO TRAGO|RAGNO animali 2 2 RANIO RANO|SPADA avventura 2 1 PADA SPATA|TIGRE animali 2 2 TIGE TRIGE|FRUTTO natura 2 2 FRUTO FUTTO|SPECCHIO casa 2 3 SPECHIO SPECCIO
    PORTA casa 2 1 PROTA TORTA|LIBRO scuola 2 1 LIBO LIBRI|PIZZA cibo 2 1 PIZA|PALLA avventura 2 1 PALA BALLA|ACQUA natura 2 2 AQUA ACUA|SCUOLA scuola 2 2 SCOLA SUOLA
    FARFALLA animali 3 3 FARFALA FALFALLA|CASTELLO avventura 3 2 CASTELO CATELLO|CONIGLIO animali 3 3 CONILIO CONIGIO|MONTAGNA natura 3 3 MONTANA MONTANIA|PIRATA avventura 3 1 PITARA PIRATO|TESORO avventura 3 1 TESOLO DESORO
    GIRAFFA animali 3 2 GIRAFA|PECORA animali 3 1 PEGORA PECOLA|CAVALLO animali 3 2 CAVALO GAVALLO|FORMICA animali 3 2 FROMICA FOMICA|GELATO cibo 3 1 GELADO|FANTASMA avventura 3 3 FATASMA FANTAMA`
    .split(/[|\n]/).map(entry);
  // the same for the letters and syllables, as in games/syllables/list.js
  const SYLLABLES = `A vowels 1 0 O E|E vowels 1 1 A I|I vowels 1 1 E|O vowels 1 0 U A|U vowels 1 1 O|DA similar 1 2 TA BA|TA similar 1 1 DA|BA similar 1 2 PA DA|PA similar 1 1 BA|DE similar 1 2 TE BE|VO similar 1 1 FO|FA similar 1 1 VA
    MI similar 1 0 NI|SA similar 1 1 ZA|CA c-g 1 1 GA CIA|GO c-g 1 1 CO GIO|CHI c-g 2 3 CI GI|CI c-g 2 2 CHI GI|CHE c-g 2 3 CE GE|CE c-g 2 1 CHE GE|GHI c-g 2 3 GI CHI|GI c-g 2 2 GHI CI|GHE c-g 2 3 GE CHE|GIO c-g 2 2 GO CIO
    SCI sc-gl-gn 2 2 SCHI CI|SCHI sc-gl-gn 2 3 SCI CHI|SCE sc-gl-gn 2 2 SCHE CE|GLI sc-gl-gn 2 3 LI GI|LI sc-gl-gn 2 0 GLI NI|GNA sc-gl-gn 2 2 NA GA|GNI sc-gl-gn 2 3 NI GLI|BRA two 3 1 PRA BA|TRE two 3 2 DRE TE|GRO two 3 2 CRO GO|STA two 3 1 SDA SA
    STRA three 3 2 SRA STA|SPRE three 3 3 SBRE SPE|SCRI three 3 3 SGRI SCI`.split(/[|\n]/).map(entry);
  function entry(l) { const [word, cat, level, hard, ...wrong] = l.trim().split(' '); return { word, cat, level: +level, hard: +hard, wrong }; }
  const DEVICES = { keyboard: { kind: 'Windows', browser: 'Chrome', screen: '1920x1080', frame: 16.7 }, mic: { kind: 'iPad', browser: 'Safari', screen: '820x1180', frame: 16.7 } };
  const FRAME = 1000 / 60;

  const games = () => [
    ...make({ bank: WORDS, exercise: 'reading/flash', GAMES: 60, seed: 20, hand: 'keyboard', id: 'example-', hour: 17, levels: k => k < 8 ? [2] : [2, 3, 3], pieces: w => w.level === 3 ? 3 : 2 }),
    ...make({ bank: SYLLABLES, exercise: 'syllables/flash', GAMES: 40, seed: 7, hand: 'screen', id: 'example-s', hour: 14, levels: k => k < 8 ? [1] : [2, 2, 3], pieces: () => 1 }),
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
