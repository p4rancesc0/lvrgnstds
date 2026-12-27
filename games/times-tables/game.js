/* Il Giro delle Tabelline: roll the die, answer the multiplication of the square, reach the castle first
   and answer its question. A square keeps its question during a game, only the castle asks a new one every time.
   One or two players on one screen. In one-player games the computer is the second.

   The rule is the same for everybody, computer included: a right answer keeps the square, a wrong one goes back to
   the square before. The right result is shown first, long enough to read it. */
(() => {
  'use strict';

  const el = id => document.getElementById(id), { PLACES, LAST } = Board, T = (key, values) => Lang.t(`tables.${key}`, values);
  const HINTS = 5, STEP_MS = 170, READ_MS = 3000, WRONG_MS = 1600, CPU_RIGHT = .7;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // the first player has the name from the landing page (see shared/player.js)
  const FIRST = { label: Player.get() || 'P1', icon: Icons.fox, colour: '#B4614A', head: '#D98A72' };
  const SECOND = { label: 'P2', icon: Icons.frog, colour: '#2F7D5F', head: '#5FAF90' };
  const COMPUTER = { label: 'CPU', icon: Icons.robot, colour: '#6A5FB8', head: '#9A8FE0' };

  /* ════ SOUND ════ */
  let audio = null;
  function beep(hz, seconds, type = 'square', volume = .1, wait = 0) {
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state !== 'running') audio.resume().catch(() => {});
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + wait;
      o.type = type; o.frequency.value = hz; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.001, t + seconds); o.start(t); o.stop(t + seconds);
    } catch { /* a game without sound is still a game */ }
  }
  const tune = (notes, step, seconds) => notes.forEach((hz, i) => beep(hz, seconds, 'square', .1, i * step));
  const SFX = {
    roll: () => tune([300, 380, 460, 380, 300], .05, .06), step: () => beep(440, .05, 'triangle', .1), right: () => tune([523, 659, 784], .11, .14),
    almost: () => { beep(392, .18, 'triangle', .14); beep(330, .3, 'triangle', .14, .17); }, bonus: () => tune([523, 659, 784, 1047], .1, .13), win: () => tune([262, 330, 392, 523, 659, 784, 1047], .13, .18),
  };

  /* ════ THE GAME ════ */
  let squares = [], castle = [], players = [FIRST, COMPUTER], alone = true, at = [0, 0], hints = [HINTS, HINTS], turn = 0;
  let phase = 'roll';                     // roll, rolling, moving, ask, end
  let sum = null, typed = '', helped = false, from = 0, die = 0, says = '', round = 0;

  const computer = () => alone && turn === 1;
  // a new game forgets everything the old one still wanted to do
  const later = (what, ms) => { const mine = round; setTimeout(() => { if (mine === round) what(); }, ms); };

  // every multiplication from 2 x 2 to 9 x 9 once, in any order. The six that are left over are for the castle
  function deal() {
    const all = []; for (let a = 2; a <= 9; a++) for (let b = 2; b <= 9; b++) all.push([a, b]);
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    squares = PLACES.map((_, i) => i === 0 || i === LAST || Board.golden(i) ? null : all.pop()); castle = all;
  }

  function start(alonePlay) {
    round++; alone = alonePlay; players = [FIRST, alone ? COMPUTER : SECOND];
    deal(); at = [0, 0]; hints = [HINTS, HINTS]; die = 5;
    el('pawns').replaceChildren(...[1, 0].map(pawn)); scene('game'); next(0);
  }
  function next(who) {
    turn = who; phase = 'roll'; sum = null; typed = ''; helped = false; says = '';
    draw(); if (computer()) later(roll, 900);
  }

  function roll() {
    if (phase !== 'roll') return;
    phase = 'rolling'; from = at[turn]; SFX.roll(); let n = 0;
    (function spin() {
      die = 1 + Math.floor(Math.random() * 6); draw();
      if (++n < 10) later(spin, 60); else later(() => move(Math.min(at[turn] + die, LAST), arrive), 350);
    })();
  }

  // one square at a time, so that everybody can count along
  function move(to, then) {
    phase = 'moving'; const way = Math.sign(to - at[turn]);
    (function step() {
      if (at[turn] === to) return later(then, 200);
      at[turn] += way; SFX.step(); draw(); later(step, STEP_MS);
    })();
    draw();
  }
  function arrive() {
    const here = at[turn];
    if (Board.golden(here)) { from = here; SFX.bonus(); says = T('golden'); draw(); return later(() => move(here + 3, arrive), 1100); }
    if (here === LAST) castle.push(castle.shift());                  // the next one, so never the same twice in a row
    const [a, b] = here === LAST ? castle.at(-1) : squares[here]; sum = { a, b, result: a * b };
    phase = 'ask'; typed = ''; helped = false; says = T(computer() ? 'ask.computer' : here === LAST ? 'ask.castle' : 'ask'); draw();
    if (computer()) later(think, 1300);
  }

  /* ════ ANSWERS ════ */
  function think() {
    const right = Math.random() < CPU_RIGHT;
    phase = 'end';
    if (right) { typed = String(sum.result); SFX.right(); says = T('right.computer'); draw(); return goOn(1700); }
    // first a wrong number, one step away in one of the two tables, then the right result
    const { a, b } = sum, near = [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b];
    typed = String(near[Math.floor(Math.random() * near.length)]); SFX.almost(); says = T('wrong.computer'); draw();
    later(() => { typed = String(sum.result); says = T('back.computer', sum); draw(); goBack(READ_MS); }, WRONG_MS);
  }
  // after a right answer: at the castle it wins, everywhere else it is the turn of the other one
  const goOn = ms => later(() => at[turn] === LAST ? won() : next(1 - turn), ms);
  const goBack = ms => later(() => move(from, () => next(1 - turn)), ms);
  function press(key) {
    if (phase !== 'ask' || computer()) return;
    if (key === '✓') return confirm();
    typed = key === '⌫' ? typed.slice(0, -1) : typed.length < 3 ? typed + key : typed; draw();
  }
  function confirm() {
    if (!typed) return;
    phase = 'end';
    if (Number(typed) !== sum.result) {
      SFX.almost(); typed = String(sum.result); says = T('wrong', sum); draw(); return goBack(READ_MS);
    }
    SFX.right(); says = T('right', { cheer: turn === 0 ? Player.cheer().great : T('right.second') }); draw(); goOn(1600);
  }
  function hint() {
    if (phase !== 'ask' || computer() || helped || !hints[turn]) return;
    hints[turn]--; helped = true; says = T('hint.says', sum); draw();
  }

  function won() {
    const w = players[turn]; SFX.win();
    el('win-icon').innerHTML = w.icon; el('win-hello').textContent = T(w === COMPUTER ? 'won.computer' : 'won.player');
    el('win-name').textContent = w.label; el('win-name').style.color = w.colour; scene('win');
  }

  /* ════ ON THE SCREEN ════ */
  function scene(name) { document.body.dataset.scene = name; for (const s of ['title', 'game', 'win']) el(s).hidden = s !== name; if (document.activeElement) document.activeElement.blur(); if (name === 'game') look(true); }

  function pawn(who) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), { colour, head } = players[who]; g.id = `pawn-${who}`; g.style.transform = place(who);
    g.innerHTML = `<ellipse cy="11" rx="9" ry="3" fill="#C3B79E"/><path d="M-7 9C-7 2 -4.5 0 -4.5 -4L4.5 -4C4.5 0 7 2 7 9Z" fill="${colour}" stroke="#fff" stroke-width="1"/><circle cy="-9" r="6.2" fill="${head}" stroke="#fff" stroke-width="1"/>`;
    return g;
  }
  // two pawns on one square stand next to each other
  function place(who) { const [x, y] = PLACES[at[who]], beside = at[0] === at[1] ? who ? 7 : -7 : 0; return `translate(${x + beside}px, ${y}px)`; }
  function draw() {
    players.forEach((p, i) => {
      const card = el(`player-${i}`), mine = i === turn; card.classList.toggle('now', mine); card.style.setProperty('--c', p.colour);
      if (card.dataset.who !== p.label) { card.dataset.who = p.label; card.querySelector('.face').innerHTML = p.icon; card.querySelector('.name').textContent = p.label; }
      card.querySelector('.where').textContent = `📍 ${at[i] + 1}/${PLACES.length}`; card.querySelector('.hints').textContent = i === 1 && alone ? '' : `💡 ×${hints[i]}`;
      card.querySelector('.turn').textContent = mine ? T('your-turn') : '';
      el(`pawn-${i}`).style.transform = place(i);
    });
    const asking = phase === 'ask' || phase === 'end' && sum, me = players[turn];
    el('panel').style.setProperty('--c', me.colour);
    el('ring').setAttribute('visibility', asking ? 'visible' : 'hidden'); if (asking) { const [x, y] = PLACES[at[turn]]; el('ring').setAttribute('cx', x); el('ring').setAttribute('cy', y); }

    el('ask-part').hidden = !asking; el('roll-part').hidden = !!asking;
    el('say').textContent = says || (computer() ? T(phase === 'roll' ? 'roll.computer' : 'turn.computer') : phase === 'roll' ? T('turn', { name: me.label }) : '');
    if (asking) {
      el('times').textContent = `${sum.a} × ${sum.b} =`; el('answer').textContent = typed || '?';
      el('answer').className = phase === 'end' ? Number(typed) === sum.result ? 'right' : 'wrong' : typed ? '' : 'empty';
      el('keys').classList.toggle('off', computer() || phase === 'end'); el('hint').classList.toggle('off', computer() || phase === 'end');
      el('hint').disabled = phase !== 'ask' || helped || !hints[turn]; el('hint').textContent = T('hint', { n: hints[turn] });
    } else {
      if (el('die').dataset.n !== String(die)) { el('die').dataset.n = die; el('die').innerHTML = Icons.die(die); }
      el('roll').disabled = phase !== 'roll'; el('roll').classList.toggle('off', computer());
    }
    look();
  }

  /* On an iPad the whole board is visible. On a phone only a part of it fits above the keys: the view follows the pawn. */
  let seen = 0, frame = 0;
  function look(jump) {
    const box = el('board'), high = Board.WIDTH * box.clientHeight / (box.clientWidth || 1), svg = el('drawing');
    if (!box.clientHeight) return;
    if (high >= Board.HEIGHT * .97) { cancelAnimationFrame(frame); svg.setAttribute('viewBox', `0 0 ${Board.WIDTH} ${Board.HEIGHT}`); return; }
    const to = Math.max(0, Math.min(Board.HEIGHT - high, PLACES[at[turn]][1] - high / 2)), show = y => { seen = y; svg.setAttribute('viewBox', `0 ${y.toFixed(1)} ${Board.WIDTH} ${high.toFixed(1)}`); };
    cancelAnimationFrame(frame);
    if (jump || calm.matches || Math.abs(to - seen) < 1) return show(to);
    const from = seen, begin = performance.now();
    (function slide(now) { const p = Math.min(1, Math.max(0, (now - begin) / 300)); show(from + (to - from) * p * (2 - p)); if (p < 1) frame = requestAnimationFrame(slide); })(begin);
  }
  new ResizeObserver(() => look(true)).observe(el('board'));

  /* ════ BUTTONS AND KEYBOARD ════ */
  el('squares').innerHTML = Board.svg();
  el('keys').append(...['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'].map(k => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = k; b.dataset.k = k; b.setAttribute('aria-label', { '⌫': T('delete'), '✓': T('confirm') }[k] || k); b.addEventListener('click', () => press(k)); return b;
  }));
  el('roll').addEventListener('click', () => { if (!computer()) roll(); }); el('hint').addEventListener('click', hint);
  el('one').addEventListener('click', () => start(true)); el('two').addEventListener('click', () => start(false));
  el('again').addEventListener('click', () => start(alone)); el('menu').addEventListener('click', () => { round++; scene('title'); });

  // digits, Backspace and Enter write the answer. Enter or Space roll the die
  document.addEventListener('keydown', e => {
    if (document.body.dataset.scene !== 'game' || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = /^\d$/.test(e.key) ? e.key : { Backspace: '⌫', Delete: '⌫', Enter: '✓' }[e.key], go = e.key === 'Enter' || e.key === ' ';
    if (!key && !go) return;
    e.preventDefault();                                              // or a button that has the focus would be pressed too
    if (e.repeat && go) return;
    if (phase === 'ask') { if (key) press(key); } else if (go && !computer()) roll();
  });
  el('hello-fox').innerHTML = Icons.fox; el('hello-frog').innerHTML = Icons.frog; el('hello-die').innerHTML = Icons.die(5);
  el('hint').textContent = T('hint', { n: HINTS });                 // hidden at first, but it already holds its place: nothing moves when the question comes
  scene('title');
})();
