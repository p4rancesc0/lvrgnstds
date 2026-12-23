/* One audio context for the effects and the music, kept alive after the microphone.

   On an iPad, listening (and the silent phrase of shared/mic.js) takes the sound away from the page, and iOS does not
   always give it back. The context ends up in one of these states:
     - "interrupted": resume() brings it back, but only when the microphone is closed;
     - "running" with a clock that stands still: suspend() and then resume() bring it back
       (https://bugs.webkit.org/show_bug.cgi?id=263627 and 283419);
     - nothing works any more: a new context is needed.
   wake() tries them in this order. It runs when the microphone closes, at every tap and when the page comes back. */
'use strict';

const Sound = (() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  const sleep = ms => new Promise(ok => setTimeout(ok, ms));
  const micOn = () => !!window.Mic && Mic.running();
  let ctx = null, repairing = null;

  function context(){
    if(!ctx && AC) try {
      ctx = new AC();
      ctx.addEventListener('statechange', () => { if(ctx && ctx.state === 'interrupted') setTimeout(wake, 200); });
    } catch(e){ ctx = null; }
    if(ctx && ctx.state !== 'running' && !micOn()) ctx.resume().catch(() => {});
    return ctx;
  }

  const attempt = p => Promise.race([p.catch(() => {}), sleep(250)]);      // on iOS resume() may never answer
  async function alive(c){
    const t = c.currentTime;
    await sleep(100);
    return c.state === 'running' && c.currentTime > t;
  }
  async function repair(){
    const c = context();
    if(!c || micOn()) return;
    if(c.state !== 'running') await attempt(c.resume());
    if(!window.Mic || !Mic.isIOS || await alive(c) || micOn()) return;
    await attempt(c.suspend());
    await attempt(c.resume());
    if(await alive(c) || micOn() || ctx !== c) return;
    ctx = null;
    c.close().catch(() => {});
    context();
  }
  // resolves when the sound is back, or when nothing more can be done
  function wake(){
    if(!repairing) repairing = repair().catch(() => {}).finally(() => { repairing = null; });
    return repairing;
  }

  // iOS needs a moment after the microphone closes, so look twice
  window.addEventListener('mic-closed', () => { wake(); setTimeout(wake, 600); });
  document.addEventListener('visibilitychange', () => { if(!document.hidden && ctx) wake(); });
  document.addEventListener('click', e => {
    if(ctx && !e.target.closest('#mic-btn, #mic-check-btn')) wake();
  }, true);

  // 3, 2, 1 climb a chord, and "VIA!" closes it: every step sounds different
  const STEPS = { 3: 523.25, 2: 659.25, 1: 783.99, 0: 1046.5 };

  return { context, wake, step: n => STEPS[n], state: () => ctx ? ctx.state : 'none' };
})();
