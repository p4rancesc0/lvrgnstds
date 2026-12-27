// Checks the reading game's settings, word lists, Enter key and microphone in all four themes.
//
// Usage: node tests/reading_review.js [output_folder]     default: tests/out
//        BROWSER=webkit node tests/reading_review.js     the engine of every iPad browser (npx playwright install webkit)
//        PART=1/2 node tests/reading_review.js           half of the checks: run PART=2/2 at the same time to finish sooner
//
// The microphone is a fake that copies the iPadOS 27 bug (WebKit bug 321436): after the first session it hears
// nothing, unless a phrase was spoken after it and no session was ever cut. It opens 300 ms after start().
// A pass here does not replace a test on a real iPad.
// Exit code 1 if a check fails.

const { chromium, webkit, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const SHOTS = path.join(path.resolve(process.argv[2] || path.join(__dirname, 'out')), 'reading');
fs.mkdirSync(SHOTS, { recursive: true });
const THEMES = ['original', 'neon-arcade', 'gameboy', 'snes'];
const url = t => 'file://' + path.join(__dirname, '../games/reading', t + '.html');
// iPad sizes are the page area left by the Safari and Chrome bars, down to the iPad mini
const VIEWS = { ipadP: [820, 1106], ipadL: [1180, 746], ipad9L: [1080, 720], miniP: [744, 1059], miniL: [1133, 670], phone: [390, 664] };

const fails = []; let passed = 0;
const check = (cond, msg) => { cond ? passed++ : fails.push(msg); };

const FAKE_MIC = () => {
  const m = window.fakeMic = { cuts: 0, sessions: 0, phrases: 0, fresh: false, error: null, answer: null, permission: 'granted', asked: 0, loud: 0, running: 0 };
  class Rec {
    start() {
      m.sessions++;
      const deaf = m.cuts > 0 || (m.sessions > 1 && !m.fresh);
      m.fresh = false; this.on = true; m.running++; m.lastStart = performance.now();
      setTimeout(() => { if (this.on && !m.error) { m.hears = true; this.onaudiostart?.(); } }, 300);
      setTimeout(() => {
        if (!this.on) return;
        if (m.error) { this.onerror?.({ error: m.error, message: 'fake' }); this.end(); return; }
        if (deaf) return;                                   // no result, no error, no end
        m.hears = false;
        const text = m.answer ?? G.cword.toLowerCase();
        this.onresult?.({ results: [Object.assign([{ transcript: text }], { isFinal: true })] });
        setTimeout(() => this.end(), 60);
      }, 700);
    }
    end() { if (this.on) { this.on = false; m.running--; this.onend?.(); } }
    stop() { if (this.on) { m.cuts++; this.end(); } }
    abort() { this.stop(); }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = Rec;
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { if (u.volume !== 0) m.loud++; const quiet = !m.running; setTimeout(() => { m.phrases++; if (quiet) m.fresh = true; u.onend?.(); }, 60); } } });
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => { m.asked++; if (m.permission !== 'granted') throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); return { getTracks: () => [{ stop() {} }] }; } } });
};

// Sound that iOS takes away whenever the microphone opens or the device speaks. Three ways, from mild to bad:
//   interrupted: resume() works, but only with the microphone closed
//   stuck:       the state says "running", the clock stands still until suspend() and resume()
//   dead:        only a new context works
const FAKE_SOUND = kind => {
  const s = window.fakeSound = { played: [], all: [] };
  const node = () => new Proxy(function () {}, { get: (t, k) => k in t ? t[k] : k === 'connect' ? () => {} : (t[k] = node()), apply: () => {}, set: (t, k, v) => { t[k] = v; return true; } });
  class Ctx extends EventTarget {
    constructor() { super(); this.state = 'running'; this.past = 0; this.since = performance.now(); this.sampleRate = 44100; this.destination = {}; s.all.push(this); }
    get currentTime() { return (this.past + (this.since === null ? 0 : performance.now() - this.since)) / 1000; }
    freeze() { if (this.since !== null) { this.past += performance.now() - this.since; this.since = null; } }
    to(state) { this.state = state; this.dispatchEvent(new Event('statechange')); }
    take() { this.freeze(); this.lost = kind; if (kind !== 'stuck') this.to('interrupted'); }
    suspend() { this.freeze(); if (this.lost === 'stuck') this.lost = null; this.to('suspended'); return Promise.resolve(); }
    resume() {
      if (this.lost === 'dead' || fakeMic.running) return new Promise(() => {});
      if (this.lost === 'stuck') return Promise.resolve();
      this.lost = null; if (this.since === null) this.since = performance.now(); this.to('running'); return Promise.resolve();
    }
    close() { this.freeze(); return Promise.resolve(); }
    createOscillator() { const c = this, o = node(); o.frequency = { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} };
      o.start = () => { const p = { hz: Math.round(o.frequency.value), scr: G.scr, phase: G.phase }; s.played.push(p); const look = () => { p.heard = p.heard || (c.since !== null && c.state === 'running' && s.all.at(-1) === c); }; look(); setTimeout(look, 150); };
      o.stop = () => {}; return o; }
    createBuffer(n, len) { return { getChannelData: () => new Float32Array(8) }; }
  }
  for (const k of ['createGain', 'createBiquadFilter', 'createWaveShaper', 'createBufferSource', 'createDynamicsCompressor', 'createDelay', 'createPeriodicWave']) Ctx.prototype[k] = node;
  window.AudioContext = window.webkitAudioContext = Ctx;
  const take = () => s.all.forEach(c => c.take());
  const start = SpeechRecognition.prototype.start; SpeechRecognition.prototype.start = function () { take(); start.call(this); };
  const speak = speechSynthesis.speak; speechSynthesis.speak = u => { take(); speak(u); };
};

async function open(browser, theme, opts, mic, sound) {
  const ctx = await browser.newContext(opts);
  ctx.setDefaultTimeout(8000);
  const page = await ctx.newPage();
  page.on('pageerror', e => { if (!/start the audio device/.test(e.message)) fails.push(`${theme}: JS error ${e.message}`); });   // a test machine may have no sound
  if (mic) await page.addInitScript(FAKE_MIC);
  if (sound) await page.addInitScript(FAKE_SOUND, sound);
  await page.goto(url(theme)); await page.evaluate(() => document.fonts.ready);
  return page;
}
const toSettings = async page => { await page.click('.coin-frame'); await page.waitForFunction(() => G.scr === 'settings'); await page.waitForTimeout(400); };
const fast = page => page.evaluate(() => { const s = document.getElementById('time-slider'); s.value = 1; s.dispatchEvent(new Event('input')); });
// the letter boxes have finished moving
const settled = page => page.waitForFunction(() => !document.getAnimations().some(a => a.playState === 'running' && a.effect.target?.classList.contains('l-box') && a.animationName !== 'pulse-box'));
const waitInput = page => page.waitForFunction(() => G.phase === 'input', null, { timeout: 12000 });

// Every combination of level, category and length
async function wordLists(browser, t) {
  const page = await open(browser, t, { viewport: { width: 820, height: 1180 } });
  const bad = await page.evaluate(() => {
    const out = [];
    const cats = [...document.querySelectorAll('.cat-pill')].map(p => p.dataset.cat);
    for (const d of [1, 2, 3]) for (const c of cats) for (const n of [10, 15, 20]) {
      document.querySelector('.cat-pill[data-cat=all]').click();
      document.querySelector(`.diff-pill[data-diff="${d}"]`).click();
      document.querySelector(`.wc-pill[data-wc="${n}"]`).click();
      document.querySelector(`.cat-pill[data-cat=${c}]`).click();
      const list = buildList(), have = BANK.filter(w => w.diff <= d && (c === 'all' || w.cat === c)).length;
      if (have === 0 && G.cat !== 'all') out.push(`${c}/${d}: empty category can be chosen`);
      if (have && G.cat !== c) out.push(`${c}/${d}: category refused`);
      if (!list.length || list.some(w => w.diff > d || (G.cat !== 'all' && w.cat !== G.cat))) out.push(`${c}/${d}/${n}: wrong words`);
      if (have && list.length !== Math.min(n, have)) out.push(`${c}/${d}/${n}: ${list.length} words`);
      if (have && (have < n) !== !!document.getElementById('pool-note').textContent) out.push(`${c}/${d}/${n}: short-game note is wrong`);
    }
    return out;
  });
  check(bad.length === 0, `${t} word lists: ${bad.slice(0, 3).join('; ')} (${bad.length})`);
  await page.context().close();
}

