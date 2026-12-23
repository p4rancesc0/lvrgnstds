// Checks the reading game's settings, word lists, Enter key and microphone in all four themes.
//
// Usage: node tests/reading_review.js [output_folder]     default: tests/out
//
// The microphone is a fake that copies the iPadOS 27 bug (WebKit bug 321436): after the first session it hears
// nothing, unless a phrase was spoken just before and no session was ever cut.
// A pass here does not replace a test on a real iPad.
// Exit code 1 if a check fails.

const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const SHOTS = path.join(path.resolve(process.argv[2] || path.join(__dirname, 'out')), 'reading');
fs.mkdirSync(SHOTS, { recursive: true });
const THEMES = ['original', 'neon-arcade', 'gameboy', 'snes'];
const url = t => 'file://' + path.join(__dirname, '../games/reading', t + '.html');
const VIEWS = { ipadP: [820, 1180], ipadL: [1180, 820], ipadLbars: [1180, 745], phone: [390, 664] };

const fails = []; let passed = 0;
const check = (cond, msg) => { cond ? passed++ : fails.push(msg); };

const FAKE_MIC = () => {
  const m = window.fakeMic = { cuts: 0, sessions: 0, phrases: 0, fresh: false, error: null, answer: null, permission: 'granted', asked: 0 };
  class Rec {
    start() {
      m.sessions++;
      const deaf = m.cuts > 0 || (m.sessions > 1 && !m.fresh);
      m.fresh = false; this.on = true;
      setTimeout(() => {
        if (!this.on) return;
        if (m.error) { this.onerror?.({ error: m.error, message: 'fake' }); this.end(); return; }
        if (deaf) return;                                   // no result, no error, no end
        const text = m.answer ?? G.cword.toLowerCase();
        this.onresult?.({ results: [Object.assign([{ transcript: text }], { isFinal: true })] });
        setTimeout(() => this.end(), 60);
      }, 80);
    }
    end() { if (this.on) { this.on = false; this.onend?.(); } }
    stop() { if (this.on) { m.cuts++; this.end(); } }
    abort() { this.stop(); }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = Rec;
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { setTimeout(() => { m.phrases++; m.fresh = true; u.onend?.(); }, 60); } } });
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => { m.asked++; if (m.permission !== 'granted') throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); return { getTracks: () => [{ stop() {} }] }; } } });
};

async function open(browser, theme, opts, mic) {
  const ctx = await browser.newContext(opts);
  ctx.setDefaultTimeout(8000);
  const page = await ctx.newPage();
  page.on('pageerror', e => fails.push(`${theme}: JS error ${e.message}`));
  if (mic) await page.addInitScript(FAKE_MIC);
  await page.goto(url(theme)); await page.evaluate(() => document.fonts.ready);
  return page;
}
const toSettings = async page => { await page.click('.coin-frame'); await page.waitForFunction(() => G.scr === 'settings'); await page.waitForTimeout(400); };
const fast = page => page.evaluate(() => { const s = document.getElementById('time-slider'); s.value = 1; s.dispatchEvent(new Event('input')); });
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
  await page.evaluate(() => setInputMode('native')); await page.screenshot({ path: path.join(SHOTS, `${t}_${view}_settings.png`) });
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

  await page.evaluate(() => { fakeMic.answer = null; }); await fast(page); await page.tap('#btn-start');
  for (let i = 1; i <= 4; i++) {
    await waitInput(page); await page.waitForTimeout(120);
    await page.tap('#mic-btn');
    const heard = await page.waitForFunction(() => G.typed, null, { timeout: 5000 }).then(() => true, () => false);
    check(heard, `${t}: word ${i} was not heard`); if (!heard) break;
    await page.tap('#btn-confirm'); await page.waitForFunction(i => G.results.length === i, i);
  }
  const r = await page.evaluate(() => ({ cuts: fakeMic.cuts, ok: G.results.every(x => x.ok) }));
  check(r.cuts === 0, `${t}: a listening session was cut ${r.cuts} times`);
  check(r.ok, `${t}: a spoken word was marked wrong`);

  // a longer word must not look like the right one, and the keyboard is always a way out
  await waitInput(page); await page.waitForTimeout(120);
  await page.evaluate(() => { fakeMic.answer = G.cword.toLowerCase() + 'stro'; });
  await page.tap('#mic-btn'); await page.waitForFunction(() => G.typed);
  check((await page.innerText('#boxes-row')).trim() === '', `${t}: a longer word looks like the right one`);
  await page.evaluate(() => { fakeMic.error = 'no-speech'; }); await page.tap('#mic-btn');
  await page.waitForSelector('#mic-fallback:visible'); await page.screenshot({ path: path.join(SHOTS, `${t}_mic_error.png`) });
  await page.tap('#mic-fallback');
  check(await page.isVisible('#kb') && !await page.isVisible('#mic-zone'), `${t}: the keyboard fallback does not work`);
  await page.context().close();
}

async function longWords(browser, t) {
  const page = await open(browser, t, { viewport: { width: 390, height: 664 } }); await toSettings(page);
  const word = await page.evaluate(() => { const w = BANK.reduce((a, b) => b.w.length > a.w.length ? b : a).w; show('game'); G.cword = w; showInput(w); updateBoxes(w); return w; });
  const rows = await page.evaluate(() => new Set([...document.querySelectorAll('.l-box')].map(b => Math.round(b.getBoundingClientRect().top))).size);
  const cut = await page.evaluate(() => [...document.querySelectorAll('.l-box')].some(b => b.scrollWidth > b.clientWidth + 1) || document.documentElement.scrollWidth > innerWidth);
  check(rows === 1 && !cut, `${t}: ${word} takes ${rows} rows on a phone, cut: ${cut}`);
  await page.screenshot({ path: path.join(SHOTS, `${t}_long_word.png`) });
  await page.context().close();
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
  const jobs = THEMES.flatMap(t => [
    () => wordLists(browser, t), () => micOnIpad(browser, t), () => longWords(browser, t),
    ...Object.keys(VIEWS).map(v => () => settingsLayout(browser, t, v)),
    ...['native', 'drawn', 'mic'].map(m => () => enterKey(browser, t, m)),
  ]);
  await Promise.all(Array.from({ length: 8 }, async () => { while (jobs.length) { const j = jobs.shift(); await j().catch(e => fails.push(String(e).split('\n')[0])); } }));
  await browser.close();
  console.log(`Reading game: ${passed} checks passed, ${fails.length} failed.`);
  fails.forEach(f => console.log(' -', f));
  process.exit(fails.length ? 1 : 0);
})();
