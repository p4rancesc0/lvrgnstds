/* Writes down every answer of the reading game and of the syllables game, for the page for grown-ups. The player never sees it.

   All times are in milliseconds and start when the word disappears from the screen. In "answers":
     word, cat, level     the word and where it comes from
     at                   when it appeared, from the start of the game
     want, shown, frames  the chosen time, the measured time, and how many refreshes of the screen it lasted (see flash.js)
     by                   'keyboard' (of the device), 'screen' (drawn in the game) or 'mic'
     got, ok              the answer and whether it is right (accents do not count)
     first, total         time to the first letter (or to the word heard), and to CONFERMA
     keys, key_at         every key in order, '<' deletes. CASO<A means that CASO became CASA
     mic                  one entry for each try: open (the device really listens), end, and guesses (best first) or error
     why                  why this word was chosen: 'random', 'again' and 'shaky' (difficult words to practise), 'sure' (easy on purpose) 'new' (never seen) or 'alike' (never seen, with a sound that is hard for this player), see choose.js.
                          Only the random ones measure the reading. Without it (before 1.7.0) all words were random
     before               ways of answering that were left with the switch, for example ['mic'] */
'use strict';

const Record = (() => {
  const BY = { native: 'keyboard', drawn: 'screen', mic: 'mic' };
  let game = null, t0 = 0, now = null;             // now: the answer being given

  const since = from => Math.round(performance.now() - from);
  const save = () => { const g = game; if(g) Results.save(g).catch(() => {}); };       // never stops the game

  function start(){
    t0 = performance.now(); now = null;
    game = Results.create(GAME.exercise, document.querySelector('.app-version').textContent.slice(1), Player.name(), {
      theme: document.documentElement.dataset.theme, level: G.diff, category: G.cat, words: G.words.length, time: Math.round(G.dt * 1000), input: BY[G.im],
    });
  }
  // the letter boxes are there: also after a switch between microphone and keyboard, for the same word
  function input(){
    if(!game || !G.shown) return;
    if(now && now.gone === G.shown.gone){ if(now.by !== BY[G.im]) now.before.push(now.by); now.by = BY[G.im]; now.text = ''; return; }
    now = { gone: G.shown.gone, by: BY[G.im], text: '', keys: '', key_at: [], mic: [], before: [], first: null };
  }
  function typed(text){
    if(!now || G.phase !== 'input' || now.by === 'mic') return;
    let same = 0; while(same < text.length && text[same] === now.text[same]) same++;
    const add = '<'.repeat(now.text.length - same) + text.slice(same), t = since(now.gone);
    for(const k of add){ now.keys += k; now.key_at.push(t); }
    if(add && now.first === null) now.first = t;
    now.text = text;
  }
  function listen(){ if(now) now.mic.push({ open: null, end: null }); }
  const lastTry = () => now && now.mic.at(-1);
  function opened(){ const m = lastTry(); if(m) m.open = since(now.gone); }
  function heard(guesses){ const m = lastTry(); if(!m) return; m.end = since(now.gone); m.guesses = guesses.slice(0, 5).map(g => g.slice(0, 60)); now.first ??= m.end; }
  function failed(code){ const m = lastTry(); if(m){ m.end = since(now.gone); m.error = String(code); } }

  function answer(ok){
    if(!game || !now) return;
    const { w: word, cat, diff: level } = G.words[G.idx], { ms: shown, frames, frame, on } = G.shown;
    const a = { word, cat, level, at: Math.round(on - t0), want: Math.round(G.dt * 1000), shown, frames, by: now.by, got: G.typed, ok, first: now.first, total: since(now.gone) };
    const why = Choose.why(G.idx); if(why) a.why = why;
    if(now.keys){ a.keys = now.keys; a.key_at = now.key_at; }
    if(now.mic.length) a.mic = now.mic;
    if(now.before.length) a.before = now.before;
    game.device.frame = frame;
    game.answers.push(a); now = null;
    Choose.answered(a, G.idx);
    save();                                        // at every word: a game left halfway counts too
  }
  function end(){ if(!game || !game.answers.length) return; game.end = Results.now(); save(); game = null; }

  return { start, input, typed, listen, opened, heard, failed, answer, end };
})();
