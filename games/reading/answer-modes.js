/* Answer modes, chosen in the settings. Same code for all four themes, loaded after the theme's own script.
     'native' = device keyboard (default)
     'drawn'  = full QWERTY keyboard drawn in the game
     'mic'    = microphone only (Italian speech recognition, see shared/mic.js) */
'use strict';

let chosenMode = 'native';          // picked in the settings; G.im can differ after a switch during the game

function useMode(m){
  G.im = m;
  document.body.dataset.im = m;
  // whoever chose the microphone can go to the keyboard and back at any time
  el('mode-switch').hidden = chosenMode !== 'mic';
  el('mode-switch').textContent = m === 'mic' ? '🔤 USA LA TASTIERA' : '🎤 TORNA AL MICROFONO';
}
function setInputMode(m){
  chosenMode = m;
  useMode(m);
  document.querySelectorAll('.im-pill').forEach(p => p.classList.toggle('active', p.dataset.im === m));
  el('mic-check').hidden = m !== 'mic';
}
document.querySelectorAll('.im-pill').forEach(p => {
  p.addEventListener('click', () => {
    if(p.classList.contains('unavailable')) return;
    Mic.cancel();
    setInputMode(p.dataset.im);
    if(G.im === 'mic') Mic.prepare();
  });
});
if(!Mic.supported){
  el('im-mic').classList.add('unavailable');
  el('im-note').textContent = '🎤 Il microfono non è supportato da questo browser';
  el('im-note').style.display = '';
}
setInputMode('native');

/* ── drawn keyboard (full QWERTY) ── */
(function buildKeyboard(){
  const kb = el('kb');
  ['QWERTYUIOP','ASDFGHJKL','ZXCVBNM'].forEach(r => {
    const row = document.createElement('div'); row.className = 'kb-row';
    [...r].forEach(ch => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'kb-key'; b.textContent = ch; b.dataset.k = ch;
      b.setAttribute('aria-label', ch);
      row.appendChild(b);
    });
    kb.appendChild(row);
  });
  kb.addEventListener('pointerdown', e => {
    const b = e.target.closest('.kb-key'); if(!b) return;
    e.preventDefault();
    b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 110);
    typeLetter(b.dataset.k);
  });
  // click with detail===0 = activated from a physical keyboard (Space on a focused key)
  kb.addEventListener('click', e => {
    const b = e.target.closest('.kb-key');
    if(b && e.detail === 0) typeLetter(b.dataset.k);
  });
  kb.addEventListener('contextmenu', e => e.preventDefault());
})();

function typeLetter(ch){
  if(G.phase !== 'input' || G.im !== 'drawn') return;
  if(G.typed.length >= stripAccents(G.cword).length) return;
  G.typed += ch;
  SFX.key();
  updateBoxes(G.typed);
}

// Physical keyboard with the drawn keyboard or the microphone. Enter always confirms the word.
document.addEventListener('keydown', e => {
  if(G.phase !== 'input' || G.im === 'native' || e.ctrlKey || e.metaKey || e.altKey) return;
  if(e.key === 'Enter'){ e.preventDefault(); checkAnswer(); return; }
  if(G.im !== 'drawn') return;
  if(e.key === 'Backspace'){ e.preventDefault(); el('btn-back').click(); }
  else if(e.key.length === 1){
    const c = stripAccents(e.key).toUpperCase();
    if(/^[A-Z]$/.test(c)) typeLetter(c);
  }
});

/* Stuck, or the word was not seen: CONFERMA with empty boxes is an answer too, a wrong one, and the game goes on.
   Not while the device is listening, and not in the first moment, when a stray tap could arrive. */
const EMPTY_AFTER_MS = 1000;
const emptyCounts = () => !Mic.listening() && !!G.shown && performance.now() - G.shown.gone > EMPTY_AFTER_MS;

/* ── microphone during the game ── */
const MIC_PROMPT = "Tocca il microfono e di' la parola";

function micStatus(msg, kind){
  el('mic-status').textContent = msg || '';
  el('mic-status').className = 'mic-status' + (kind ? ' ' + kind : '');
}
// '' = off, 'opening' = tapped but not listening yet, 'listening' = the device really hears
function micLight(state){
  el('mic-btn').classList.toggle('opening', state === 'opening');
  el('mic-btn').classList.toggle('listening', state === 'listening');
  el('mic-btn').setAttribute('aria-pressed', state ? 'true' : 'false');
}
function micAbort(){ Mic.cancel(); micLight(''); }

// called every time the input phase of a word begins
function imPrepareInput(){
  micAbort();
  if(G.im === 'mic'){ micStatus(MIC_PROMPT); Mic.prepare(); }
}

