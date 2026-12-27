// How long the word is really on the screen. The same check for the reading game and for the syllables.
// The word is there or it is not: never half visible, for the chosen time, also the first word of a game. The game knows the real time
module.exports = (open, check) => {
  return async function exactTime(browser, t, again = 3) {
    const page = await open(browser, t, { viewport: { width: 1180, height: 746 } }), times = [.1, .3, .7], seen = [];
    await page.evaluate(dt => {
      window.log = []; const w = document.getElementById('word-display'), stage = document.getElementById('word-stage');
      const after = new MessageChannel();                        // looks when everything of this refresh is done
      after.port1.onmessage = ({ data }) => { let o = w.textContent ? 1 : 0;
        for (let e = w; o && e; e = e.parentElement) { const c = getComputedStyle(e); o *= c.visibility === 'hidden' ? 0 : +c.opacity; }
        log.push([data, o, G.idx, Math.round(stage.getBoundingClientRect().top)]); };
      requestAnimationFrame(function look(now) { after.port2.postMessage(now); requestAnimationFrame(look); });
      show('settings'); G.dt = dt; G.wc = 5; G.readyMs = 60; startGame(); G.words.length = 3; }, times[0]);
    for (let i = 0; i < 3; i++) {
      await page.waitForFunction(i => G.phase === 'input' && G.idx === i, i); seen.push(await page.evaluate(() => ({ ...G.shown, left: document.getElementById('word-display').textContent })));
      await page.evaluate(dt => { G.dt = dt; G.typed = 'X'; checkAnswer(); }, times[i + 1] || 1);
    }
    const real = await page.evaluate(() => [0, 1, 2].map(i => { const f = log.map((l, k) => [l[1], (log[k + 1] || l)[0] - l[0], l[2], l[3]]).filter(l => l[2] === i && l[0] > 0);
      return { ms: f.reduce((a, l) => a + l[1], 0), steps: f.map(l => Math.round(l[1])), faint: f.filter(l => l[0] < 1).length, places: new Set(f.map(l => l[3])).size }; }));
    await page.context().close();
    let calm = 0;
    real.forEach((r, i) => {
      const want = times[i] * 1000, long = Math.max(...r.steps), regular = long < 1.6 * seen[i].frame, all = `${t}, ${times[i]} s: game ${JSON.stringify(seen[i])}, screen ${JSON.stringify(r)}`; calm += regular;
      check(r.faint === 0 && r.places === 1, `the word fades or its box moves. ${all}`);
      check(Math.abs(r.ms - seen[i].ms) < 3 && seen[i].left === '', `the measured time is wrong. ${all}`);
      // it disappears on the refresh nearest to the chosen time. When the computer is too busy to refresh regularly, on the first one that comes
      check(seen[i].ms > want - long && (regular ? seen[i].ms < want + long : r.ms - r.steps.at(-1) < want), `wrong time. ${all}`);
    });
    if (!calm && again) return exactTime(browser, t, again - 1);       // something else keeps the computer busy: try again
    check(calm > 0, `${t}: this computer was too busy to check the time of the word`);
  };
};
