// Checks the landing page and the player name in every game.
//
// Usage: node tests/landing_review.js [output_folder]     default: tests/out
//
// The site is served twice, from "/" (like Netlify) and from "/lvrgnstds/" (like GitHub Pages),
// so an absolute link that only works on one of them fails here.
// Exit code 1 if a check fails.

const { chromium } = require('playwright');
const { speaking } = require('./site_language');
const fs = require('fs'), http = require('http'), path = require('path');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(path.resolve(process.argv[2] || path.join(__dirname, 'out')), 'landing');
fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const THEMES = ['original', 'neon-arcade', 'gameboy', 'snes'];
const VIEWS = { ipadP: [820, 1180], ipadL: [1180, 745], phone: [390, 664] };
const WIDEST = 'WWWWWWWWWWWW';      // 12 of the widest letter

function serve(base) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (!p.startsWith(base)) { res.writeHead(404).end(); return; }
    p = path.join(ROOT, p.slice(base.length)); if (p.endsWith(path.sep) || p === ROOT) p = path.join(p, 'index.html');
    fs.readFile(p, (err, data) => err ? res.writeHead(404).end() : res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }).end(data));
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({ server, url: `http://127.0.0.1:${server.address().port}${base}` })));
}

const fails = []; let passed = 0;
const check = (cond, msg) => { cond ? passed++ : fails.push(msg); };

// What a chat shows for a shared link. Full addresses, a picture that exists, 1200 x 630, below 300 KB (some apps drop bigger ones), the same words as the page
(() => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), tag = name => (html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)">`)) || [])[1];
  const url = tag('og:url'), image = tag('og:image') || '', file = path.join(ROOT, image.slice((url || '').length));
  check(/^https:\/\/.+\/$/.test(url) && image.startsWith(url) && /\.jpg$/.test(image) && fs.existsSync(file), 'shared link: the address of the site or of the picture is wrong');
  check(tag('og:title') === (html.match(/<title>(.*)<\/title>/) || [])[1] && tag('og:description') === tag('description') && (tag('og:image:alt') || '').length > 20, 'shared link: title, text or description of the picture');
  const jpg = fs.existsSync(file) ? fs.readFileSync(file) : Buffer.alloc(0); let i = 2;
  while (i < jpg.length - 9 && !(jpg[i] === 0xff && jpg[i + 1] >= 0xc0 && jpg[i + 1] <= 0xc2)) i += 2 + jpg.readUInt16BE(i + 2);
  check(jpg.length > 10000 && jpg.length < 300000 && jpg.readUInt16BE(i + 7) === +tag('og:image:width') && jpg.readUInt16BE(i + 5) === +tag('og:image:height') && tag('og:image:width') === '1200', 'shared link: size of the picture');
})();

async function enter(page, url, name) {
  await page.goto(url);
  await page.fill('#name', name); await page.click('#ask .btn');
}
// Horizontal overflow of the page, or text wider than its own frame
const overflow = (page, sel) => page.evaluate(sel => {
  const box = document.querySelector(sel).getBoundingClientRect();
  return document.documentElement.scrollWidth > innerWidth || box.left < 0 || box.right > innerWidth;
}, sel);

