// Takes the pictures of the landing page (lang/<language>/about/) and of the README (docs/) from the real pages.
// Run it again when a game looks different:   node tests/pictures.js            only some of them:   node tests/pictures.js mic,syllables
// The player is invented, and so are the results on the page for grown-ups.
const { chromium } = require('playwright'), { FAKE_MIC } = require('./fake_mic'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), ONLY = process.argv[2]?.split(','), WORDS_OF = { it: { word: 'LUNA', syllable: 'CHI' }, en: { word: 'SUN', syllable: 'SHIP' } };

(async () => {
  const browser = await chromium.launch(), encoder = await browser.newPage();
  const save = async (png, file, width = 960) => {
    const url = await encoder.evaluate(async ([data, width]) => {
      const img = new Image(); img.src = `data:image/png;base64,${data}`; await img.decode();
      const c = document.createElement('canvas'); c.width = width; c.height = Math.round(width * img.height / img.width);
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/webp', .82);
    }, [png.toString('base64'), width]);
    const to = path.join(ROOT, file); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, Buffer.from(url.split(',')[1], 'base64'));
    console.log(file, Math.round(fs.statSync(to).size / 1024), 'KB');
  };

  await Promise.all(Object.entries(WORDS_OF).map(async ([lang, { word, syllable }]) => {
    const ctx = await browser.newContext({ locale: lang === 'it' ? 'it-IT' : 'en-GB', viewport: { width: 800, height: 600 }, deviceScaleFactor: 2 }), about = name => `lang/${lang}/about/${name}.webp`;
    await ctx.addInitScript(FAKE_MIC);
    await ctx.addInitScript(l => { localStorage.setItem('lvrgnstds.language', l); localStorage.setItem('lvrgnstds.player', 'Anna'); }, lang);
    const open = async file => { const p = await ctx.newPage(); await p.goto(`file://${ROOT}/${file}`); await p.evaluate(() => document.fonts.ready); return p; };
    const start = async (page, text, mode = 'drawn') => {
      const p = await open(page); await p.click('.coin-frame'); await p.waitForTimeout(500); await p.click(`.im-pill[data-im=${mode}]`);
      await p.evaluate(() => { G.readyMs = 40; const s = document.getElementById('time-slider'); s.value = 20; s.dispatchEvent(new Event('input')); }); await p.addStyleTag({ content: '.app-version { visibility:hidden }' });
      if (lang === 'en' && text === word && mode === 'drawn') { await p.setViewportSize({ width: 1080, height: 810 }); await p.waitForTimeout(300); await save(await p.screenshot(), 'docs/1-choose.webp'); await p.setViewportSize({ width: 800, height: 600 }); }
      await p.click('#btn-start'); 
      // the first word is always the same one, with its own category
      await p.evaluate(t => { G.words[0] = BANK.find(x => x.w === t); }, text);
      return p;
    };
    const phase = (p, name) => p.waitForFunction(n => G.phase === n, name, { timeout: 15000 });

    // one after the other: a page that waits for its turn would miss the moment
    for (const [name, picture] of Object.entries({
      reading: async () => {
        const p = await start('games/reading/original.html', word); await phase(p, 'showing'); await p.waitForTimeout(400);
        const look = await p.screenshot(); await save(look, about('reading')); if (lang !== 'en') return p.close();
        await save(look, 'docs/2-look.webp'); await phase(p, 'input'); await p.waitForTimeout(500); for (const k of word.slice(0, -1)) await p.keyboard.press(k); await p.waitForTimeout(200); await save(await p.screenshot(), 'docs/4-write.webp');
        await p.keyboard.press(word.at(-1)); await p.keyboard.press('Enter'); await p.evaluate(() => { G.dt = .1; });
        for (let i = 1; i < 10; i++) { await p.waitForFunction(i => G.idx === i && G.phase === 'input', i, { timeout: 15000 }); await p.keyboard.type(await p.evaluate(() => G.cword)); await p.keyboard.press('Enter'); }
        await p.waitForFunction(() => G.scr === 'final', null, { timeout: 15000 }); await p.waitForTimeout(2500); await save(await p.screenshot(), 'docs/5-result.webp'); await p.close();
      },
      // the microphone is not a real one: it hears, and says nothing until the picture is taken
      mic: async () => {
        const p = await start('games/reading/original.html', word, 'mic'); await p.setViewportSize({ width: 960, height: 720 }); await phase(p, 'input'); await p.evaluate(() => { fakeMic.mute = true; });
        await p.click('#mic-btn'); await p.waitForSelector('#mic-btn.listening'); await p.waitForTimeout(300); const say = await p.screenshot(); await save(say, about('mic')); await p.close(); if (lang !== 'en') return;
        await save(say, 'docs/3-say.webp'); const q = await start('games/reading/original.html', word, 'mic'); await q.setViewportSize({ width: 960, height: 720 }); await phase(q, 'input');
        await q.click('#mic-btn'); await q.waitForFunction(() => G.typed); await q.waitForTimeout(300); await save(await q.screenshot(), 'docs/mic-heard.webp'); await q.close();
      },
      // for a shared link: the word and the microphone, big enough for a small square cut from the middle
      share: async () => {
        if (lang !== 'it') return; const uri = png => `data:image/png;base64,${png.toString('base64')}`, box = (p, s) => p.locator(s).boundingBox();
        const p = await start('games/reading/original.html', word); await p.setViewportSize({ width: 960, height: 720 }); await phase(p, 'showing'); await p.waitForTimeout(300);
        const bar = await box(p, '.timer-track'), w = await box(p, '#word-stage'), look = uri(await p.screenshot({ clip: { x: w.x - 6, y: bar.y - 6, width: w.width + 12, height: w.y + w.height - bar.y + 12 } })); await p.close();
        const q = await start('games/reading/original.html', word, 'mic'); await q.setViewportSize({ width: 960, height: 720 }); await phase(q, 'input'); await q.evaluate(() => { fakeMic.mute = true; });
        await q.click('#mic-btn'); await q.waitForSelector('#mic-btn.listening'); await q.addStyleTag({ content: '.mic-btn::after { display:none !important }' }); await q.waitForTimeout(300); const m = await box(q, '#mic-btn'), say = uri(await q.screenshot({ clip: { x: m.x - 16, y: m.y - 16, width: m.width + 32, height: m.height + 32 } })); await q.close();
        const r = await browser.newPage({ viewport: { width: 1200, height: 630 } });
        await r.setContent(`<body style="margin:0;height:630px;background:#06071a;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px"><img src="${look}" width="930"><img src="${say}" width="250">`);
        await r.evaluate(() => Promise.all([...document.images].map(i => i.decode()))); await r.screenshot({ path: path.join(ROOT, about('share').replace('.webp', '.jpg')), type: 'jpeg', quality: 90 }); await r.close(); console.log('lang/it/about/share.jpg');
      },
      syllables: async () => { const p = await start('games/syllables/snes.html', syllable); await phase(p, 'input'); await p.waitForTimeout(600); await save(await p.screenshot(), about('syllables')); await p.close(); },
      tables: async () => { const p = await open('games/times-tables/index.html'); await p.setViewportSize({ width: 1024, height: 768 }); await p.click('#one'); await p.waitForTimeout(700); await p.click('#roll'); await p.waitForTimeout(3500); await save(await p.screenshot(), about('tables')); await p.close(); },
      grown: async () => {
        const p = await open('grown-ups/index.html?example'); await p.setViewportSize({ width: 1024, height: 768 }); await p.waitForTimeout(900);
        const y = await p.evaluate(() => Math.round([...document.querySelectorAll('h2')].find(h => /giorno per giorno|day by day/.test(h.textContent)).closest('section, .card, div').getBoundingClientRect().top + scrollY) - 14); await save(await p.screenshot({ fullPage: true, clip: { x: 0, y, width: 1024, height: 768 } }), about('grown')); await p.close();
      },
      landing: async () => { if (lang !== 'en') return; const p = await open('index.html'); await p.setViewportSize({ width: 1024, height: 768 }); await p.addStyleTag({ content: '.app-version { visibility:hidden }' }); await save(await p.screenshot({ fullPage: true }), 'docs/landing.webp'); await p.close(); },
    })) if (!ONLY || ONLY.includes(name)) await picture();
  }));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