// The choice of the words (choose.js): the rules on many invented histories, then in a real game
async function choice(browser, t) {
  const page = await open(browser, t, { viewport: { width: 1180, height: 746 } }, true);
  const r = await page.evaluate(() => {
    const bad = new Set(), must = (ok, msg) => { if (!ok) bad.add(msg); }, T = 700, ans = (word, ok, shown = T, by = 'keyboard') => ({ word, ok, shown, by });
    const kind = (...l) => Choose.memory(l.map(x => ans('CASA', ...x)), T).get('CASA')?.kind, is = (got, want, msg) => must(got === want, `${msg}: ${got}`);
    is(kind([true]), 'sure', 'right once'); is(kind([false]), 'again', 'wrong once'); is(kind([false], [true]), 'shaky', 'wrong, right'); is(kind([true], [false]), 'shaky', 'right, wrong');
    is(kind([false], [true], [true]), 'sure', 'right twice'); is(kind([true], [false], [false]), 'again', 'wrong twice');
    is(kind([false, 200]), undefined, 'wrong, but shown much faster'); is(kind([true, 2000]), undefined, 'right, but shown much longer'); is(kind([true, 200]), 'sure', 'right and faster'); is(kind([false, 2000]), 'again', 'wrong and slower');

    // writing and saying are two skills: every word written well, the first 20 never understood by the microphone
    const some = BANK.slice(0, 80), told = [...some.map(w => ans(w.w, true)), ...some.map((w, i) => ans(w.w, i >= 20, T, 'mic'))], hardOnes = (speaking, h = told) => Array.from({ length: 60 }, () => Choose.plan(some, h, 10, T, speaking).items.filter(x => x.why === 'again').map(x => x.word)).flat();
    must(hardOnes(false).length === 0, 'the voice changes the words to write'); must(hardOnes(true).length >= 60 && hardOnes(true).every(w => some.indexOf(w) < 20), 'the words that were not understood do not come back');
    must(Choose.plan(some, told.slice(0, 100), 10, T, true).items.every(x => x.why === 'random'), 'the first words to say are not random');
    const heard = { word: 'RAGNO', ok: true, shown: T, by: 'keyboard', mic: [{ guesses: ['lago'] }] }; must(Choose.both(heard).map(a => `${a.by} ${a.ok}`).join() === 'mic false,keyboard true' && Choose.both({ ...heard, mic: [{ error: 'no-speech' }] }).length === 1 && Choose.both({ ...heard, by: 'mic' }).length === 1, 'said, not understood, then written');

    // words with GN go wrong: other words with GN come, the gentle ones, and the same words come back too
    must(Sounds.of('GNOCCHI').join() === 'gn,ch,double' && Sounds.of('SQUALO').join() === 'qu,s' && Sounds.of('PESCE').join() === 'sci' && Sounds.of('CAFFÈ').join() === 'double' && Sounds.of('CASA').length === 0 && Sounds.of('LUCE').join() === 'ci', `sounds: ${['GNOCCHI', 'SQUALO', 'PESCE', 'CAFFÈ', 'CASA', 'LUCE'].map(w => Sounds.of(w)).join(' ')}`);
    const gn = BANK.filter(w => Sounds.of(w.w).includes('gn')), known = gn.slice(0, 5), rest = BANK.filter(w => !gn.includes(w)).slice(0, 50), past = [...known.map(w => ans(w.w, false)), ...rest.map(w => ans(w.w, true)), ...rest.slice(0, 12).map(w => ans(w.w, true))];
    must(Choose.hardSounds(past, T)[0] === 'gn', `hard sounds: ${Choose.hardSounds(past, T)}`); must(Choose.hardSounds(rest.map(w => ans(w.w, true)), T).length === 0, 'a hard sound without mistakes');
    let alike = 0, back = 0; for (let i = 0; i < 200; i++) { const l = Choose.plan(BANK, past, 10, T).items; must(l.filter(x => x.kind === 'alike' || x.kind === 'again').length <= 4, 'too many difficult words with a hard sound'); for (const x of l) if (x.why === 'alike') { alike++; must(gn.includes(x.word) && !known.includes(x.word), 'alike, but not alike'); } else if (x.why === 'again') { back++; must(known.includes(x.word), 'again, but never wrong'); } }
    must(alike >= 250 && back >= 250, `similar words ${alike}, the same words ${back} in 200 games`);

    // at first at random, every word as often as the others
    const pool = BANK.slice(0, 40), seen = new Map(), start = pool.slice(0, 29).map(w => ans(w.w, false));
    for (let i = 0; i < 4000; i++) for (const x of Choose.plan(pool, start, 10, T).items) { seen.set(x.word, (seen.get(x.word) || 0) + 1); must(x.why === 'random', 'not random at first'); }
    must(seen.size === 40 && [...seen.values()].every(n => Math.abs(n - 1000) < 150), `random at first, but not the same for all: ${Math.min(...seen.values())}-${Math.max(...seen.values())}`);

    const difficult = x => ['again', 'shaky', 'alike'].includes(x.kind), share = { random: [0, 0], pool: [0, 0] }; let choosing = 0;
    for (let i = 0; i < 1500; i++) {
      const size = [8, 14, 60, 613][i % 4], words = [...BANK].sort(() => Math.random() - .5).slice(0, size), skill = Math.random(), count = [10, 15, 20][i % 3];
      const past = Array.from({ length: 30 + Math.floor(Math.random() * 300) }, () => { const w = words[Math.floor(Math.random() * size)]; return ans(w.w, Math.random() < (w.w.charCodeAt(1) % 3 ? skill : skill / 2)); });
      const f = Choose.form(past), [hard, random] = Choose.MIX.find(([v]) => f < v)[1].map(n => Math.round(n * count / 10)), { items, spare } = Choose.plan(words, past, count, T), n = Math.min(count, size);
      must(items.length === n && new Set(items.map(x => x.word)).size === n && items.every(x => words.includes(x.word)), 'wrong number of words, or a word twice');
      must(spare.every(x => x.kind === 'sure' && !items.some(y => y.word === x.word)), 'wrong reserve');
      const D = items.filter(difficult).length, E = n - D, next = items.some((x, k) => k && difficult(x) && difficult(items[k - 1]));
      if (E >= 2) must(!difficult(items[0]) && !difficult(items.at(-1)), 'a difficult word first or last');
      if (E >= 2 && D <= E - 1) must(!next, 'two difficult words in a row');
      { const byChance = items.filter(x => x.why === 'random' && difficult(x)).length; const m = Choose.memory(past, T), ok = words.filter(w => !past.slice(-10).some(a => a.word === w.w) && !['again', 'shaky'].includes(m.get(w.w)?.kind)).length; if (ok >= count) must(D <= Math.max(hard, byChance), 'too many difficult words'); } if (size >= 60) must(items.filter(x => x.why === 'random').length === random, 'wrong number of random words');
      if (size === 613) { choosing += items.some(x => x.why !== 'random'); const m = Choose.memory(past, T), recent = new Set(past.slice(-10).map(a => a.word)); must(!items.some(x => recent.has(x.word.w)), 'a word comes back at once');
        const free = words.filter(w => !recent.has(w.w)); share.pool[0] += free.filter(w => m.has(w.w) && m.get(w.w).kind !== 'sure').length / free.length; share.pool[1]++; const l = items.filter(x => x.why === 'random'); share.random[0] += l.filter(difficult).length; share.random[1] += l.length; }
    }
    const a = share.random[0] / share.random[1], b = share.pool[0] / share.pool[1];
    must(Math.abs(a - b) < .05, `the random words are not a fair sample: ${a.toFixed(3)} difficult, ${b.toFixed(3)} in the pool`); must(choosing > 350, `it hardly ever chooses: ${choosing} of 375`);
    return [...bad];
  });
  check(r.length === 0, `${t} choice of the words: ${r.join('; ')}`);

  // a history on this device: 30 words right, 8 wrong twice. Another player had it the other way round
  await page.evaluate(async () => {
    Player.set('Anna Prova'); const easy = BANK.filter(w => w.diff === 1), at = d => Results.now(new Date(Date.now() - d * 864e5));
    const game = (player, days, list) => { const g = Results.create('reading/flash', '1.6.0', player, {}); g.start = at(days); g.answers = list.map(([w, ok]) => ({ word: w.w, cat: w.cat, level: 1, shown: 700, by: 'keyboard', got: w.w, ok })); return Results.save(g); };
    const bad = easy.slice(0, 8), good = easy.slice(8, 38);
    await game('Anna Prova', 3, [...bad, ...good].map(w => [w, !bad.includes(w)])); await game('ANNA  PRÒVA', 2, [...bad.map(w => [w, false]), ...good.map(w => [w, true])]);
    await game('Bruno', 1, [...bad.map(w => [w, true]), ...good.map(w => [w, false])]); await Choose.load(); G.readyMs = 60;
  });
  await toSettings(page); await page.evaluate(() => { G.dt = .7; }); await page.click('#btn-start');
  const plan = await page.evaluate(() => ({ why: G.words.map((_, i) => Choose.why(i)), bad: G.words.map(w => BANK.filter(b => b.diff === 1).slice(0, 8).includes(w)), form: G.words.length }));
  check(plan.why.length === 10 && plan.bad.filter(Boolean).length + plan.why.filter(w => w === 'alike').length === 4 && plan.why.every((w, i) => w !== 'again' || plan.bad[i]) && plan.why.filter(w => w === 'random').length >= 4 && plan.why[0] !== 'again' && plan.why[9] !== 'again', `${t}: chosen from the history: ${JSON.stringify(plan)}`);
  // wrong answers: an easy word must follow a difficult one, and two mistakes
  const story = [];
  for (let i = 0; i < 7; i++) {
    await page.waitForFunction(i => G.phase === 'input' && G.idx === i, i, { timeout: 15000 });
    story.push(await page.evaluate(() => { const hard = BANK.filter(b => b.diff === 1).slice(0, 8).includes(G.words[G.idx]), why = Choose.why(G.idx); G.typed = 'X'; checkAnswer(); return { hard, why }; }));
  }
  check(story.every((x, i) => !i || !(i >= 2 || story[i - 1].hard) || !x.hard || x.why === 'random'), `${t}: after mistakes a difficult word comes again: ${JSON.stringify(story)}`);
  const saved = await page.evaluate(async () => (await Results.all()).at(-1).answers.map(a => a.why)); check(JSON.stringify(saved) === JSON.stringify(story.map(x => x.why)), `${t}: the reason is not recorded: ${saved}`);
  check(await page.evaluate(() => new Set(G.words).size === 10 && G.words.every(Boolean)), `${t}: a word twice after the change`);
  await page.context().close();
}

