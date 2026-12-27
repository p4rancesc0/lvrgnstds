// Checks the page for grown-ups: syllables and mistakes, numbers, charts, files, and that nobody opens it by accident.
//
// Usage: node tests/grown_ups_review.js [output_folder]     BROWSER=webkit uses the engine of the iPad, ONLY=example,files runs some groups
// Exit code 1 if a check fails. All the games in here are invented.

const { chromium, webkit, devices } = require('playwright');
const { speaking } = require('./site_language');
const fs = require('fs'), http = require('http'), path = require('path');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(path.resolve(process.argv[2] || path.join(__dirname, 'out')), 'grown-ups');
fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png' };
const fails = []; let passed = 0;
const check = (cond, msg) => { cond ? passed++ : fails.push(msg); };
const same = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`);

const server = http.createServer((req, res) => {
  let p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).slice(1)); if (p.endsWith(path.sep) || p === ROOT) p = path.join(p, 'index.html');
  fs.readFile(p, (err, data) => err ? res.writeHead(404).end() : res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }).end(data));
});
let base;

/* ── invented games ── */
const two = n => String(n).padStart(2, '0');
function startOf(daysAgo, hour = 17) { const t = new Date(Date.now() - daysAgo * 864e5); return `${t.getFullYear()}-${two(t.getMonth() + 1)}-${two(t.getDate())}T${two(hour)}:05:09.000+01:00`; }
let id = 0;
const answer = (word, got, by = 'keyboard', shown = 500, more = {}) => ({ word, cat: 'casa', level: 1, at: 4000, want: shown, shown, frames: Math.round(shown / 16.7), by, got, ok: word === got, first: 900, total: 2500, ...(by === 'mic' ? { mic: [{ open: 300, end: 900, guesses: [got.toLowerCase()] }] } : { keys: got, key_at: [...got].map((_, i) => 900 + i * 200) }), ...more });
const game = (answers, { player = 'Anna Prova', days = 1, ...more } = {}) => ({ v: 1, id: `test-${String(++id).padStart(5, '0')}`, exercise: 'reading/flash', app: '1.6.0', player, start: startOf(days), end: startOf(days), device: { kind: 'iPad', browser: 'Safari', screen: '820x1180' }, settings: { theme: 'snes', level: 1, category: 'all', words: 10, time: 500, input: 'keyboard' }, answers, ...more });
const file = games => JSON.stringify({ format: 'lvrgnstds-results', v: 1, exported: startOf(0), games });
const GAMES = [
  game([answer('CASA', 'CASO'), answer('CASA', 'CASO'), answer('CASA', 'CASA'), answer('GATTO', 'GATO'), answer('LUNA', 'LUNA', 'keyboard', 500, { keys: 'LUMA<<NA', key_at: [1, 2, 3, 4, 5, 6, 7, 8] })], { days: 2 }),
  game([answer('CASA', 'CASSA', 'mic'), answer('PESCE', 'PESCE', 'mic'), answer('PESCE', 'PESCE', 'mic', 300, { mic: [{ open: 200, end: 700, guesses: ['pesche', 'pesce'] }] })], { days: 1, end: null }),
  game([answer('SOLE', 'SOLO')], { days: 60 }),
  game([answer('MARE', 'MALE')], { player: 'Bruno Prova', days: 5 }),
  { ...game([{ anything: 1 }], { days: 1 }), exercise: 'reading/another-one' },
];

async function open(browser, opts = {}, games = GAMES) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, acceptDownloads: true, ...opts }); ctx.setDefaultTimeout(9000);
  const page = await ctx.newPage();
  page.on('pageerror', e => fails.push(`JS error ${e.message}`));
  page.on('request', r => { if (!r.url().startsWith(base) && !/^(blob|data):/.test(r.url())) fails.push(`the page contacts ${r.url()}`); });
  page.on('requestfailed', r => { if (r.url().startsWith(base)) fails.push(`did not load: ${r.url()} ${r.failure().errorText}`); });
  page.on('response', r => { if (r.status() >= 400) fails.push(`did not load: ${r.url()} ${r.status()}`); });
  await page.goto(`${base}grown-ups/index.html`);
  if (games) await load(page, file(games));
  return page;
}
async function load(page, text, name = 'lettura.txt') {
  await page.evaluate(() => { document.getElementById('message').hidden = true; });
  await page.setInputFiles('#file', { name, mimeType: 'text/plain', buffer: Buffer.from(text) });
  await page.waitForFunction(() => !document.getElementById('message').hidden);
  return page.innerText('#message');
}
const tiles = page => page.$$eval('.tile', l => Object.fromEntries(l.map(t => [t.querySelector('.k').textContent, `${t.querySelector('.v').textContent} | ${t.querySelector('.d').textContent}`])));
const rows = page => page.$$eval('#words tr', l => l.slice(1).map(r => [...r.children].slice(0, 4).map(c => c.textContent.replace(/\s+/g, ' ')).join(' | ')));

// the words as the game builds them: its own script after the one of the language
const BANK = ['lang/it/words.js', 'games/reading/words.js'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
async function rules(browser) {
  const page = await open(browser, {}, null);
  const bank = BANK;
  const r = await page.evaluate(bank => {
    const words = new Function('stripAccents', 'document', `${bank}; return BANK;`)(s => s, { createElement: () => ({ dataset: {} }), getElementById: () => ({ appendChild() {} }) });
    const S = w => Analysis.syllables(w).join('-'), M = (a, b) => Analysis.mistakes(a, b).join('+'), many = (n, right, shown) => Array.from({ length: n }, (_, i) => ({ word: 'CASA', shown, ok: i < right }));
    return {
      odd: words.filter(b => Analysis.syllables(b.w).length !== (b.diff === 3 ? 3 : 2)).map(b => S(b.w)), whole: words.every(b => S(b.w).replaceAll('-', '') === b.w),
      split: ['CASA', 'GATTO', 'PONTE', 'CESPUGLIO', 'MERAVIGLIOSO', 'MAIALE', 'AIUOLA', 'BUOI', 'ACQUA', 'CAFFÈ', 'CITTÀ', 'ASTRONAVE', 'TRANQUILLO', 'FAMIGLIA', 'CAMICIA', 'ZIO', 'EUROPA', 'PSICOLOGO', 'QUADERNO', 'SCIENZA'].map(S),
      mistakes: [['CASA', 'CASO'], ['GATTO', 'GATO'], ['CASA', 'CASSA'], ['CHIESA', 'CIESA'], ['GNOMO', 'NOMO'], ['SQUALO', 'SCUALO'], ['PORTA', 'PROTA'], ['BARCA', 'PARCA'], ['SOLE', 'SLE'], ['CANE', 'CANTE'], ['LANA', 'RADIO'], ['CAFFÈ', 'CAFFE'], ['LUNA', '']].map(x => M(...x)),
      reading: [many(29, 29, 500), many(40, 40, 500), many(40, 10, 500), [...many(20, 20, 1000), ...many(20, 18, 500), ...many(20, 6, 250)], [...many(20, 12, 1000), ...many(20, 20, 500)]].map(a => { const e = Analysis.reading(a); return e.kind + (e.v ? ` ${Math.round(e.v * 10) / 10}` : ''); }),
      unsure: [['mic', true, ['Pèsce']], ['mic', true, ['un pesce']], ['mic', true, ['pe sce']], ['mic', true, ['pesche', 'pesce']], ['mic', false, ['pesche']], ['keyboard', true, ['x']], ['mic', true, null]].map(([by, ok, guesses]) => Analysis.unsure({ word: 'PESCE', by, ok, mic: [{ error: 'no-speech' }, { guesses }] })),
      speed: [700, 500.1, 499.9].map(shown => Analysis.speed({ word: 'CASA', shown })), range: [[8, 10], [0, 0], [5, 5]].map(x => Analysis.range(...x).map(v => Math.round(v * 100))),
    };
  }, bank);
  check(r.whole, 'syllables lose letters');
  same(r.odd.sort(), ['A-NI-MA-LE', 'CAM-MI-NA-RE', 'MA-E-STRO', 'PA-U-RA', 'SOR-RI-DE-RE', 'TE-LE-FO-NO'].sort(), 'words with another number of syllables than their level');
  same(r.split, ['CA-SA', 'GAT-TO', 'PON-TE', 'CE-SPU-GLIO', 'ME-RA-VI-GLIO-SO', 'MA-IA-LE', 'A-IUO-LA', 'BUOI', 'AC-QUA', 'CAF-FÈ', 'CIT-TÀ', 'A-STRO-NA-VE', 'TRAN-QUIL-LO', 'FA-MI-GLIA', 'CA-MI-CIA', 'ZI-O', 'EU-RO-PA', 'PSI-CO-LO-GO', 'QUA-DER-NO', 'SCIEN-ZA'], 'syllables');
  same(r.mistakes, ['vowel', 'double', 'double', 'group', 'group', 'group', 'swap', 'similar', 'missing', 'extra', 'other', '', 'none'], 'kinds of mistakes');
  same(r.reading, ['few', 'at-least 4', 'below 4', 'about 4.7', 'at-least 4'], 'reading speed');
  same(r.unsure, [false, false, false, true, false, false, false], 'unsure microphone');
  same([r.speed, r.range], [[2.9, 4, 4], [[49, 94], [0, 100], [57, 100]]], 'speed and uncertainty');
  await page.context().close();
}

async function numbers(browser) {
  const page = await open(browser);
  check((await page.innerText('#message')) === '5 partite nuove. Ora ci sono 5 partite da iPad.', `import says: ${await page.innerText('#message')}`);
  same(await page.$$eval('#f-player option', l => l.map(o => o.textContent)), ['Anna Prova', 'Bruno Prova'], 'players');
  same(await tiles(page), { 'Parole lette': '8 | in 2 partite', 'Giuste, tastiera': '40% | 2 su 5', 'Giuste, microfono': '67% | 2 su 3, 1 incerta', 'Velocità, tastiera': '– | ancora 25 parole per una stima', 'Velocità, microfono': '– | ancora 27 parole per una stima', 'Capite al primo tentativo': '2 | delle 2 dette e capite', 'Errori corretti subito': '1 | parola sistemata prima di confermare' }, 'tiles');
  same(await rows(page), ['CASA CA-SA | CASO ×2, 🎤 CASSA | 2 su 3 | 1 su 1', 'GATTO GAT-TO | GATO | 1 su 1 | –'], 'words');
  same(await page.$$eval('#kinds .bar', l => l.map(b => b.children[0].textContent.split(' (')[0] + ' ' + [...b.querySelectorAll('.row span')].map(s => s.textContent).join('/'))), ['Doppie 1/1', 'Vocale cambiata 2/0'], 'kinds');
  same(await page.$$eval('#speeds table tr', l => l.map(r => [...r.children].map(c => c.textContent).join(' '))), ['sillabe al secondo Tastiera giuste Microfono giuste', '4–5 40% 2 su 5 50% 1 su 2', '5–6 – – – –', '6–8 – – 100% 1 su 1'], 'speeds');
  same(await page.$$eval('#days table tr', l => l.slice(1).map(r => [...r.children].slice(1).map(c => c.textContent).join(' '))), ['40% 2 su 5 – –', '– – 67% 2 su 3'], 'days');
  check(await page.$eval('#words td span', s => s.lastElementChild.getBoundingClientRect().left - s.firstElementChild.getBoundingClientRect().right >= 3), 'the word and its syllables stick together');
  await page.selectOption('#f-days', '0'); check((await tiles(page))['Parole lette'] === '9 | in 3 partite', 'the period does not filter');
  await page.selectOption('#f-by', 'mic'); same(Object.keys(await tiles(page)), ['Parole lette', 'Giuste, microfono', 'Velocità, microfono', 'Capite al primo tentativo'], 'only the microphone');
  await page.selectOption('#f-by', ''); await page.selectOption('#f-player', 'Bruno Prova'); same(await rows(page), ['MARE MA-RE | MALE | 1 su 1 | –'], 'another player');
  await page.selectOption('#f-player', 'Anna Prova');

  await page.hover('#speeds .hit'); check(/33%.*2 giuste su 6/.test(await page.innerText('#tip').then(t => t.replace(/\s+/g, ' '))), `tooltip: ${await page.innerText('#tip')}`);
  await page.focus('#days .hit'); check(await page.isVisible('#tip'), 'no numbers with the keyboard');
  const first = page.locator('.game').first(); await first.locator('summary').click(); await first.locator('table').waitFor(); const text = (await first.innerText()).replace(/\s+/g, ' ');
  check(/2 su 3/.test(text) && /lasciata a metà/.test(text) && /✗ CASSA 0,50 s 4,0 0,9 s 2,5 s microfono, sentito: cassa/.test(text) && /sentito: pesche \/ pesce \(incerta\)/.test(text) && !/sentito: pesce \(/.test(text), `details of a game: ${text}`);
  const count = () => page.evaluate(async () => (await Results.all()).length), before = await count();
  page.once('dialog', d => d.dismiss()); await first.locator('.danger').click(); await page.waitForTimeout(150); check(await count() === before, 'a game is deleted without a yes');
  page.once('dialog', d => d.accept()); await first.locator('.danger').click(); await page.waitForFunction(() => document.getElementById('message').textContent === 'Partita cancellata.'); check(await count() === before - 1, 'the game is still there');
  page.once('dialog', d => d.accept()); await page.click('#wipe'); await page.waitForFunction(() => document.getElementById('message').textContent === 'Cancellato.');
  same(await page.evaluate(async () => [...new Set((await Results.all()).map(g => g.player))]), ['Bruno Prova'], 'who is left after deleting one player');
  await page.context().close();
}

async function files(browser) {
  const page = await open(browser);
  await page.evaluate(() => { window.sent = []; navigator.canShare = d => d.files?.length === 1; navigator.share = async d => { sent.push([d.files[0].name, d.files[0].type, await d.files[0].text()]); if (window.refuse) throw new DOMException('no', window.refuse); }; });
  await page.click('#send'); await page.waitForFunction(() => sent.length === 1 && document.getElementById('message').textContent.startsWith('Fatto'));
  const [name, type, text] = await page.evaluate(() => sent[0]), out = JSON.parse(text);
  check(/^lettura-anna-prova-\d{4}-\d\d-\d\d\.txt$/.test(name) && type === 'text/plain' && out.games.length === 4 && out.games.every(g => g.player === 'Anna Prova'), `sent file: ${name} ${type} ${out.games.length}`);
  await page.evaluate(() => { document.getElementById('message').hidden = true; window.refuse = 'AbortError'; }); await page.click('#send'); await page.waitForTimeout(200); check(!await page.isVisible('#message'), 'a message after closing the share menu');
  await page.evaluate(() => { window.refuse = 'NotAllowedError'; }); let [d] = await Promise.all([page.waitForEvent('download'), page.click('#send')]); check(d.suggestedFilename() === name, 'no file when sharing fails');
  await page.evaluate(() => { navigator.canShare = () => false; });[d] = await Promise.all([page.waitForEvent('download'), page.click('#send')]); check((await page.innerText('#message')).includes('allegalo a una mail'), 'no help where sharing does not exist');

  // the same file on another device, twice
  const other = await open(browser, {}, null); await other.waitForSelector('#empty'); check(!await other.isVisible('#results') && !await other.isVisible('#filters'), 'the empty page shows something');
  check(await load(other, fs.readFileSync(await d.path(), 'utf8')) === '4 partite nuove. Ora ci sono 4 partite da iPad.' && await load(other, text) === '0 partite nuove, 4 già qui. Ora ci sono 4 partite da iPad.', 'the second time counts again');
  same((await rows(other)).length, 2, 'words on the other device');
  for (const bad of ['ciao', '{}', 'PK\u0003\u0004', '[1,2]']) check((await load(other, bad, 'foto.txt')).includes('foto.txt: non è un file di questo gioco'), `a wrong file is accepted: ${bad}`);
  check((await load(other, JSON.stringify({ format: 'lvrgnstds-results', v: 9, games: [] }))).includes('versione più nuova'), 'a newer file is not explained');

  // a hostile file: its texts stay texts, and formulas do not reach Excel
  const evil = '<img src=x onerror="window.hacked=1">', nasty = game([answer('CASA', evil), { ...answer('CASA', 'CASO'), keys: evil }, { ...answer('CASA', '=1+1'), cat: '=cmd()' }, { word: evil, ok: false, shown: 1, by: 'mic' }, { ...answer('CASA', 'CASE'), shown: 'x' }, { ...answer('LUNA', 'LUNO', 'mic'), mic: [null, { guesses: [evil] }, 5] }], { player: evil, device: { kind: evil }, settings: { theme: evil, level: evil, time: evil } });
  await load(other, file([nasty])); await other.selectOption('#f-player', evil); await other.click('.game summary'); await other.waitForTimeout(200);
  check(await other.evaluate(() => !window.hacked && !document.querySelector('main img')) && (await other.innerText('#words')).includes('<img'), 'a text from a file becomes part of the page');
  [d] = await Promise.all([other.waitForEvent('download'), other.click('#csv')]);
  const csv = fs.readFileSync(await d.path(), 'utf8'), lines = csv.trim().split('\r\n');
  check(csv.startsWith('\ufeff') && lines.length === 5 && !/(^|;)[=+@-]/m.test(csv) && lines[0].split(';').length === 28, `table for Excel: ${csv.slice(0, 900)}`);
  await page.selectOption('#f-player', 'Anna Prova'); [d] = await Promise.all([page.waitForEvent('download'), page.click('#csv')]);
  const line = fs.readFileSync(await d.path(), 'utf8').split('\r\n').find(l => l.includes('GATO'));
  check(/;GATTO;GAT-TO;2;casa;1;500;500;30;4;tastiera;GATO;no;Doppie;900;2500;GATO;;;;a caso;parole$/.test(line), `line for Excel: ${line}`);
  await page.context().close(); await other.context().close();
}

// The game with letters and syllables: never mixed with the words, and what takes the place of what
async function syllables(browser) {
  const S = (word, got, by = 'screen', more = {}) => answer(word, got, by, 500, { cat: 'c-g', level: 2, ...more }), said = (word, got, ...guesses) => S(word, got, 'mic', { mic: [{ open: 300, end: 900, guesses }] });
  const syll = (answers, more) => ({ ...game(answers, more), exercise: 'syllables/flash', settings: { theme: 'snes', level: 2, category: 'c-g', words: 10, time: 500, input: 'screen' } });
  const page = await open(browser, {}, [...GAMES,
    syll([S('CHI', 'CI'), S('CHI', 'CI'), S('CHE', 'CE'), S('GHI', 'CHI'), S('A', 'E', 'screen', { cat: 'vowels', level: 1 }), S('CIA', 'CA'), S('STRA', ''), S('CI', 'CI', 'screen', { keys: 'CH<I', key_at: [1, 2, 3, 4] })], { days: 1 }),
    syll([said('CE', 'CE', "c'è"), said('SCHI', 'SCHI', 'sci', 'ski'), said('DA', 'TA', 'ta'), said('SCU', 'SCUSA', 'scusa')], { days: 0 })]);
  same([await page.isVisible('#w-game'), await page.$$eval('#f-game option', l => l.map(o => o.textContent)), await page.inputValue('#f-game')], [true, ['Parole', 'Lettere e sillabe'], 'syllables/flash'], 'the choice, at first the last game played');
  const t = await tiles(page); same(t, { 'Sillabe lette': '12 | in 2 partite', 'Giuste, tastiera': '13% | 1 su 8', 'Giuste, microfono': '50% | 2 su 4, 1 incerta', 'Capite al primo tentativo': '2 | delle 2 dette e capite', 'Errori corretti subito': '1 | sillaba sistemata prima di confermare', 'Scambio più frequente': 'CH → C | 3 volte' }, 'tiles of the syllables');
  same(await page.$$eval('#mixed tr', l => l.slice(1).map(r => [...r.children].slice(0, 4).map(c => c.textContent).join(' | '))), ['CH → C | CHI → CI ×2, CHE → CE | 3 | –', 'A → E | A → E | 1 | –', 'CI → C | CIA → CA | 1 | –', 'D → T | DA → TA | – | 1', 'GH → CH | GHI → CHI | 1 | –'], 'what is mixed up');
  check((await page.innerText('#mixed-others')).startsWith('2 altre risposte sbagliate non sono qui'), `the others: ${await page.innerText('#mixed-others')}`); check((await rows(page))[0] === 'CHI | CI ×2 | 2 su 2 | –', `the first syllable: ${await rows(page)}`);
  const heads = () => page.$$eval('#results h2', l => l.filter(h => h.checkVisibility()).map(h => h.textContent)), mine = await heads(); check(!mine.some(h => /parol|velocità|lunghezza/i.test(h)) && mine.includes('Che cosa si scambia') && mine.includes('Per categoria e per difficoltà'), `titles: ${mine}`);
  check(!/sillabe al secondo|sill\/s/i.test(await page.innerText('#results')), 'syllables per second for one syllable');
  const first = page.locator('.game').first(); await first.locator('summary').click(); await first.locator('table').waitFor(); const text = (await first.innerText()).replace(/\s+/g, ' ');
  check(/2 su 4 SNES/.test(text) && /sentito: c'è(?! \()/.test(text) && /sentito: sci \/ ski \(incerta\)/.test(text), `details: ${text}`);
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('#csv')]), csv = fs.readFileSync(await d.path(), 'utf8').trim().split('\r\n');
  check(csv.filter(l => /;lettere e sillabe$/.test(l)).length === 12 && csv.filter(l => /;parole$/.test(l)).length === 9 && csv.some(l => /;CHI;CHI;1;C · G;2;.*;mini tastiera;CI;no;/.test(l)), `both games in the table for Excel: ${csv[1]}`);
  // the words are the same as without the syllables
  await page.selectOption('#f-game', 'reading/flash'); const alone = await open(browser); same([await tiles(page), await rows(page), await heads()], [await tiles(alone), await rows(alone), await heads()], 'the words next to the syllables');
  check(!await alone.isVisible('#w-game') && !await page.isVisible('#mixed'), 'the choice shows without syllables'); check(!(await heads()).includes('Che cosa si scambia'), 'the syllables part shows for the words');
  await page.selectOption('#f-player', 'Bruno Prova'); check(!await page.isVisible('#w-game') && (await tiles(page))['Parole lette'].startsWith('1 '), 'a player without syllables'); await page.selectOption('#f-player', 'Anna Prova'); check(await page.inputValue('#f-game') === 'syllables/flash', 'back to the player with syllables');
  // the example speaks of syllables that exist
  const list = fs.readFileSync(path.join(ROOT, 'games/syllables/list.js'), 'utf8'), r = await page.evaluate(list => {
    const BANK = new Function('stripAccents', 'Hear', 'document', `${list}; return BANK;`)(s => s, Hear, { createElement: () => ({ dataset: {} }), getElementById: () => ({ appendChild() {} }) }), g = Example.games().filter(x => x.exercise === 'syllables/flash');
    return { unknown: Example.SYLLABLES.filter(w => !BANK.some(b => b.w === w.word && b.cat === w.cat && b.diff === w.level)).map(w => w.word), impossible: g.flatMap(x => x.answers).filter(a => a.by === 'screen' && (a.got.length > a.word.length || [...a.keys || ''].some(c => c !== '<' && !BANK.find(b => b.w === a.word).keys.includes(c)))).map(a => `${a.word} ${a.keys}`), n: g.length };
  }, list);
  same([r.unknown, r.impossible, r.n], [[], [], 40], 'syllables of the example');
  for (const [name, opts] of [['phone', { viewport: { width: 390, height: 664 } }], ['ipad', { viewport: { width: 820, height: 1106 }, colorScheme: 'dark' }]]) { const p = await open(browser, opts, null); await p.goto(`${base}grown-ups/index.html?example`); await p.waitForSelector('.tile'); await p.selectOption('#f-game', 'syllables/flash');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: the page is too wide`); same(await p.$$eval('#results .card', l => l.filter(c => !c.checkVisibility() && c.dataset.only !== 'words').map(c => c.querySelector('h2').textContent)), [], `${name}: empty parts`); await p.screenshot({ path: path.join(SHOTS, `syllables_${name}.png`), fullPage: true }); await p.context().close(); }
  await page.context().close(); await alone.context().close();
}

