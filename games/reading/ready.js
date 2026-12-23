/* A short countdown before every word after the first. After the stars or the correction, it gives the player
   time to look back at the place of the word. The numbers have their own area above everything else:
   the word box stays empty and does not move, so the player can look there and only listen to the countdown. */
'use strict';

G.readyMs = 600;        // how long 3, 2 and 1 stay on screen

const readyNum = document.createElement('div');
readyNum.id = 'ready-num';
readyNum.hidden = true;
document.querySelector('.game-inner').prepend(readyNum);

function getReady(){
  const next = G.words[G.idx];
  if(!next){ nextWord(); return; }               // no words left: final screen
  G.phase = 'ready';
  fx.clear();                                    // nothing else moves now
  el('word-num').textContent = G.idx + 1;
  el('hud-cat').textContent  = next.cat.toUpperCase();
  el('boxes-area').style.display = 'none';
  // the box opens at once, not sliding: the player must find it in its final place
  const stage = el('word-stage');
  stage.style.transition = 'none';
  stage.classList.remove('collapsed', 'warning');
  void stage.offsetHeight;
  stage.style.transition = '';
  setPhaseLbl('👀 PRONTI…', 'show');
  el('timer-fill').style.transform = 'scaleX(0)';

  let n = 3;
  (function step(){
    if(n === 0){ readyNum.hidden = true; nextWord(); return; }
    readyNum.textContent = n;
    readyNum.hidden = false;
    readyNum.style.animation = 'none'; void readyNum.offsetWidth; readyNum.style.animation = '';
    SFX.tick(n);
    n--;
    setTimeout(step, G.readyMs);
  })();
}
