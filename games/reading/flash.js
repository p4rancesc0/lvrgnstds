/* Shows the word like a tachistoscope: for exactly the chosen time, with no fade.

   A screen changes only when it refreshes, 60 times a second on most devices. So the word appears on one refresh and
   disappears on the refresh nearest to the chosen time: 0.1 s is 6 refreshes. The clock of the browser's timers is
   not used, because it runs next to the screen and not with it.
   The word is already in its place, invisible, before its time starts: letters, size and layout are ready.
   G.shown tells how long it was really visible. It is longer than the chosen time if the device was too busy. */
'use strict';

G.shown = null;         // { ms: measured time, frames: refreshes, frame: length of one refresh in ms, on and gone: when it appeared and disappeared }

const FIRST_LOOK_MS = 400;                       // time to find the empty box before the first word; later the countdown does this
const AFTER_WORD_MS = 120;                       // the box stays empty for a moment before the letter boxes come

const refreshes = [];                            // the last intervals between two refreshes
function frameMs(){
  const s = [...refreshes].sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : 1000 / 60;
}

// the box opens at once, not sliding: the player must find it in its final place
function openStage(){
  const stage = el('word-stage');
  stage.style.transition = 'none';
  stage.classList.remove('collapsed', 'warning');
  void stage.offsetHeight;
  stage.style.transition = '';
}

// waits until the game screen has stopped fading in, and learns the refresh time of this device
function whenStill(ms, go){
  let last = 0, since = 0, seen = 0;
  requestAnimationFrame(function look(now){
    if(G.scr !== 'game') return;
    if(last && now > last && now - last < 100){ refreshes.push(now - last); if(refreshes.length > 31) refreshes.shift(); seen++; }
    last = now;
    if(getComputedStyle(el('screen-game')).opacity !== '1') since = 0;
    else since = since || now;
    if(since && now - since >= ms && seen > 2) go();
    else requestAnimationFrame(look);
  });
}

function flash(ms, done){
  const word = el('word-display');
  requestAnimationFrame(on => {
    word.className = 'visible';
    G.phase = 'showing';
    startTimer(ms / 1000);
    const half = frameMs() / 2;
    let frames = 0;
    requestAnimationFrame(function look(now){
      frames++;
      if(now - on < ms - half){ requestAnimationFrame(look); return; }
      word.className = '';
      stopTimer();
      G.shown = { ms: Math.round((now - on) * 10) / 10, frames, frame: Math.round(frameMs() * 10) / 10, on, gone: now };
      setTimeout(done, AFTER_WORD_MS);
    });
  });
}

function nextWord(){
  if(G.idx >= G.words.length){ showFinal(); return; }

  const wd = G.words[G.idx], word = el('word-display'), len = wd.w.length;
  G.cword = wd.w;
  G.typed = '';
  G.phase = 'ready';
  G.shown = null;

  el('word-num').textContent = G.idx + 1;
  el('hud-cat').textContent  = categoryLabel(wd);
  el('boxes-area').style.display = 'none';
  openStage();
  setPhaseLbl(Lang.t('game.look', { noun: GAME.noun(wd.w) }), 'show');

  word.className      = '';
  word.style.fontSize = len <= 4 ? 'clamp(70px,13vw,108px)' :
                        len <= 5 ? 'clamp(64px,11.5vw,96px)' :
                        len <= 6 ? 'clamp(56px,10vw,86px)' :
                        len <= 7 ? 'clamp(48px,8.5vw,74px)' : 'clamp(40px,7vw,62px)';
  word.textContent    = wd.w;

  whenStill(G.idx ? 0 : FIRST_LOOK_MS, () => flash(G.dt * 1000, () => {
    word.textContent = '';
    showInput(wd.w);
  }));
}