// The same player on two devices, with the name written in another way, and once with another name
async function merge(browser) {
  const pc = { device: { kind: 'Windows', browser: 'Chrome', screen: '2560x1440' } }, sent = async page => { const [d] = await Promise.all([page.waitForEvent('download'), page.click('#save')]); return fs.readFileSync(await d.path(), 'utf8'); };
  const names = page => page.$$eval('#f-player option', l => l.map(o => o.textContent)), words = async page => (await tiles(page))['Parole lette'], done = (page, text) => page.waitForFunction(t => document.getElementById('message').textContent.startsWith(t), text);
  const a = await open(browser, {}, [game([answer('CASA', 'CASO')], { player: 'Anna Prova', days: 3 }), game([answer('LUNA', 'LUNA')], { player: 'Anna Prova', days: 2, device: { kind: 'iPad', browser: 'Safari', screen: '1180x820' } })]);
  check(!await a.isVisible('#w-device') && !await a.isVisible('#same'), 'one device and one name, but the page offers to choose or to join');
  const b = await open(browser, {}, [game([answer('CASA', 'CASA')], { player: 'anna pròva', days: 1, ...pc }), game([answer('SOLE', 'SOLO')], { player: 'Nina', days: 4, ...pc })]);
  same(await names(b), ['anna pròva', 'Nina'], 'names before the merge');
  check(await load(b, await sent(a)) === '2 partite nuove. Ora ci sono 4 partite da iPad e Windows.' || (await b.innerText('#message')) === '2 partite nuove. Ora ci sono 4 partite da Windows e iPad.', `merge says: ${await b.innerText('#message')}`);
  same([await names(b), await words(b)], [['anna pròva', 'Nina'], '3 | in 3 partite'], 'the same name written in another way');
  same(await b.$$eval('#f-device option', l => l.map(o => o.textContent)), ['Tutti', 'iPad', 'Windows'], 'devices');
  check(/^Qui ci sono 3 partite di anna pròva: 2 da iPad \(ultima .*\), 1 da Windows \(ultima .*\)\.$/.test(await b.innerText('#sources')), `sources: ${await b.innerText('#sources')}`);
  await b.selectOption('#f-device', 'iPad Safari 820x1180'); same(await words(b), '2 | in 2 partite', 'only one device'); await b.selectOption('#f-device', '');
  b.once('dialog', d => d.dismiss()); await b.click('#same-do'); same(await names(b), ['anna pròva', 'Nina'], 'names after a no');
  b.once('dialog', d => d.accept()); await b.click('#same-do'); await done(b, 'Le partite di Nina ora sono insieme');
  same([await names(b), await words(b)], [['anna pròva'], '4 | in 4 partite'], 'two names joined'); await b.reload(); await b.waitForSelector('.tile'); same(await words(b), '4 | in 4 partite', 'the join is forgotten');
  const back = await sent(b); same([...new Set(JSON.parse(back).games.map(g => g.player))], ['anna pròva'], 'names in the file');
  await load(a, back); same([await names(a), await words(a), (await rows(a)).length], [['anna pròva'], '4 | in 4 partite', 2], 'the first device after the way back');
  await b.click('#same-list button'); await done(b, 'Separati'); same([await names(b), await words(b)], [['anna pròva', 'Nina'], '3 | in 3 partite'], 'separated again');
  await a.context().close(); await b.context().close();
}