// Start button and answer modes visible, no tiny text, on every screen size
async function settingsLayout(browser, t, view) {
  const [width, height] = VIEWS[view];
  const page = await open(browser, t, { viewport: { width, height } }, true); await toSettings(page);
  await page.click('#im-mic');
  const r = await page.evaluate(() => {
    const box = s => document.querySelector(s).getBoundingClientRect();
    const start = box('#btn-start'), modes = box('.im-pill'), inner = document.querySelector('.settings-inner');
    const hit = document.elementFromPoint(start.left + start.width / 2, start.top + start.height / 2);
    const texts = [...document.querySelectorAll('#screen-settings *')].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
    return { start: start.top >= 0 && start.bottom <= innerHeight && !!hit.closest('#btn-start'), modes: modes.top >= 0 && modes.bottom <= start.top,
      small: texts.filter(e => parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.className || e.tagName),
      cut: texts.filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.textContent.trim().slice(0, 16)), wide: document.documentElement.scrollWidth > innerWidth, scroll: inner.scrollHeight - inner.clientHeight };
  });
  check(r.start, `${t} ${view}: start button is not visible`);
  check(r.modes, `${t} ${view}: answer modes are not visible without scrolling`);
  check(!r.small.length, `${t} ${view}: text below 12px: ${r.small}`);
  check(!r.cut.length && !r.wide, `${t} ${view}: cut text: ${r.cut}`);
  // no scrollbar anywhere: an iPad shows everything, a phone fades the edge where there is more
  const s = await page.evaluate(async () => {
    const i = document.querySelector('.settings-inner'), has = async c => { for (let k = 0; k < 40 && !i.classList.contains(c); k++) await new Promise(r => setTimeout(r, 50)); };
    const out = { over: i.scrollHeight - i.clientHeight, bar: i.offsetWidth - i.clientWidth, style: getComputedStyle(i).scrollbarWidth, top: i.className };
    if (out.over > 0) { i.scrollTop = 1e4; await has('more-above'); out.end = i.className; i.scrollTop = 0; await has('more-below'); } return out;
  });
  check(s.bar === 0 && s.style === 'none', `${t} ${view}: the settings show a scrollbar`);
  if (view !== 'phone') check(s.over <= 0, `${t} ${view}: the settings need ${s.over} px of scrolling`);
  else check(/below/.test(s.top) && !/above/.test(s.top) && /above/.test(s.end) && !/below/.test(s.end), `${t} ${view}: no hint that there is more: "${s.top}" then "${s.end}"`);
  await page.screenshot({ path: path.join(SHOTS, `${t}_${view}_settings.png`) });
  await page.context().close();
}

// Enter after a real click on the start button, on the FIRST word, in every mode
async function enterKey(browser, t, mode) {
  const page = await open(browser, t, { viewport: { width: 1280, height: 900 } }, true); await toSettings(page);
  await page.click(`.im-pill[data-im=${mode}]`); await fast(page); await page.click('#btn-start');
  await page.waitForTimeout(500); await page.keyboard.press('Enter');          // must do nothing during the countdown
  await waitInput(page); await page.waitForTimeout(150);
  if (mode === 'mic') { await page.click('#mic-btn'); await page.waitForFunction(() => G.typed); }
  else { await page.keyboard.type('X'); await page.click('#btn-back'); await page.keyboard.type(await page.evaluate(() => stripAccents(G.cword))); }
  await page.keyboard.press('Enter'); await page.waitForTimeout(100);
  const r = await page.evaluate(() => ({ scr: G.scr, n: G.results.length, ok: G.results[0]?.ok }));
  check(r.scr === 'game' && r.n === 1 && r.ok, `${t} ${mode}: Enter on the first word gives ${JSON.stringify(r)}`);
  await page.context().close();
}

