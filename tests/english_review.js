// Checks the English site: the choice of the language, no Italian word anywhere, English words, English microphone,
// and results that are never mixed with the Italian ones.
//
// Usage: node tests/english_review.js [output_folder]     default: tests/out
//        BROWSER=webkit node tests/english_review.js     the engine of every iPad browser
//        ONLY=choice,games                               some groups: choice games microphone syllables history grown tables
// Exit code 1 if a check fails.

const { chromium, webkit, devices } = require('playwright');
const { speaking } = require('./site_language'), { FAKE_MIC } = require('./fake_mic');
const fs = require('fs'), http = require('http'), path = require('path'), vm = require('vm');

const ROOT = path.join(__dirname, '..'), SHOTS = path.join(path.resolve(process.argv[2] || path.join(__dirname, 'out')), 'english');
fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png' };
const WORLDS = ['original', 'neon-arcade', 'gameboy', 'snes'];
const fails = []; let passed = 0, base;
const check = (cond, msg) => { cond ? passed++ : fails.push(msg); };
const same = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`);
const server = http.createServer((req, res) => {
  let p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).slice(1)); if (p.endsWith(path.sep) || p === ROOT) p = path.join(p, 'index.html');
  fs.readFile(p, (err, data) => err ? res.writeHead(404).end() : res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }).end(data));
});

/* ── every Italian text and word that is not also an English one ── */
const said = lang => {
  const c = vm.createContext({ navigator: {}, all: { texts: {} } });
  vm.runInContext('var Lang = { add(l, parts) { for (const k in parts) k === "texts" ? Object.assign(all.texts, parts[k]) : all[k] = parts[k]; }, get: k => all[k] }', c);
  for (const f of fs.readdirSync(path.join(ROOT, 'lang', lang)).filter(f => f.endsWith('.js'))) vm.runInContext(fs.readFileSync(path.join(ROOT, 'lang', lang, f), 'utf8'), c);
  return c.all;
};
const IT = said('it'), EN = said('en'), plain = s => s.replace(/<[^>]*>/g, ' ').replace(/[^\p{L}' ]+/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
// the pieces of a text between its values: "Tocca a {name}!" -> "tocca a"
const pieces = texts => Object.values(texts).flatMap(t => t.split(/\{\w+(?:\|[^}]*)?\}/)).map(plain).filter(t => t.length > 3);
const english = new Set(pieces(EN.texts)), ITALIAN = [...new Set(pieces(IT.texts))].filter(t => !english.has(t) && t.includes(' ') || /^(parola|parole|partita|partite|giuste|tastiera|facile|difficile|medio|conferma|grande|bravo|brava)$/.test(t));
const seen = async (page, where) => {
  const text = plain(await page.evaluate(() => [document.title, document.body.innerText, ...[...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label'))].join(' \n ')));
  const mix = ITALIAN.filter(t => ` ${text} `.includes(` ${t} `)); check(!mix.length, `${where}: Italian on an English page: ${mix.slice(0, 5).join(' | ')}`);
  check(!/\b(game|landing|tables|grown|mic|check)\.[a-z]/.test(await page.evaluate(() => document.body.innerText)), `${where}: a text is missing`);
};

async function open(browser, where = '', { store = {}, mic = false, ...opts } = {}) {
  const { defaultBrowserType, ...o } = opts, ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, acceptDownloads: true, ...o }); ctx.setDefaultTimeout(9000);
  const page = await ctx.newPage(); page.on('pageerror', e => { if (!/start the audio device/.test(e.message)) fails.push(`${where}: JS error ${e.message}`); });
  page.on('response', r => { if (r.url().startsWith(base) && r.status() >= 400) fails.push(`did not load: ${r.url()}`); });
  if (mic) await page.addInitScript(FAKE_MIC);
  if (Object.keys(store).length) { await page.goto(`${base}lang/en/shared.js`); await page.evaluate(s => { for (const k in s) localStorage.setItem(k, s[k]); }, store); }
  await page.goto(base + where); return page;
}
const pressed = page => page.$$eval('#languages button', l => l.map(b => `${b.textContent}${b.getAttribute('aria-pressed') === 'true' ? '*' : ''}`).join(' '));

/* ── which language, and the way to change it ── */
async function choice(browser) {
  for (const [what, opts, want] of [
    ['English browser', { locale: 'en-US' }, 'en'], ['Italian browser', { locale: 'it-IT' }, 'it'], ['German browser', { locale: 'de-DE' }, 'it'],
    ['who already played in Italian', { locale: 'en-US', store: { 'lvrgnstds.player': 'Anna' } }, 'it'], ['who chose English', { locale: 'it-IT', store: { 'lvrgnstds.player': 'Anna', 'lvrgnstds.language': 'en' } }, 'en'],
    ['a language that does not exist', { locale: 'en-US', store: { 'lvrgnstds.language': 'xx' } }, 'it'],
  ]) {
    const page = await open(browser, '', opts); same([await page.evaluate(() => document.documentElement.lang), await page.evaluate(() => localStorage.getItem('lvrgnstds.language'))], [want, want], what);
    same(await pressed(page), want === 'en' ? 'Italiano English*' : 'Italiano* English', `${what}: the button`); await page.context().close();
  }
  // a new player: Italian first, then English, with a name that is only half written
  const page = await open(browser, '', { locale: 'it-IT' });
  await page.fill('#name', 'sam'); await Promise.all([page.waitForEvent('load'), page.click('#languages [lang=en]')]);
  same([await page.inputValue('#name'), await page.innerText('#ask h1'), await page.title()], ['sam', 'HELLO!\nWHAT IS YOUR NAME?', 'Arcade'], 'after the change to English'); await seen(page, 'name');
  same(await page.$$eval('.cheers span', l => l.map(s => s.textContent)), ['AWESOME!', 'WELL DONE!', 'YOU ROCK!'], 'cheers'); await page.screenshot({ path: path.join(SHOTS, 'name.png') });
  await page.check('[value=rock]', { force: true }); await page.click('#ask .btn'); same(await page.innerText('#hall-title'), 'HELLO SAM!', 'greeting'); await seen(page, 'games');
  same(await page.$$eval('.game h2', l => l.map(h => h.textContent)), ['SAM READS!', 'LETTERS AND SYLLABLES', 'TIMES TABLE TRAIL'], 'games in English'); await page.screenshot({ path: path.join(SHOTS, 'games.png'), fullPage: true });
  await page.reload(); same(await pressed(page), 'Italiano English*', 'after a reload');
  // back to Italian: its own cheer
  await Promise.all([page.waitForEvent('load'), page.click('#languages [lang=it]')]);
  same([await page.innerText('#hall-title'), await page.$$eval('.game h2', l => l.length), await page.evaluate(() => Player.cheerId())], ['CIAO SAM!', 3, 'grande'], 'back to Italian');
  await Promise.all([page.waitForEvent('load'), page.click('#languages [lang=en]')]); same(await page.evaluate(() => Player.cheerId()), 'rock', 'the English cheer');
  for (const size of [[390, 664], [744, 1059], [1180, 745]]) { await page.setViewportSize({ width: size[0], height: size[1] });
    for (const step of ['hall', 'ask']) { if (step === 'ask') await page.click('#rename'); const r = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('#languages button')].filter(b => b.getBoundingClientRect().height < 44).length }));
      same(r, { wide: 0, small: 0 }, `${size}, ${step}`); if (step === 'ask') await page.click('#ask .btn'); } }
  await page.context().close();
}

const ENGLISH = { 'lvrgnstds.player': 'Sam', 'lvrgnstds.language': 'en' };
const begin = async (page, { mic = false } = {}) => {
  await page.click('.coin-frame'); await page.waitForFunction(() => G.scr === 'settings'); await page.waitForTimeout(400); await seen(page, 'settings');
  await page.evaluate(() => { const s = document.getElementById('time-slider'); s.value = 1; s.dispatchEvent(new Event('input')); }); if (mic) await page.click('#im-mic');
  await page.click('#btn-start');
};
const input = page => page.waitForFunction(() => G.phase === 'input', null, { timeout: 15000 });
const saved = page => page.evaluate(async () => (await Results.all()).map(g => ({ lang: g.lang, n: g.answers.length, right: g.answers.filter(a => a.ok).length, words: g.answers.map(a => a.word) })));

/* ── one whole short game in every world ── */
async function games(browser, world) {
  const page = await open(browser, `games/reading/${world}.html`, { store: ENGLISH, viewport: { width: 1180, height: 746 } }); await seen(page, `${world}, first screen`);
  const bank = await page.evaluate(() => ({ n: BANK.length, odd: BANK.filter(b => !/^[A-Z]{3,10}$/.test(b.w)).map(b => b.w), cats: [...document.querySelectorAll('.cat-pill')].map(p => p.textContent) }));
  same([bank.odd, bank.cats.length, bank.cats.includes('ANIMALS')], [[], 11, true], `${world}: words`); check(bank.n >= 300, `${world}: only ${bank.n} words`);
  await begin(page); await page.evaluate(() => { G.words.length = 3; G.readyMs = 300; });
  for (const answer of ['right', 'wrong', 'empty']) {
    await input(page); await seen(page, `${world}, input`); if (answer === 'empty') await page.waitForTimeout(1100);
    await page.keyboard.type(answer === 'right' ? await page.evaluate(() => G.cword) : answer === 'wrong' ? 'X' : ''); await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.getElementById('fb-layer').classList.contains('show')); const text = await page.innerText('#fb-layer'); check((answer === 'right' ? /AWESOME SAM!/i : /YOU CAN DO IT!/i).test(text), `${world}: after a ${answer} answer: ${text}`); await seen(page, `${world}, ${answer}`);
  }
  await page.waitForFunction(() => G.scr === 'final'); await seen(page, `${world}, end`); await page.screenshot({ path: path.join(SHOTS, `${world}_end.png`) });
  await page.waitForFunction(async () => (await Results.all())[0]?.end); const [g] = await saved(page); same([g.lang, g.n, g.right], ['en', 3, 1], `${world}: saved`);
  for (const s of [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]) { await page.evaluate(s => { G.score = s; G.words = BANK.slice(0, 10); showFinal(); }, s); await seen(page, `${world}, ${s} of 10`); }
  await page.context().close();
}

/* ── the microphone listens in English, and SEE is a good answer for SEA ── */
async function microphone(browser) {
  const page = await open(browser, 'games/reading/original.html', { store: ENGLISH, mic: true, locale: 'it-IT', ...devices['iPad Pro 11 landscape'] });
  await page.evaluate(() => { const start = SpeechRecognition.prototype.start; SpeechRecognition.prototype.start = function () { window.listens = this.lang; start.call(this); }; });
  await begin(page, { mic: true }); const word = w => page.evaluate(w => { G.words = [BANK.find(b => b.w === w)]; G.idx = 0; G.readyMs = 300; }, w);
  same(await page.evaluate(() => [['SEA', 'see'], ['KNIGHT', 'night'], ['KNIGHT', 'a night'], ['FLOWER', 'Flour.'], ['RAINBOW', 'rain bow'], ['WRITE', 'right'], ['CAT', 'cat'], ['BEAR', 'bare']].filter(([w, g]) => !GAME.heard(w, [g])?.hit)), [], 'said right, but not accepted');
  same(await page.evaluate(() => [['SEA', 'she'], ['KNIGHT', 'kite'], ['CAT', 'cap'], ['BEAR', 'beer'], ['SHIP', 'sheep'], ['TREE', 'three']].filter(([w, g]) => GAME.heard(w, [g])?.hit)), [], 'said wrong, but accepted');
  await input(page); await page.evaluate(() => { fakeMic.answer = 'see'; G.cword = 'SEA'; G.words[G.idx] = BANK.find(b => b.w === 'SEA'); showInput('SEA'); });
  await seen(page, 'microphone'); await page.click('#mic-btn'); await page.waitForFunction(() => G.typed === 'SEA'); same(await page.evaluate(() => window.listens), 'en-GB', 'the microphone listens for'); await seen(page, 'heard');
  for (const e of ['no-speech', 'deaf', 'audio-capture', 'network', 'language-not-supported', 'not-allowed', 'service-not-allowed', 'something']) {
    const t = await page.evaluate(e => { const x = Mic.explain(e); return `${x.kid} ${x.adult || ''}`; }, e); check(!/mic\./.test(t) && !ITALIAN.some(i => plain(t).includes(i)) && t.length > 15, `the text for ${e}: ${t}`); }
  await page.context().close();
  const us = await open(browser, 'games/reading/original.html', { locale: 'en-US' }); same(await us.evaluate(() => [Lang.speech, Lang.locale]), ['en-US', 'en-GB'], 'an American device'); await us.context().close();
}

/* ── letters and syllables: the list, the mini keyboard, the microphone, the archive, the test of the microphone ── */
async function syllableList(browser) {
  const page = await open(browser, 'games/syllables/original.html', { store: ENGLISH }), r = await page.evaluate(() => {
    const all = BANK.map(x => x.w), by = new Map(BANK.map(x => [x.w, x])), sounds = all.map(Hear.sound), cut = w => Lang.get('syllables').pieces(w), rivals = [], loose = [];
    // sounds and letters that are easily confused, at the beginning or at the end. The two syllables must have the same keys
    const PAIRS = new Set('B D|B P|D P|D T|P T|C G|F V|S Z|M N|L R|SH CH|SH S|SH TCH|TH T|TH F|TH D|TH S|C CH|G J|CK G|ND NT|SC SH|THR TR|THR DR|SHR SCR|STR SCR|SPL SPR|STR TR|SL SPL|CR SCR|CL CR|GL GR|FL FR|BL BR|PL PR|CL GL|CR GR|BR DR|BR PR|DR PR|DR TR|BL PL|ST STR|SH SHR'.split('|').flatMap(p => { const [a, b] = p.split(' '); return [`${a} ${b}`, `${b} ${a}`]; }));
    for (const a of all) for (const b of all) if (a < b && a[1] && b[1]) { const x = cut(a), y = cut(b), other = x.map((p, i) => [p, y[i]]).filter(([p, q]) => p !== q).map(p => p.join(' ').replaceAll('-', '')); if (other.length === 1 && PAIRS.has(other[0])) rivals.push([a, b]); }
    // the same consonants with another vowel, in the category that is about the vowel
    for (const a of BANK) for (const b of BANK) if (a.cat === 'inside' && b.cat === 'inside' && a.w < b.w) { const x = cut(a.w), y = cut(b.w); if (x[0] === y[0] && x[2] === y[2]) loose.push([a.w, b.w]); }
    const leak = l => l.filter(([a, b]) => by.get(a).keys !== by.get(b).keys).map(p => p.join('/'));
    return { n: all.length, twice: all.filter((w, i) => all.indexOf(w) !== i), sound: all.filter((w, i) => sounds.indexOf(sounds[i]) !== i), missing: BANK.filter(x => [...x.w].some(c => !x.keys.includes(c))).map(x => x.w), order: BANK.filter(x => [...new Set(x.keys)].sort().join('') !== x.keys).map(x => x.w), odd: all.filter(w => !cut(w)),
      leak: leak(rivals), vowels: leak(loose), pairs: [rivals.length, loose.length], keys: [...new Set(BANK.map(x => x.keys.length))].sort().join(), levels: [1, 2, 3].map(d => BANK.filter(x => x.diff <= d).length), cats: Object.keys(CATEGORIES).map(c => BANK.filter(x => x.cat === c).length),
      long: BANK.filter(x => x.diff === 1 && x.w.length > 3).map(x => x.w), told: BANK.filter(x => categoryLabel(x).split(/[^A-Z]+/).includes(x.w)).map(x => x.w), lost: Object.keys(CATEGORIES).filter(c => !CATEGORIES[c]),
      yes: [['A', 'Eh'], ['I', 'eye'], ['O', 'Oh!'], ['U', 'you'], ['BUT', 'butt'], ['NOT', 'knot'], ['SHIP', 'a ship'], ['TICK', 'tic'], ['PACK', 'pac'], ['CASH', 'cache'], ['SENT', 'cent'], ['FIN', 'Finn'], ['PLUM', 'Plumb.'], ['STRAP', 'strap']].filter(([s, g]) => Hear.place(s, [g]) !== 1),
      no: [['SHIP', 'chip'], ['SHIP', 'sheep'], ['BAD', 'bed'], ['BAD', 'dad'], ['THIN', 'fin'], ['THANK', 'tank'], ['CHIN', 'shin'], ['BEND', 'bent'], ['STRAP', 'trap'], ['CRAB', 'grab'], ['CASH', 'catch'], ['A', ''], ['E', 'I']].filter(([s, g]) => Hear.place(s, [g]) !== 0) };
  });
  same([r.twice, r.sound, r.missing, r.order, r.odd, r.leak, r.vowels, r.long, r.told, r.lost, r.yes, r.no], Array(12).fill([]), 'the syllables: twice, same sound, key missing, order of the keys, not one syllable, the keys give it away (consonants, vowels), too long, the category gives it away, no name, said right, said wrong');
  same([r.n, r.levels, r.cats, r.keys], [225, [85, 115, 225], [5, 53, 27, 30, 90, 20], '5,6'], 'how many syllables'); check(r.pairs[0] >= 73 && r.pairs[1] >= 27, `pairs compared: ${r.pairs}`);
  await page.context().close();
}
async function syllables(browser, world) {
  const page = await open(browser, `games/syllables/${world}.html`, { store: ENGLISH, mic: true, ...devices['iPad Pro 11'] }); await seen(page, `syllables ${world}, first screen`); same([await page.title(), await page.getAttribute('[name=apple-mobile-web-app-title]', 'content')], ['Syllables!', 'Sam: syllables!'], `${world}: title and icon`);
  await page.click('.coin-frame'); await page.waitForFunction(() => G.scr === 'settings'); await page.waitForTimeout(400); await seen(page, `syllables ${world}, settings`); await page.screenshot({ path: path.join(SHOTS, `${world}_syllables.png`) });
  same(await page.$$eval('.cat-pill', l => l.map(p => p.textContent)), ['ALL', 'VOWELS', 'SIMILAR LETTERS', 'VOWEL INSIDE', 'SH · CH · TH · CK', 'TWO CONSONANTS', 'THREE CONSONANTS'], `${world}: categories`);
  const go = async (list, mode) => { await page.click(`.im-pill[data-im=${mode}]`); await page.evaluate(l => { G.readyMs = 40; const s = document.getElementById('time-slider'); s.value = 1; s.dispatchEvent(new Event('input')); Choose.words = () => l.map(w => BANK.find(x => x.w === w)); }, list); await page.click('#btn-start'); };
  const ready = async i => { await page.waitForFunction(i => G.idx === i && G.phase === 'input', i); await page.waitForTimeout(130); await seen(page, `syllables ${world}, ${i + 1}`); }, keys = () => page.$$eval('.kb-key', l => l.map(k => k.textContent).join('')), write = async t => { for (const c of t) await page.click(`.kb-key[data-k=${c}]`); };
  await go(['CHIP', 'U', 'STRETCH', 'HOT'], 'drawn');
  await ready(0); same([await keys(), await page.innerText('#hud-cat'), await page.$$eval('.l-box', l => l.length)], ['CHIPSZ', 'SH · CH · TH · CK', 4], `${world}: CHIP`); await write('SHIP'); await page.click('#btn-confirm');
  await page.waitForTimeout(500); check((await page.innerText('#fb-word-area')).replace(/\s+/g, ' ').trim() === 'IT WAS: CHIP', `${world}: after a mistake: ${await page.innerText('#fb-word-area')}`); await seen(page, `syllables ${world}, wrong`);
  await ready(1); same(await keys(), 'AEIOU', `${world}: U`); check(/LETTER/.test(await page.innerText('#phase-lbl')), `${world}: one letter is not a syllable`); await write('U'); await page.click('#btn-confirm');
  await ready(2); same([await keys(), await page.$$eval('.l-box', l => l.length)], ['CEHRST', 7], `${world}: STRETCH`); await page.keyboard.type('stretch'); await page.keyboard.press('Enter');
  await ready(3); same(await keys(), 'AHIOTU', `${world}: HOT`); await page.waitForTimeout(1000); await page.click('#btn-confirm'); await page.waitForFunction(() => G.scr === 'final'); await seen(page, `syllables ${world}, end`);
  const g = await page.evaluate(async () => (await Results.all())[0]); same([g.exercise, g.lang, g.answers.map(a => [a.word, a.got, a.ok, a.cat])], ['syllables/flash', 'en', [['CHIP', 'SHIP', false, 'sh-ch-th'], ['U', 'U', true, 'vowels'], ['STRETCH', 'STRETCH', true, 'three'], ['HOT', '', false, 'inside']]], `${world}: the archive`);
  // said: the sound counts
  await page.reload(); await page.click('.coin-frame'); await page.waitForFunction(() => G.scr === 'settings'); await page.waitForTimeout(400); await go(['NOT', 'SHIP'], 'mic');
  const say = async l => { await page.evaluate(l => { fakeMic.guesses = l; }, l); await page.click('#mic-btn'); await page.waitForFunction(() => /I heard|did not understand/.test(document.getElementById('mic-status').textContent)); return page.evaluate(() => G.typed); };
  await ready(0); same(await say(['Knot']), 'NOT', `${world}: said NOT`); await page.click('#btn-confirm'); await ready(1); same(await say(['chip', 'chips']), 'CHIP', `${world}: CHIP for SHIP`); await seen(page, `syllables ${world}, heard`); await page.click('#btn-confirm');
  await page.waitForFunction(() => G.scr === 'final'); same(await page.evaluate(() => [G.results.map(r => r.ok), fakeMic.cuts, fakeMic.loud]), [[true, false], 0, 0], `${world}: right or wrong, sessions cut, talking aloud`); await page.context().close();
}
// the page to test the microphone, in the two languages
async function micTest(browser) {
  const page = await open(browser, 'games/syllables/mic-test.html', { store: ENGLISH, mic: true, ...devices['iPad Pro 11'] }); await seen(page, 'microphone test'); same([await page.title(), await page.$$eval('.group', l => l.length)], ['Microphone test: syllables', 5], 'microphone test');
  same(await page.evaluate(() => { const all = Lang.get('syllables').list.flatMap(r => r[2].split(' ')); return Lang.get('micTest').flatMap(g => g.list.split(' ')).filter((w, i, l) => !all.includes(w) || l.indexOf(w) !== i); }), [], 'syllables of the test that the game does not have, or twice');
  await page.click('.group:has-text("VOWELS")'); await seen(page, 'microphone test, first letter'); await page.evaluate(() => { fakeMic.guesses = ['hey', 'eh']; PACE.pause = 600; PACE.step = 100; }); await page.click('#mic-btn'); await page.waitForFunction(() => /Got it/.test(document.getElementById('status').textContent));
  await page.waitForFunction(() => document.getElementById('syllable').textContent === 'E'); await page.click('#skip'); await page.click('#say .home'); await page.click('#see'); await seen(page, 'microphone test, results');
  const t = (await page.innerText('#tables')).replace(/\s+/g, ' '); check(/VOWELS, a grown-up: 1 of 1 understood/.test(t) && /A hey \/ eh yes, guess 2/.test(t) && /E – skipped/.test(t), `microphone test: ${t}`); await page.context().close();
}

/* ── two languages in one archive ── */
const game = (lang, k, words) => ({ v: 1, id: `test-${lang || 'old'}-${k}`, exercise: 'reading/flash', ...(lang && { lang }), app: '1.9.0', player: 'Sam', start: new Date(Date.now() - (10 - k) * 36e5).toISOString(), end: new Date().toISOString(), device: { kind: 'iPad', browser: 'Safari', screen: '820x1180' }, settings: { theme: 'snes', level: 1 },
  answers: words.map((w, i) => ({ word: w, cat: lang === 'en' ? 'food' : 'cibo', level: 2, at: i * 4000, want: 500, shown: 500, frames: 30, by: 'keyboard', got: i % 2 ? w : `${w.slice(0, -1)}X`, ok: !!(i % 2), first: 900, total: 2000, why: 'random' })) });
const TEN = { it: ['PIZZA', 'BANANA', 'ZEBRA', 'PANDA', 'LATTE', 'CARNE', 'PASTA', 'DOLCE', 'BURRO', 'MIELE'], en: ['PIZZA', 'BANANA', 'ZEBRA', 'PANDA', 'BREAD', 'MILK', 'RICE', 'CAKE', 'SOUP', 'CORN'] };
const fill = (page, list) => page.evaluate(async l => { for (const g of l) await Results.save(g); }, list);

async function history(browser) {
  const page = await open(browser, 'games/reading/original.html', { store: ENGLISH }), list = [0, 1, 2, 3].map(k => game(k < 2 ? undefined : 'it', k, TEN.it)); await fill(page, list);
  const plan = () => page.evaluate(async () => { await Choose.load(); G.words = Choose.words(BANK.filter(b => b.diff < 3), 10, 500, false); return G.words.map((_, i) => Choose.why(i)); });
  same([...new Set(await plan())], ['random'], '40 Italian answers change the English game');
  await fill(page, [4, 5, 6].map(k => game('en', k, TEN.en))); check((await plan()).some(w => w !== 'random'), '30 English answers do not change the English game');
  await page.evaluate(() => localStorage.setItem('lvrgnstds.language', 'it')); await page.reload(); check((await plan()).some(w => w !== 'random'), 'the Italian history is lost'); await page.context().close();
}

/* ── the page for grown-ups ── */
async function grown(browser) {
  const page = await open(browser, 'grown-ups/index.html', { store: ENGLISH }); await seen(page, 'grown-ups, empty');
  await fill(page, [game(undefined, 0, TEN.it), game('it', 1, TEN.it), game('it', 2, TEN.it), game('en', 3, TEN.en), game('en', 4, TEN.en)]); await page.reload(); await page.waitForSelector('#results:not([hidden])'); await seen(page, 'grown-ups');
  const tile = () => page.innerText('.tile'), other = () => page.innerText('#elsewhere');
  check(/20\s+in 2 games/.test(await tile()), `English games: ${await tile()}`); check(/another language: *Italiano \(3\)/.test((await other()).replace(/\s+/g, ' ')), `the way to the Italian games: ${await other()}`);
  const words = await page.innerText('#words'); check(/RICE/.test(words) && !/PASTA/.test(words), `words of two languages together: ${words.slice(0, 200)}`);
  check(await page.isHidden('#w-game') && await page.isHidden('#mixed'), 'the choice of the game shows without syllables');
  const file = async id => { const [d] = await Promise.all([page.waitForEvent('download'), page.click(id)]); return { name: d.suggestedFilename(), text: fs.readFileSync(await d.path(), 'utf8') }; };
  const all = await file('#save'), csv = await file('#csv'); check(/^results-sam-/.test(all.name) && JSON.parse(all.text).games.length === 5, `the saved file must hold every game: ${all.name}`);
  const lines = csv.text.replace('\ufeff', '').split('\r\n'); same([lines[0].slice(0, 16), lines.length], ['date,time,player', 21], 'table for Excel'); check(/,BA-NA-NA,3,food,/.test(csv.text), `syllables in the table: ${lines[2]}`);
  page.once('dialog', d => d.accept()); await page.click('#wipe'); await page.waitForFunction(() => /Deleted/.test(document.getElementById('message').textContent)); same((await saved(page)).map(g => g.lang || 'old').sort(), ['it', 'it', 'old'], 'after "Delete everything" in English');
  await Promise.all([page.waitForEvent('load'), page.click('#elsewhere button')]); await page.waitForSelector('#results:not([hidden])'); check(/30\s+in 3 partite/.test(await tile()) && await page.isHidden('#elsewhere'), `after the change to Italian: ${await tile()}`);
  await page.context().close();

  // the invented example: every part has something to show, in every period
  const e = await open(browser, 'grown-ups/index.html?example', { store: ENGLISH }); await seen(e, 'example'); await e.screenshot({ path: path.join(SHOTS, 'example.png'), fullPage: true });
  const odd = await e.evaluate(() => Example.WORDS.filter(w => { const list = Object.entries(Lang.get('words')).flatMap(([cat, l]) => Object.entries(l).flatMap(([n, t]) => t.split(/\s+/).map(x => `${x.replaceAll('-', '')} ${cat} ${n}`))); return !list.includes(`${w.word} ${w.cat} ${w.level}`) || !w.wrong.length || w.wrong.some(x => !Analysis.mistakes(w.word, x).length); }).map(w => w.word)); same(odd, [], 'example: words that are not in the game');
  for (const days of ['7', '30', '90', '0']) { await e.selectOption('#f-days', days); same(await e.$$eval('#results .card', l => l.filter(c => !c.checkVisibility() && c.dataset.only !== 'syllables').map(c => c.querySelector('h2').textContent)), [], `example, ${days} days: empty parts`); }
  // the same with the syllables
  await e.selectOption('#f-game', 'syllables/flash'); await seen(e, 'example, syllables'); for (const days of ['7', '30', '90', '0']) { await e.selectOption('#f-days', days); same(await e.$$eval('#results .card', l => l.filter(c => !c.checkVisibility() && c.dataset.only !== 'words').map(c => c.querySelector('h2').textContent)), [], `example with syllables, ${days} days: empty parts`); }
  if (await e.isVisible('#mixed-more')) await e.click('#mixed-more'); check(/SH → CH|CH → SH/.test(await e.innerText('#mixed')), `what takes the place of what: ${(await e.innerText('#mixed')).slice(0, 300)}`); await e.screenshot({ path: path.join(SHOTS, 'example_syllables.png'), fullPage: true }); await seen(e, 'example, all swaps');
  same(await e.evaluate(() => { const bank = new Map(Lang.get('syllables').list.flatMap(([level, cat, l, keys]) => l.split(' ').map(w => [w, { level, cat, keys }]))), g = Example.games().filter(x => x.exercise === 'syllables/flash');
    return [Example.SYLLABLES.filter(w => bank.get(w.word)?.cat !== w.cat || bank.get(w.word).level !== w.level || w.wrong.some(x => [...x].some(c => !bank.get(w.word).keys.includes(c)))).map(w => w.word), g.flatMap(x => x.answers).filter(a => a.by === 'screen' && (a.got.length > a.word.length || [...a.keys || ''].some(c => c !== '<' && !bank.get(a.word).keys.includes(c)))).map(a => `${a.word} ${a.keys}`), g.length]; }), [[], [], 40], 'syllables of the example');
  same(await e.evaluate(() => [['SHIP', 'CHIP'], ['BEND', 'BENT'], ['HAT', 'HOT'], ['STRAP', 'TRAP'], ['STOP', 'SPOT'], ['A', 'E'], ['SHIP', 'SHIPPING']].map(([word, got]) => { const { list, others } = Analysis.mixed([{ word, got, by: 'screen', day: '2026-01-01' }]); return others ? 'other' : `${list[0].from} ${list[0].to}`; })), ['SH CH', '-ND -NT', 'A O', 'STR TR', 'STOP SPOT', 'A E', 'other'], 'swaps');
  same(await e.evaluate(() => [['NOT', 'knot'], ['SHIP', 'chip']].map(([word, g]) => Analysis.unsure({ word, single: true, by: 'mic', ok: true, mic: [{ guesses: [g, 'ship'] }] }))), [false, true], 'unsure syllables'); await e.selectOption('#f-game', 'reading/flash');
  const tiles = await e.$$eval('.tile', l => l.map(t => t.innerText.replace(/\s+/g, ' '))); check(tiles.some(t => /Speed, keyboard \d\.\d syllables per second/.test(t)), `speed in the example: ${tiles.join(' | ')}`);
  for (const b of ['#words-more', '#games-more']) if (await e.isVisible(b)) await e.click(b); await e.$$eval('#games summary, #games button', l => l[0]?.click()); await seen(e, 'example, everything open');
  await e.setViewportSize({ width: 390, height: 844 }); await e.waitForTimeout(300); same(await e.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, 'example on a phone: too wide'); await e.context().close();
  const rules = await open(browser, 'grown-ups/index.html', { store: ENGLISH });
  same(await rules.evaluate(() => [['RABBIT', 'RABIT'], ['SHIP', 'SIP'], ['CAKE', 'KAKE'], ['FROG', 'FORG'], ['CAT', 'COT'], ['BED', 'DED'], ['STONE', 'STON'], ['KNIGHT', 'NIGHT'], ['SUN', ''], ['BUTTERFLY', 'BIRD']].map(([a, b]) => Analysis.mistakes(a, b).join('+'))), ['double', 'group', 'group', 'swap', 'vowel', 'similar', 'missing', 'group', 'none', 'other'], 'kinds of mistakes');
  same(await rules.evaluate(() => ['RABBIT', 'ELEPHANT', 'CAKE', 'CAKES', 'WATER'].map(w => Analysis.syllables(w).length)), [2, 3, 1, 2, 2], 'syllables');
  same(await rules.evaluate(() => [['SEA', 'see'], ['SEA', 'she']].map(([word, g]) => Analysis.unsure({ word, by: 'mic', ok: true, mic: [{ guesses: [g, 'sea'] }] }))), [false, true], 'unsure'); await rules.context().close();
}

async function tables(browser) {
  const page = await open(browser, 'games/times-tables/index.html', { store: ENGLISH }); await seen(page, 'times tables'); same(await page.title(), 'Times Table Trail', 'title');
  await page.click('text=2 players'); await page.waitForTimeout(300); await seen(page, 'times tables, game'); await page.click('text=Roll the die!'); await page.waitForSelector('text=How much is it?', { timeout: 15000 }); await seen(page, 'times tables, question');
  await page.screenshot({ path: path.join(SHOTS, 'tables.png') }); await page.keyboard.type('999'.slice(0, 2)); await page.keyboard.press('Enter'); await page.waitForTimeout(400); await seen(page, 'times tables, answer');
  await page.context().close();
}

(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${server.address().port}/`;
  const browser = speaking(process.env.BROWSER === 'webkit' ? await webkit.launch() : await chromium.launch(), 'en');
  const groups = { choice, games: b => Promise.all(WORLDS.map(w => games(b, w))), microphone, syllables: b => Promise.all([syllableList(b), micTest(b), ...WORLDS.map(w => syllables(b, w))]), history, grown, tables }, only = process.env.ONLY && process.env.ONLY.split(',');
  await Promise.all(Object.entries(groups).filter(([n]) => !only || only.includes(n)).map(([n, f]) => f(browser).catch(e => fails.push(`${n}: ${e.message.slice(0, 200)} ${String(e.stack).split('\n').filter(l => /Error|english_review|waiting|intercepts/.test(l)).slice(0, 6).join(' ').slice(0, 500)}`))));
  await browser.close(); server.close();
  console.log(`English site: ${passed} checks passed, ${fails.length} failed.`); fails.forEach(f => console.log(' -', f.slice(0, 700)));
  process.exit(fails.length ? 1 : 0);
})();