// Words chosen on purpose (reading 1.7.0) must not change the measure of the reading
async function honest(browser) {
  const why = (w, x, y = {}) => answer(...w, 'keyboard', 500, { why: x, ...y }), page = await open(browser, {}, [
    game([why(['CASA', 'CASO'], 'random'), why(['LUNA', 'LUNA'], 'sure'), why(['GATTO', 'GATO'], 'again'), why(['SOLE', 'SOLE'], 'random')], { days: 4 }),
    game([why(['CASA', 'CASA'], 'shaky'), why(['GATTO', 'GATO'], 'again'), why(['MARE', 'MARE'], 'new')], { days: 3 }), game([why(['CASA', 'CASA'], 'shaky'), why(['RAGNO', 'RAGNO'], 'random')], { days: 2 }),
    ...[['LAGO'], ['RAGNO', 1], ['RAGNO', 2]].map(([got, n = 1], i) => game([answer('RAGNO', got, 'mic', 500, { why: 'again', mic: Array.from({ length: n }, (_, k) => ({ guesses: [k < n - 1 ? 'lago' : got.toLowerCase()] })) })], { days: 3 - i, player: 'Voce' }))]);
  await page.selectOption('#f-player', 'Anna Prova'); const t = await tiles(page); same([t['Parole lette'], t['Giuste, tastiera'], t['Velocità, tastiera']], ['9 | in 3 partite', '67% | 6 su 9', '– | ancora 27 parole per una stima'], 'tiles with chosen words');
  same(await page.$$eval('#speeds table tr', l => l.slice(1).map(r => [...r.children].map(c => c.textContent).join(' '))), ['4–5 67% 2 su 3'], 'the speed uses chosen words');
  check((await page.innerText('#fair')).startsWith('Nei grafici qui sotto ci sono solo le 3 parole scelte a caso. Le altre 6 '), `note: ${await page.innerText('#fair')}`);
  const text1 = async sel => (await page.innerText(sel)).replace(/\s+/g, ' '); same(await text1('#wins'), '⌨️ Scritte bene: 1 su 2 CASA', 'words won');
  same(await page.$$eval('#sounds .bar', l => l.map(b => b.innerText.replace(/\s+/g, ' '))), ['GN (RAGNO) 100% (1 su 1)'], 'sounds');
  await page.locator('.game summary').last().click(); const text = (await page.locator('.game').last().locator('table').innerText()).replace(/\s+/g, ' ');
  check(/GAT-TO ✗ GATO .*? tastiera, ripasso/.test(text) && /LU-NA .*? tastiera, facile apposta/.test(text) && !/CA-SA [^✓]*?, (ripasso|facile)/.test(text), `reasons in a game: ${text}`);
  await page.selectOption('#f-player', 'Voce'); same([await text1('#wins'), (await tiles(page))['Capite al primo tentativo']], ['🎤 Dette e capite: 1 su 1 RAGNO', '1 | delle 2 dette e capite'], 'a word won with the voice');
  await load(page, file([game([why(['UVA', 'UVA'], 'sure')], { player: 'Dario' })])); await page.selectOption('#f-player', 'Dario');
  check(await page.isVisible('#days') && !await page.isVisible('#speeds') && !await page.isVisible('#lengths'), 'empty graphs without random words'); check(!await page.isVisible('#wins') && !await page.isVisible('#sounds'), 'empty lists are shown');
  await page.context().close();
}