// Four spoken words in a row on a fake iPad with the iPadOS 27 bug
async function micOnIpad(browser, t) {
  const page = await open(browser, t, { ...devices['iPad Pro 11'] }, true);
  await page.tap('.coin-frame'); await page.waitForFunction(() => G.scr === 'settings'); await page.waitForTimeout(400);
  await page.tap('#im-mic');
  const testMic = async () => { await page.tap('#mic-check-btn'); await page.waitForFunction(() => !document.getElementById('mic-check-btn').disabled); return page.innerText('#mic-check-out'); };

  await page.evaluate(() => { fakeMic.error = 'service-not-allowed'; });
  check((await testMic()).includes('Dettatura'), `${t}: no help when speech recognition is blocked`);
  check((await page.innerText('#mic-check-tech')).includes('service-not-allowed'), `${t}: the error code is not shown`);
  await page.tap('#mic-check-btn'); await page.waitForFunction(() => fakeMic.asked === 1);
  check((await page.innerText('#mic-check-out')).includes('Permesso dato'), `${t}: the permission step does not work`);
  await page.evaluate(() => { fakeMic.error = null; fakeMic.answer = 'ciao'; });
  check((await testMic()).includes('Ti sento'), `${t}: the microphone test does not pass`);
  await page.screenshot({ path: path.join(SHOTS, `${t}_mic_test.png`) });

  await page.evaluate(() => { fakeMic.answer = null; G.readyMs = 60; }); await fast(page); await page.tap('#btn-start');
  for (let i = 1; i <= 4; i++) {
    await waitInput(page); await page.waitForTimeout(120);
    // the light must tell the truth: off, then opening, then on only when the device hears
    const light = () => page.evaluate(() => ['opening', 'listening'].filter(c => document.getElementById('mic-btn').classList.contains(c)).join());
    const colour = () => page.evaluate(() => getComputedStyle(document.getElementById('mic-btn')).backgroundColor);
    const off = await colour();
    const before = await light();
    await page.evaluate(() => { window.tapped = 0; document.getElementById('mic-btn').addEventListener('click', () => { window.tapped = performance.now(); }, { once: true, capture: true }); });
    await page.tap('#mic-btn'); const opening = await light();
    await page.waitForFunction(() => fakeMic.hears); const on = await light();
    if (i === 1) { await page.waitForTimeout(200); await page.screenshot({ path: path.join(SHOTS, `${t}_mic_on.png`) }); }
    check(before === '' && opening === 'opening' && on === 'listening', `${t}: microphone light ${[before, opening, on]}`);
    const wait = await page.evaluate(() => Math.round(fakeMic.lastStart - tapped));
    check(wait < 100, `${t}: the microphone starts ${wait} ms after the tap`);
    const heard = await page.waitForFunction(() => G.typed, null, { timeout: 5000 }).then(() => true, () => false);
    check(heard, `${t}: word ${i} was not heard`); if (!heard) break;
    const dark = await page.waitForFunction(c => { const b = document.getElementById('mic-btn'); return !b.matches('.opening, .listening') && getComputedStyle(b).backgroundColor === c; }, off, { timeout: 2000 }).then(() => true, () => false);
    check(dark, `${t}: the microphone light stays on after the answer`);
    await page.tap('#btn-confirm'); await page.waitForFunction(i => G.results.length === i, i);
  }
  const r = await page.evaluate(() => ({ cuts: fakeMic.cuts, loud: fakeMic.loud, ok: G.results.every(x => x.ok) }));
  check(r.cuts === 0, `${t}: a listening session was cut ${r.cuts} times`);
  check(r.loud === 0, `${t}: the device spoke aloud ${r.loud} times`);
  check(r.ok, `${t}: a spoken word was marked wrong`);

  // a longer word must not look like the right one
  await waitInput(page); await page.waitForTimeout(120);
  await page.evaluate(() => { fakeMic.answer = G.cword.toLowerCase() + 'stro'; });
  await page.tap('#mic-btn'); await page.waitForFunction(() => G.typed);
  check((await page.innerText('#boxes-row')).trim() === '', `${t}: a longer word looks like the right one`);
  await page.evaluate(() => { fakeMic.error = 'no-speech'; }); await page.tap('#mic-btn');
  await page.waitForSelector('.mic-status.err'); await page.screenshot({ path: path.join(SHOTS, `${t}_mic_error.png`) });

  // to the keyboard and back, and the choice stays for the next word
  const mode = async () => (await page.isVisible('#kb') ? 'keyboard' : '') + (await page.isVisible('#mic-zone') ? 'mic' : '');
  await page.tap('#mode-switch'); check(await mode() === 'keyboard', `${t}: cannot switch to the keyboard`);
  const fits = await page.evaluate(() => { const b = document.getElementById('mode-switch').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; });
  check(fits, `${t}: the way back to the microphone is off screen`);
  await page.screenshot({ path: path.join(SHOTS, `${t}_mic_to_keyboard.png`) });
  for (const c of await page.evaluate(() => [...stripAccents(G.cword)])) await page.tap(`.kb-key[data-k=${c}]`);
  await page.tap('#btn-confirm'); await page.waitForFunction(() => G.results.length === 5);
  await waitInput(page); await page.waitForTimeout(120); check(await mode() === 'keyboard', `${t}: the keyboard is gone on the next word`);
  await page.tap('#mode-switch'); check(await mode() === 'mic', `${t}: cannot go back to the microphone`);
  await page.evaluate(() => { fakeMic.error = fakeMic.answer = null; }); await page.waitForTimeout(150);
  await page.tap('#mic-btn');
  check(await page.waitForFunction(() => G.typed === stripAccents(G.cword), null, { timeout: 5000 }).then(() => true, () => false), `${t}: the microphone is deaf after going back to it`);
  await page.tap('#mode-switch');      // leave on the keyboard: a new game must start with the microphone
  await page.evaluate(() => { show('settings'); document.getElementById('btn-start').click(); });
  check(await page.evaluate(() => G.im) === 'mic', `${t}: a new game forgets the microphone`);
  await page.context().close();
}

// 3, 2, 1 before the next word: after a right and a wrong answer, with nothing else moving, and not before the end
async function countdown(browser, t) {
  const page = await open(browser, t, { viewport: { width: 820, height: 1180 } }); await toSettings(page); await fast(page);
  check(!await page.isVisible('#mode-switch'), `${t}: the microphone switch shows without the microphone`);
  await page.evaluate(() => {
    window.log = [];
    // the number has its own area above everything, and the word box is already where the word will be
    window.stageTop = () => Math.round(document.getElementById('word-stage').getBoundingClientRect().top);
    const above = () => { const n = document.getElementById('ready-num').getBoundingClientRect(); return n.top >= 0 && n.bottom + 8 <= document.querySelector('.g-hud').getBoundingClientRect().top; };
    new MutationObserver(() => { const n = document.getElementById('ready-num'); if (!n.hidden) log.push([n.textContent, performance.now(), document.getElementById('word-display').textContent, fx.count(), G.phase, above(), stageTop()]); })
      .observe(document.getElementById('ready-num'), { childList: true, attributes: true, attributeFilter: ['hidden'] });
  });
  await page.click('#btn-start'); await waitInput(page);
  check(await page.evaluate(() => log.length) === 0, `${t}: two countdowns before the first word`);
  for (const right of [true, false]) {
    await page.evaluate(() => { log.length = 0; G.words.length = 3; });
    await page.keyboard.type(await page.evaluate(r => r ? stripAccents(G.cword) : 'X', right)); await page.keyboard.press('Enter');
    await page.waitForFunction(() => G.phase === 'ready' && document.getElementById('ready-num').textContent === '2');
    if (right) await page.screenshot({ path: path.join(SHOTS, `${t}_ready.png`) });
    await page.waitForFunction(() => G.phase === 'showing');
    const r = await page.evaluate(() => ({ seen: [...new Set(log.map(l => l[0]))].join(''), ms: performance.now() - log[0][1], clean: log.every(l => l[2] === '' && l[3] === 0 && l[4] === 'ready'), hidden: document.getElementById('ready-num').hidden, above: log.every(l => l[5]), moved: Math.max(...log.map(l => Math.abs(l[6] - stageTop()))) }));
    check(r.above, `${t}: the countdown is not in its own area above the header`);
    check(r.moved === 0, `${t}: the word box moves ${r.moved} px between the countdown and the word`);
    check(r.seen === '321' && r.ms > 1650 && r.ms < 2600 && r.clean && r.hidden, `${t}: countdown after a ${right ? 'right' : 'wrong'} answer: ${JSON.stringify(r)}`);
    await waitInput(page); await page.waitForTimeout(120);
  }
  await page.evaluate(() => { log.length = 0; }); await page.keyboard.type('X'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => G.scr === 'final'); check(await page.evaluate(() => log.length) === 0, `${t}: countdown before the final screen`);
  await page.context().close();
}

// Nothing may flicker: few things move at once, and the feedback keeps its colours while it fades out
async function smooth(browser, t) {
  const page = await open(browser, t, { viewport: { width: 820, height: 1106 } }); await toSettings(page); await fast(page);
  const moving = () => page.evaluate(() => new Set(document.getAnimations().filter(a => a.playState === 'running' && a.effect.target && getComputedStyle(a.effect.target).visibility === 'visible').map(a => a.effect.target)).size);
  await page.click('#btn-start'); await waitInput(page);
  await page.keyboard.type(await page.evaluate(() => stripAccents(G.cword)));
  await page.evaluate(() => { window.seen = []; (function look() { const f = document.getElementById('fb-layer'), c = getComputedStyle(f);
    if (c.visibility === 'visible' && +c.opacity > 0) seen.push(c.backgroundColor + c.backgroundImage); if (G.phase !== 'showing') requestAnimationFrame(look); })(); });
  await settled(page);
  await page.keyboard.press('Enter'); await page.waitForTimeout(60);
  const n = await moving(), pieces = await page.evaluate(() => fx.count());
  check(n <= 6, `${t}: ${n} elements move at the same time after a right answer`);
  check(pieces === 77 && await page.locator('#effects-layer *').count() === 1, `${t}: the party is not drawn on one canvas (${pieces} pieces)`);
  await page.waitForFunction(() => G.phase === 'ready');
  check(await page.evaluate(() => fx.count()) === 0, `${t}: confetti still falling when the countdown starts`);
  await page.waitForFunction(() => G.phase === 'showing');
  const looks = await page.evaluate(() => [...new Set(seen)]);
  check(looks.length === 1 && !looks[0].startsWith('rgba(0, 0, 0, 0)none'), `${t}: the feedback background changes while visible: ${looks.join(' / ')}`);
  check(await moving() <= 3, `${t}: ${await moving()} elements move while the player reads the word`);
  await page.context().close();
}