async function siteCheck(browser, base) {
  const { server, url } = await serve(base);
  const ctx = await browser.newContext({ viewport: { width: 820, height: 1180 } });
  ctx.setDefaultTimeout(8000);
  const page = await ctx.newPage();
  page.on('pageerror', e => fails.push(`${base}: JS error ${e.message}`));
  page.on('response', r => { if (r.url().startsWith('http://127.0.0.1') && r.status() >= 400) fails.push(`${base}: ${r.status()} ${r.url()}`); });

  await page.goto(url);
  check(await page.isVisible('#ask') && !await page.isVisible('#hall'), `${base}: first visit must ask the name`);
  // the explanation for adults: below the first screen, never next to the games
  const about = () => page.evaluate(() => ({ from: Math.round(document.querySelector('#about').getBoundingClientRect().top + scrollY), loaded: [...document.querySelectorAll('#cards img')].filter(i => i.naturalWidth).length }));
  check(await page.isVisible('#down') && (await about()).from >= 1180, `${base}: the explanation must begin below the first screen`);
  await page.click('#down'); await page.waitForFunction(() => Math.abs(document.querySelector('#about').getBoundingClientRect().top) < 40);
  for (const card of await page.$$('#cards figure')) await card.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => [...document.querySelectorAll('#cards img')].every(i => i.naturalWidth === 960)).catch(() => {});
  check((await about()).loaded === 5 && await page.$$eval('#cards img', l => l.every(i => i.alt.length > 10)), `${base}: a picture is missing, or its description`);
  check((await page.request.get(new URL(await page.getAttribute('#cards a', 'href'), url).href)).ok(), `${base}: the example does not open`);
  // many adults are afraid of that word: the explanation says what the player does instead
  check(!/video ?g(io|am)/i.test(await page.innerText('#about')) && await page.$$eval('.facts li', l => l.length === 5 && l.every(x => x.innerText.length > 20)), `${base}: the facts for adults are not complete, or speak of video games`);
  await page.click('.about .btn'); await page.waitForFunction(() => scrollY === 0);
  await page.click('#ask .btn');
  check(await page.isVisible('#ask'), `${base}: an empty name must not pass`);
  check(await page.isChecked('[value=grande]'), `${base}: the neutral cheer must be the default`);
  await page.fill('#name', '  anna  '); await page.check('[value=brava]', { force: true }); await page.press('#name', 'Enter');
  check((await page.innerText('#hall-title')) === 'CIAO ANNA!', `${base}: greeting is wrong`);
  check(!await page.isVisible('#about') && !await page.isVisible('#down'), `${base}: who has a name must not see the explanation`);
  await page.reload();
  check(await page.isVisible('#hall'), `${base}: the name must survive a reload`);

  for (const [game, title, name] of [['reading', 'ANNA LEGGE!', 'Anna legge!'], ['syllables', 'ANNA SILLABE!', 'Anna: sillabe!']]) for (const t of THEMES) {
    await page.click(`a[href="games/${game}/${t}.html"]`);
    await page.waitForLoadState();     // the name is written by a script at the end of the page
    check((await page.innerText('#coin-hello')).includes('CIAO ANNA!'), `${base} ${t}: start screen has no name`);
    check((await page.innerText('.coin-title')).replace(/\s+/g, ' ') === title, `${base} ${game} ${t}: title has no name`);
    check((await page.getAttribute('[name=apple-mobile-web-app-title]', 'content')) === name && !/anna/i.test(await page.title()), `${base} ${game} ${t}: the name belongs to the icon, not to the title: ${await page.title()}`);
    await page.evaluate(() => showFB(true, 'LUNA'));
    check((await page.innerText('#fb-text')) === 'BRAVA ANNA!', `${base} ${t}: praise has no name`);
    await page.evaluate(() => { hideFB(); show('game'); });
    check(!await page.isVisible('.home-link'), `${base} ${t}: home link must hide while playing`);
    await page.evaluate(() => show('settings'));
    await page.click('.home-link'); await page.waitForLoadState();
    check(await page.isVisible('#hall'), `${base} ${t}: home link does not return to the hall`);
  }

  await page.click('a[href*="times-tables"]');
  await page.click('text=Gioca in 2');
  check(await page.isVisible('text="Anna"') && await page.isVisible('text="P2"'), `${base} times-tables: player 1 has no name`);

  await page.goto(url); await page.click('#rename');
  check(await page.isChecked('[value=brava]'), `${base}: the cheer is not remembered`);
  await page.fill('#name', 'leo'); await page.keyboard.press('Enter');
  check((await page.innerText('#hall-title')) === 'CIAO LEO!', `${base}: rename does not work`);
  await ctx.close(); server.close();
}