async function layout(browser) {
  const words = 'SOLE LUNA CASA PANE CANE TOPO NAVE MELA GATTO PESCE CHIAVE FOGLIA FARFALLA CASTELLO MONTAGNA CONCHIGLIA'.split(' ');
  const many = Array.from({ length: 26 }, (_, k) => game(Array.from({ length: 10 }, (_, i) => { const w = words[(k * 7 + i * 3) % words.length]; return answer(w, (k + i) % 4 ? w : w.slice(0, -1) + 'X', k % 3 ? 'keyboard' : 'mic', [100, 200, 300, 500, 700, 1000, 1500, 2000, 4000][(k + i) % 9]); }), { days: k, player: k === 25 ? 'Nina' : 'Anna Prova', ...(k % 2 && { device: { kind: 'Windows', browser: 'Chrome', screen: '2560x1440' } }) }));
  await Promise.all([['ipad', { ...devices['iPad Pro 11'] }], ['ipad_dark', { ...devices['iPad Pro 11 landscape'], colorScheme: 'dark' }], ['phone', { ...devices['Pixel 7'] }], ['desktop', { viewport: { width: 1600, height: 900 } }], ['example', { ...devices['iPad Mini'] }], ['example_phone', { ...devices['Pixel 7'], colorScheme: 'dark' }]].map(async ([n, opts]) => {
    delete opts.defaultBrowserType; const page = await open(browser, opts, n.startsWith('example') ? null : many); if (n.startsWith('example')) { await page.click('#to-example'); await page.waitForSelector('.tile'); } await page.locator('.game summary').first().click(); await page.waitForTimeout(200);
    const r = await page.evaluate(() => {
      const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
      const back = e => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (!/, 0\)$|transparent/.test(c)) return c; } return 'rgb(255,255,255)'; };
      const texts = [...document.querySelectorAll('body *')].filter(e => e.checkVisibility() && [...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()) && !['SCRIPT', 'STYLE', 'OPTION'].includes(e.tagName));
      const weak = texts.filter(e => { if (e.disabled) return false; const s = getComputedStyle(e), a = lum(e.namespaceURI.endsWith('svg') ? s.fill : s.color), b = lum(back(e)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) < 4.5; });
      const labels = [...document.querySelectorAll('svg')].flatMap(s => { const l = [...s.querySelectorAll('text')].map(t => [t.textContent, t.getBoundingClientRect()]); return l.flatMap(([a, x], i) => l.slice(i + 1).filter(([, y]) => x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1).map(([b]) => `${a} / ${b}`)); });
      return { wide: document.documentElement.scrollWidth - innerWidth, small: texts.filter(e => parseFloat(getComputedStyle(e).fontSize) < 13).map(e => e.textContent.slice(0, 20)), weak: [...new Set(weak.map(e => e.textContent.slice(0, 20)))], labels,
        buttons: [...document.querySelectorAll('button, select, .game summary')].filter(b => b.checkVisibility() && b.getBoundingClientRect().height < 44).map(b => b.textContent.slice(0, 20)) };
    });
    check(r.wide <= 0, `${n}: the page is ${r.wide} px too wide`); same(r.small, [], `${n}: small texts`); same(r.weak, [], `${n}: weak contrast`); same(r.labels, [], `${n}: labels on top of each other`); same(r.buttons, [], `${n}: small buttons`);
    await page.screenshot({ path: path.join(SHOTS, `${n}.png`), fullPage: true });
    await page.context().close();
  }));
}

