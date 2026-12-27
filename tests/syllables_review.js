// Checks the microphone test for letters and syllables: what counts as the same sound, the way through the page, the table, the layout.
//
// Usage: node tests/syllables_review.js [output_folder]     BROWSER=webkit uses the engine of the iPad
// Exit code 1 if a check fails. A fake microphone listens: only a real iPad shows what is really understood.

const { chromium, webkit, devices } = require('playwright');
const fs = require('fs'), http = require('http'), path = require('path');
const { FAKE_MIC } = require('./fake_mic');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(path.resolve(process.argv[2] || path.join(__dirname, 'out')), 'syllables');
fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const fails = []; let passed = 0;
const check = (cond, msg) => { cond ? passed++ : fails.push(msg); };
const same = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`);
const server = http.createServer((req, res) => fs.readFile(path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).slice(1)), (err, data) => err ? res.writeHead(404).end() : res.writeHead(200, { 'content-type': TYPES[path.extname(req.url.split('?')[0])] || 'application/octet-stream' }).end(data)));
let base;

async function open(browser, opts = {}) {
  const { defaultBrowserType, ...o } = opts, ctx = await browser.newContext(o); ctx.setDefaultTimeout(9000);
  const page = await ctx.newPage();
  page.on('pageerror', e => fails.push(`JS error ${e.message}`));
  page.on('request', r => { if (!r.url().startsWith(base) && !/^(blob|data):|^https:\/\/fonts\.g/.test(r.url())) fails.push(`the page contacts ${r.url()}`); });
  await page.addInitScript(FAKE_MIC); await page.goto(`${base}games/syllables/mic-test.html`); await page.evaluate(() => document.fonts.ready);
  return page;
}
const group = (page, name) => page.click(`.group:has(span:text-is("${name}"))`);
const shown = page => page.innerText('#syllable');
// what the microphone hears next: a list of guesses, or an error
async function speak(page, hears) {
  const before = await page.innerText('#count') + await shown(page);
  await page.evaluate(h => {
    Object.assign(fakeMic, { guesses: Array.isArray(h) ? h : null, error: Array.isArray(h) ? null : h }); if (!Mic.isIOS) fakeMic.fresh = true;      // only iPads and iPhones go deaf
    if (!window.lights) { window.lights = []; new MutationObserver(() => { const m = document.getElementById('mic'); if (m.classList.contains('listening')) lights.push(document.getElementById('status').textContent); }).observe(document.getElementById('say'), { subtree: true, childList: true, attributes: true, characterData: true }); }
  }, hears);
  await page.click('#mic'); return before;
}
const moved = (page, before) => page.waitForFunction(b => document.getElementById('say').hidden || document.getElementById('count').innerText + document.getElementById('syllable').innerText !== b, before);

async function sounds(browser) {
  const page = await open(browser);
  const r = await page.evaluate(() => ({
    yes: [['CE', "c'è"], ['CE', 'ce'], ['GIA', 'già'], ['O', 'ho'], ['O', 'Oh'], ['A', 'ha'], ['E', 'è'], ['CHI', 'Chi?'], ['CHI', 'ki'], ['CU', 'qu'], ['SCI', 'sci sci'], ['SCHE', 'ske'], ['GLI', 'Gli'], ['DA', 'dà'], ['LI', 'lì'], ['GHI', 'il ghi'], ['SA', 'ssa']].filter(([s, g]) => Hear.place(s, [g]) !== 1),
    no: [['CHI', 'ci'], ['CI', 'chi'], ['CHI', 'qui'], ['GHI', 'chi'], ['GHI', 'gi'], ['GLI', 'li'], ['LI', 'gli'], ['GNI', 'ni'], ['NI', 'gni'], ['SCI', 'schi'], ['SCHI', 'sci'], ['DA', 'ta'], ['BA', 'pa'], ['SA', 'za'], ['E', 'i'], ['SCA', 'sga'], ['STRA', 'sta'], ['A', '']].filter(([s, g]) => Hear.place(s, [g]) !== 0),
    second: Hear.place('GHI', ['chi', 'ghi', 'ghi']), none: Hear.place('GHI', []),
  }));
  same(r, { yes: [], no: [], second: 2, none: 0 }, 'the same sound');
  // every syllable of the test can be told apart from all the others of its group
  const lists = [...fs.readFileSync(path.join(ROOT, 'games/syllables/mic-test.js'), 'utf8').matchAll(/list: '([^']+)'/g)].map(m => m[1].split(' '));
  same(await page.evaluate(l => l.flat().filter((s, i, all) => all.findIndex(x => Hear.sound(x) === Hear.sound(s)) !== i), lists), [], 'syllables with the same sound');
  check(lists.length === 5 && lists[0].join('') === 'AEIOU', `groups: ${lists.map(l => l.length)}`);
  await page.context().close();
}

async function way(browser) {
  const page = await open(browser, { ...devices['iPad Pro 11'] });
  await page.click('.who label:has-text("CHI GIOCA")'); await group(page, 'VOCALI'); same([await shown(page), await page.innerText('#count')], ['A', '1 di 5'], 'the first vowel');
  let b = await speak(page, ['ha', 'a']); await page.waitForFunction(() => document.getElementById('status').textContent.startsWith('Preso')); same(await page.evaluate(() => [...new Set(lights)]), ['PARLA!'], 'what the page says while the light is on'); const right = await page.innerText('#say'); await moved(page, b);
  b = await speak(page, ['i']); await page.waitForFunction(() => document.getElementById('status').textContent.startsWith('Preso')); const wrong = await page.innerText('#say'); await moved(page, b);
  same(wrong.replace('E', 'A').replace('2 di', '1 di'), right, 'the player sees a difference between understood and not understood');
  b = await speak(page, 'no-speech'); await page.waitForFunction(() => /Non ho sentito/.test(document.getElementById('status').textContent)); check(await shown(page) === 'I', 'one silence is enough to go on');
  await speak(page, 'no-speech'); await moved(page, b); check(await shown(page) === 'O', 'two silences do not go on');
  await page.click('#skip'); check(await shown(page) === 'U', 'skip does not go on');
  await page.reload(); await page.click('.who label:has-text("CHI GIOCA")'); check((await page.innerText('#groups')).includes('4 su 5'), 'a reload loses the answers');
  await group(page, 'VOCALI'); check(await shown(page) === 'U', 'the group does not go on where it was'); b = await speak(page, ['ho', 'hu']); await moved(page, b);
  check(await page.isVisible('#start') && (await page.innerText('#groups')).includes('✓ 5 su 5'), 'the end of a group');
  await page.click('#see');
  same(await page.$$eval('#tables tr', l => l.slice(1).map(r => [...r.children].map(c => c.textContent).join(' | '))), ['A | ha / a | sì', 'E | i | no', 'I | non ha sentito, poi non ha sentito | no', 'O | – | saltata', 'U | ho / hu | sì, 2ª proposta'], 'the table');
  check((await page.innerText('#tables h2')) === 'VOCALI, chi gioca: capite 2 su 4', `sum: ${await page.innerText('#tables h2')}`);
  // sending: the share menu of the iPad, or the clipboard
  await page.evaluate(() => { window.sent = []; navigator.canShare = () => true; navigator.share = async d => { sent.push([d.files[0].name, await d.files[0].text()]); }; }); await page.click('#send'); await page.waitForFunction(() => sent.length);
  const [name, text] = await page.evaluate(() => sent[0]);
  check(name === 'prova-microfono.txt' && /^Prova del microfono v\d/.test(text) && text.includes('VOCALI, chi gioca: capite 2 su 4\nA: ha / a [sì]\nE: i [no]\nI: non ha sentito, poi non ha sentito [no]\nO: – [saltata]\nU: ho / hu [sì, 2ª proposta]'), `sent: ${text}`);
  await page.evaluate(() => { navigator.canShare = () => false; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.copied = t; } } }); }); await page.click('#send'); await page.waitForFunction(() => window.copied); check((await page.evaluate(() => copied)).includes('A: ha / a [sì]'), 'the copied text');
  page.once('dialog', d => d.accept()); await page.click('#clear'); check(await page.isVisible('#start') && !await page.isVisible('#see'), 'the answers are still there');
  const m = await page.evaluate(() => ({ loud: fakeMic.loud, cuts: fakeMic.cuts })); same(m, { loud: 0, cuts: 0 }, 'the device talks, or a session was cut');
  await page.context().close();
}

// a closed microphone is not a wrong answer
async function closed(browser) {
  const page = await open(browser, { ...devices['iPad Pro 11'] }); await group(page, 'C e G');
  await speak(page, 'not-allowed'); await page.waitForFunction(() => /Impostazioni/.test(document.getElementById('more').textContent)); await speak(page, 'not-allowed'); await page.waitForTimeout(1500);
  check(await shown(page) === 'CI' && await page.evaluate(() => !JSON.parse(sessionStorage.getItem('lvrgnstds.mic-test')).length), 'a closed microphone counts as an answer');
  await page.click('.home >> nth=0'); check(await page.isVisible('#start'), 'no way back'); await page.context().close();
  const old = await browser.newPage(); await old.addInitScript(() => { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined }); Object.defineProperty(window, 'SpeechRecognition', { value: undefined }); });
  await old.goto(`${base}games/syllables/mic-test.html`); check(await old.isVisible('#no-mic'), 'a browser that cannot listen is not explained'); await old.close();
}

async function layout(browser) {
  await Promise.all(Object.entries({ mini: { ...devices['iPad Mini'] }, mini_landscape: { ...devices['iPad Mini landscape'] }, pro_landscape: { ...devices['iPad Pro 11 landscape'] }, phone: { ...devices['iPhone 13'] }, desktop: { viewport: { width: 1280, height: 720 } } }).map(async ([n, opts]) => {
    const page = await open(browser, opts), wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), tall = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    await page.screenshot({ path: path.join(SHOTS, `${n}_1.png`) }); check(await wide() <= 0, `${n}: the first page is too wide`);
    await group(page, 'DUE O TRE CONSONANTI'); let cut = [];
    for (const s of ['SCRA', 'SPRA', 'SCHE']) cut.push(await page.evaluate(s => { const e = document.getElementById('syllable'); e.textContent = s; const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && r.getClientRects().length === 1; }, s));
    check(cut.every(Boolean), `${n}: a syllable does not fit`); check(await wide() <= 0 && await tall() <= 0, `${n}: scrolling while speaking, ${await wide()} x ${await tall()}`);
    check(await page.$eval('#mic', b => b.getBoundingClientRect().width >= 140), `${n}: the microphone button is small`); await page.screenshot({ path: path.join(SHOTS, `${n}_2.png`) });
    for (const g of [['scusa', 'scura', 'scrap', 'scra', "s'era"], ['bra']]) await moved(page, await speak(page, g)); await page.click('.home >> nth=0'); await page.click('#see'); await page.screenshot({ path: path.join(SHOTS, `${n}_3.png`) }); check(await wide() <= 0, `${n}: the table is too wide`);
    check(await page.$$eval('.syl, th', l => l.every(c => { const r = document.createRange(); r.selectNodeContents(c); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size === 1 || c.textContent.includes(' '); })), `${n}: a syllable is broken in two lines`);
    await page.context().close();
  }));
}

(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${server.address().port}/`;
  const browser = process.env.BROWSER === 'webkit' ? await webkit.launch() : await chromium.launch();
  await Promise.all([sounds, way, closed, layout].map(f => f(browser).catch(e => fails.push(`${f.name}: ${String(e.stack).split('\n').slice(0, 5).join(' ')}`))));
  await browser.close(); server.close();
  console.log(`Letters and syllables: ${passed} checks passed, ${fails.length} failed.`);
  fails.forEach(f => console.log(' -', f.slice(0, 900)));
  process.exit(fails.length ? 1 : 0);
})();