// The header, the countdown and the microphone on every screen size
async function gameLayout(browser, t) {
  const page = await open(browser, t, { ...devices['iPad Pro 11'] }, true); await page.tap('.coin-frame'); await page.waitForFunction(() => G.scr === 'settings'); await page.waitForTimeout(400);
  await page.tap('#im-mic'); await fast(page); await page.waitForTimeout(300); await page.tap('#btn-start'); await waitInput(page); await page.waitForTimeout(400);
  await page.evaluate(() => { micLight('listening'); document.getElementById('mic-status').textContent = 'PARLA!'; document.getElementById('mic-status').classList.add('on');
    document.getElementById('word-num').textContent = 10; document.getElementById('hud-score').textContent = '⭐ 10'; });
  const everySize = async (what, look) => { for (const [size, [width, height]] of Object.entries(VIEWS)) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(90); await look(`${t} ${size}, ${what}`); } };
  const header = name => page.evaluate(() => ['CASA', 'SENTIMENTI'].map(c => { const e = document.getElementById('hud-cat'), old = e.textContent; e.textContent = c;
    const r = x => document.querySelector(x).getBoundingClientRect(), a = r('#hud-cat'), g = r('.game-inner'), hit = b => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const o = { off: Math.round(Math.abs(a.left + a.width / 2 - g.left - g.width / 2)), hit: hit(r('.hud-prog')) || hit(r('.hud-score')),
      sides: Math.abs(r('.hud-prog').left - g.left) <= 3 && Math.abs(r('.hud-score').right - g.right) <= 3 && r('.hud-prog').height < 30 }; e.textContent = old; return o; }))
    .then(l => check(l.every(o => o.off <= 1 && !o.hit && o.sides), `${name}: the category is not in the middle, or the texts at its sides are out of place: ${JSON.stringify(l)}`));
  await everySize('listening', async name => {
    await header(name);
    const m = await page.evaluate(() => {
      const b = document.getElementById('mic-btn'), r = b.getBoundingClientRect(), ring = getComputedStyle(b, '::after');
      const wave = b.getAnimations({ subtree: true }).find(a => a.animationName === 'mic-ring');
      const grow = Math.max(...wave.effect.getKeyframes().map(k => +(/scale\(([\d.]+)\)/.exec(k.transform) || [0, 1])[1]));
      const reach = (r.height / 2 - parseFloat(ring.top) - 5) * grow - r.height / 2;      // the button has a border of 5px
      const text = document.createRange(); text.selectNodeContents(document.getElementById('mic-status'));
      const bottom = Math.max(...[...document.querySelectorAll('.l-box')].map(x => x.getBoundingClientRect().bottom)), low = document.getElementById('mode-switch').getBoundingClientRect().bottom;
      return { reach, above: r.top - reach - bottom, below: text.getBoundingClientRect().top - r.bottom - reach, top: document.querySelector('.g-hud').getBoundingClientRect().top, end: innerHeight - low };
    });
    check(m.reach >= 12 && m.above >= 8 && m.below >= 0, `${name}: the waves touch the letters or the text: ${JSON.stringify(m)}`);
    check(m.top >= 0 && m.end >= 0, `${name}: the game does not fit: ${JSON.stringify(m)}`);
  });
  await page.screenshot({ path: path.join(SHOTS, `${t}_listening_phone.png`) });
  // CONFERMA and the red button are easy to touch, with the microphone and with the keyboard
  const buttons = name => page.evaluate(() => { const r = x => document.querySelector(x).getBoundingClientRect(), ok = r('#btn-confirm'), red = r('#btn-back'), c = document.getElementById('btn-confirm');
    const text = document.createRange(); text.selectNodeContents(c); const w = text.getBoundingClientRect();
    return { ok: [ok.width, ok.height], red: [red.width, red.height], gap: ok.left - red.right, cut: w.width > ok.width - 16 || w.height > ok.height - 8, end: innerHeight - ok.bottom, top: r('.g-hud').top, left: red.left, right: innerWidth - ok.right }; })
    .then(b => check(b.ok[0] >= 240 && b.ok[1] >= 60 && b.red[0] >= 72 && b.red[1] >= 60 && b.gap >= 16 && !b.cut && b.end >= 0 && b.top >= 0 && b.left >= 0 && b.right >= 0, `${name}: CONFERMA or the red button is too small or does not fit: ${JSON.stringify(b)}`));
  await everySize('microphone buttons', buttons);
  await page.tap('#mode-switch'); await page.waitForFunction(() => G.im !== 'mic');
  await everySize('keyboard buttons', async name => { await buttons(name); check(await page.evaluate(() => innerHeight - document.getElementById('mode-switch').getBoundingClientRect().bottom) >= 0, `${name}: the switch to the microphone is outside the screen`); });
  await page.setViewportSize({ width: 1133, height: 670 }); await page.waitForTimeout(90); await page.screenshot({ path: path.join(SHOTS, `${t}_keyboard_mini.png`) });
  await page.evaluate(() => { micLight(''); G.readyMs = 3000; G.idx = 1; G.words.length = 3; getReady(); });
  await everySize('countdown', async name => {
    await header(name);
    const c = await page.evaluate(() => { const r = x => document.querySelector(x).getBoundingClientRect(); return { phase: G.phase, top: r('#ready-num').top, gap: r('.g-hud').top - r('#ready-num').bottom, word: document.getElementById('word-display').textContent }; });
    check(c.phase === 'ready' && c.top >= 0 && c.gap >= 8 && c.word === '', `${name}: ${JSON.stringify(c)}`);
  });
  await page.screenshot({ path: path.join(SHOTS, `${t}_countdown_phone.png`) });
  await page.context().close();
}

// The drawn icons replace the big emoji everywhere, and the emoji comes back if a picture is missing
async function icons(browser, t) {
  const page = await open(browser, t, { viewport: { width: 1180, height: 746 } });
  const at = where => page.evaluate(q => [...document.querySelectorAll(q)].map(e => ({ alt: [...e.querySelectorAll('img.icon')].map(i => i.alt).join(''), drawn: [...e.querySelectorAll('img.icon')].every(i => i.complete && i.naturalWidth > 100 && i.getBoundingClientRect().width > 12),
    size: Math.round(e.querySelector('img.icon')?.getBoundingClientRect().height || 0), text: e.textContent.trim() })), where);
  const is = async (where, alt, text = '') => { const l = await at(where); check(l.map(x => x.alt).join('') === alt && l.every(x => x.drawn && x.text === text), `${t}: icons in ${where}: ${JSON.stringify(l)}`); };
  await page.waitForLoadState('load'); await is('.coin-spin', '🪙');
  await toSettings(page); await is('.diff-pill[data-diff] .ico', '🌱⚡🔥'); await fast(page);
  await page.click('#btn-start'); await page.evaluate(() => { G.words.length = 2; });
  const words = await page.evaluate(() => ({ given: BANK.filter(x => categoryLabel(x) === '???').map(x => x.w).sort().join(' '), shown: categoryLabel(BANK.find(x => x.w === 'GATTO')), leaks: BANK.filter(x => categoryLabel(x).includes(x.w.slice(0, 4))).length }));
  check(words.given === 'ANIMALE CASA CIBO CORPO SCUOLA VIAGGIO' && words.shown === 'ANIMALI' && words.leaks === 0, `${t}: categories that give the word away: ${JSON.stringify(words)}`);
  await page.evaluate(() => { G.words[1] = BANK.find(x => x.w === 'CASA'); });
  await waitInput(page); await page.keyboard.type(await page.evaluate(() => stripAccents(G.cword))); await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.getElementById('fb-layer').classList.contains('show')); await is('#fb-icon', '⭐'); await is('#hud-score', '⭐', '1');
  await waitInput(page); check(await page.textContent('#hud-cat') === '???', `${t}: the category CASA shows for the word CASA`);
  await page.keyboard.type('X'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.getElementById('fb-layer').classList.contains('show')); await is('#fb-icon', '💪');
  await page.waitForFunction(() => G.scr === 'final'); await page.waitForTimeout(100);
  for (const [score, badge, stars] of [[10, '🏆', 5], [8, '🥇', 4], [6, '🥈', 3], [0, '💪', 1]]) {
    await page.evaluate(s => { G.score = s; G.words = BANK.slice(0, 10); showFinal(); }, score); await is('#fin-badge', badge); await is('#fin-stars', '⭐'.repeat(stars));
    if (score === 8) await page.screenshot({ path: path.join(SHOTS, `${t}_final_icons.png`) });
  }
  await page.context().close();
  const ctx = await browser.newContext(), bare = await ctx.newPage(); await bare.route(/\/icons\//, r => r.abort()); await bare.goto(url(t)); await bare.waitForTimeout(400);
  check(await bare.textContent('.coin-spin') === '🪙', `${t}: no emoji when the pictures cannot be loaded`); await ctx.close();
}

