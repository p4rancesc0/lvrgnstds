// Checks Il Giro delle Tabelline: rules, mistakes, keyboard, size on every screen, and that it needs nothing from the internet.
//
// Usage: node tests/times_tables_review.js [output_folder]     BROWSER=webkit uses the engine of the iPad, ONLY=rules,layout runs some groups
// The clock of the page is moved by hand, so a whole game takes a moment. Exit code 1 if a check fails.

const { chromium, webkit } = require('playwright');
const fs = require('fs'), http = require('http'), path = require('path');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(path.resolve(process.argv[2] || path.join(__dirname, 'out')), 'times-tables');
fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const fails = []; let passed = 0;
const check = (cond, msg) => { cond ? passed++ : fails.push(msg); };
const same = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`);

const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).slice(1));
  fs.readFile(p, (err, data) => err ? res.writeHead(404).end() : res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }).end(data));
});
let base;

async function open(browser, { size = [820, 1106], name = 'Anna', ...opts } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, ...opts }); ctx.setDefaultTimeout(9000);
  const page = await ctx.newPage();
  page.on('pageerror', e => { if (!/start the audio device/.test(e.message)) fails.push(`JS error ${e.message}`); });
  page.on('request', r => { if (!r.url().startsWith(base) && !/^(blob|data):/.test(r.url())) fails.push(`the page contacts ${r.url()}`); });
  page.on('response', r => { if (r.status() > 399) fails.push(`${r.status()} ${r.url()}`); });
  await page.addInitScript(name => { if (name) localStorage.setItem('lvrgnstds.player', name); const real = Math.random; window.chance = null; Math.random = () => window.chance ?? real(); }, name);
  await page.clock.install(); await page.goto(`${base}games/times-tables/index.html`); await page.evaluate(() => document.fonts.ready);
  await page.clock.pauseAt(Date.now() + 60000);                       // from here on the time only moves with wait()
  return page;
}
const text = (page, sel) => page.$eval(sel, e => e.textContent.trim()), wait = (page, ms) => page.clock.runFor(ms);
const where = page => page.$$eval('.where', l => l.map(e => parseInt(e.textContent.replace(/\D*/, ''), 10)));
const asking = page => page.$eval('#ask-part', e => !e.hidden), turn = page => page.$eval('.player.now', e => e.id);
// a die that shows n. The same chance decides the computer: up to 4 it is right, from 5 on it is wrong
async function roll(page, n, how = p => p.click('#roll')) { await page.evaluate(c => { window.chance = c; }, (n - .5) / 6); await how(page); await wait(page, 600 + 400 + n * 170 + 300); }
const result = page => page.$eval('#times', e => { const [a, b] = e.textContent.match(/\d+/g).map(Number); return a * b; });
async function write(page, n) { for (const c of String(n)) await page.click(`[data-k="${c}"]`); await page.click('[data-k="✓"]'); }

async function rules(browser) {
  const page = await open(browser); await page.click('#two');
  same([await where(page), await page.$$eval('.name', l => l.map(e => e.textContent)), await text(page, '#say')], [[1, 1], ['Anna', 'P2'], 'Tocca a Anna!'], 'the start');
  const start = () => page.$$eval('#pawns g', l => l.map(g => g.getBoundingClientRect()).map(b => Math.round(b.left + b.width / 2) + ',' + Math.round(b.bottom))), now = await start(); await page.waitForTimeout(250); same(await start(), now, 'the pawns fly in at the start');
  await roll(page, 3); same([await where(page), await asking(page), await text(page, '#say')], [[4, 1], true, 'Quanto fa?'], 'three squares');
  await write(page, await result(page)); same(await text(page, '#say'), '✅ Giusto! Fantastico!', 'a right answer'); check(await turn(page) === 'player-0', 'the turn changes before the answer is read');
  await wait(page, 1700); same([await turn(page), await asking(page), await where(page)], ['player-1', false, [4, 1]], 'the other player');

  // a mistake: the right result is shown long enough to read it, then back to the square before
  await roll(page, 5); const r = await result(page); await write(page, r + 1); same([await text(page, '#say'), await text(page, '#answer'), await where(page), await page.isVisible('#keys button')], [`Quasi! Fa ${r}. Torna indietro!`, String(r), [4, 6], false], 'after a mistake');
  await wait(page, 2900); same([await text(page, '#answer'), await where(page), await asking(page)], [String(r), [4, 6], true], 'the result is gone too early');
  await wait(page, 200 + 5 * 170 + 300); same([await turn(page), await where(page)], ['player-0', [4, 1]], 'the square after a mistake');
  check(!/❌/i.test(await page.evaluate(() => document.body.innerText)), 'an unkind word');

  // help: five for each player
  await roll(page, 2); const h = await result(page); await page.click('#hint'); same([await text(page, '#say'), await text(page, '#hint'), await page.isDisabled('#hint')], [`💡 Fa ${h}`, '💡 Aiuto (4 rimasti)', true], 'help');
  await page.click('[data-k="✓"]'); check(await asking(page) && await text(page, '#say') === `💡 Fa ${h}`, 'an empty answer counts'); await write(page, h); await wait(page, 1700); same(await page.$$eval('.hints', l => l.map(e => e.textContent)), ['💡 ×4', '💡 ×5'], 'help left');

  // a golden square: from 6 with a two to 8, then three more. After a mistake there, back to the golden one, without a new bonus
  await roll(page, 5); await write(page, await result(page)); await wait(page, 1700); same(await where(page), [6, 6], 'before the golden square'); await roll(page, 5); await write(page, await result(page)); await wait(page, 1700);
  await roll(page, 2); await wait(page, 1200 + 3 * 170 + 300); same([await where(page), await asking(page)], [[11, 11], true], 'a golden square'); await write(page, 999); await wait(page, 3000 + 3 * 170 + 400); same([await where(page), await turn(page)], [[11, 8], 'player-0'], 'a mistake after a golden square');
  await roll(page, 1); await write(page, await result(page)); await wait(page, 1700); await roll(page, 4); await write(page, await result(page)); await wait(page, 1700); same(await where(page), [12, 12], 'both on one square');
  const apart = await page.evaluate(() => document.getElementById('pawn-0').style.transform !== document.getElementById('pawn-1').style.transform); check(apart, 'two pawns on one square hide each other');
  await page.context().close();
}

// the squares that look golden are the ones that take you forward, every multiplication is there, and the way to the castle works
async function board(browser) {
  const page = await open(browser);
  same(await page.evaluate(() => [Board.PLACES.length, [...document.querySelectorAll('#squares circle')].flatMap((c, i, all) => c.getAttribute('r') === '14.7' && c.getAttribute('fill') === '#FADFA8' ? [all.filter(x => x.getAttribute('r') === '14.7').indexOf(c) + 1] : []), Board.PLACES.flatMap((_, i) => Board.golden(i) ? [i + 1] : [])]), [64, [8, 22, 39, 51], [8, 22, 39, 51]], 'golden squares');
  await page.click('#two'); const seen = new Map(); let turns = 0;
  while (await page.evaluate(() => document.body.dataset.scene) === 'game' && ++turns < 60) {
    await roll(page, 1 + turns % 3); await wait(page, 2200); if (await page.evaluate(() => document.body.dataset.scene) !== 'game') break;
    if (!await asking(page)) { fails.push(`turn ${turns}: no question on ${await where(page)}`); break; }
    const t = await text(page, '#times'), at = (await where(page))[+(await turn(page)).at(-1)]; if (seen.has(at)) check(seen.get(at) === t, `square ${at} changes its question`); else { check(![...seen.values()].includes(t), `${t} is there twice`); seen.set(at, t); }
    check(/^[2-9] × [2-9] =$/.test(t), `question ${t}`); await write(page, await result(page)); await wait(page, 1700);
  }
  same([await page.evaluate(() => document.body.dataset.scene), await text(page, '.won'), await text(page, '#win-hello')], ['win', '★ Ha vinto! ★', 'Complimenti!'], `the end after ${turns} turns`); check(['Anna', 'P2'].includes(await text(page, '#win-name')) && seen.size > 20, `who has won, ${seen.size} questions`);
  await page.screenshot({ path: path.join(SHOTS, 'win.png') });
  await page.click('#again'); same([await where(page), await turn(page), await page.$$eval('.hints', l => l.map(e => e.textContent))], [[1, 1], 'player-0', ['💡 ×5', '💡 ×5']], 'a new game');
  await page.context().close();
}

async function computer(browser) {
  const page = await open(browser, { name: '' }); await page.click('#one'); same(await page.$$eval('.name', l => l.map(e => e.textContent)), ['P1', 'CPU'], 'without a name');
  await roll(page, 1); await write(page, await result(page)); await wait(page, 1700);
  // it rolls and answers alone, and nobody can help it
  await page.evaluate(() => { window.chance = 2.5 / 6; }); check(!await page.isVisible('#roll'), 'the player can roll for the computer'); await page.keyboard.press('Enter'); await page.keyboard.press(' ');
  await wait(page, 900 + 1000 + 3 * 170 + 300); same([await where(page), await text(page, '#say'), await page.isVisible('#keys button'), await page.isVisible('#hint')], [[2, 4], 'Il computer sta pensando…', false, false], 'the computer thinks'); await page.keyboard.press('7'); same(await text(page, '#answer'), '?', 'a digit while the computer thinks');
  await wait(page, 1400); same([await text(page, '#say'), await text(page, '#answer')], ['Il computer ha risposto bene', String(await result(page))], 'the computer is right'); await wait(page, 1800); same([await turn(page), await where(page)], ['player-0', [2, 4]], 'after the computer');
  await roll(page, 1); await write(page, await result(page)); await wait(page, 1700); await page.evaluate(() => { window.chance = 4.5 / 6; });
  await wait(page, 900 + 1000 + 5 * 170 + 300 + 1400); same([await where(page), await text(page, '#say')], [[3, 9], 'Il computer ha sbagliato: torna indietro!'], 'the computer is wrong'); await wait(page, 1700 + 5 * 170 + 400); same([await turn(page), await where(page)], ['player-0', [3, 4]], 'the computer goes back');
  await page.context().close();
}

async function keyboard(browser) {
  const page = await open(browser), key = k => page.keyboard.press(k); await page.click('#two');
  await roll(page, 3, () => key('Enter')); same(await where(page), [4, 1], 'Enter rolls the die');
  await key('4'); await key('2'); await key('Backspace'); await key('7'); same(await text(page, '#answer'), '47', 'digits and Backspace'); await key('1'); await key('9'); same(await text(page, '#answer'), '471', 'at most three digits');
  for (const k of ['Backspace', 'Backspace', 'Backspace', 'Backspace', 'a', 'Control+5', ' ', 'Enter']) await key(k); same([await text(page, '#answer'), await text(page, '#say')], ['?', 'Quanto fa?'], 'keys that mean nothing here');
  for (const c of String(await result(page))) await key(c); await key('Enter'); same(await text(page, '#say'), '✅ Giusto! Fantastico!', 'Enter confirms'); await wait(page, 1700);
  await roll(page, 2, () => key(' ')); same(await where(page), [4, 3], 'the space bar rolls the die');
  // a button that has the focus is not pressed a second time, and a key that is held down does not roll again and again
  await page.focus('[data-k="5"]'); await key('Enter'); await key(' '); same(await text(page, '#answer'), '?', 'Enter presses the button with the focus');
  for (const c of String(await result(page))) await key(c); await key('Enter'); await wait(page, 1700); await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true }))); await wait(page, 3000); same(await where(page), [4, 3], 'a key held down rolls');
  await page.context().close();
  const title = await open(browser); await title.focus('#two'); await title.keyboard.press('Enter'); check(await title.isVisible('#game'), 'Enter on the title page does not start'); await title.context().close();
}

const VIEWS = { ipad: [820, 1106], 'ipad-side': [1180, 746], 'ipad-mini': [744, 1026], 'ipad-mini-side': [1133, 670], 'ipad-9': [810, 1010], 'ipad-9-side': [1080, 740], 'ipad-13': [1032, 1290], 'ipad-13-side': [1376, 940], pc: [1536, 730], phone: [390, 664], android: [360, 640], 'small-phone': [320, 568], 'phone-side': [740, 340] };
// in two halves, side by side
const layout = browser => Promise.all([0, 1].map(half => screens(browser, Object.entries(VIEWS).filter((_, i) => i % 2 === half))));
async function screens(browser, views) {
  for (const [view, size] of views) {
    const wide = size[0] >= 740 && size[1] > 480, page = await open(browser, { size, name: 'WWWWWWWWWWWW', hasTouch: true }), shot = n => page.screenshot({ path: path.join(SHOTS, `${view}_${n}.png`) });
    // everything that can be seen is inside the screen, and nothing lies on something else
    const inside = async part => { const r = await page.evaluate(() => {
      const seen = [...document.querySelectorAll('button, .big, p, li, h1, h2, .player, .name, .where, #board, #die, #sum, #answer')].filter(e => e.checkVisibility({ visibilityProperty: true })), out = e => { const b = e.getBoundingClientRect(); return b.left < -.5 || b.top < -.5 || b.right > innerWidth + .5 || b.bottom > innerHeight + .5; };
      const boxes = ['#board', '#players', '#say', '#keys', '#hint', '#sum', '#roll'].map(s => document.querySelector(s)).filter(e => e.checkVisibility({ visibilityProperty: true })).map(e => [e.id, e.getBoundingClientRect()]), over = [];
      boxes.forEach(([a, x], i) => boxes.slice(i + 1).forEach(([b, y]) => { if (x.left < y.right - .5 && y.left < x.right - .5 && x.top < y.bottom - .5 && y.top < x.bottom - .5) over.push(`${a} on ${b}`); }));
      return { out: seen.filter(out).map(e => e.id || e.className || e.textContent.slice(0, 25)), over, scroll: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight].map(v => Math.max(0, v)) };
    }); same(r, { out: [], over: [], scroll: [0, 0] }, `${view}, ${part}`); };
    if (size[1] > 600 || wide) await inside('title'); else check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && getComputedStyle(document.documentElement).scrollbarWidth === 'none' && document.querySelector('#two').getBoundingClientRect().bottom < innerHeight), `${view}: the buttons are not on the title page`);
    await shot('1_title'); await page.tap('#two');
    const places = () => page.evaluate(() => ['board', 'players', 'say', 'panel'].map(id => { const b = document.getElementById(id).getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round).join(); })); const before = await places(); await inside('die'); await shot('2_die');
    await roll(page, 6, p => p.tap('#roll')); await wait(page, 400); await page.waitForTimeout(250); await inside('question'); same(await places(), before, `${view}: something moves when the question comes`);
    const r = await page.evaluate(() => { const b = document.getElementById('drawing').viewBox.baseVal, box = document.getElementById('board').getBoundingClientRect(), k = [...document.querySelectorAll('#keys button')].map(e => e.getBoundingClientRect()), pawn = document.getElementById('pawn-0').getBoundingClientRect(); return { high: b.height, key: Math.min(...k.map(x => Math.min(x.width, x.height))), scale: box.width / b.width, pawn: pawn.top > box.top && pawn.bottom < box.bottom }; });
    check(!wide || r.high === 700, `${view}: only ${Math.round(r.high)} of 700 of the board`); check(r.pawn, `${view}: the pawn is outside`); check(r.high >= 150, `${view}: too little of the board, ${Math.round(r.high)}`); check(r.key >= 41.5, `${view}: keys of ${r.key} px`); check(r.scale * 11 >= 8.7, `${view}: numbers of ${(r.scale * 11).toFixed(1)} px on the board`);
    for (const c of ['8', '8', '8', '✓']) await page.tap(`[data-k="${c}"]`); await inside('mistake'); same(await places(), before, `${view}: something moves after a mistake`); await shot('3_mistake');
    await wait(page, 3000 + 6 * 170 + 400); await roll(page, 1); await wait(page, 400); await page.waitForTimeout(250);        // the pawns glide in real time
    check(await page.evaluate(() => { const p = document.getElementById('pawn-1').getBoundingClientRect(), b = document.getElementById('board').getBoundingClientRect(); return p.top > b.top && p.bottom < b.bottom; }), `${view}: the second pawn is outside`);
    // turned on its side in the middle of a question
    if (size[0] > 700) { await page.setViewportSize({ width: size[1], height: size[0] }); await wait(page, 400); if (size[1] > 600) await inside('turned'); }
    await page.context().close();
  }
}

// Nothing from the internet, drawn icons, and an icon in the tab of every game
async function alone(browser) {
  const page = await open(browser), dir = path.join(ROOT, 'games/times-tables'), all = fs.readdirSync(dir).filter(f => /\.(html|js|css)$/.test(f)).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  same((all.match(/https?:\/\/[^\s'"`)]+/g) || []).filter(u => u !== 'http://www.w3.org/2000/svg'), [], 'addresses in the files'); check(!/🦊|🐸|🤖|[⚀-⚅]/u.test(all), 'a player or the die is still an emoji'); check(/SIL OPEN FONT LICENSE/.test(fs.readFileSync(path.join(dir, 'font/OFL.txt'), 'utf8')), 'the license of the font');
  check(await page.evaluate(() => [...document.fonts].some(f => /Nunito/.test(f.family) && f.status === 'loaded')), 'the font is not loaded');
  // after the page is there, the connection is not needed any more
  await page.context().setOffline(true); await page.click('#one'); await roll(page, 4); check(await asking(page), 'the game stops without a connection');
  same(await page.$$eval('.face svg', l => l.map(s => s.getAttribute('aria-label'))), ['Volpe', 'Computer'], 'drawn players'); await page.context().setOffline(false);
  same(await page.$eval('.app-version', e => e.textContent), `v${fs.readFileSync(path.join(dir, 'index.html'), 'utf8').match(/game\.js\?v=([\d.]+)/)[1]}`, 'version');
  for (const f of ['games/times-tables/index.html', ...['original', 'neon-arcade', 'gameboy', 'snes'].flatMap(t => [`games/reading/${t}.html`, `games/syllables/${t}.html`])]) {
    const m = fs.readFileSync(path.join(ROOT, f), 'utf8').match(/<link rel="icon"[^>]*href="([^"]+)"/); check(m && (m[1].startsWith('data:') || fs.existsSync(path.join(ROOT, path.dirname(f), m[1]))), `${f}: no icon for the tab`);
  }
  await page.context().close();
}

(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${server.address().port}/`;
  const browser = process.env.BROWSER === 'webkit' ? await webkit.launch() : await chromium.launch();
  const groups = [rules, board, computer, keyboard, layout, alone].filter(f => !process.env.ONLY || process.env.ONLY.split(',').includes(f.name));
  await Promise.all(groups.map(f => f(browser).catch(e => fails.push(`${f.name}: ${String(e.stack).split('\n').slice(0, 6).join(' ')}`))));
  await browser.close(); server.close();
  console.log(`Times tables: ${passed} checks passed, ${fails.length} failed.`);
  fails.forEach(f => console.log(' -', f.slice(0, 900)));
  process.exit(fails.length ? 1 : 0);
})();
