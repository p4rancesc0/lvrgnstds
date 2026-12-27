// Live review of the four reading-game themes with Playwright (headless Chrome or Chromium).
//
// Usage: node tests/live_review.js [themes_folder] [output_folder]
//        defaults: games/reading  tests/out
//
// For each theme:
//  - iPad portrait 820x1180: a FULL 10-word game (1st right, 2nd wrong, the rest right)
//  - iPad landscape 1180x820 and phone 390x844: settings + 2 words
//  - iPad simulation (iOS user agent): no automatic focus, tapping the yellow box must focus the field
// Checks: JS errors, word panel collapse, typing, opaque overlay ON TOP of the boxes,
// ending music started, WCAG contrast of the main texts (all of these can fail the run), reachable settings.
// Output: <out>/live_results.json, screenshots in <out>/shots/, summary on stdout.
// Exit code 1 if a functional check fails.
//
// Limits: headless Chrome does NOT emulate the iOS on-screen keyboard, dictation or real Safari audio.
// Those need a real iPad.

const { chromium, devices } = require('playwright');
const { speaking } = require('./site_language');
const fs = require('fs'), path = require('path');

const THEMES = path.resolve(process.argv[2] || path.join(__dirname, '../games/reading'));
const OUT = path.resolve(process.argv[3] || path.join(__dirname, 'out'));
const SHOTS = path.join(OUT, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const SKINS = ['original', 'neon-arcade', 'gameboy', 'snes'];
const VIEWS = {
  ipadP: { viewport: { width: 820, height: 1180 }, hasTouch: true },
  ipadL: { viewport: { width: 1180, height: 820 }, hasTouch: true },
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const url = skin => 'file://' + path.join(THEMES, skin + '.html');

async function launch(opts = {}) {
  try { return speaking(await chromium.launch({ channel: 'chrome', ...opts })); }
  catch { return speaking(await chromium.launch(opts)); }   // Playwright's Chromium when Chrome is missing
}

const CONTRAST_FN = `
(() => {
  function parse(c){ const m=c.match(/rgba?\\(([^)]+)\\)/); if(!m) return null; const p=m[1].split(',').map(parseFloat); return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}; }
  function comp(t,b){ const a=t.a; return {r:t.r*a+b.r*(1-a), g:t.g*a+b.g*(1-a), b:t.b*a+b.b*(1-a), a:1}; }
  function gradAvg(img){ const cs=[...img.matchAll(/rgba?\\([^)]+\\)/g)].map(m=>parse(m[0])); if(!cs.length) return null; const n=cs.length;
    return cs.reduce((s,c)=>({r:s.r+c.r/n,g:s.g+c.g/n,b:s.b+c.b/n,a:s.a+c.a/n}),{r:0,g:0,b:0,a:0}); }
  function lum(c){ const f=v=>{v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4);}; return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b); }
  function effBg(el){ const chain=[]; for(let e=el;e;e=e.parentElement) chain.unshift(e); let base={r:255,g:255,b:255,a:1};
    for(const e of chain){ const cs=getComputedStyle(e);
      if(cs.backgroundImage && cs.backgroundImage.includes('gradient')){ const g=gradAvg(cs.backgroundImage); if(g) base=comp(g,base); }
      const bc=parse(cs.backgroundColor); if(bc && bc.a>0) base=comp(bc,base); }
    return base; }
  // Note: background-clip:text titles report 1:1 (transparent colour): check them by eye.
  window.__contrast = el => { const cs=getComputedStyle(el); const bg=effBg(el); const fg=comp(parse(cs.color),bg);
    const L1=lum(fg), L2=lum(bg); return { ratio:+((Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05)).toFixed(2), px:parseFloat(cs.fontSize) }; };
})();`;

async function contrastOf(page, sel, label) {
  return page.evaluate(([sel, label]) => { const el = document.querySelector(sel); return el ? { label, ...window.__contrast(el) } : { label, missing: true }; }, [sel, label]);
}

async function run(skin, view, fullGame) {
  const browser = await launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext(VIEWS[view]);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text()); });
  const R = { skin, view, errors, contrast: [] };
  const shot = n => page.screenshot({ path: path.join(SHOTS, `${skin}_${view}_${n}.png`) });
  const C = async (sel, label) => R.contrast.push(await contrastOf(page, sel, label));

  await page.goto(url(skin));
  await page.addScriptTag({ content: CONTRAST_FN });
  await sleep(900); await shot('1coin');
  await C('.coin-title', 'start title'); await C('.coin-prompt', 'start prompt');

  await page.click('.coin-frame'); await sleep(1100);   // Neon has a coin animation
  R.settings = await page.evaluate(() => {
    const t = document.querySelector('.set-title').getBoundingClientRect(), b = document.getElementById('btn-start').getBoundingClientRect();
    return { vh: innerHeight, titleTop: Math.round(t.top), startBottom: Math.round(b.bottom), fullyVisible: t.top >= 0 && b.bottom <= innerHeight };
  });
  await shot('2settings');
  for (const [sel, l] of [['.set-lbl', 'card label'], ['.diff-pill[data-diff="1"]', 'Easy pill'], ['.diff-pill[data-diff="2"]', 'Medium pill'],
    ['.diff-pill[data-diff="3"]', 'Hard pill'], ['.wc-pill.active', 'word count, selected'], ['.wc-pill:not(.active)', 'word count, not selected'],
    ['.cat-pill.active', 'category, selected'], ['.cat-pill:not(.active)', 'category, not selected'], ['.slider-ends', 'slider labels']]) await C(sel, l);
  R.wcPill = await page.evaluate(() => { const a = getComputedStyle(document.querySelector('.wc-pill.active')), n = getComputedStyle(document.querySelector('.wc-pill:not(.active)'));
    return { activeHasOwnBg: a.backgroundColor !== 'rgba(0, 0, 0, 0)', inactiveHasBorder: n.borderColor !== 'rgba(0, 0, 0, 0)' }; });

  await page.evaluate(() => { const s = document.getElementById('time-slider'); s.value = 10; s.dispatchEvent(new Event('input')); });   // 1.0 s
  await page.evaluate(() => document.getElementById('btn-start').click());   // click from JS: do not scroll the page
  const waitPhase = p => page.waitForFunction(p => G.phase === p, p, { timeout: 15000 });

  const playOne = async (correct, tag) => {
    await waitPhase('showing'); await sleep(250);
    if (tag) { await shot(tag + 'a_word'); await C('#word-display', 'THE WORD (critical)'); await C('.hud-cat', 'HUD category'); await C('.hud-prog', 'HUD word n/x'); }
    await waitPhase('input'); await sleep(500);
    const st = await page.evaluate(() => ({ word: G.cword, stageH: Math.round(document.getElementById('word-stage').getBoundingClientRect().height),
      autoFocus: document.activeElement && document.activeElement.id === 'real-input',
      boxesTop: Math.round(document.getElementById('boxes-area').getBoundingClientRect().top),
      confirmBottom: Math.round(document.getElementById('btn-confirm').getBoundingClientRect().bottom) }));
    const target = await page.evaluate(c => c ? stripAccents(G.cword) : 'X'.repeat(Math.min(3, G.cword.length)), correct);
    await page.keyboard.type(target); await sleep(120);
    st.typedOk = await page.evaluate(t => G.typed === t, target);
    if (tag) { await shot(tag + 'b_input'); await C('.l-box.filled', 'typed letter'); await C('#btn-confirm', 'CONFERMA button'); await C('#btn-back', '⌫ button'); await C('.phase-lbl', 'typing prompt'); await C('.enter-hint', 'Enter hint'); }
    await page.keyboard.press('Enter'); await sleep(420);
    st.overlay = await page.evaluate(() => { const fb = document.getElementById('fb-layer'), cs = getComputedStyle(fb), b = document.querySelector('.l-box').getBoundingClientRect();
      const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      return { opacity: cs.opacity, bg: cs.backgroundColor, bgImage: cs.backgroundImage.slice(0, 80), onTopOfBoxes: !!(top && top.closest('#fb-layer')) }; });
    if (tag) { await shot(tag + 'c_feedback'); await C('#fb-text', correct ? 'right-answer message' : 'wrong-answer message'); if (!correct) await C('.fb-word-big', 'correct word shown'); }
    return st;
  };
  R.word1 = await playOne(true, '3');
  R.word2 = await playOne(false, '4');

  if (fullGame) {
    await page.evaluate(() => { G.dt = 0.3; G.readyMs = 60; });
    const deadline = Date.now() + 120000;
    while (await page.evaluate(() => G.scr) !== 'final' && Date.now() < deadline) {
      if (await page.evaluate(() => G.phase) === 'input') {
        await page.keyboard.type(await page.evaluate(() => stripAccents(G.cword))); await page.keyboard.press('Enter'); await sleep(300);
      } else await sleep(150);
    }
    await sleep(1600);
    R.final = await page.evaluate(() => ({ reached: G.scr === 'final', score: G.score + '/' + G.words.length,
      musicContext: Sound.state(), musicNodes: _mnodes.length || (Music.now() ? 1 : 0),
      recap: document.getElementById('fin-recap').innerText.replace(/\n/g, ' | ') }));
    await C('#fin-recap', 'mistakes recap'); await C('.fin-msg', 'final message');
    await shot('5final');
  }
  await browser.close();
  return R;
}