// Every sound of a game played with the microphone must be heard, whatever iOS does to the sound
async function soundAfterMic(browser, t, kind) {
  const page = await open(browser, t, { ...devices['iPad Pro 11'] }, true, kind);
  const name = `${t} (${kind})`;
  await page.tap('.coin-frame'); await page.waitForFunction(() => G.scr === 'settings'); await page.waitForTimeout(400);
  await page.tap('#im-mic'); await page.evaluate(() => { fakeMic.answer = 'ciao'; }); await page.waitForTimeout(700);
  const heard = () => page.evaluate(() => fakeSound.played.splice(0).filter(p => p.heard).map(p => p.hz));
  await heard(); await page.tap('#mic-check-btn');
  await page.waitForFunction(() => document.getElementById('mic-check-tech').textContent.includes('suono'), null, { timeout: 6000 }); await page.waitForTimeout(500);
  check((await heard()).length >= 4, `${name}: no jingle after the microphone test`);

  await page.evaluate(() => { fakeMic.answer = null; }); await fast(page); await page.tap('#btn-start');
  await page.evaluate(() => { G.words.length = 2; });
  await page.waitForFunction(() => G.scr === 'game'); await page.waitForTimeout(200);
  const steps = [[523], [659], [784], [1046, 1047]], has = (list, hz) => hz.some(x => list.includes(x));
  let list = await heard();
  check(steps.every(s => has(list, s)), `${name}: first countdown, heard only ${list}`);
  for (const i of [1, 2]) {
    await waitInput(page); await page.waitForTimeout(700); await heard();
    await page.tap('#mic-btn'); await page.waitForFunction(() => G.typed); await page.waitForTimeout(900);     // reads the word, then confirms
    await heard(); await page.tap('#btn-confirm'); await page.waitForTimeout(700);
    list = await heard(); check(list.length >= 4, `${name}: word ${i}, no jingle after a right answer: ${list}`);
    if (i === 2) break;
    await page.waitForFunction(() => G.phase === 'showing'); list = await heard();
    check(steps.slice(0, 3).every(s => has(list, s)), `${name}: countdown before word 2, heard only ${list}`);
  }
  await page.waitForFunction(() => G.scr === 'final'); await page.waitForTimeout(1500);
  check((await heard()).length > 5, `${name}: no music at the end`);
  await page.context().close();
}

// The word is there or it is not: never half visible, for the chosen time, also the first word of a game. The game knows the real time
async function exactTime(browser, t, again = 3) {
  const page = await open(browser, t, { viewport: { width: 1180, height: 746 } }), times = [.1, .3, .7], seen = [];
  await page.evaluate(dt => {
    window.log = []; const w = document.getElementById('word-display'), stage = document.getElementById('word-stage');
    const after = new MessageChannel();                        // looks when everything of this refresh is done
    after.port1.onmessage = ({ data }) => { let o = w.textContent ? 1 : 0;
      for (let e = w; o && e; e = e.parentElement) { const c = getComputedStyle(e); o *= c.visibility === 'hidden' ? 0 : +c.opacity; }
      log.push([data, o, G.idx, Math.round(stage.getBoundingClientRect().top)]); };
    requestAnimationFrame(function look(now) { after.port2.postMessage(now); requestAnimationFrame(look); });
    show('settings'); G.dt = dt; G.wc = 5; G.readyMs = 60; startGame(); G.words.length = 3; }, times[0]);
  for (let i = 0; i < 3; i++) {
    await page.waitForFunction(i => G.phase === 'input' && G.idx === i, i); seen.push(await page.evaluate(() => ({ ...G.shown, left: document.getElementById('word-display').textContent })));
    await page.evaluate(dt => { G.dt = dt; G.typed = 'X'; checkAnswer(); }, times[i + 1] || 1);
  }
  const real = await page.evaluate(() => [0, 1, 2].map(i => { const f = log.map((l, k) => [l[1], (log[k + 1] || l)[0] - l[0], l[2], l[3]]).filter(l => l[2] === i && l[0] > 0);
    return { ms: f.reduce((a, l) => a + l[1], 0), steps: f.map(l => Math.round(l[1])), faint: f.filter(l => l[0] < 1).length, places: new Set(f.map(l => l[3])).size }; }));
  await page.context().close();
  let calm = 0;
  real.forEach((r, i) => {
    const want = times[i] * 1000, long = Math.max(...r.steps), regular = long < 1.6 * seen[i].frame, all = `${t}, ${times[i]} s: game ${JSON.stringify(seen[i])}, screen ${JSON.stringify(r)}`; calm += regular;
    check(r.faint === 0 && r.places === 1, `the word fades or its box moves. ${all}`);
    check(Math.abs(r.ms - seen[i].ms) < 3 && seen[i].left === '', `the measured time is wrong. ${all}`);
    // it disappears on the refresh nearest to the chosen time. When the computer is too busy to refresh regularly, on the first one that comes
    check(seen[i].ms > want - long && (regular ? seen[i].ms < want + long : r.ms - r.steps.at(-1) < want), `wrong time. ${all}`);
  });
  if (!calm && again) return exactTime(browser, t, again - 1);       // something else keeps the computer busy: try again
  check(calm > 0, `${t}: this computer was too busy to check the time of the word`);
}

