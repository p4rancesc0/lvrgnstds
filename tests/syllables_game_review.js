// Checks the game with letters and syllables in all four worlds: the list, the mini keyboard, the microphone, what is written down, the layout.
// The rest is the code of the reading game, which has its own checks in reading_review.js.
//
// Usage: node tests/syllables_game_review.js [output_folder]     BROWSER=webkit uses the engine of the iPad
//        SITE_LANG=en node tests/syllables_game_review.js       only the layouts, in English (the rest is in english_review.js)
//        PART=1/2 node tests/syllables_game_review.js           half of the checks: run PART=2/2 at the same time to finish sooner
// Exit code 1 if a check fails.

const { chromium, webkit, devices } = require('playwright');
const { speaking, LANG } = require('./site_language');
const { spawnSync } = require('child_process'), fs = require('fs'), http = require('http'), path = require('path');
const { FAKE_MIC } = require('./fake_mic');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(path.resolve(process.argv[2] || path.join(__dirname, 'out')), 'syllables_game');
fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp' };
const THEMES = ['original', 'neon-arcade', 'gameboy', 'snes'];
const VIEWS = { ipadP: [820, 1106], ipadL: [1180, 746], ipad9L: [1080, 720], miniP: [744, 1059], miniL: [1133, 670], phone: [390, 664] };
const fails = []; let passed = 0, base;
const check = (cond, msg) => { cond ? passed++ : fails.push(msg); };
const same = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`);
const server = http.createServer((req, res) => { const p = decodeURIComponent(req.url.split('?')[0]); fs.readFile(path.join(ROOT, p.slice(1)), (err, data) => err ? res.writeHead(404).end() : res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }).end(data)); });

async function open(browser, theme, opts = {}, game = 'syllables') {
  const { defaultBrowserType, ...o } = opts, ctx = await browser.newContext(o); ctx.setDefaultTimeout(12000);
  const page = await ctx.newPage();
  page.on('pageerror', e => { if (!/start the audio device/.test(e.message)) fails.push(`${theme}: JS error ${e.message}`); });      // a test machine may have no sound
  page.on('request', r => { if (!r.url().startsWith(base) && !/^(blob|data):|^https:\/\/fonts\.g/.test(r.url())) fails.push(`${theme}: the page contacts ${r.url()}`); });
  page.on('response', r => { if (r.url().startsWith(base) && r.status() >= 400) fails.push(`${theme}: ${r.status()} ${r.url()}`); });
  await page.addInitScript(FAKE_MIC); await page.goto(`${base}games/${game}/${theme}.html`); await page.evaluate(() => document.fonts.ready);
  return page;
}
const exactTime = require('./exact_time')(open, check);
const settings = async page => { await page.click('.coin-frame'); await page.waitForFunction(() => G.scr === 'settings'); await page.waitForTimeout(400); };
// a short game with exactly these syllables, shown for 0.1 s
async function start(page, words, mode = 'drawn') {
  await page.click(`.im-pill[data-im=${mode}]`);
  await page.evaluate(l => { G.readyMs = 40; const s = document.getElementById('time-slider'); s.value = 1; s.dispatchEvent(new Event('input')); Choose.words = () => l.map(w => BANK.find(x => x.w === w)); }, words);
  await page.click('#btn-start'); await input(page);
}
const input = async page => { await page.waitForFunction(() => G.phase === 'input'); await page.waitForTimeout(130); };
const keys = page => page.$$eval('.kb-key', l => l.map(k => k.textContent).join(''));
const write = async (page, text) => { for (const c of text) await page.click(`.kb-key[data-k=${c}]`); };

async function list(browser) {
  const made = spawnSync('python3', ['tools/syllable_pages.py', 'check'], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }); check(made.status === 0, `the pages: ${made.stdout}${made.stderr}`);
  const page = await open(browser, 'original');
  const r = await page.evaluate(() => {
    const all = BANK.map(x => x.w), by = new Map(BANK.map(x => [x.w, x])), sounds = all.map(Hear.sound), rivals = [];
    // letters that are mistaken for each other in the school book, and hard and soft sounds
    for (const [a, b] of ['B P', 'D T', 'C G', 'F V', 'S Z', 'M N', 'BR PR', 'DR TR', 'CR GR', 'SB SP', 'SD ST', 'SC SG', 'SBR SPR', 'SDR STR', 'SCR SGR', 'C CH', 'G GH', 'CH GH', 'C CI', 'G GI', 'CI GI', 'SC SCH', 'SC SCI', 'L GL', 'N GN'].map(p => p.split(' ')))
      for (const v of 'AEIOU') if (by.has(a + v) && by.has(b + v)) rivals.push([a + v, b + v]);
    return { n: all.length, twice: all.filter((w, i) => all.indexOf(w) !== i), sound: all.filter((w, i) => sounds.indexOf(sounds[i]) !== i), missing: BANK.filter(x => [...x.w].some(c => !x.keys.includes(c))).map(x => x.w),
      keys: [...new Set(BANK.map(x => x.keys.length))].sort().join(), order: BANK.filter(x => [...x.keys].sort().join('') !== x.keys).length, pairs: rivals.length, leak: rivals.filter(([a, b]) => by.get(a).keys !== by.get(b).keys).map(p => p.join('/')),
      chi: ['CI', 'CHI', 'GI', 'GHI'].map(w => by.get(w).keys), vowels: by.get('A').keys, levels: [1, 2, 3].map(d => BANK.filter(x => x.diff <= d).length), cats: Object.keys(CATEGORIES).map(c => BANK.filter(x => x.cat === c).length),
      told: BANK.filter(x => categoryLabel(x).split(/[^A-Z]+/).includes(x.w)).map(x => x.w), out: ['CIE', 'GIE', 'SCIE', 'QUA'].filter(w => by.has(w)) };
  });
  same([r.twice, r.sound, r.missing, r.leak, r.told, r.out, r.order], [[], [], [], [], [], [], 0], 'the list: twice, same sound, key missing, the keys give it away, the category gives it away, left out on purpose, order of the keys');
  same([r.chi, r.vowels, r.keys], [Array(4).fill('CGHILN'), 'AEIOU', '5,6'], 'the keys'); check(r.pairs > 90, `only ${r.pairs} pairs compared`);
  same([r.n, r.levels, r.cats], [180, [60, 92, 180], [5, 49, 20, 18, 53, 35]], 'how many'); await page.context().close();
}

// written with the mini keyboard: right, wrong, and what the archive keeps
async function writing(browser, t) {
  const page = await open(browser, t, { ...devices['iPad Pro 11'] }); await settings(page);
  same(await page.$$eval('.im-pill', l => l.map(p => p.dataset.im + p.classList.contains('active'))), ['drawntrue', 'micfalse'], `${t}: ways to answer`);
  await page.evaluate(() => { window.told = []; new MutationObserver(() => told.push(document.getElementById('phase-lbl').textContent)).observe(document.getElementById('phase-lbl'), { childList: true }); });
  await start(page, ['CHI', 'A', 'STRA', 'GNI']);
  same([await keys(page), await page.innerText('#hud-cat'), await page.$$eval('.l-box', l => l.length)], ['CGHILN', 'C · G', 3], `${t}: CHI`);
  const size = await page.evaluate(() => ['.kb-key', '#btn-confirm', '#btn-back'].map(s => { const b = document.querySelector(s).getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; }));
  check(size[0][0] >= 88 && size[0][1] >= 80 && size[1][0] >= 350 && size[1][1] >= 74 && size[2][0] >= 98 && size[2][1] >= 74, `${t}: buttons on the iPad ${JSON.stringify(size)}`);
  await write(page, 'CN'); await page.click('#btn-back'); await write(page, 'HI'); await page.screenshot({ path: path.join(SHOTS, `${t}_keys.png`) }); await page.click('#btn-confirm');
  await page.waitForFunction(() => G.idx === 1); await input(page); same([await keys(page), await page.innerText('#hud-cat')], ['AEIOU', 'VOCALI'], `${t}: A`); await write(page, 'E'); await page.click('#btn-confirm');
  await page.waitForTimeout(500); check((await page.innerText('#fb-word-area')).replace(/\s+/g, ' ').trim() === 'ERA: A', `${t}: the right one after a mistake: ${await page.innerText('#fb-word-area')}`);
  await page.waitForFunction(() => G.idx === 2); await input(page); same(await keys(page), 'ABDRST', `${t}: STRA`); await page.keyboard.type('stra'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => G.idx === 3); await input(page); await page.waitForTimeout(1000); await page.click('#btn-confirm'); await page.waitForFunction(() => G.scr === 'final');      // empty boxes are an answer
  same(await page.evaluate(() => told.filter(x => /LA (LETTERA|SILLABA)/.test(x)).map(x => x.replace(/^\S+ /, '')).slice(0, 4)), ['GUARDA LA SILLABA!', 'SCRIVI LA SILLABA CHE HAI VISTO!', 'GUARDA LA LETTERA!', 'SCRIVI LA LETTERA CHE HAI VISTO!'], `${t}: texts`);
  check(await page.evaluate(() => !told.some(x => /PAROLA/.test(x)) && !/parol/i.test(document.body.innerText)), `${t}: a text still says "parola"`);
  const g = await page.evaluate(async () => { const l = await Results.all(); return { n: l.length, ...l[0], version: document.querySelector('.app-version').textContent }; }), a = g.answers || [];
  same([g.n, g.exercise, 'v' + g.app, g.settings?.input, !!g.end], [1, 'syllables/flash', g.version, 'screen', true], `${t}: the game in the archive`);
  same(a.map(x => [x.word, x.got, x.ok, x.cat, x.by]), [['CHI', 'CHI', true, 'c-g', 'screen'], ['A', 'E', false, 'vowels', 'screen'], ['STRA', 'STRA', true, 'three', 'screen'], ['GNI', '', false, 'sc-gl-gn', 'screen']], `${t}: the answers`);
  check(a[0]?.keys === 'CN<HI' && a.every(x => x.want === 100 && x.shown > 0), `${t}: keys and times ${JSON.stringify(a.map(x => [x.keys, x.want, x.shown]))}`);
  await page.context().close();
}

// said to an iPad with the bug of iPadOS 27: the sound counts, not the spelling
async function saying(browser, t) {
  const page = await open(browser, t, { ...devices['iPad Pro 11'] }); await settings(page); await start(page, ['CE', 'SCHI', 'O', 'GHI', 'DA'], 'mic');
  check(!await page.isVisible('#kb') && (await page.innerText('#mic-status')) === "Tocca il microfono e di' cosa hai visto", `${t}: the prompt`);
  const say = async g => { await page.evaluate(g => { fakeMic.guesses = g; }, g); await page.click('#mic-btn'); await page.waitForFunction(() => /Ho sentito|Non ho capito/.test(document.getElementById('mic-status').textContent)); return page.evaluate(() => [G.typed, [...document.querySelectorAll('.l-box')].map(b => b.textContent).join('')]); };
  const next = async i => { await page.click('#btn-confirm'); await page.waitForFunction(i => G.idx === i || G.scr === 'final', i); if (i < 5) await input(page); };
  same(await say(["c'è"]), ['CE', 'CE'], `${t}: CE`); await next(1);
  same(await say(['Ski', 'S Ski']), ['SCHI', 'SCHI'], `${t}: SCHI, as a real iPad writes it`); await next(2);
  same(await say(['Ho', 'Oh']), ['O', 'O'], `${t}: O`); await next(3);
  same(await say(['...']), ['', ''], `${t}: nothing understood`); await page.waitForTimeout(150); same(await say(['chi', 'ci']), ['CHI', 'CHI'], `${t}: another syllable`); await next(4);
  // to the mini keyboard and back
  await page.click('#mode-switch'); check(await page.isVisible('#kb') && await keys(page) === 'ABDEPT', `${t}: the mini keyboard after the microphone: ${await keys(page)}`); await page.click('#mode-switch'); check(!await page.isVisible('#kb'), `${t}: back to the microphone`);
  await page.waitForTimeout(150); same(await say(['dà']), ['DA', 'DA'], `${t}: DA`); await next(5);
  same(await page.evaluate(() => [G.results.map(r => r.ok), fakeMic.cuts, fakeMic.loud]), [[true, true, true, false, true], 0, 0], `${t}: right or wrong, sessions cut, talking aloud`); await page.context().close();
}

// the syllables learn only from the syllables, and the reading game only from the words
async function apart(browser) {
  const page = await open(browser, 'original'), go = async (p, game) => { await p.goto(`${base}games/${game}/original.html`); await p.waitForTimeout(400); return p.evaluate(() => { const l = Choose.words(BANK, 20, 700, false); G.words = l; return l.every((_, i) => Choose.why(i) === 'random'); }); };
  const fill = exercise => page.evaluate(async e => { const g = Results.create(e, 'test', Player.name(), {}); g.answers = BANK.slice(0, 40).map((x, i) => ({ word: x.w, ok: i % 3 > 0, shown: 700, by: 'screen' })); await Results.save(g); }, exercise);
  await fill('reading/flash'); check(await go(page, 'syllables'), 'the words of the reading game change the choice of the syllables');
  await fill('syllables/flash'); check(!await go(page, 'syllables'), 'the syllables do not come back after a mistake'); await page.context().close();
  const other = await open(browser, 'original'); await other.evaluate(async () => { const g = Results.create('syllables/flash', 'test', Player.name(), {}); g.answers = BANK.slice(0, 40).map(x => ({ word: x.w, ok: false, shown: 700, by: 'screen' })); await Results.save(g); });
  check(await go(other, 'reading'), 'the syllables change the choice of the words'); await other.context().close();
}

async function layout(browser, t, v) {
  const [width, height] = VIEWS[v], page = await open(browser, t, { viewport: { width, height }, hasTouch: true }); await settings(page);
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const cut = await page.evaluate(() => [...document.querySelectorAll('#screen-settings :is(.diff-pill,.cat-pill,.set-lbl)')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)); same(cut, [], `${t} ${v}: texts that do not fit`);
  const box = await page.evaluate(() => { const b = document.querySelector('.settings-inner'); return b.scrollHeight - b.clientHeight; }); check(await wide() <= 0 && (v === 'phone' || box <= 1), `${t} ${v}: the settings scroll (${box})`);
  await page.screenshot({ path: path.join(SHOTS, `${t}_${v}_settings.png`) });
  await start(page, LANG === 'en' ? ['STRETCH', 'THICK'] : ['STRA', 'SCHI']); await page.waitForTimeout(400);
  const r = await page.evaluate(() => { const at = s => [...document.querySelectorAll(s)].map(e => e.getBoundingClientRect()), k = at('.kb-key'), all = [...k, ...at('.l-box'), ...at('#btn-confirm'), ...at('#btn-back'), ...at('.hud-cat')];
    return { rows: new Set(k.map(b => Math.round(b.top))).size, w: Math.min(...k.map(b => b.width)), h: Math.min(...k.map(b => b.height)), gap: Math.min(...k.slice(1).map((b, i) => b.left - k[i].right)), out: all.filter(b => b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight).length, clear: at('#btn-confirm')[0].top - k[0].bottom, boxes: k[0].top - at('.l-box')[0].bottom }; });
  check(r.rows === 1 && r.w >= 46 && r.h >= 60 && r.gap >= 5 && r.out === 0 && r.clear >= 6 && r.boxes >= 6 && await wide() <= 0, `${t} ${v}: the mini keyboard ${JSON.stringify(r)}`);
  await page.screenshot({ path: path.join(SHOTS, `${t}_${v}_keys.png`) }); await page.context().close();
}

(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${server.address().port}/`;
  const browser = speaking(process.env.BROWSER === 'webkit' ? await webkit.launch() : await chromium.launch());
  const part = (process.env.PART || '1/1').split('/').map(Number), mine = l => l.filter((_, i) => i % part[1] === part[0] - 1);
  const jobs = mine([...LANG === 'en' ? [] : [...THEMES.flatMap(t => [['writing', () => writing(browser, t)], ['saying', () => saying(browser, t)]]), ['list', () => list(browser)], ['apart', () => apart(browser)]], ...THEMES.flatMap(t => Object.keys(VIEWS).map(v => ['layout', () => layout(browser, t, v)]))]);
  await Promise.all(Array.from({ length: Math.ceil(6 / part[1]) }, async () => { while (jobs.length) { const [name, f] = jobs.shift(); await f().catch(e => fails.push(`${name}: ${String(e.stack).split('\n').slice(0, 6).join(' ')}`)); } }));
  // the time can only be measured on a computer that is not too busy: last, one at a time
  for (const t of LANG === 'en' ? [] : mine(THEMES)) await exactTime(browser, t).catch(e => fails.push(`time: ${e.message}`));
  await browser.close(); server.close();
  console.log(`Game with letters and syllables${LANG === 'en' ? ' in en' : ''}${part[1] > 1 ? ' part ' + part.join('/') : ''}: ${passed} checks passed, ${fails.length} failed.`);
  fails.forEach(f => console.log(' -', f.slice(0, 700)));
  process.exit(fails.length ? 1 : 0);
})();