const words = text => stripAccents(text.toUpperCase()).replace(/[^A-Z\s]/g, ' ').trim().split(/\s+/).filter(Boolean);

function micHeard(guesses){
  micLight('');
  Record.heard(guesses);
  if(G.phase !== 'input' || G.im !== 'mic') return;
  const target = stripAccents(G.cword.toUpperCase());
  const lists = guesses.map(words).filter(ws => ws.length);
  if(!lists.length){ micStatus('Non ho capito. Tocca il microfono e riprova!', 'err'); return; }
  // the recognizer offers several guesses: if any of them is the target word, that's what the player said
  const hit   = lists.some(ws => ws.includes(target) || ws.join('') === target);
  const heard = hit ? target : lists[0].reduce((a, b) => b.length > a.length ? b : a);
  G.typed = heard;
  updateBoxes(heard.length > target.length ? '' : heard);   // a longer word would look cut, and right
  SFX.key();
  micStatus('Ho sentito: ' + heard + '. Tocca CONFERMA ✓ oppure riprova 🎤');
}

function micFailed(code){
  micLight('');
  Record.failed(code);
  const { kid, adult } = Mic.explain(code);
  micStatus(adult ? kid + '\n' + adult : kid, 'err');
}

el('mic-btn').addEventListener('click', () => {
  if(G.phase !== 'input' || G.im !== 'mic' || Mic.listening()) return;
  G.typed = ''; updateBoxes('');
  micLight('opening');
  micStatus('Aspetta…');
  Record.listen();
  Mic.listen({
    onOpen: () => { Record.opened(); micLight('listening'); micStatus('PARLA!', 'on'); },
    onHeard: micHeard,
    onFail: micFailed,
  });
});
el('btn-confirm').addEventListener('click', () => {
  if(G.im === 'mic' && G.phase === 'input' && !G.typed && !Mic.listening()) micStatus(MIC_PROMPT, 'err');
});
el('mode-switch').addEventListener('click', () => {
  if(G.phase !== 'input') return;
  useMode(G.im === 'mic' ? 'drawn' : 'mic');
  showInput(G.cword);                                 // same word, empty boxes
});
// a new game starts in the mode picked in the settings
el('btn-start').addEventListener('click', () => useMode(chosenMode), true);

/* ── microphone test in the settings: find permission problems before the game, not during it ── */
(function micCheck(){
  const btn = el('mic-check-btn'), out = el('mic-check-out'), tech = el('mic-check-tech');
  const TRY = '🎤 PROVA IL MICROFONO', ALLOW = '🔓 DAI IL PERMESSO';
  let next = 'try';
  const report = (msg, ok, detail) => { out.textContent = msg; out.classList.toggle('ok', !!ok); tech.textContent = detail || ''; };

  // the jingle proves that the sound survives the microphone
  async function heard(word){
    report('✅ Ti sento! Hai detto: ' + word, true);
    await Mic.closed(); await Sound.wake();
    SFX.ok(); tech.textContent = `(suono: ${Sound.state()})`;
  }
  function tryIt(){
    btn.disabled = true;
    report('Aspetta…');
    Mic.listen({
      onOpen: () => { btn.classList.add('listening'); report("PARLA! Di': CIAO"); },
      onHeard: g => { btn.classList.remove('listening'); btn.disabled = false; btn.textContent = TRY; heard((g[0] || '…').toUpperCase()); },
      onFail: (code, detail) => {
        btn.classList.remove('listening');
        btn.disabled = false;
        const { kid, adult } = Mic.explain(code);
        report(adult ? kid + '\n' + adult : kid.replace('Tocca il microfono e riprova!', 'Riprova!'), false, `(${code}${detail ? ': ' + detail : ''})`);
        next = Mic.needsPermission(code) ? 'allow' : 'try';
        btn.textContent = next === 'allow' ? ALLOW : TRY;
      },
    });
  }
  async function allow(){
    btn.disabled = true;
    const answer = await Mic.askPermission();
    btn.disabled = false;
    next = 'try'; btn.textContent = TRY;
    if(answer === 'granted') report('Permesso dato! Ora tocca di nuovo PROVA IL MICROFONO.', true);
    else report(Mic.explain(answer === 'missing' ? 'audio-capture' : 'not-allowed').adult, false, `(getUserMedia: ${answer})`);
  }
  btn.addEventListener('click', () => next === 'allow' ? allow() : tryIt());
  el('btn-start').addEventListener('click', () => { Mic.cancel(); btn.classList.remove('listening'); btn.disabled = false; report(''); }, true);
})();