// Every answer is written down with its times, for the keyboard, the drawn keyboard and the microphone, and the player sees nothing of it
async function recording(browser, t) {
  const page = await open(browser, t, { viewport: { width: 1180, height: 746 } }, true);
  const saved = () => page.evaluate(() => Results.all());
  await page.evaluate(() => { Player.set('Anna Prova'); G.readyMs = 60; }); await toSettings(page);
  await page.evaluate(() => { const s = document.getElementById('time-slider'); s.value = 3; s.dispatchEvent(new Event('input')); });
  await page.click('#btn-start'); await page.evaluate(() => { G.words = ['CASA', 'CAFFÈ', 'LUNA'].map(w => BANK.find(b => b.w === w)); });

  await waitInput(page); await page.waitForTimeout(400);
  await page.keyboard.type('CASO', { delay: 60 }); await page.keyboard.press('Backspace'); await page.waitForTimeout(150); await page.keyboard.type('E'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => G.results.length === 1); await page.waitForTimeout(150);
  let [g, ...more] = await saved(), a = g?.answers[0];
  check(more.length === 0 && g?.answers.length === 1 && g.end === null, `${t}: an answer is not saved at once: ${JSON.stringify(g)}`);
  check(g.v === 1 && g.exercise === 'reading/flash' && /^\d+\.\d+\.\d+$/.test(g.app) && g.player === 'Anna Prova' && Math.abs(Date.parse(g.start) - Date.now()) < 30000 && /[+-]\d\d:\d\d$/.test(g.start), `${t}: wrong envelope: ${JSON.stringify({ ...g, answers: 0 })}`);
  check(JSON.stringify(g.settings) === JSON.stringify({ theme: t, level: 1, category: 'all', words: 10, time: 300, input: 'keyboard' }), `${t}: wrong settings: ${JSON.stringify(g.settings)}`);
  const all = JSON.stringify(a);
  check(a.word === 'CASA' && a.cat === 'casa' && a.level === 1 && a.got === 'CASE' && a.ok === false && a.by === 'keyboard' && a.keys === 'CASO<E' && a.key_at.length === 6, `${t}: wrong answer: ${all}`);
  check(a.want === 300 && a.shown > 250 && a.frames > 0 && a.first === a.key_at[0] && a.first > 380 && a.first < 1500 && a.total >= a.key_at[5] && a.key_at.every((x, i) => !i || x >= a.key_at[i - 1]) && a.key_at[5] - a.key_at[4] > 120 && a.at > 3000, `${t}: wrong times: ${all}`);

  await waitInput(page); await page.keyboard.type('caffe'); await page.keyboard.press('Enter'); await page.waitForFunction(() => G.results.length === 2); await page.waitForFunction(() => G.scr === 'game' && G.phase === 'input' && G.idx === 2);
  await page.reload(); g = (await saved())[0];
  check(g.answers.length === 2 && g.answers[1].ok && g.answers[1].word === 'CAFFÈ' && g.end === null, `${t}: a game left halfway is lost: ${JSON.stringify(g.answers[1])}`);

  await page.evaluate(() => { G.readyMs = 60; }); await toSettings(page); await fast(page); await page.click('#im-mic'); await page.click('#btn-start'); await page.evaluate(() => { G.words = ['CASA', 'LUNA'].map(w => BANK.find(b => b.w === w)); fakeMic.error = 'no-speech'; });
  await waitInput(page); await page.click('#mic-btn'); await page.waitForFunction(() => !Mic.listening());
  await page.evaluate(() => { fakeMic.error = null; fakeMic.fresh = true; fakeMic.answer = 'la cassa'; }); await page.click('#mic-btn'); await page.waitForFunction(() => G.typed); await page.click('#btn-confirm');
  await waitInput(page); await page.click('#mode-switch'); await page.keyboard.type('LUNA'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => G.scr === 'final'); await page.waitForTimeout(200);
  g = (await saved())[1]; const [m, k] = g.answers, both = JSON.stringify(g.answers);
  check(g.end && g.settings.input === 'mic' && m.by === 'mic' && m.got === 'CASSA' && !m.ok && !m.keys && m.mic.length === 2 && m.mic[0].error === 'no-speech' && m.mic[1].guesses[0] === 'la cassa' && m.mic[1].open > 0 && m.mic[1].end > m.mic[1].open && m.first === m.mic[1].end, `${t}: wrong record of the microphone: ${both}`);
  check(k.by === 'screen' && k.ok && k.keys === 'LUNA' && k.before.join() === 'mic', `${t}: wrong record after the switch to the keyboard: ${both}`);

  // to a file and back: nothing counts twice, the longer copy wins, a wrong file changes nothing
  const r = await page.evaluate(async () => {
    const games = await Results.all(), text = Results.toText(games), again = await Results.fromText(text), half = structuredClone(games); half[0].answers.length = 1;
    await Results.remove(games.map(g => g.id)); const empty = (await Results.all()).length;
    const first = await Results.fromText(Results.toText([...half, { v: 1, id: 'x' }])), second = await Results.fromText(text), same = JSON.stringify(await Results.all()) === JSON.stringify(games);
    const no = []; for (const x of ['', '{}', '[]', 'null', '{"format":"other","games":[]}', '{"format":"lvrgnstds-results","v":2,"games":[]}']) await Results.fromText(x).then(() => no.push('taken'), e => no.push(e.message));
    return { again, empty, first, second, same, no };
  });
  check(JSON.stringify(r) === JSON.stringify({ again: { added: 0, known: 2, broken: 0 }, empty: 0, first: { added: 2, known: 0, broken: 1 }, second: { added: 1, known: 1, broken: 0 }, same: true, no: [...Array(5).fill('not-a-results-file'), 'newer-version'] }), `${t}: export and import: ${JSON.stringify(r)}`);
  await page.context().close();
}

// The song of the final screen fits the result, changes every time, and stops when a new game starts
// A word that was wrong the last time and is right now is celebrated, for writing and for saying apart. And CONFERMA without an answer
async function wordWon(browser, t) {
  const page = await open(browser, t, { viewport: { width: 1180, height: 746 } }, true), results = () => page.evaluate(() => G.results.length);
  await page.evaluate(async () => {
    const A = window.AudioContext || window.webkitAudioContext, make = A.prototype.createOscillator; window.notes = 0; A.prototype.createOscillator = function () { notes++; return make.call(this); };
    Player.set('Anna Prova'); G.readyMs = 60;
    const g = Results.create('reading/flash', '1.0.0', 'Anna Prova', {}), a = (word, ok, by) => ({ word, ok, by, shown: 300, got: ok ? word : 'X' });
    g.answers = [a('GNOMO', false, 'keyboard'), a('GNOMO', true, 'mic'), a('RAGNO', false, 'mic'), a('RAGNO', true, 'keyboard')]; await Results.save(g); await Choose.load();
  });
  const start = async mode => { await toSettings(page); await page.evaluate(() => { const s = document.getElementById('time-slider'); s.value = 3; s.dispatchEvent(new Event('input')); }); await page.click(`.im-pill[data-im=${mode}]`);
    await page.click('#btn-start'); await page.evaluate(() => { G.words = ['GNOMO', 'RAGNO', 'CANE'].map(w => BANK.find(b => b.w === w)); }); };
  const party = () => page.evaluate(() => new Promise(done => {                   // looks at the whole feedback, refresh by refresh
    const t0 = performance.now(), lit = new Set(), at = new Set(), before = window.notes || 0; let label = 0, stars = 0, icon = '', fits = true;
    const letters = () => { const w = document.querySelector('.win-word'); if (w) lit.add(w.querySelectorAll('.lit').length); }, watch = new MutationObserver(letters);      // every step, also when a busy computer skips refreshes
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] }); letters();
    requestAnimationFrame(function look() {
      const w = document.querySelector('.win-word'), l = document.querySelector('.win-label');
      if (G.phase !== 'feedback') { watch.disconnect(); return done({ won: !!w, lit: [...lit].join(), places: at.size, label: label && Math.round(label), stars, icon, fits, ms: Math.round(performance.now() - t0), notes: (window.notes || 0) - before }); }
      if (w) { const r = w.getBoundingClientRect(), q = l.getBoundingClientRect(); at.add(`${Math.round(r.left)} ${Math.round(r.top)}`); fits = fits && r.left >= 0 && r.right <= innerWidth && q.bottom <= innerHeight && q.left >= 0; if (!label && getComputedStyle(l).visibility === 'visible') label = performance.now() - t0; }
      stars = Math.max(stars, fx.count()); icon = document.querySelector('#fb-icon img')?.alt || icon; requestAnimationFrame(look);
    });
  }));

  await start('native'); await waitInput(page); await page.waitForTimeout(150); await page.keyboard.type('GNOMO'); await page.keyboard.press('Enter'); let r = await party();
  check(r.won && r.lit === '0,1,2,3,4,5' && r.places === 1 && r.label > 1200 && r.label < 1900 && r.stars > 50 && r.icon === '🏆' && r.fits && r.ms > 3400 && r.ms < 4400 && r.notes >= 11, `${t}: celebration: ${JSON.stringify(r)}`);
  await waitInput(page); await page.waitForTimeout(150); await page.keyboard.type('RAGNO'); await page.keyboard.press('Enter'); r = await party();
  check(!r.won && r.icon === '⭐' && r.ms < 2900, `${t}: a word that was only said wrong is celebrated when it is written: ${JSON.stringify(r)}`);

  // the clock of the empty answer stands still for the two taps: a busy computer may need more than a second for them. The limit itself is checked exactly
  const limit = await (await page.waitForFunction(() => { if (G.phase !== 'input') return false; const real = G.shown.gone, after = ms => { G.shown.gone = performance.now() - ms; return emptyCounts(); }, r = [after(900), after(1100)]; window.realGone = real; G.shown.gone = Infinity; return r; }, null, { timeout: 12000 })).jsonValue();
  await page.keyboard.press('Enter'); await page.click('#btn-confirm'); await page.waitForTimeout(80); check(await results() === 2 && limit.join() === 'false,true', `${t}: a stray tap is an answer (${await results()}, ${limit})`);
  await page.evaluate(() => { G.shown.gone = realGone; });
  await page.waitForTimeout(1000); await page.click('#btn-confirm'); await page.waitForTimeout(150);
  check(await results() === 3 && (await page.innerText('#fb-layer')).includes('CANE'), `${t}: CONFERMA with empty boxes does not go on`);
  await page.waitForFunction(() => G.scr === 'final'); check((await page.innerText('#fin-recap')).includes('CANE') && (await page.innerText('#fin-recap')).includes('—'), `${t}: the empty answer is not in the list`);
  let a = await page.evaluate(async () => (await Results.all()).at(-1).answers.at(-1)); check(a.word === 'CANE' && a.got === '' && a.ok === false && a.first === null && a.total > 1000, `${t}: empty answer: ${JSON.stringify(a)}`);

  await page.reload(); await page.evaluate(() => { G.readyMs = 60; return Choose.load(); }); await start('mic');
  await waitInput(page); await page.waitForTimeout(1050); await page.evaluate(() => { fakeMic.answer = 'gnomo'; }); await page.click('#mic-btn'); await page.click('#btn-confirm'); const early = await results();
  await page.waitForFunction(() => G.typed); await page.click('#btn-confirm'); r = await party(); check(early === 0 && !r.won && r.icon === '⭐', `${t}: CONFERMA while listening, or a word that was already said well: ${early} ${JSON.stringify(r)}`);
  await waitInput(page); await page.waitForTimeout(150); await page.evaluate(() => { fakeMic.fresh = true; fakeMic.answer = 'ragno'; }); await page.click('#mic-btn'); await page.waitForFunction(() => G.typed); await page.click('#btn-confirm'); r = await party();
  check(r.won && r.icon === '🏆', `${t}: a word finally understood is not celebrated: ${JSON.stringify(r)}`);
  await waitInput(page); await page.waitForTimeout(1050); await page.click('#btn-confirm'); await page.waitForTimeout(150); check(await results() === 3, `${t}: no way on with the microphone`);
  a = await page.evaluate(async () => (await Results.all()).at(-1).answers.at(-1)); check(a.by === 'mic' && a.got === '' && !a.ok, `${t}: empty answer with the microphone: ${JSON.stringify(a)}`);
  await page.context().close();
}

