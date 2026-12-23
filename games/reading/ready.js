/* A short countdown before every word after the first, in the exact spot where the word will appear.
   After the stars or the correction, it gives the player time to look back at the right place. */
'use strict';

G.readyMs = 600;        // how long 3, 2 and 1 stay on screen

const readyNum = document.createElement('div');
readyNum.id = 'ready-num';
readyNum.hidden = true;
el('word-stage').appendChild(readyNum);

function getReady(){
  const next = G.words[G.idx];
  if(!next){ nextWord(); return; }               // no words left: final screen
  G.phase = 'ready';
  document.querySelectorAll('.cpiece, .star-piece').forEach(p => p.remove());   // nothing else moves now
  el('word-num').textContent = G.idx + 1;
  el('hud-cat').textContent  = next.cat.toUpperCase();
  el('boxes-area').style.display = 'none';
  // the box opens at once, not sliding: the number must appear in its final place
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
