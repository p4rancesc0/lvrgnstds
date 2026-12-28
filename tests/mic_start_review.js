// Checks shared/mic-start.js: in Chrome on a computer every word reaches the recognizer at the start of its session, and the microphone is off after every try.
// The recognizer and the microphone are false, the sound is real: the false recognizer measures when the word arrives.
//   node mic_start_review.js        BROWSER=webkit node mic_start_review.js (there it must not exist)
const path = require('path'), playwright = require('playwright'), { speaking } = require('./site_language');
const ROOT = `file://${path.join(__dirname, '..')}/`, engine = process.env.BROWSER || 'chromium';
let passed = 0; const failed = [];
const check = (ok, what) => { if (ok) passed++; else { failed.push(what); console.log('FAILED', what); } };

const FAKE = ({ mobile, old }) => {
  const f = window.fake = { mode: 'word', starts: [], tracks: [], early: 0, denied: false };
  let c; const ctx = () => c ||= new AudioContext();
  Object.defineProperty(navigator, 'userAgentData', { value: { mobile }, configurable: true });
  // f.say(after, length): a tone in the false microphone, like a voice
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => {
    if (f.denied) throw Object.assign(new Error('no'), { name: 'NotAllowedError' });
    await ctx().resume(); const out = c.createMediaStreamDestination(), tone = c.createOscillator(), room = c.createGain(), voice = c.createGain();
    tone.frequency.value = 220; room.gain.value = .001; voice.gain.value = 0; tone.connect(room).connect(out); tone.connect(voice).connect(out); tone.start();
    f.say = (after, length) => { const t = c.currentTime + after; voice.gain.setValueAtTime(.3, t); voice.gain.setValueAtTime(0, t + length); f.said = performance.now() + after * 1000; };
    f.tracks.push(...out.stream.getTracks()); return out.stream;
  } } });
  class Rec extends EventTarget {
    start(track) {
      const s = { track: !!track, at: performance.now(), lang: this.lang, arrives: null }; f.starts.push(s); this.on = true;
      if (!f.said || s.at < f.said - 30) f.early++;
      const meter = new AnalyserNode(c, { fftSize: 256 }), x = new Float32Array(256), src = c.createMediaStreamSource(new MediaStream([track])); src.connect(meter);
      setTimeout(() => { if (!this.on) return; const open = performance.now(); this.onaudiostart?.(new Event('audiostart'));
        const look = setInterval(() => { meter.getFloatTimeDomainData(x); if (s.arrives === null && Math.max(...x) > .1) s.arrives = performance.now() - open; }, 5);
        setTimeout(() => { clearInterval(look); if (!this.on) return; const r = isFinal => ({ results: [Object.assign([{ transcript: 'pad' }, { transcript: 'pat' }], { isFinal })] });
          if (f.mode !== 'nothing') this.onresult?.(r(f.mode === 'word')); this.end(); }, 900); }, 120);
    }
    end() { if (this.on) { this.on = false; this.onend?.(new Event('end')); } }
    stop() { f.stopped = true; } abort() { f.aborted = true; this.end(); }
  }
  if (!old) Rec.available = async () => 'available';
  window.SpeechRecognition = window.webkitSpeechRecognition = Rec;
};