async function endings(browser, t) {
  const page = await open(browser, t, { viewport: { width: 1180, height: 746 } }, true, 'interrupted'); await toSettings(page);
  const last = () => page.evaluate(() => JSON.parse(localStorage.getItem('lvrgnstds.reading.songs') || '[]').at(-1));
  for (const [score, mood] of [[10, 'perfect'], [9, 'good'], [7, 'good'], [6, 'sad'], [4, 'sad'], [1, 'sad'], [0, 'disaster'], [10, 'perfect'], [0, 'disaster']]) {
    await page.evaluate(s => { G.score = s; G.words = BANK.slice(0, 10); G.results = []; fakeSound.played.length = 0; show('final'); showFinal(); }, score); await page.waitForTimeout(250);
    const song = await last(), r = await page.evaluate(() => ({ all: Music.MOODS, now: Music.now(), old: _mnodes.length, sounds: fakeSound.played.length }));
    check(r.all[mood].includes(song), `${t}: ${score}/10 plays "${song}"`);
    check(r.sounds > 0 && (r.now === song || (r.now === null && r.old > 10 && song === mood)), `${t}: ${score}/10, "${song}" does not play: ${JSON.stringify(r)}`);
  }
  const order = await page.evaluate(() => { localStorage.setItem('lvrgnstds.reading.songs', '[]'); return Object.fromEntries(Object.keys(Music.MOODS).map(m => [m, Array.from({ length: 24 }, () => Music.choose(m))])); });
  for (const [m, list] of Object.entries(order)) { const n = new Set(list).size;
    check(new Set(list.slice(0, n)).size === n && (n === 1 || list.every((s, i) => s !== list[i - 1])), `${t}: ${m} songs repeat too soon: ${list}`); }
  await page.evaluate(() => { Music.play('boss', Sound.context()); }); await page.waitForTimeout(300);
  await page.evaluate(() => { document.getElementById('btn-again').click(); fakeSound.played.length = 0; }); await page.waitForTimeout(500);
  check(await page.evaluate(() => Music.now() === null && fakeSound.played.length === 0), `${t}: the song goes on after GIOCA ANCORA`);
  await page.context().close();
}

// Each song as real sound: long enough for a gift, never distorted, never silent for long, and quiet at the end
async function songs(browser, name) {
  const page = await open(browser, 'original', {});
  const r = await page.evaluate(async name => {
    const R = 22050, song = Music.songs()[name], { list, length } = Music.score(song), ctx = new OfflineAudioContext(1, Math.ceil(R * length), R), s = Music.synth(ctx, song.gain);
    list.forEach(e => e.play(s)); const d = (await ctx.startRendering()).getChannelData(0), step = R / 10, level = [];
    for (let i = 0; i + step <= d.length; i += step) { let q = 0; for (let k = i; k < i + step; k++) q += d[k] * d[k]; level.push(Math.sqrt(q / step)); }
    let hole = 0, now = 0; for (const v of level.slice(0, -15)) { now = v < .002 ? now + .1 : 0; hole = Math.max(hole, now); }
    return { length, peak: d.reduce((a, v) => Math.max(a, Math.abs(v)), 0), rms: Math.sqrt(d.reduce((a, v) => a + v * v, 0) / d.length), hole, end: level.at(-1) };
  }, name);
  check(r.length > 12 && r.length < 26 && r.peak > .2 && r.peak < .95 && r.rms > .03 && r.rms < .2 && r.hole < 1.5 && r.end < .02, `song "${name}": ${JSON.stringify(r)}`);
  await page.context().close();
}

async function longWords(browser, t) {
  const page = await open(browser, t, { viewport: { width: 390, height: 664 } }); await toSettings(page);
  const word = await page.evaluate(() => { const w = BANK.reduce((a, b) => b.w.length > a.w.length ? b : a).w; show('game'); G.cword = w; showInput(w); updateBoxes(w); return w; });
  await settled(page);
  const rows = await page.evaluate(() => new Set([...document.querySelectorAll('.l-box')].map(b => Math.round(b.getBoundingClientRect().top))).size);
  const cut = await page.evaluate(() => [...document.querySelectorAll('.l-box')].some(b => b.scrollWidth > b.clientWidth + 1) || document.documentElement.scrollWidth > innerWidth);
  check(rows === 1 && !cut, `${t}: ${word} takes ${rows} rows on a phone, cut: ${cut}`);
  await page.screenshot({ path: path.join(SHOTS, `${t}_long_word.png`) });
  await page.context().close();
}

(async () => {
  const part = (process.env.PART || '1/1').split('/').map(Number);
  const browser = process.env.BROWSER === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
  const jobs = [choice, micOnIpad, countdown, smooth, gameLayout, icons, endings, wordWon, recording].flatMap(f => THEMES.map(t => () => f(browser, t)));     // the slow ones first
  jobs.push(...['boss', 'trance', 'turbo', 'arena', 'station', 'punk', 'dance', 'rain', 'waltz', 'disaster'].map(n => () => songs(browser, n)));
  jobs.unshift(...THEMES.map(t => () => soundAfterMic(browser, t, 'interrupted')), ...['stuck', 'dead'].map(k => () => soundAfterMic(browser, 'original', k)));
  jobs.push(...THEMES.flatMap(t => [
    () => wordLists(browser, t), () => longWords(browser, t),
    ...Object.keys(VIEWS).map(v => () => settingsLayout(browser, t, v)),
    ...['native', 'drawn', 'mic'].map(m => () => enterKey(browser, t, m)),
  ]));
  // ONLY=recording runs just that group of checks
  const mine = process.env.ONLY ? THEMES.map(t => () => eval(process.env.ONLY)(browser, t)) : jobs.filter((_, i) => i % part[1] === part[0] - 1);
  const run = async (list, together) => Promise.all(Array.from({ length: together }, async () => { while (list.length) { const j = list.shift(); await j().catch(e => fails.push(String(e.stack).split('\n').filter(l => /Error|reading_review/.test(l)).slice(0, 2).join(' '))); } }));
  await run(mine, Math.ceil(14 / part[1]));
  // the time of the word can only be measured on a computer that is not too busy: these come last, one at a time
  if (!process.env.ONLY) await run(THEMES.filter((_, i) => i % part[1] === part[0] - 1).map(t => () => exactTime(browser, t)), 1);
  await browser.close();
  console.log(`Reading game${part[1] > 1 ? ' part ' + part.join('/') : ''}: ${passed} checks passed, ${fails.length} failed.`);
  fails.forEach(f => console.log(' -', f));
  process.exit(fails.length ? 1 : 0);
})();