async function iosTap(skin) {
  const browser = await launch();
  const ctx = await browser.newContext({ ...devices['iPad Pro 11'] });
  const page = await ctx.newPage();
  await page.goto(url(skin)); await sleep(700);
  await page.tap('.coin-frame'); await sleep(1100);
  await page.evaluate(() => { const s = document.getElementById('time-slider'); s.value = 5; s.dispatchEvent(new Event('input')); document.getElementById('btn-start').click(); });
  await page.waitForFunction(() => G.phase === 'input', null, { timeout: 15000 }); await sleep(400);
  const before = await page.evaluate(() => ({ isIOS, focused: document.activeElement && document.activeElement.id }));
  await page.tap('.l-box.cursor'); await sleep(150);
  const after = await page.evaluate(() => document.activeElement && document.activeElement.id);
  await browser.close();
  return { skin, isIOS: before.isIOS, autoFocusBeforeTap: before.focused === 'real-input', focusAfterTap: after === 'real-input' };
}

(async () => {
  // The full games take the longest: run the shorter checks alongside them.
  const shortRuns = async () => {
    const out = [];
    for (const v of ['ipadL', 'phone']) out.push(...await Promise.all(SKINS.map(s => run(s, v, false))));
    return out;
  };
  const [full, others, ios] = await Promise.all([
    Promise.all(SKINS.map(s => run(s, 'ipadP', true))), shortRuns(), Promise.all(SKINS.map(iosTap)),
  ]);
  fs.writeFileSync(path.join(OUT, 'live_results.json'), JSON.stringify({ full, others, ios }, null, 1));

  const fails = [];
  const check = (cond, msg) => { if (!cond) fails.push(msg); };
  console.log('=== FULL GAME (iPad portrait) ===');
  for (const r of full) {
    const f = r.final;
    console.log(`[${r.skin}] JS errors: ${r.errors.length} | collapsed panel: ${r.word1.stageH}px | typing: ${r.word1.typedOk} | overlay above boxes: ${r.word1.overlay.onTopOfBoxes}/${r.word2.overlay.onTopOfBoxes} | final: ${f.score}, music ${f.musicContext} (${f.musicNodes} notes) | active wc-pill has background: ${r.wcPill.activeHasOwnBg}`);
    check(r.errors.length === 0, `${r.skin}: JS errors ${JSON.stringify(r.errors)}`);
    check(r.word1.stageH === 0, `${r.skin}: word panel not collapsed (${r.word1.stageH}px)`);
    check(r.word1.typedOk, `${r.skin}: typing not registered`);
    check(r.word1.overlay.onTopOfBoxes && r.word2.overlay.onTopOfBoxes, `${r.skin}: overlay not above the boxes`);
    check(!/rgba\([^)]*, 0\.\d+\)/.test(r.word1.overlay.bg), `${r.skin}: transparent overlay (${r.word1.overlay.bg})`);
    check(f.reached && f.musicContext === 'running' && f.musicNodes > 0, `${r.skin}: ending music did not start`);
  }
  console.log('\n=== LAYOUT ===');
  for (const r of others) console.log(`[${r.skin} ${r.view}] settings fully visible: ${r.settings.fullyVisible} (start button bottom ${r.settings.startBottom}/${r.settings.vh}) | boxes top ${r.word1.boxesTop} | confirm bottom ${r.word1.confirmBottom} | JS errors: ${r.errors.length}`);
  console.log('\n=== iPad SIMULATION ===');
  for (const x of ios) { console.log(x); check(x.isIOS && !x.autoFocusBeforeTap && x.focusAfterTap, `${x.skin}: tapping a box on iPad does not focus the field`); }
  console.log('\n=== CONTRAST < 4.5:1 (≥3:1 is enough for text ≥24px) ===');
  for (const r of full) {
    const seen = new Set(); const low = r.contrast.filter(c => !c.missing && c.ratio < (c.px >= 24 ? 3 : 4.5) && !seen.has(c.label) && seen.add(c.label));
    // The Neon title is painted with background-clip:text, which cannot be measured
    for (const c of low) check(r.skin === 'neon-arcade' && c.label === 'start title', `${r.skin}: low contrast, ${c.label} ${c.ratio}:1`);
    console.log(`[${r.skin}] ` + (low.map(c => `${c.label} ${c.ratio}:1 (${c.px}px)`).join('; ') || 'all ok'));
  }
  console.log(`\nScreenshots: ${SHOTS}`);
  if (fails.length) { console.log('\nFAILED:'); fails.forEach(f => console.log(' -', f)); process.exit(1); }
  console.log('\nAll functional checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
