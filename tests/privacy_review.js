// Checks what the site promises about privacy (README, section Privacy): no page contacts another site, who chooses the voice reads where it may go,
// the microphone opens only after a tap, no cookies, no name in the title of a page, no automatic translation.
//
// Usage: node tests/privacy_review.js        BROWSER=webkit node tests/privacy_review.js     the engine of every iPad browser
// Exit code 1 if a check fails.
const { chromium, webkit } = require('playwright');
const { speaking } = require('./site_language'), { FAKE_MIC } = require('./fake_mic');
const fs = require('fs'), http = require('http'), path = require('path');

const ROOT = path.join(__dirname, '..'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const FILES = ['index.html', ...['games', 'grown-ups', 'shared', 'lang'].flatMap(walk)], PAGES = FILES.filter(f => f.endsWith('.html'));
const fails = []; let passed = 0, base;
const check = (cond, msg) => { cond ? passed++ : fails.push(msg); };
const server = http.createServer((req, res) => fs.readFile(path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).slice(1)), (err, data) => err ? res.writeHead(404).end() : res.writeHead(200, { 'content-type': TYPES[path.extname(req.url.split('?')[0])] || 'application/octet-stream' }).end(data)));

// in the files: nothing is loaded from an address, only a link that somebody taps may lead to another site
for (const f of FILES.filter(f => /\.(html|css|js)$/.test(f))) {
  const outside = [...fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/<(?!a\b)\w+\b[^>]*\b(?:src|href)="(?:https?:)?\/\/[^"]*"|url\(['"]?(?:https?:)?\/\/[^)]*\)|@import[^;]*\/\/[^;]*|\b(?:fetch|importScripts|sendBeacon|WebSocket|EventSource)\(\s*['"`](?:https?|wss?):[^)]*/g)].map(m => m[0].slice(0, 120));
  check(!outside.length, `${f} loads something from another site: ${outside.join(' | ')}`);
}

const VOICE = { it: 'Per capire la voce, il browser può inviarla ad Apple o Google.', en: 'To understand your voice, the browser may send it to Apple or Google.' };
const STAYS = { it: 'Nome e risultati restano su questo dispositivo.', en: 'Your name and results stay on this device.' };
async function look(browser, lang, page) {
  const ctx = await browser.newContext({ locale: lang === 'it' ? 'it-IT' : 'en-GB', viewport: { width: 820, height: 1106 } }), p = await ctx.newPage(), where = `${page} in ${lang}`, others = [], missing = [];
  ctx.setDefaultTimeout(12000);
  ctx.on('request', r => { if (!r.url().startsWith(base) && !/^(blob|data|about):/.test(r.url())) others.push(r.url()); }); p.on('response', r => { if (r.status() >= 400) missing.push(r.url()); });
  await p.addInitScript(FAKE_MIC); await p.goto(`${base}lang/en/shared.js`); await p.evaluate(() => { localStorage.setItem('lvrgnstds.player', 'Zenobia'); localStorage.setItem('lvrgnstds.language', navigator.language.slice(0, 2)); }); await p.goto(base + page); await p.evaluate(() => document.fonts.ready);
  const title = async when => check(!/zenobia/i.test(await p.title()), `${where}, ${when}: the name is in the title: ${await p.title()}`); await title('first');
  check(await p.evaluate(() => document.documentElement.translate === false && document.querySelector('meta[name=google]')?.content === 'notranslate' && Lang.id === document.documentElement.lang), `${where}: the browser may translate the page`);
  if (page === 'index.html') { await p.click('#rename'); check((await p.innerText('#ask')).includes(STAYS[lang]), `${where}: what stays on the device`); }
  if (/games\/(reading|syllables)\/(?!mic-test)/.test(page)) {
    await p.click('.coin-frame'); await p.waitForFunction(() => G.scr === 'settings'); await p.waitForTimeout(400);
    check(!await p.isVisible('.mic-privacy'), `${where}: the voice is explained before somebody chooses it`);
    await p.click('#im-mic'); check(await p.isVisible('.mic-privacy') && (await p.innerText('.mic-privacy')).includes(VOICE[lang]), `${where}: nothing says where the voice may go`);
    check(await p.evaluate(() => !fakeMic.sessions && !fakeMic.asked), `${where}: the microphone opens without a tap`);
    // a whole short game with the drawn keyboard: no way to the microphone, no request
    await p.click('.im-pill[data-im=drawn]'); await p.evaluate(() => { G.readyMs = 40; const s = document.getElementById('time-slider'); s.value = 1; s.dispatchEvent(new Event('input')); }); await p.click('#btn-start'); await p.evaluate(() => { G.words.length = 1; });
    await p.waitForFunction(() => G.phase === 'input'); check(!await p.isVisible('#mode-switch'), `${where}: a way to the microphone that does not say where the voice may go`); await title('while playing'); await p.keyboard.type(await p.evaluate(() => G.cword)); await p.keyboard.press('Enter');
    await p.waitForFunction(() => G.scr === 'final'); await title('at the end'); check(await p.evaluate(() => !fakeMic.sessions && !fakeMic.asked), `${where}: the microphone opened in a game with the keyboard`);
  }
  if (page.endsWith('mic-test.html')) check((await p.innerText('#start')).includes(VOICE[lang]), `${where}: nothing says where the voice may go`);
  // the fonts of the site are really used: without them the pages would still work, but look different
  if (!/grown-ups/.test(page)) { const fonts = await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '')); }); const want = /times-tables/.test(page) ? ['Nunito'] : ['Nunito', 'Press Start 2P']; check(want.every(f => fonts.includes(f)), `${where}: fonts ${fonts}`); }
  check(!(await ctx.cookies()).length, `${where}: cookies`); check(!others.length, `${where} contacts ${[...new Set(others)].join(', ')}`); check(!missing.length, `${where}: missing ${missing.join(', ')}`); await ctx.close();
}

(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${server.address().port}/`;
  const browser = speaking(process.env.BROWSER === 'webkit' ? await webkit.launch() : await chromium.launch()), jobs = ['it', 'en'].flatMap(l => PAGES.map(p => [l, p]));
  await Promise.all(Array.from({ length: 5 }, async () => { while (jobs.length) { const [l, p] = jobs.shift(); await look(browser, l, p).catch(e => fails.push(`${p} in ${l}: ${e.message.slice(0, 300)}`)); } }));
  await browser.close(); server.close();
  console.log(`Privacy, ${PAGES.length} pages: ${passed} checks passed, ${fails.length} failed.`); fails.forEach(f => console.log(' -', f.slice(0, 500)));
  process.exit(fails.length ? 1 : 0);
})();
