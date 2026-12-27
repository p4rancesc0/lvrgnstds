/* The microphone test: one syllable after the other, and what the recognizer makes of it.
   Listens with shared/mic.js, exactly like the reading game, and with the same sound engine and the same pause between two words:
   an iPad goes deaf easily (see shared/mic.js), and there it is known to work. While somebody speaks nothing says right or wrong: the table is for later. */
(() => {
  'use strict';

  const el = id => document.getElementById(id), GROUPS = [
    { id: 'vowels', name: 'VOCALI', list: 'A E I O U' },
    { id: 'similar', name: 'LETTERE SIMILI', list: 'DA TA BA PA CA GA FA VA SA ZA MA NA' },
    { id: 'c-g', name: 'C e G', list: 'CI CHI CE CHE GI GHI GE GHE CIA CIO CIU GIA GIO GIU CO GO CU GU' },
    { id: 'sc-gl-gn', name: 'SC, GLI, GN', list: 'SCI SCHI SCE SCHE SCA SCO SCU SCIA SCIO SCIU GLI LI GNA GNE GNI NI GNO GNU' },
    { id: 'clusters', name: 'DUE O TRE CONSONANTI', list: 'BRA PRA DRA TRA GRA CRA STA SDA SGA SBA SPA STRA SDRA SPRA SBRA SFRA SGRA SCRA' },
  ].map(g => ({ ...g, list: g.list.split(' ') }));
  const WHO = { adult: 'un grande', player: 'chi gioca' };
  const TRIES = 2;                                                  // after two silences the test goes on by itself
  const PACE = window.PACE = { pause: 6000, step: 850 };            // ms from one answer to the next syllable (6.3 s in the reading game), and for 3, 2, 1

  // kept only until the tab is closed: a reload on the iPad does not lose the answers. { who, group, syllable, tries: [{ guesses } or { error }, with the log of mic-watch.js], skipped }
  const KEY = 'lvrgnstds.mic-test';
  let done = []; try { done = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch { /* starts empty */ }
  const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(done)); } catch { /* until the reload */ } };

  let group = null, at = 0, now = null, turn = 0, asleep = 0;
  const who = () => document.querySelector('input[name=who]:checked').value;
  const show = id => { for (const s of ['start', 'say', 'table']) el(s).hidden = s !== id; scrollTo(0, 0); };
  const of = (w, g) => done.filter(d => d.who === w && d.group === g);
  const heard = d => d.tries.flatMap(t => t.guesses || []);
  const place = d => Hear.place(d.syllable, heard(d));
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  /* ════ CHOOSE ════ */
  function start() {
    Mic.cancel(); light(''); turn++;
    el('groups').replaceChildren(...GROUPS.map(g => {
      const n = of(who(), g.id).length, b = make('button', 'btn group'); b.type = 'button';
      b.append(make('span', '', g.name), make('small', '', n ? `${n >= g.list.length ? '✓ ' : ''}${n} su ${g.list.length}` : `${g.list.length} da dire`));
      b.addEventListener('click', () => begin(g)); return b;
    }));
    el('see').hidden = !done.length;
    el('no-mic').hidden = Mic.supported;
    show('start');
  }

  /* ════ SAY IT ════ */
  function begin(g) {
    Sound.context();                                                // iOS allows sound only from a tap
    const n = of(who(), g.id).length;
    if (n >= g.list.length) done = done.filter(d => !(d.who === who() && d.group === g.id));    // the whole group again
    group = g; at = n >= g.list.length ? 0 : n; keep(); show('say'); next();
  }
  function next() {
    turn++;
    if (at >= group.list.length) return start();
    now = { who: who(), group: group.id, syllable: group.list[at], tries: [] };
    el('syllable').textContent = now.syllable; el('count').textContent = `${at + 1} di ${group.list.length}`;
    say('Tocca il microfono e leggi'); light(''); el('mic-btn').disabled = false; Mic.prepare();
  }
  function say(text, more) { el('status').textContent = text; el('more').textContent = more || ''; }
  function light(state) { el('mic-btn').classList.toggle('opening', state === 'opening'); el('mic-btn').classList.toggle('listening', state === 'listening'); el('mic-btn').setAttribute('aria-pressed', state ? 'true' : 'false'); }
  // writes the answer down and goes on. The same words whatever the microphone understood
  function finish(text) {
    done.push(now); keep(); at++; now = null; say(text); el('mic-btn').disabled = true;
    if (at >= group.list.length) return later(start, 1500);
    later(() => count(3), PACE.pause - 3 * PACE.step);
  }
  function later(what, ms) { const mine = ++turn; setTimeout(() => { if (mine === turn) what(); }, ms); }
  function count(n) {
    if (!n) return next();
    el('syllable').textContent = ''; say(String(n)); tick(n); later(() => count(n - 1), PACE.step);
  }
  function tick(n) {
    const c = Sound.context(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = Sound.step(n);
    g.gain.setValueAtTime(.2, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + .14); o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + .15);
  }
  function listen() {
    if (!now || Mic.listening()) return;
    light('opening'); say('Aspetta…'); Watch.tapped();
    Mic.listen({
      onOpen: () => { light('listening'); say('PARLA!'); },
      onHeard: guesses => { light(''); asleep = 0; now.tries.push({ guesses, log: Watch.take() }); finish('Preso! ✓'); },
      onFail: code => {
        light(''); const { kid, adult } = Mic.explain(code);
        // 'deaf' only means that 15 seconds went by without a text. Did the device hear a voice?
        const error = code === 'deaf' && Watch.voice() ? 'no-text' : code;
        if (error !== 'deaf' && error !== 'no-text' && adult) return say(kid, adult);        // no permission, no microphone: nothing to write down
        asleep = error === 'deaf' ? asleep + 1 : 0; now.tries.push({ error, log: Watch.take() });
        if (now.tries.length >= TRIES) finish('Andiamo avanti!'); else say(error === 'no-text' ? 'Non ho capito. Tocca il microfono e riprova!' : 'Non ho sentito. Tocca il microfono e riprova!');
        if (asleep >= 3) el('more').textContent = adult;                          // again and again: only then it is worth closing the browser
      },
    });
  }

  /* ════ THE TABLE ════ */
  const MISSED = { 'no-speech': 'non ha sentito', 'no-text': 'ha sentito una voce, non ha scritto niente', deaf: 'microfono addormentato' };
  const asleepAll = d => d.tries.length && d.tries.every(t => t.error === 'deaf');         // says nothing about the syllable
  const score = l => { const said = l.filter(d => !d.skipped && !asleepAll(d)); return `capite ${said.filter(place).length} su ${said.length}`; };
  const verdict = d => { if (d.skipped) return 'saltata'; if (asleepAll(d)) return '–'; const p = place(d); return p === 1 ? 'sì' : p ? `sì, ${p}ª proposta` : 'no'; };
  const offered = d => d.tries.map(t => t.guesses ? t.guesses.join(' / ') || 'niente' : MISSED[t.error] || t.error).join(', poi ');
  function table() {
    el('tables').replaceChildren(...Object.keys(WHO).flatMap(w => GROUPS.filter(g => of(w, g.id).length).map(g => {
      const l = of(w, g.id), box = make('section', 'panel'), t = make('table'), head = make('tr');
      box.append(make('h2', '', `${g.name}, ${WHO[w]}: ${score(l)}`));
      for (const h of ['Sillaba', 'Il microfono ha scritto', 'Capita']) head.append(make('th', '', h));
      t.append(head, ...l.map(d => { const r = make('tr'); r.append(make('td', 'syl', d.syllable), make('td', '', offered(d) || '–'), make('td', d.skipped || asleepAll(d) ? '' : place(d) ? 'yes' : 'no', verdict(d))); return r; }));
      box.append(t); return box;
    })));
    el('sent').textContent = ''; show('table');
  }
  function text() {
    const lines = [`Prova del microfono ${document.querySelector('.app-version').textContent}, ${new Date().toLocaleString('it-IT')}`, `${navigator.userAgent}, tocco ${navigator.maxTouchPoints}, schermo ${screen.width}x${screen.height}`];
    for (const w of Object.keys(WHO)) for (const g of GROUPS) { const l = of(w, g.id); if (l.length) lines.push('', `${g.name}, ${WHO[w]}: ${score(l)}`, ...l.map(d => `${d.syllable}: ${offered(d) || '–'} [${verdict(d)}]`)); }
    lines.push('', 'DETTAGLI TECNICI (millisecondi dal tocco)', ...done.flatMap(d => d.tries.map((t, i) => `${d.syllable}${i ? ` (${i + 1})` : ''}: ${t.log}`)));
    return lines.join('\n');
  }
  async function send() {
    const file = new File([text()], 'prova-microfono.txt', { type: 'text/plain' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return void (el('sent').textContent = 'Fatto.'); }
    } catch (e) { if (e.name === 'AbortError') return; }
    copy();
  }
  async function copy() {
    try { await navigator.clipboard.writeText(text()); el('sent').textContent = 'Copiato. Ora incollalo in un messaggio.'; }
    catch { el('plain').value = text(); el('plain').hidden = false; el('plain').select(); el('sent').textContent = 'Copia il testo qui sotto.'; }
  }

  el('mic-btn').addEventListener('click', listen);
  el('skip').addEventListener('click', () => { if (!now) return; Mic.cancel(); light(''); Watch.take(); now.skipped = !now.tries.length; done.push(now); keep(); at++; next(); });
  for (const b of document.querySelectorAll('.home')) b.addEventListener('click', start);
  for (const r of document.querySelectorAll('input[name=who]')) r.addEventListener('change', start);
  el('see').addEventListener('click', table); el('send').addEventListener('click', send); el('copy').addEventListener('click', copy);
  el('clear').addEventListener('click', () => { if (!confirm('Cancellare tutte le prove?')) return; done = []; keep(); start(); });
  start();
})();