(async () => {
  const browser = speaking(await playwright[engine].launch({ args: engine === 'chromium' ? ['--autoplay-policy=no-user-gesture-required'] : [] }));
  const open = async (page = 'games/reading/snes.html', how = { mobile: false }) => {
    const ctx = await browser.newContext(), p = await ctx.newPage(); p.on('pageerror', e => check(false, `error on the page: ${e.message}`));
    if (engine === 'chromium') await p.addInitScript(FAKE, how); await p.goto(ROOT + page); return p;
  };
  const has = p => p.evaluate(() => !!window.RecognitionFromTheStart);
  // one try; say = [seconds after the light, length] of every sound
  const listen = (p, say, cancelAfter) => p.evaluate(([say, cancelAfter]) => new Promise(ok => {
    const r = { opened: 0 }, t = performance.now(), end = async (k, v) => { r[k] = v; r.ms = performance.now() - t; await Mic.closed(); r.live = fake.tracks.filter(x => x.readyState === 'live').length; r.running = Mic.running(); ok(r); };
    Mic.listen({ onOpen: () => { r.opened++; for (const s of say) fake.say(...s); if (cancelAfter) setTimeout(() => { Mic.cancel(); end('cancelled', true); }, cancelAfter); }, onHeard: g => end('heard', g), onFail: c => end('failed', c) });
  }), [say, cancelAfter]);
  const off = (r, what) => check(r.live === 0 && !r.running, `${what}: the microphone stays on (${r.live}, ${r.running})`);

  if (engine === 'webkit') for (const page of ['games/reading/snes.html', 'games/syllables/snes.html', 'games/syllables/mic-test.html']) check(!await has(await open(page)), `${page}: this browser must keep its own recognizer`);
  else {
    for (const page of ['original', 'neon-arcade', 'gameboy', 'snes'].flatMap(w => [`games/reading/${w}.html`, `games/syllables/${w}.html`]).concat('games/syllables/mic-test.html')) check(await has(await open(page)), `${page}: does not use shared/mic-start.js`);
    check(!await has(await open(undefined, { mobile: true })), 'a phone must keep the recognizer of the browser'); check(!await has(await open(undefined, { mobile: false, old: true })), 'an old Chrome must keep the recognizer of the browser');

    await Promise.all([
      ...[.3, 1, 2.5].map(async after => {
        const p = await open(), r = await listen(p, [[after, .3]]), s = await p.evaluate(() => fake), one = s.starts[0] || {};
        check(r.heard?.join() === 'pad,pat' && r.opened === 1, `word after ${after} s: ${JSON.stringify(r)}`); off(r, `word after ${after} s`);
        check(s.starts.length === 1 && one.track && !s.early, `word after ${after} s: the recognizer must start with the voice: ${JSON.stringify(s.starts)}`);
        check(one.arrives > 60 && one.arrives < 420, `word after ${after} s: it arrives ${one.arrives} ms after the start of the session`);
        check(one.lang === 'it-IT', `language ${one.lang}`);
      }),
      (async () => { const p = await open(); await p.evaluate(() => { fake.mode = 'partial'; }); const r = await listen(p, [[.5, .3]]); check(r.heard?.[0] === 'pad', `only a partial result: ${JSON.stringify(r)}`); off(r, 'partial'); })(),
      (async () => { const p = await open(); await p.evaluate(() => { fake.mode = 'nothing'; }); const r = await listen(p, [[.5, .4]]); check(r.failed === 'no-speech' && r.ms < 3500, `a word that is not understood: ${JSON.stringify(r)}`); off(r, 'not understood');
        await p.evaluate(() => { fake.mode = 'word'; }); const again = await listen(p, [[.5, .3]]); check(again.heard?.[0] === 'pad', `the next try: ${JSON.stringify(again)}`); off(again, 'next try'); })(),
      (async () => { const p = await open(); await p.evaluate(() => { fake.mode = 'nothing'; setTimeout(() => { fake.mode = 'word'; }, 2300); }); const r = await listen(p, [[.4, .06], [2.6, .3]]); check(r.heard?.[0] === 'pad' && r.opened === 1, `a knock before the word: ${JSON.stringify(r)}`); off(r, 'knock'); })(),
      (async () => { const p = await open(), r = await listen(p, []); check(r.failed === 'no-speech' && r.ms > 8000 && r.ms < 11000 && await p.evaluate(() => fake.starts.length === 0), `nobody speaks: ${JSON.stringify(r)}`); off(r, 'nobody speaks'); })(),
      (async () => { const p = await open(), r = await listen(p, [[.2, .3]], 700); check(r.cancelled, 'cancel'); off(r, 'cancel'); await p.waitForTimeout(1200); check(await p.evaluate(() => fake.aborted === true), 'cancel must stop the recognizer'); })(),
      (async () => { const p = await open(); await p.evaluate(() => { fake.denied = true; }); const r = await listen(p, []); check(r.failed === 'not-allowed' && !r.opened, `no permission: ${JSON.stringify(r)}`); })(),
    ]);
  }
  await browser.close(); console.log(`Microphone, words at the start: ${passed} checks passed, ${failed.length} failed.`); process.exit(failed.length ? 1 : 0);
})();