// "?example": invented games on the screen, the real ones untouched
async function example(browser) {
  const page = await open(browser), stored = () => page.evaluate(() => new Promise(ok => { const r = indexedDB.open('lvrgnstds', 1); r.onsuccess = () => { const q = r.result.transaction('games').objectStore('games').getAll(); q.onsuccess = () => { r.result.close(); ok(JSON.stringify(q.result)); }; }; }));
  const before = await stored(), real = await tiles(page); check(!await page.isVisible('#example'), 'the real page says that it is an example');
  await page.click('#to-example'); await page.waitForURL(/\?example$/); await page.waitForSelector('.tile');
  check(/esempio.*inventati/i.test(await page.innerText('#example')) && !await page.isVisible('#to-example'), 'nothing says that the numbers are invented');
  same(await page.$$eval('#f-player option', l => l.map(o => o.textContent)), ['ESEMPIO'], 'players of the example');
  same(await page.$$eval('#files button', l => l.filter(b => b.checkVisibility() && !b.disabled).map(b => b.id)), ['csv'], 'buttons that work in the example');
  const bank = BANK, r = await page.evaluate(bank => {
    const words = new Function('stripAccents', 'document', `${bank}; return BANK;`)(s => s, { createElement: () => ({ dataset: {} }), getElementById: () => ({ appendChild() {} }) }), g = Example.games(), all = g.flatMap(x => x.answers);
    return { again: JSON.stringify(g) === JSON.stringify(Example.games()), valid: g.length === 100 && g.every(Results.valid) && new Set(g.map(x => x.id)).size === 100, future: g.some(x => Date.parse(x.start) > Date.now()), order: g.every((x, i) => !i || Date.parse(x.start) > Date.parse(g[i - 1].start)),
      unknown: Example.WORDS.filter(w => !words.some(b => b.w === w.word && b.cat === w.cat && b.diff === w.level)).map(w => w.word), odd: Example.WORDS.filter(w => !w.wrong.length || w.wrong.some(x => !Analysis.mistakes(w.word, x).length)).map(w => w.word),
      twice: g.some(x => new Set(x.answers.map(a => a.word)).size !== x.answers.length), sum: all.every(a => a.ok === (a.got === a.word) && a.total >= (a.first || 0) && (!a.keys || [...a.keys].reduce((t, c) => c === '<' ? t.slice(0, -1) : t + c, '') === a.got)), empty: all.some(a => a.got === '') };
  }, bank);
  same(r, { again: true, valid: true, future: false, order: true, unknown: [], odd: [], twice: false, sum: true, empty: true }, 'invented games');
  for (const days of ['7', '30', '90', '0']) {                       // every part of the page has something to show
    await page.selectOption('#f-days', days); const t = await tiles(page), hidden = await page.$$eval('#results .card', l => l.filter(c => !c.checkVisibility() && c.dataset.only !== 'syllables').map(c => c.querySelector('h2').textContent));
    same(hidden, [], `empty parts in the last ${days} days`); for (const s of ['tastiera', 'microfono']) { const p = parseInt(t[`Giuste, ${s}`], 10); check(p >= 50 && p <= 90, `${s}, ${days} days: ${p}% right`); check(days === '7' || !t[`Velocità, ${s}`].startsWith('–'), `no speed for ${s} in ${days} days`); }
  }
  // the four worlds have the same names here and on the buttons of the landing page
  const buttons = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/href="games\/reading\/[\w-]+\.html">([^<]+)</g)].map(m => m[1]).sort(); await page.click('#games-more');
  same(await page.$$eval('.game .meta', l => [...new Set(l.map(m => m.textContent.split(' · ')[0].toUpperCase()))].sort()), buttons, 'names of the worlds'); check(buttons.length === 4, `${buttons.length} worlds on the landing page`);
  const first = page.locator('.game').first(); await first.locator('summary').click(); await first.locator('table').waitFor(); check(!await first.locator('.danger').count(), 'a game of the example can be deleted');
  check((await load(page, file(GAMES))).startsWith('Questo è un esempio.'), 'a file is merged into the example'); same(await page.$$eval('#f-player option', l => l.length), 1, 'players after a file');
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('#csv')]); check(/^lettura-esempio-/.test(d.suggestedFilename()) && fs.readFileSync(await d.path(), 'utf8').includes(';ESEMPIO;Windows;esempio;'), 'the table does not say that it is an example');
  await page.click('#from-example'); await page.waitForURL(/index\.html$/); await page.waitForSelector('.tile'); same([await tiles(page), await stored() === before], [real, true], 'the real games after the example');
  await page.context().close();
  const empty = await open(browser, {}, null); await empty.waitForSelector('#empty'); check((await empty.innerText('#empty')).includes('Guarda un esempio'), 'the empty page does not speak of the example'); await empty.context().close();
}