async function edgeCheck(browser) {
  const { server, url } = await serve('/');
  const fresh = async (view = 'phone') => { const [width, height] = VIEWS[view]; const c = await browser.newContext({ viewport: { width, height } }); return c.newPage(); };

  let page = await fresh();
  await page.goto(url + 'games/reading/original.html');
  check((await page.innerText('#coin-hello')).includes('CIAO SUPERSTAR!'), 'game opened directly must use the fallback name');

  await page.evaluate(() => showFB(true, 'LUNA'));
  check((await page.innerText('#fb-text')) === 'GRANDE SUPERSTAR!', 'game opened directly must use the neutral cheer');
  const cheers = await page.evaluate(() => Object.keys(Player.CHEERS).map(id => { Player.setCheer(id); G.words = Array(10); G.score = 10; G.results = []; showFinal(); return document.getElementById('fin-msg').textContent; }));
  check(cheers.join() === '🏆 PERFETTO! Che partita perfetta!,🏆 PERFETTO! Sei un campione!,🏆 PERFETTO! Sei una campionessa!', `final messages are wrong: ${cheers}`);
  await page.evaluate(() => { localStorage.setItem('lvrgnstds.cheer', 'constructor'); });
  check(await page.evaluate(() => Player.cheerId()) === 'grande', 'an unknown stored cheer must fall back');

  page = await fresh();
  await enter(page, url, '<b>x</b>&"');
  check(await page.evaluate(() => Player.get()) === 'Bxb', 'markup must be stripped from the name');
  await page.evaluate(() => localStorage.setItem('lvrgnstds.player', '<img src=x onerror=alert(1)>'));
  await page.reload();
  check(await page.locator('#hall img:not(.icon), #hall [onerror]').count() === 0, 'a tampered stored name must not become markup');      // the drawn icons are pictures too
  check(JSON.stringify(await page.$$eval('.art-dice .icon', l => l.map(i => i.alt + (i.naturalWidth > 100)))) === '["🦊true","🎲true","🏰true"]', 'the icons of the times tables are not drawn');

  await Promise.all(Object.keys(VIEWS).map(async view => {
    const p = await fresh(view);
    await p.goto(url); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: path.join(SHOTS, `${view}_1ask.png`) });
    await enter(p, url, 'Anna'); await p.screenshot({ path: path.join(SHOTS, `${view}_2hall.png`), fullPage: true });
    const small = await p.evaluate(() => [...document.querySelectorAll('#hall *')].filter(e => e.childElementCount === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 14).length);
    check(small === 0, `${view}: ${small} texts below 14px in the hall`);
    const low = await p.evaluate(() => [...document.querySelectorAll('#hall a, #hall button')].filter(e => e.getBoundingClientRect().height < 44).length);
    check(low === 0, `${view}: ${low} touch targets below 44px`);

    await p.click('#rename'); await p.fill('#name', WIDEST); await p.keyboard.press('Enter');
    check(!await overflow(p, '#hall-title'), `${view}: long name overflows the hall`);
    for (const t of THEMES.flatMap(t => [`reading/${t}`, `syllables/${t}`])) {
      await p.goto(`${url}games/${t}.html`); await p.evaluate(() => document.fonts.ready);
      const wide = await p.evaluate(() => {
        const frame = document.querySelector('.coin-frame').getBoundingClientRect(), name = document.getElementById('coin-name').getBoundingClientRect();
        return Math.round(Math.max(frame.left - name.left, name.right - frame.right));
      });
      check(wide <= 0, `${view} ${t}: long name leaves the frame by ${wide}px`);
      await p.screenshot({ path: path.join(SHOTS, `${view}_long_${t.replace('/', '_')}.png`) });
      await p.evaluate(() => { showFB(true, 'LUNA'); return Promise.all(document.getElementById('fb-text').getAnimations().map(a => a.finished)); });
      check(!await overflow(p, '#fb-text'), `${view} ${t}: long name overflows the praise`);
    }
    await p.goto(url + 'games/times-tables/index.html'); await p.click('text=Gioca in 2');
    check(!await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), `${view} times-tables: long name overflows`);
    await p.screenshot({ path: path.join(SHOTS, `${view}_long_times-tables.png`) });
  }));
  server.close();
}

(async () => {
  const browser = speaking(await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch()));
  await Promise.all([siteCheck(browser, '/'), siteCheck(browser, '/lvrgnstds/'), edgeCheck(browser)]);
  await browser.close();
  console.log(`Landing page and player name: ${passed} checks passed, ${fails.length} failed.`);
  fails.forEach(f => console.log(' -', f));
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
