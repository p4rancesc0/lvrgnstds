/* The songs of the final screen. Everything is played live by a small synthesizer in the style of the 8 and 16-bit consoles.

   A song is a list of sections. In a section:
     chords  one chord for each bar ("Em C D B"); "A>B" changes in the middle of the bar, "G/B" has B in the bass
     lead    the tune: note:length in steps ("b4:3 e5:3 r:2", r is a rest, a step is a 1/16 note, 2 if missing). | is only for the eye
     bass, arp, stab, power, k s h o c p t   rhythms: one character for each step, "|" between bars, repeated until the end
     second  how loud a second voice below the tune is        up  semitones to move everything        extra  [step, function] for special sounds
   The bass, the arpeggios and the second voice come from the chords, so they are always in tune with them. */
'use strict';

const Music = (() => {
  /* ════ NOTES AND CHORDS ════ */
  const PC = { c:0, d:2, e:4, f:5, g:7, a:9, b:11 };
  const pitch = s => PC[s[0].toLowerCase()] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
  const midi = s => pitch(s) + 12 * (Number(s.at(-1)) + 1);
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const KINDS = { '':[0,4,7], m:[0,3,7], 5:[0,7], 7:[0,4,7,10], m7:[0,3,7,10], maj7:[0,4,7,11], m9:[0,3,7,14], add9:[0,4,7,14], sus4:[0,5,7], dim:[0,3,6] };
  function chord(name, up = 0){
    const [, root, kind, low] = /^([A-G][#b]?)(maj7|add9|sus4|dim|m7|m9|m|7|5)?(?:\/([A-G][#b]?))?$/.exec(name);
    const from = (pc, start) => start + ((pc + up - start) % 12 + 12) % 12;        // the first such note from "start" up
    const base = from(pitch(root), 55);
    return { tones: KINDS[kind || ''].map(i => base + i), bass: from(pitch(low || root), 40), root: from(pitch(root), 40) };
  }

  /* ════ THE SYNTHESIZER ════ */
  function synth(ctx, volume){
    const add = (node, to) => { node.connect(to); return node; };
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; return add(g, to); };
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -9; limit.knee.value = 6; limit.ratio.value = 12; limit.attack.value = .002; limit.release.value = .12;
    const out = gain(volume, ctx.destination); limit.connect(out);
    const drums = gain(1, limit), tune = gain(1, limit);                     // "tune" gets quieter at every kick in dance music
    const echo = ctx.createDelay(1), back = gain(.34, echo), dull = ctx.createBiquadFilter();
    dull.type = 'lowpass'; dull.frequency.value = 2600;
    echo.connect(dull); dull.connect(back); add(dull, gain(.5, tune));
    const curve = new Float32Array(513); for(let i = 0; i < 513; i++) curve[i] = Math.tanh((i / 256 - 1) * 5);
    const dirt = to => { const w = ctx.createWaveShaper(), f = ctx.createBiquadFilter(); w.curve = curve; f.type = 'lowpass'; f.frequency.value = 3400; w.connect(f); f.connect(to); return w; };
    const body = ctx.createBiquadFilter(); body.type = 'highpass'; body.frequency.value = 170; body.connect(tune);
    const guitar = dirt(gain(.1, body)), hard = dirt(gain(.3, drums));
    const wobble = ctx.createOscillator(), depth = ctx.createGain(); wobble.frequency.value = 5.6; depth.gain.value = 14; wobble.connect(depth); wobble.start();
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = noise.getChannelData(0);
    for(let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const waves = {};
    const pulse = duty => {                                                   // the pulse waves of the old sound chips
      const re = new Float32Array(40), im = new Float32Array(40);
      for(let n = 1; n < 40; n++){ re[n] = 2 / (n * Math.PI) * Math.sin(2 * Math.PI * n * duty); im[n] = 2 / (n * Math.PI) * (1 - Math.cos(2 * Math.PI * n * duty)); }
      return ctx.createPeriodicWave(re, im);
    };
    for(const d of [12, 25, 50]) waves['p' + d] = pulse(d / 100);

    // one note. wave: p12 p25 p50 triangle sawtooth sine. fall: it fades like a plucked string. to: it slides to this pitch
    function note(t, m, d, { wave = 'p25', vol = .1, to = null, fall = false, cents = 0, shake = false, dest = tune, send = 0, soft = .004 } = {}){
      const o = ctx.createOscillator(), g = ctx.createGain(), end = t + d;
      if(waves[wave]) o.setPeriodicWave(waves[wave]); else o.type = wave;
      o.frequency.setValueAtTime(hz(m), t); o.detune.value = cents;
      if(to !== null) o.frequency.exponentialRampToValueAtTime(hz(to), end);
      if(shake) depth.connect(o.detune);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + soft);
      if(fall) g.gain.exponentialRampToValueAtTime(vol * .06, end); else g.gain.setValueAtTime(vol * .85, Math.max(t + soft, end - .02));
      g.gain.linearRampToValueAtTime(0, end + .012);
      o.connect(g); g.connect(dest); if(send) add(g, gain(send, echo));
      o.start(t); o.stop(end + .02);
    }
    function hiss(t, d, type, freq, vol, dest = drums){
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; f.type = type; f.frequency.value = freq;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
      s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * .4, d + .02);
    }
    function thump(t, from, to, sweep, d, vol, dest = drums){
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + sweep);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
      o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + .02);
    }
    const drum = {
      k: t => { thump(t, 190, 55, .08, .15, .5); hiss(t, .02, 'highpass', 2500, .25); },
      K: t => { thump(t, 280, 60, .1, .19, .7, hard); hiss(t, .015, 'highpass', 3000, .2); },
      s: t => { thump(t, 260, 170, .05, .11, .4); hiss(t, .17, 'highpass', 1300, .42); },
      S: t => { thump(t, 230, 130, .07, .2, .5); hiss(t, .34, 'highpass', 900, .46); },      // big hall, cut short: the 80s
      p: t => [0, .011, .023].forEach((x, i) => hiss(t + x, i === 2 ? .15 : .02, 'bandpass', 1500, .75)),
      h: t => hiss(t, .035, 'highpass', 8500, .16),
      o: t => hiss(t, .13, 'highpass', 7500, .17),
      c: t => hiss(t, .9, 'highpass', 4800, .3),
      t: t => thump(t, 240, 140, .12, .2, .45), T: t => thump(t, 180, 100, .14, .24, .5), f: t => thump(t, 130, 70, .16, .28, .55),
    };
    return { note, hiss, drum, guitar, echo, out,
      duck(t, d){ tune.gain.setValueAtTime(.3, t); tune.gain.linearRampToValueAtTime(1, t + d); },
      stop(){ out.gain.cancelScheduledValues(0); out.gain.setValueAtTime(out.gain.value, ctx.currentTime); out.gain.linearRampToValueAtTime(0, ctx.currentTime + .06); setTimeout(() => { wobble.stop(); out.disconnect(); }, 120); } };
  }

  /* ════ FROM A SONG TO A LIST OF SOUNDS ════ */
  const VOICES = {
    chip:  (s, t, m, d, v) => { s.note(t, m, d, { wave:'p25', vol:.13 * v, shake:d > .28, send:.35 }); s.note(t, m, d, { wave:'p50', vol:.05 * v, cents:-9 }); },
    saws:  (s, t, m, d, v) => [-14, 0, 13].forEach(c => s.note(t, m, d, { wave:'sawtooth', vol:.075 * v, cents:c, send:c ? 0 : .5 })),
    brass: (s, t, m, d, v) => { [-8, 8].forEach(c => s.note(t, m, d, { wave:'sawtooth', vol:.08 * v, cents:c, soft:.02, send:.2 })); s.note(t, m - 12, d, { wave:'p50', vol:.05 * v }); },
    shred: (s, t, m, d, v) => { s.note(t, m, d, { wave:'p25', vol:.12 * v, shake:d > .2, send:.3 }); s.note(t, m, d, { wave:'sawtooth', vol:.07 * v, cents:7 }); },
    bell:  (s, t, m, d, v) => { s.note(t, m, d * 1.5, { wave:'triangle', vol:.24 * v, fall:true, send:.5 }); s.note(t, m + 12, d * .7, { wave:'p12', vol:.03 * v, fall:true, send:.4 }); },
    glass: (s, t, m, d, v) => { s.note(t, m, d, { wave:'p12', vol:.14 * v, shake:d > .3, soft:.02, send:.6 }); s.note(t, m, d, { wave:'triangle', vol:.12 * v }); },
    tuba:  (s, t, m, d, v) => { s.note(t, m, d, { wave:'p50', vol:.13 * v, soft:.02 }); s.note(t, m, d, { wave:'triangle', vol:.16 * v }); },
  };

  function score(song){
    const list = []; let now = 0;
    const at = (t, play, part = 'band') => list.push({ t, play, part });
    for(const sec of song.sections){
      const size = sec.meter || 16, step = 60 / sec.bpm / 4, up = sec.up || 0;
      const bars = sec.chords.trim().split(/\s+/), when = (bar, i) => now + (bar * size + i) * step;
      const chordAt = (bar, i) => { const c = bars[bar].split('>'); return chord(c[Math.min(c.length - 1, Math.floor(i / (size / c.length)))], up); };
      // rhythms: calls hit(time, character, bar, step, length up to the next sign that is not "-")
      const rhythm = (text, hit) => { if(!text) return; const parts = text.split('|').map(p => p.replace(/\s/g, ''));
        bars.forEach((_, bar) => { const p = parts[bar % parts.length]; [...p].forEach((ch, i) => { if(ch === '.' || ch === '-') return; let n = 1; while(p[i + n] === '-') n++; hit(when(bar, i), ch, bar, i, n * step); }); }); };

      for(const d of ['k', 's', 'h', 'o', 'c', 'p', 't']) rhythm(sec[d], (t, ch) => {
        const which = ch === 'x' ? d : ch;
        at(t, s => { s.drum[which](t); if(sec.duck && d === 'k') s.duck(t, step * 3.4); });
      });
      // r root, R root one octave up, 5 fifth
      rhythm(sec.bass, (t, ch, bar, i, d) => { const c = chordAt(bar, i), m = (ch === '5' ? c.root + 7 : ch === 'R' ? c.bass + 12 : c.bass);
        at(t, s => { s.note(t, m, d * .92, { wave:'triangle', vol:.17 }); s.note(t, m, d * .8, { wave:sec.bassWave || 'p25', vol:.075, fall:true }); }); });
      // the numbers choose the notes of the chord, from low to high
      rhythm(sec.arp, (t, ch, bar, i, d) => { const c = chordAt(bar, i).tones, n = Number(ch), m = c[n % c.length] + 12 * Math.floor(n / c.length) + 12 * (sec.arpUp || 0);
        at(t, s => s.note(t, m, d * .9, { wave:sec.arpWave || 'p12', vol:sec.arpVol || .055, fall:true, send:.3 })); });
      rhythm(sec.stab, (t, ch, bar, i, d) => { const c = chordAt(bar, i).tones;
        at(t, s => [...c, c[0] + 12].forEach(m => s.note(t, m + (ch === 'X' ? 12 : 0), d * .9, { wave:sec.stabWave || 'p50', vol:.05, fall:!sec.stabLong, send:.15 }))); });
      // x short and damped, X long
      rhythm(sec.power, (t, ch, bar, i, d) => { const m = chordAt(bar, i).root;
        at(t, s => [0, 7, 12].forEach(k => s.note(t, m + k, ch === 'x' ? step * .7 : d * .96, { wave:'sawtooth', vol:ch === 'x' ? .2 : .3, dest:s.guitar, fall:ch === 'x' }))); });

      if(sec.lead){
        let i = 0;
        for(const [, name, len] of sec.lead.replaceAll('|', ' ').matchAll(/(r|[a-g][#b]?\d)(?::(\d+))?/g)){
          const n = Number(len || 2), t = when(0, i), d = n * step * (sec.short || .94);
          if(name !== 'r'){
            const m = midi(name) + up, c = chordAt(Math.floor(i / size), i % size), v = VOICES[sec.voice || 'chip'];
            at(t, s => v(s, t, m, d, 1), 'tune');
            if(sec.second){                                                     // a second voice on the nearest chord note below
              const all = c.tones.flatMap(x => [x - 12, x, x + 12, x + 24, x + 36]).filter(x => x <= m - 3), below = Math.max(...all);
              at(t, s => v(s, t, below, d, sec.second), 'tune');
            }
          }
          i += n;
        }
        if(i !== bars.length * size) throw new Error(`${song.name}: the tune has ${i} steps, not ${bars.length * size}`);
      }
      (sec.extra || []).forEach(([i, play]) => at(now + i * step, s => play(s, now0(i), step)));
      const base = now; function now0(i){ return base + i * step; }
      now += bars.length * size * step;
    }
    return { list: list.sort((a, b) => a.t - b.t), length: now + (song.tail || 1) };
  }

  /* ════ THE SONGS ════ */
  const OFF = '..r-..r-..r-..r-', FOUR = 'x...x...x...x...', EIGHT = 'x.x.x.x.x.x.x.x.', BACK = '....x.......x...', UPBEAT = '..x...x...x...x.', NONE = '................';
  const SONGS = {
    /* ── 10 out of 10 ── */
    boss: { name: 'Boss sconfitto (metal)', gain: .62, tail: 1.4, sections: [
      { bpm: 180, chords: 'Em C>D', voice: 'shred', lead: 'r:16 | r:8 e5 f#5 g5 a5',
        power: 'X-xxX-xxX-xxX-xx|X-xxX-xxX-X-X-X-', bass: 'r-rrr-rrr-rrr-rr', k: 'x.xxx.xxx.xxx.xx', s: BACK + '|....x...x.x.xxxx', h: FOUR, c: 'x...............|' + NONE },
      { bpm: 180, chords: 'Em C D Bm Em C D B', voice: 'shred', second: .7,
        lead: `b4:3 e5:3 f#5 g5:3 f#5:3 e5 | g5:6 e5 c5:4 d5 e5 | f#5:3 d5:3 a5:4 g5 f#5 e5 | f#5:8 d5 b4 d5 f#5
               g5:3 e5:3 b5:4 a5 g5 f#5 | e5:3 g5:3 c6:4 b5 a5 g5 | a5:3 f#5:3 d6:4 c6 b5 a5 | b5:4 d#6:4 f#6:8`,
        power: 'X--X--X-X--X--X-', bass: 'rrrrrrrrrrrrrrrr', k: 'x.xxx.xxx.xxx.xx', s: `${BACK}|${BACK}|${BACK}|....x.......x.xx|${BACK}|${BACK}|${BACK}|....x...........`,
        h: EIGHT, c: `x...............|${NONE}|${NONE}|${NONE}`, t: `${NONE}|${NONE}|${NONE}|${NONE}|${NONE}|${NONE}|${NONE}|........ttTTffff` },
      { bpm: 180, chords: 'E B/D# C#m A A>B', voice: 'shred', second: .75,
        lead: `g#5:3 b5:3 e6:4 d#6 e6 f#6 | f#6:3 d#6:3 b5:4 c#6 d#6 b5 | e6:3 c#6:3 g#5:4 a5 b5 c#6 | c#6:4 b5 a5 c#6 e6 f#6 e6 | e6:4 c#6 e6 f#6 d#6 f#6 a6`,
        power: 'X-------X-------', arp: '0123453201234532', arpUp: 1, bass: 'rrrrrrrrrrrrrrrr', k: 'xxxxxxxxxxxxxxxx', s: `${BACK}|${BACK}|${BACK}|${BACK}|x.x.x.x.xxxxxxxx`, h: FOUR, c: 'x...............' },
      { bpm: 180, chords: 'E E', voice: 'shred', second: .8, lead: 'e6:3 e6:3 f#6 g#6:8 | e6:16',
        power: 'X--X--X-X-------|X---------------', bass: 'r--r--r-r-------|r---------------', arp: `${NONE}|0123456789876543`, k: 'x..x..x.x.......|x...............', s: 'x..x..x.x.......|' + NONE, c: 'x.......x.......|x...............' },
    ] },

    trance: { name: 'Alba (trance)', gain: .66, tail: 1.6, sections: [
      { bpm: 144, chords: 'F G', arp: '0123453201234532', arpUp: 1, arpVol: .085, arpWave: 'sawtooth', bass: 'r---------------', bassWave: 'sawtooth', s: 'x...x...x...x...|x.x.x.x.xxxxxxxx', c: 'x...............|' + NONE,
        extra: [[0, (s, t, step) => s.note(t, 45, step * 31, { wave: 'sawtooth', vol: .05, to: 81, soft: 1.5, send: .3 })]] },
      { bpm: 144, chords: 'F G Am C Dm Em F G', voice: 'saws', short: .78, second: .45, duck: true,
        lead: `a5:3 a5:3 g5 a5:3 c6:3 g5 | b5:3 b5:3 a5 b5:3 d6:3 b5 | c6:3 c6:3 b5 c6:3 e6:3 d6 | e6:4 d6 c6 g5:4 e5 g5
               a5:3 a5:3 f5 a5:3 d6:3 a5 | b5:3 b5:3 g5 b5:3 e6:3 b5 | c6:3 c6:3 a5 c6:3 f6:3 e6 | d6:4 g6:4 f6 e6 d6 b5`,
        bass: OFF, bassWave: 'sawtooth', arp: '0123453201234532', arpUp: 1, stab: 'x---------------', stabLong: true, stabWave: 'p12', k: FOUR, p: BACK, o: UPBEAT, h: 'x..xx..xx..xx..x', c: `x...............|${NONE}|${NONE}|${NONE}`,
        s: `${NONE}|${NONE}|${NONE}|${NONE}|${NONE}|${NONE}|${NONE}|........x.x.xxxx` },
      { bpm: 144, chords: 'C C', voice: 'saws', second: .5, lead: 'e6:3 e6:3 f6 g6:8 | c6:16', arp: '0123453201234532|0123456789876543', arpUp: 1, bass: 'r--r--r-r-------|r---------------', bassWave: 'sawtooth',
        stab: 'x--x--x-x-------|x---------------', stabLong: true, k: 'x..x..x.x.......|x...............', p: 'x..x..x.x.......|' + NONE, c: 'x.......x.......|x...............' },
    ] },

    turbo: { name: 'Turbo (hardcore e speedcore)', gain: .6, tail: 1.2, sections: [
      { bpm: 174, chords: 'C G Am F', second: .4, duck: true,
        lead: 'g5 e5 g5 c6:4 b5 c6:4 | d6 b5 g5 b5:4 a5 b5:4 | c6 a5 e5 a5:4 b5 c6:4 | a5 c6 f6 e6 d6 c6 a5 b5',
        stab: UPBEAT, bass: OFF, k: 'K...K...K...K...', p: BACK, o: UPBEAT, c: `x...............|${NONE}|${NONE}|${NONE}`, s: `${NONE}|${NONE}|${NONE}|........x.x.xxxx` },
      { bpm: 200, up: 2, chords: 'C G Am F', second: .5, duck: true,
        lead: 'g5:1 g5:1 e5 g5 c6:4 b5:1 b5:1 c6:4 | d6:1 d6:1 b5 g5 b5:4 a5:1 a5:1 b5:4 | c6:1 c6:1 a5 e5 a5:4 b5:1 b5:1 c6:4 | a5 c6 f6 e6 d6 c6 a5 b5',
        stab: '..x...x...x..xx.', bass: 'r.R.r.R.r.R.r.R.', k: 'K...K...K...K.K.', p: BACK, h: EIGHT, o: UPBEAT, c: `x...............|${NONE}|${NONE}|${NONE}`, s: `${NONE}|${NONE}|${NONE}|x.x.x.x.xxxxxxxx` },
      { bpm: 250, up: 4, chords: 'C G Am F Dm G', voice: 'saws', short: .8,
        lead: `c6:1 g5:1 e6:1 g5:1 c6:1 g5:1 e6:1 g5:1 g6:4 e6:4 | b5:1 g5:1 d6:1 g5:1 b5:1 g5:1 d6:1 g5:1 g6:4 d6:4 | c6:1 a5:1 e6:1 a5:1 c6:1 a5:1 e6:1 a5:1 c6:4 e6:4
               c6:1 a5:1 f6:1 a5:1 c6:1 a5:1 f6:1 a5:1 f6:4 e6:4 | d6:1 a5:1 f6:1 a5:1 d6:1 a5:1 f6:1 a5:1 e6:4 f6:4 | d6 d6 d6 d6 d6:1 e6:1 f6:1 e6:1 d6:1 e6:1 f6:1 g6:1`,
        stab: 'x-------x-------', stabLong: true, bass: 'r.r.r.r.r.r.r.r.', k: 'K.K.K.K.K.K.K.K.|K.K.K.K.K.K.K.K.|K.K.K.K.K.K.K.K.|K.K.K.K.K.K.K.K.|K.K.K.K.K.K.K.K.|KKKKKKKKKKKKKKKK', s: BACK, c: `x...............|${NONE}` },
      { bpm: 174, up: 4, chords: 'C C', voice: 'saws', second: .5, lead: 'c6:3 c6:3 d6 e6 g6:6 | c6:16', stab: 'x--x--x-x-x-----|x---------------', stabLong: true, bass: 'r--r--r-r-r-----|r---------------', arp: `${NONE}|0123456789876543`,
        k: 'K..K..K.K.K.....|K...............', p: 'x..x..x.x.x.....|' + NONE, c: 'x.........x.....|x...............' },
    ] },

    arena: { name: 'Arena (rock anni 80)', gain: .62, tail: 1.6, sections: [
      { bpm: 130, chords: 'A E/G# F#m D A E F G', voice: 'brass', second: .6,
        lead: `e5:4 a5:4 g#5 a5 b5:4 | b5:4 g#5:6 e5 f#5 g#5 | a5:4 c#6:4 b5 a5 g#5 a5 | f#5:6 a5 d6:4 c#6 b5
               c#6:4 e6:4 d6 c#6 b5 a5 | b5:4 e6:6 d6 b5 g#5 | a5:4 c6:4 f6:4 e6 c6 | d6:4 g6:4 b5 d6 g6 a6`,
        power: 'X-------X-----X-', bass: 'r-r-r-r-r-r-r-r-', arp: '0-2-3-2-4-3-2-3-', arpUp: 1, k: 'x.....x.x.......', s: '....S.......S...', h: EIGHT, c: `x...............|${NONE}|${NONE}|${NONE}`,
        t: `${NONE}|${NONE}|${NONE}|..........ttTTff|${NONE}|${NONE}|${NONE}|........ttttTTff` },
      { bpm: 130, chords: 'A A', voice: 'brass', second: .7, lead: 'a5 a5 c#6:4 e6:4 a6:4 | a5:16', power: 'X-X-X---X---X---|X---------------', bass: 'r-r-r---r---r---|r---------------', arp: `${NONE}|0123456789876543`,
        k: 'x.x.x...x...x...|x...............', s: 'S.S.S...S...S...|S...............', c: 'x...x...x...x...|x...............' },
    ] },

    /* ── 7, 8 or 9 out of 10 ── */
    station: { name: 'Stazione spaziale (synth)', gain: .56, tail: 2, sections: [
      { bpm: 118, chords: 'Em7 A7 Cmaj7 D Em7 A7 Cmaj7>D', voice: 'glass',
        lead: `b5:6 a5 g5:4 f#5:4 | e5:6 c#5 e5:4 g5:4 | g5:6 e5 b5:4 a5 g5 | a5:6 f#5 d5:4 e5 f#5 | g5:4 b5:4 e6:4 d6 b5 | c#6:6 a5 e5:4 g5 a5 | b5:4 g5:4 a5:4 d6:4`,
        bass: 'r--r..R.r--r.R5.', bassWave: 'sawtooth', arp: '0213243502132435', arpUp: 1, arpVol: .06, stab: 'x---------------', stabLong: true, stabWave: 'p12',
        k: 'x..x......x.....', p: BACK, h: 'x.xxx.x.x.xxx.xx', o: `${NONE}|..............x.`, c: `x...............|${NONE}|${NONE}|${NONE}`,
        t: `${NONE}|${NONE}|${NONE}|............t.Tf|${NONE}|${NONE}|........t.t.TTff`,
        extra: [6, 38, 70].map(i => [i, (s, t) => { s.note(t, 100, .07, { wave: 'sine', vol: .06, to: 88, send: .8 }); s.note(t + .1, 96, .07, { wave: 'sine', vol: .05, to: 103, send: .8 }); }]) },
      { bpm: 118, chords: 'Gadd9 Gadd9', voice: 'glass', second: .5, lead: 'b5:4 d6:4 g6:8 | d6:16', arp: '0213243502132435|0123456789------', arpUp: 1, bass: 'r--r..R.r-------|r---------------', bassWave: 'sawtooth', stab: 'x---------------', stabLong: true, stabWave: 'p12',
        k: 'x..x....x.......|x...............', p: '....x...x.......|' + NONE, c: 'x.......x.......|' + NONE },
    ] },

    punk: { name: 'Punk in cantina', gain: .56, tail: 1.2, sections: [
      { bpm: 196, chords: 'G', h: FOUR, o: FOUR, t: '........t.t.TTff' },
      { bpm: 196, chords: 'G D Em C G D Em C C D', second: .35,
        lead: `d5 d5 b4 d5 g5:4 f#5 g5 | a5:4 f#5 d5:4 r d5 e5 | g5 g5 e5 g5 b5:4 a5 g5 | e5:4 g5:6 r g5 a5 | b5 b5 g5 b5 d6:4 c6 b5
               a5:4 f#5 a5:4 r a5 b5 | b5 b5 g5 b5 e6:4 d6 b5 | c6:4 e6:4 d6 c6 b5 a5 | g5:4 c6:4 e6 d6 c6:4 | d6:4 a5:4 f#6 e6 d6:4`,
        power: 'X-X-X-X-X-X-X-X-', bass: 'r-r-r-r-r-r-r-r-', k: 'x...x...x...x.x.', s: `${UPBEAT}|${UPBEAT}|${UPBEAT}|..x...x...x.xxxx|${UPBEAT}|${UPBEAT}|${UPBEAT}|..x...x...x.xxxx|${UPBEAT}|x.x.x.x.xxxxxxxx`, h: EIGHT, c: `x...............|${NONE}|${NONE}|${NONE}` },
      { bpm: 196, chords: 'G>D G', second: .5, lead: 'g6 r g6 r f#6 r a6 r | g6:16', power: 'x...x...x...x...|X---------------', bass: 'r...r...r...r...|r---------------', k: 'x...x...x...x...|x...............', s: 'x...x...x...x...|x...............', c: 'x...x...x...x...|x...............' },
    ] },

    dance: { name: 'Pista 90 (dance)', gain: .58, tail: 1.4, sections: [
      { bpm: 132, chords: 'Dm', stab: 'x..x..x...x..x..', stabWave: 'p50', k: FOUR, h: '..x...x...x.xxxx', c: 'x...............' },
      { bpm: 132, chords: 'Dm Bb F C Dm Bb C', second: .4, duck: true,
        lead: `d5 f5 a5:3 a5:3 a5 g5 f5 | d5 f5 bb5:3 bb5:3 a5 g5 f5 | c5 f5 a5:3 a5:3 c6 a5 f5 | g5:4 e5 g5:4 c6 bb5 g5
               a5:3 d6:3 a5 f5 a5 d6 a5 | bb5:3 d6:3 bb5 f5 bb5 d6 f6 | e6:3 c6:3 g5 c6 e6 g6 e6`,
        stab: 'x..x..x...x..x..', stabWave: 'p50', bass: 'r-R-r-R-r-R-r-R-', bassWave: 'sawtooth', k: FOUR, p: BACK, o: UPBEAT, h: 'x..xx..xx..xx..x', c: `x...............|${NONE}|${NONE}|${NONE}`, s: `${NONE}|${NONE}|${NONE}|${NONE}|${NONE}|${NONE}|........x.x.xxxx` },
      { bpm: 132, chords: 'F F', second: .5, lead: 'f6:3 f6:3 e6 f6:8 | f5:16', stab: 'x--x--x-x-------|x---------------', stabLong: true, bass: 'r--r--r-r-------|r---------------', bassWave: 'sawtooth', arp: `${NONE}|0123456789876543`,
        k: 'x..x..x.x.......|x...............', p: 'x..x..x.x.......|' + NONE, c: 'x.......x.......|x...............' },
    ] },

    /* ── fewer than 6 out of 10: a bit sad, with some hope at the end ── */
    rain: { name: 'Pioggia sul tetto (ballata)', gain: .42, tail: 2.2, sections: [
      { bpm: 80, chords: 'Dm Am/C Bb A Bb>C', voice: 'bell',
        lead: 'a5:4 f5:4 d5:4 e5 f5 | e5:6 c5 a4:6 r | d5:4 f5:4 bb5:4 a5 g5 | a5:8 c#5:4 e5:4 | f5:4 d5:4 g5:4 e5:4',
        arp: '0-2-4-2-3-2-4-2-', arpWave: 'triangle', arpVol: .13, bass: 'r-------5-------|r-------5-------|r-------5-------|r-------5-------|r-------r-------', bassWave: 'triangle' },
      { bpm: 72, chords: 'Fadd9', voice: 'bell', lead: 'f5 a5 c6:12', arp: '0-1-2-3-4-5-6---', arpWave: 'triangle', arpVol: .13, bass: 'r---------------', bassWave: 'triangle' },
    ] },

    waltz: { name: 'Quasi quasi (valzer)', gain: .46, tail: 1.8, sections: [
      { bpm: 108, meter: 12, chords: 'Am Dm G C F Dm E Am', lead: 'e5:6 c5:4 d5 | f5:6 d5:4 e5 | d5:6 b4:4 c5 | e5:4 g5:6 r | a5:6 f5:4 g5 | f5:4 a5:4 f5:4 | e5:4 g#5:4 b5:4 | a5:10 r',
        bass: 'r---........', bassWave: 'triangle', stab: '....x-..x-..', stabWave: 'p25' },
      { bpm: 96, meter: 12, chords: 'F>G C', second: .5, lead: 'a5:4 c6 b5:4 d6 | c6:12', bass: 'r-----r-----|r-----------', bassWave: 'triangle', arp: '............|0-1-2-3-4---', arpWave: 'triangle', arpVol: .12, stab: 'x-----x-----|............', stabLong: true, stabWave: 'p25' },
    ] },

    /* ── 0: a disaster, but a funny one ── */
    disaster: { name: 'Disastro totale', gain: .5, tail: .8, sections: [
      { bpm: 126, chords: 'C G', voice: 'brass', lead: 'g5:3 g5:1 e5 g5 c6:6 r | b5 a5 g5 f#5 g5:4 r:4', bass: 'r-..5-..r-..5-..', bassWave: 'p50', stab: '..x-..x-..x-..x-', stabWave: 'p25', k: 'x.......x.......', s: BACK, c: 'x...............|' + NONE },
      { bpm: 98, chords: 'C G', voice: 'tuba', lead: 'g4:3 g4:1 e4 ab4 c#5:4 r:4 | b4 bb4 g4 eb4 f4 f#4 r:4', bass: 'r-..5-....r-..5.|..r-...5-......r', bassWave: 'p50', stab: '..x-...x-...x-..|x-....x-..x.....', stabWave: 'p25', k: 'x......x...x....', s: '...x.....x....xx' },
      { bpm: 84, chords: 'C',                                                             // wah, wah, wah, waaah
        extra: [[0, 60, 2.6], [3, 59, 2.6], [6, 58, 2.6], [9, 57, 7]].map(([i, m, n]) => [i, (s, t, step) => { for(const c of [-7, 7]) s.note(t, m + .5, n * step, { wave: 'sawtooth', vol: .15, to: m - (n > 3 ? 1.6 : .4), cents: c, soft: .05, shake: n > 3, send: .2 }); s.note(t, m - 12, n * step, { wave: 'p25', vol: .1, to: m - 12.5, soft: .05 }); }]) },
      { bpm: 120, chords: 'C C', extra: [
        [0, (s, t) => s.note(t, 91, .95, { wave: 'sine', vol: .26, to: 50, shake: true })],  // something falls
        [8, (s, t) => { s.drum.c(t); s.drum.f(t); s.drum.S(t); [0, .09, .2, .27, .41].forEach((x, i) => { s.note(t + x, [83.3, 79.6, 88.2, 76.4, 85.7][i], .22, { wave: 'p12', vol: .13, fall: true }); s.note(t + x, [90.1, 87.3, 94.8, 82.9, 92.2][i], .16, { wave: 'p50', vol: .05, fall: true }); }); }],
        [15, (s, t) => { s.note(t, 86.2, .1, { wave: 'p12', vol: .1, fall: true }); s.note(t + .13, 84.6, .3, { wave: 'p12', vol: .09, fall: true }); }],   // the last lid
        [23, (s, t) => { VOICES.bell(s, t, 79, .16, 1); VOICES.bell(s, t + .16, 84, .5, 1); }] ] },                                                        // and a wink
    ] },
  };

  /* ════ PLAYING ════ */
  let playing = null;
  function stop(){
    if(!playing) return;
    clearInterval(playing.timer); playing.synth.stop(); playing = null;
  }
  // sounds are created a moment before they are needed, so that a dense song stays light on a tablet
  function play(name, ctx){
    stop();
    const song = SONGS[name], { list, length } = score(song), s = synth(ctx, song.gain || 1), start = ctx.currentTime + .08;
    const shifted = shift(s, start); let i = 0;
    const me = playing = { name, synth: s };
    const feed = () => {
      const now = ctx.currentTime - start;
      for(; i < list.length && list[i].t < now + .5; i++) if(list[i].t > now - .05) list[i].play(shifted);
      if(now > length && playing === me) stop();
    };
    feed(); me.timer = setInterval(feed, 120);
  }
  // the same synthesizer, with all times moved to the start of the song
  function shift(s, start){
    const drum = Object.fromEntries(Object.entries(s.drum).map(([k, f]) => [k, t => f(t + start)]));
    return { ...s, drum, note: (t, ...x) => s.note(t + start, ...x), hiss: (t, ...x) => s.hiss(t + start, ...x), duck: (t, d) => s.duck(t + start, d) };
  }

  /* ════ THE FINAL SCREEN ════ */
  // the first name of each mood is the song that every theme plays in its own way
  const MOODS = { perfect: ['perfect', 'boss', 'trance', 'turbo', 'arena'], good: ['good', 'station', 'punk', 'dance'], sad: ['sad', 'rain', 'waltz'], disaster: ['disaster'] };
  const mood = (right, all) => right >= all ? 'perfect' : right >= all * .7 ? 'good' : right > 0 ? 'sad' : 'disaster';
  const KEY = 'lvrgnstds.reading.songs'; let heard = [];                       // the songs of this round, the last one at the end
  // every song of a mood plays once before one comes back, also on another day
  function choose(name){
    try { heard = JSON.parse(localStorage.getItem(KEY)) || heard; } catch { /* memory only */ }
    if(!Array.isArray(heard)) heard = [];
    const all = MOODS[name], last = heard.filter(s => all.includes(s)).at(-1);
    let left = all.filter(s => !heard.includes(s));
    if(!left.length){ heard = heard.filter(s => !all.includes(s)); left = all.filter(s => s !== last || all.length === 1); }
    const song = left[Math.floor(Math.random() * left.length)];
    heard.push(song);
    try { localStorage.setItem(KEY, JSON.stringify(heard)); } catch { /* memory only */ }
    return song;
  }
  function ending(right, all, own){
    const song = choose(mood(right, all));
    if(own[song]) own[song](); else play(song, Sound.context());
  }

  return { play, stop, score, synth, mood, choose, ending, MOODS, songs: () => SONGS, now: () => playing && playing.name };
})();