// From the landing page to a real game and back: the way a family uses it
async function family(browser) {
  const ctx = await browser.newContext({ ...devices['iPad Pro 11'], defaultBrowserType: undefined }), page = await ctx.newPage(); ctx.setDefaultTimeout(12000);
  page.on('pageerror', e => { if (!/start the audio device/.test(e.message)) fails.push(`JS error ${e.message}`); });
  await page.goto(base); check(!await page.isVisible('#grown'), 'the link shows before the name'); await page.fill('#name', 'Carla'); await page.click('#ask .btn');
  await page.click('#grown'); await page.waitForTimeout(300); check(page.url() === base && (await page.innerText('#grown')) === 'Tieni premuto per 3 secondi', 'a short tap opens the page or explains nothing');
  await page.goto(`${base}games/reading/snes.html`);
  await page.evaluate(() => { G.readyMs = 60; show('settings'); const s = document.getElementById('time-slider'); s.value = 3; s.dispatchEvent(new Event('input')); document.querySelector('.im-pill[data-im=drawn]').click(); document.getElementById('btn-start').click(); G.words = ['CASA', 'LUNA'].map(w => BANK.find(b => b.w === w)); });
  for (const w of ['CASO', 'LUNA']) { await page.waitForFunction(() => G.phase === 'input'); for (const c of w) await page.tap(`.kb-key[data-k="${c}"]`); await page.tap('#btn-confirm'); await page.waitForFunction(() => G.phase !== 'input'); }
  await page.waitForFunction(() => G.scr === 'final'); await page.waitForTimeout(150);
  check(!/sillab|tastiera:|%/i.test(await page.innerText('#screen-final')), 'the player sees statistics');
  await page.goto(base); const b = await page.locator('#grown').boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
  await page.waitForTimeout(2300); check(page.url() === base, 'the page opens too early');
  await page.waitForURL(/grown-ups\/index\.html$/); await page.mouse.up(); await page.waitForSelector('.tile');
  const t = await tiles(page); check(t['Giuste, tastiera'] === '50% | 1 su 2', `after a real game: ${JSON.stringify(t)}`); same(await rows(page), ['CASA CA-SA | CASO | 1 su 1 | –'], 'words after a real game');
  await page.click('.back'); await page.waitForSelector('#hall'); check((await page.innerText('#grown')) === 'Per i grandi', 'the link keeps its old text');
  await ctx.close();
}

(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${server.address().port}/`;
  const browser = speaking(process.env.BROWSER === 'webkit' ? await webkit.launch() : await chromium.launch());
  const groups = [rules, numbers, files, merge, honest, example, syllables, layout, family].filter(f => !process.env.ONLY || process.env.ONLY.split(',').includes(f.name));
  await Promise.all(groups.map(f => f(browser).catch(e => fails.push(`${f.name}: ${String(e.stack).split('\n').slice(0, 6).join(' ')}`))));
  await browser.close(); server.close();
  console.log(`Page for grown-ups: ${passed} checks passed, ${fails.length} failed.`);
  fails.forEach(f => console.log(' -', f.slice(0, 1200)));
  process.exit(fails.length ? 1 : 0);
})();
