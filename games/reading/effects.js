/* Background and party effects, shared by the four themes.

   An iPad flickers when many small elements move at once, because each one becomes a layer of its own.
   So the confetti and the stars are drawn on ONE canvas, and most of the background stands still. */
'use strict';

/* ── background: static, with a few points that change only their opacity ── */
(function background(){
  const sky = el('starfield'), theme = document.documentElement.dataset.theme;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const add = (css, moves) => {
    const d = document.createElement('div');
    d.style.cssText = `position:absolute;left:${rnd(0, 100).toFixed(1)}%;top:${rnd(0, 100).toFixed(1)}%;border-radius:50%;` + css;
    if(moves) d.className = 'alive';
    sky.appendChild(d);
  };
  if(theme === 'gameboy') return;                 // a pocket console screen is flat
  if(theme === 'snes'){                           // soft candy bubbles
    const candy = ['#ffb3d9', '#b8ecd9', '#d9c2f5', '#ffd9a8', '#a8d9f0'];
    for(let i = 0; i < 16; i++){
      const s = rnd(50, 105).toFixed(0);
      add(`width:${s}px;height:${s}px;opacity:.5;background:radial-gradient(circle,${candy[i % candy.length]} 30%,transparent 70%)`);
    }
    return;
  }
  for(let i = 0; i < 90; i++){
    const s = rnd(.5, 2.7).toFixed(1);
    add(`width:${s}px;height:${s}px;background:#fff;opacity:${rnd(.2, .8).toFixed(2)};animation-delay:-${rnd(0, 5).toFixed(1)}s`, i < 12);
  }
})();

/* ── confetti and falling stars ── */
const fx = (() => {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
  const COLOURS = ['#FFD700', '#FF6B6B', '#4ECDC4', '#A29BFE', '#55EFC4', '#FD79A8', '#74B9FF', '#FDCB6E'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let bits = [], frame = 0, start = 0, w = 0, h = 0;
  canvas.hidden = true;
  el('effects-layer').appendChild(canvas);

  const star = new Path2D();
  for(let i = 0; i < 10; i++){
    const r = i % 2 ? .45 : 1, a = Math.PI * (i / 5 - .5);
    star.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  star.closePath();

  function draw(now){
    const t = (now - start) / 1000;
    c.clearRect(0, 0, w, h);
    let left = 0;
    for(const b of bits){
      const p = (t - b.delay) / b.life;           // 0 = top, 1 = gone
      if(p >= 1) continue;
      left++;
      if(p <= 0) continue;
      c.save();
      c.globalAlpha = Math.min(1, (1 - p) * 3);
      c.translate(b.x * w, -20 + p * p * (h + 40));
      c.rotate(b.turn * p);
      c.fillStyle = b.colour;
      if(b.star){ c.scale(b.size, b.size); c.fill(star); }
      else c.fillRect(-b.size / 2, -b.size / 2, b.size, b.size * .7);
      c.restore();
    }
    if(left) frame = requestAnimationFrame(draw); else clear();
  }
  function clear(){
    cancelAnimationFrame(frame);
    bits = [];
    canvas.hidden = true;
  }
  // everything has fallen after 2.2 seconds, before the next countdown starts
  function party(confetti, stars){
    clear();
    if(calm.matches) return;
    const k = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * k; canvas.height = h * k;
    c.setTransform(k, 0, 0, k, 0, 0);
    for(let i = 0; i < confetti + stars; i++){
      const isStar = i >= confetti;
      bits.push({ star: isStar, x: Math.random(), delay: Math.random() * .5, life: 1 + Math.random() * .7,
        size: isStar ? 8 + Math.random() * 7 : 8 + Math.random() * 7, turn: (Math.random() - .5) * 18,
        colour: isStar ? '#FFD54A' : COLOURS[i % COLOURS.length] });
    }
    canvas.hidden = false;
    start = performance.now();
    frame = requestAnimationFrame(draw);
  }
  return { party, clear, count: () => bits.length };
})();
