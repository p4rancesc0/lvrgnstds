/* The page for grown-ups: reads the archive of this browser (shared/results.js), shows it, sends it, opens a file, deletes. */
(() => {
  'use strict';

  const { html, percent } = Charts, el = id => document.getElementById(id);
  // the two games this page knows. Their answers are never shown together
  const READING = 'reading/flash', SYLLABLES = 'syllables/flash', NOUNS = { [READING]: ['parola', 'parole'], [SYLLABLES]: ['sillaba', 'sillabe'] };
  const CATEGORIES = { vowels: 'VOCALI', similar: 'LETTERE SIMILI', 'c-g': 'C · G', 'sc-gl-gn': 'SC · GL · GN', two: 'DUE CONSONANTI', three: 'TRE CONSONANTI' };      // as in games/syllables/list.js
  const SIDES = [{ by: 'keyboard', name: 'Tastiera' }, { by: 'mic', name: 'Microfono' }];
  const LEVELS = { 1: 'Facile', 2: 'Medio', 3: 'Difficile' }, THEMES = { original: 'Cosmo', 'neon-arcade': 'Arcade', gameboy: 'Gameboy', snes: 'SNES' };
  const BY = { keyboard: 'tastiera', screen: 'tastiera disegnata', mic: 'microfono' };
  const TIMES = [0, .15, .25, .35, .45, .55, .75, 1.05, 1.55, 2.05, 3.05, Infinity], TIME_NAMES = ['0–0,1', '0,2', '0,3', '0,4', '0,5', '0,6–0,7', '0,8–1', '1,1–1,5', '1,6–2', '2,1–3', '3+'];
  const SPEED_NAMES = ['0–1', '1–2', '2–3', '3–4', '4–5', '5–6', '6–8', '8–10', '10–15', '15–20', '20+'];

  // "?example" in the address: invented games (example.js). The archive is not even opened, and nothing can be sent, merged or deleted
  const EXAMPLE = new URLSearchParams(location.search).has('example');

  const it = (n, digits = 1) => n.toLocaleString('it-IT', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const count = (n, one, many) => `${n.toLocaleString('it-IT')} ${n === 1 ? one : many}`;
  // the date and time on the clock of the device that was used, not of this one
  const day = g => g.start.slice(0, 10), clock = g => g.start.slice(11, 16);
  const dayName = (d, long) => new Date(`${d}T12:00:00Z`).toLocaleDateString('it-IT', { timeZone: 'UTC', day: 'numeric', month: long ? 'long' : 'short', ...(long && { weekday: 'long', year: 'numeric' }) });
  const seconds = ms => Number.isFinite(ms) ? `${it(ms / 1000)} s` : '–';

  let games = [], allWords = false, allMixed = false, allGames = false;

  function say(text, bad) { el('message').textContent = text; el('message').classList.toggle('bad', !!bad); el('message').hidden = !text; }

  /* ════ WHAT TO SHOW ════ */
  // answers that make sense for this page. A file can contain anything
  const sound = a => typeof a.word === 'string' && /^[A-ZÀ-Ù]{1,30}$/.test(a.word) && typeof a.ok === 'boolean' && Number.isFinite(a.shown) && a.shown > 0 && a.by in BY;
  const known = g => Object.hasOwn(NOUNS, g.exercise), answersOf = g => g.answers.filter(sound).map(a => ({ ...a, day: day(g), single: g.exercise === SYLLABLES }));
  const exercise = () => el('f-game').value || READING, single = () => exercise() === SYLLABLES, one = () => NOUNS[exercise()][0], many = () => NOUNS[exercise()][1];
  const how = a => a.single && a.by === 'screen' ? 'mini tastiera' : BY[a.by];

  /* ════ WHO AND WHERE ════ the names are in shared/results.js */
  const { key } = Results, who = g => Results.person(g.player);
  const player = () => el('f-player').value;
  const label = k => { const own = games.filter(g => key(g.player) === k); return own.length ? own.at(-1).player : games.filter(g => who(g) === k).at(-1).player; };

  // two devices of the same kind are told apart by browser and screen, whichever way they are held
  const deviceKey = g => { const d = g.device || {}; return [d.kind, d.browser, String(d.screen).split('x').map(Number).sort((a, b) => a - b).join('x')].join(' '); };
  function devices(list) {
    const map = new Map();
    for (const g of list) { const k = deviceKey(g), d = map.get(k) || { k, kind: String((g.device || {}).kind || '?'), n: 0 }; d.n++; d.last = day(g); map.set(k, d); }
    const l = [...map.values()].sort((a, b) => b.n - a.n);
    for (const d of l) d.name = l.filter(x => x.kind === d.kind).length > 1 ? d.k : d.kind;
    return l;
  }
  function chosen() {
    const days = Number(el('f-days').value), by = el('f-by').value, from = days ? Results.now(new Date(Date.now() - (days - 1) * 864e5)).slice(0, 10) : '';
    const where = el('f-device').value, mine = games.filter(g => g.exercise === exercise() && who(g) === player() && day(g) >= from && (!where || deviceKey(g) === where));
    const list = mine.map(g => ({ g, answers: answersOf(g).filter(a => !by || (a.by === 'mic') === (by === 'mic')) })).filter(x => x.answers.length);
    return { list, answers: list.flatMap(x => x.answers), sides: SIDES.filter(s => !by || s.by === by) };
  }
  const side = (answers, s) => answers.filter(a => (a.by === 'mic') === (s.by === 'mic'));

  function fill(id, options, before) {
    el(id).replaceChildren(...options.map(([value, text]) => { const o = html('option', '', text); o.value = value; return o; }));
    if (options.some(([value]) => value === before)) el(id).value = before;
  }
  // the devices of this player, and the names that can be joined
  function places() {
    if (!games.length) { el('sources').hidden = el('same').hidden = true; return; }
    // the choice between the two games, only for who has played with the syllables. At first the game that was played last
    const last = mine().filter(known).at(-1);
    fill('f-game', [[READING, 'Parole'], [SYLLABLES, 'Lettere e sillabe']], el('f-game').value || (last ? last.exercise : READING));
    el('w-game').hidden = !mine().some(g => g.exercise === SYLLABLES); if (el('w-game').hidden) el('f-game').value = READING;
    const list = devices(mine()), me = label(player()), others = [...new Set(games.map(who))].filter(k => k !== player()), joined = Results.joinedTo(player()).filter(a => games.some(g => key(g.player) === a));
    fill('f-device', [['', 'Tutti'], ...list.map(d => [d.k, d.name])], el('f-device').value);
    el('w-device').hidden = list.length < 2;
    el('sources').hidden = false;
    el('sources').textContent = `Qui ci sono ${count(mine().length, 'partita', 'partite')} di ${me}: ${list.map(d => `${d.n} da ${d.name} (ultima ${dayName(d.last)})`).join(', ')}.`;
    el('same').hidden = !others.length && !joined.length;
    el('same-join').hidden = !others.length;
    fill('same-who', others.map(k => [k, label(k)]));
    el('same-do').textContent = `👥 è ${me}`;
    el('same-list').replaceChildren(...joined.map(k => {
      const b = html('button', '', `Separa ${games.filter(g => key(g.player) === k).at(-1).player} da ${me}`); b.type = 'button';
      b.addEventListener('click', () => { Results.separate(k); players(); draw(); say('Separati.'); }); return b;
    }));
  }
  function players() {
    const last = new Map(games.map(g => [who(g), g.start])), before = player();
    fill('f-player', [...last].sort((a, b) => Date.parse(b[1]) - Date.parse(a[1])).map(([k]) => [k, label(k)]), before);
    places();
  }

  async function load() { games = EXAMPLE ? Example.games() : await Results.all(); players(); draw(); }

  function draw() {
    const any = games.length > 0, { list, answers, sides } = any ? chosen() : { list: [], answers: [], sides: [] };
    el('filters').hidden = !any;
    el('results').hidden = !answers.length;
    el('empty').hidden = answers.length > 0;
    texts();
    el('empty-why').textContent = any ? `Con queste scelte non ci sono ${many()}. Prova con un periodo più lungo.`
      : 'Qui compaiono le parole e le sillabe lette nei giochi, da adesso in poi. Se si gioca su un altro dispositivo, apri questa pagina là e tocca Invia, poi qui tocca Unisci un file. Per vedere com’è la pagina quando ci sono dei dati, tocca Guarda un esempio.';
    for (const b of ['send', 'save', 'csv', 'wipe']) el(b).disabled = !any || EXAMPLE && b !== 'csv';
    if (!answers.length) return;
    const present = sides.filter(s => side(answers, s).length);
    tiles(list, answers, present); wordTable(answers); if (single()) mixedUp(answers); wins(answers, present); if (!single()) kinds(answers, present); charts(answers, present); gameList(list);
  }

  // the parts and the texts for one game only: data-only hides a part, data-syllables is the text for the syllables
  function texts() {
    for (const e of document.querySelectorAll('[data-only]')) e.hidden = (e.dataset.only === 'syllables') !== single();
    for (const e of document.querySelectorAll('[data-syllables]')) { e.dataset.words ??= e.textContent; e.textContent = single() ? e.dataset.syllables : e.dataset.words; }
  }

  /* ════ IN SHORT ════ */
  const says = { few: r => `ancora ${count(r.need, 'parola', 'parole')} per una stima`, 'at-least': () => 'sillabe al secondo, almeno', below: () => 'sillabe al secondo, o meno', about: () => 'sillabe al secondo, circa' };
  function tiles(list, answers, sides) {
    const tile = (k, v, d, by) => { const t = html('div', 'tile'), key = html('div', 'k'); if (by) { const i = html('i', 'key'); i.style.setProperty('--c', `var(--${by})`); key.append(i); } key.append(k); t.append(key, html('div', 'v', v), html('div', 'd', d)); return t; };
    const out = [tile(single() ? 'Sillabe lette' : 'Parole lette', answers.length.toLocaleString('it-IT'), `in ${count(list.length, 'partita', 'partite')}`)];
    for (const s of sides) { const a = side(answers, s), right = a.filter(x => x.ok).length, maybe = a.filter(Analysis.unsure).length; out.push(tile(`Giuste, ${s.name.toLowerCase()}`, percent(right / a.length), `${right} su ${a.length}${maybe ? `, ${count(maybe, 'incerta', 'incerte')}` : ''}`, s.by)); }
    if (!single()) for (const s of sides) { const r = Analysis.reading(side(answers, s).filter(Analysis.fair)); out.push(tile(`Velocità, ${s.name.toLowerCase()}`, r.kind === 'few' ? '–' : it(r.v), says[r.kind](r), s.by)); }
    const said = answers.filter(a => a.by === 'mic' && a.ok), once = said.filter(a => Analysis.tries(a) === 1).length;
    if (said.length) out.push(tile('Capite al primo tentativo', String(once), `delle ${said.length} dette e capite`, 'mic'));
    const fixed = answers.filter(a => a.ok && typeof a.keys === 'string' && a.keys.includes('<')).length;
    if (sides.some(s => s.by === 'keyboard')) out.push(tile('Errori corretti subito', String(fixed), `${fixed === 1 ? `${one()} sistemata` : `${many()} sistemate`} prima di confermare`));
    const [top] = single() ? Analysis.mixed(answers).list : []; if (top) out.push(tile('Scambio più frequente', `${top.from} → ${top.to}`, count(top.n, 'volta', 'volte')));
    el('tiles').classList.toggle('six', out.length === 6);
    el('tiles').replaceChildren(...out);
  }

  /* ════ WORDS ════ */
  const row = (cells, tag = 'td') => { const tr = html('tr'); cells.forEach(([text, cls]) => { const c = html(tag, cls); c.append(text); tr.append(c); }); return tr; };
  function wordTable(answers) {
    const list = Analysis.words(answers).filter(w => w.wrong), shown = allWords ? list : list.slice(0, 12);
    const part = ([wrong, n]) => n ? `${wrong} su ${n}` : '–';
    el('words').replaceChildren(row([[single() ? 'Sillaba' : 'Parola'], ['Al suo posto'], ['Tastiera', 'num'], ['Microfono', 'num'], ['Ultima volta', 'num']], 'th'), ...shown.map(w => {
      const name = html('span'); name.append(html('b', '', w.word)); if (!single()) name.append(' ', html('span', 'syl', Analysis.syllables(w.word).join('-')));
      return row([[name], [w.got.slice(0, 5).map(([g, n]) => n > 1 ? `${g} ×${n}` : g).join(', ')], [part(w.keyboard), 'num'], [part(w.mic), 'num'], [dayName(w.last), 'num']]);
    }));
    if (!list.length) el('words').replaceChildren(row([['Nessun errore. Tutte giuste!']]));
    el('words-more').hidden = list.length <= 12; el('words-more').textContent = allWords ? 'Mostra solo le prime 12' : `Mostra tutte (${list.length})`;
  }

  // what is mixed up with what: CH → C
  function mixedUp(answers) {
    const { list, others } = Analysis.mixed(answers), shown = allMixed ? list : list.slice(0, 12), cell = n => [n ? String(n) : '–', 'num'];
    el('mixed').replaceChildren(row(list.length ? [['Scambio'], ['Esempi'], ['Tastiera', 'num'], ['Microfono', 'num'], ['Ultima volta', 'num']] : [['Nessuno scambio.']], list.length ? 'th' : 'td'), ...shown.map(m =>
      row([[html('b', '', `${m.from} → ${m.to}`)], [m.examples.slice(0, 5).map(([e, n]) => n > 1 ? `${e} ×${n}` : e).join(', ')], cell(m.keyboard), cell(m.mic), [dayName(m.last), 'num']])));
    el('mixed-others').textContent = others ? `${count(others, 'altra risposta sbagliata non è', 'altre risposte sbagliate non sono')} qui: caselle vuote, o una parola intera sentita dal microfono.` : '';
    el('mixed-more').hidden = list.length <= 12; el('mixed-more').textContent = allMixed ? 'Mostra solo i primi 12' : `Mostra tutti (${list.length})`;
  }

  // the words that were won, apart for writing and for saying
  function wins(answers, sides) {
    el('wins').replaceChildren(...sides.flatMap(s => {
      const r = Analysis.won(side(answers, s)), box = html('div'), list = html('p', 'won');
      if (!r.was) return [];
      box.append(html('h3', '', s.by === 'mic' ? `🎤 Dette e capite: ${r.words.length} su ${r.was}` : `⌨️ Scritte bene: ${r.words.length} su ${r.was}`));
      for (const w of r.words) { const i = html('span', 'win', w.word); i.title = `${count(w.wrong, 'volta sbagliata', 'volte sbagliata')} prima, giusta il ${dayName(w.day)}`; list.append(i, ' '); }
      if (!r.words.length) list.textContent = 'Ancora nessuna: servono due volte giuste di seguito.';
      box.append(list); return [box];
    }));
    el('wins').closest('.card').hidden = !el('wins').children.length;
  }

  function kinds(answers, sides) {
    const wrong = answers.filter(a => !a.ok), tally = Object.fromEntries(sides.map(s => [s.by, {}]));
    for (const s of sides) for (const a of side(wrong, s)) for (const k of Analysis.mistakes(a.word, a.got)) tally[s.by][k] = (tally[s.by][k] || 0) + 1;
    const total = k => sides.reduce((n, s) => n + (tally[s.by][k] || 0), 0), most = Math.max(1, ...sides.flatMap(s => Object.values(tally[s.by])));
    const rows = Object.entries(Analysis.KINDS).filter(([k]) => total(k)).sort((a, b) => total(b[0]) - total(a[0]))
      .map(([k, name]) => ({ name, values: sides.map(s => ({ by: s.by, size: (tally[s.by][k] || 0) / most, text: String(tally[s.by][k] || 0) })) }));
    el('kinds-hint').textContent = rows.length ? `In ${count(wrong.length, 'risposta sbagliata', 'risposte sbagliate')}. Una risposta può avere più errori.` : 'Nessun errore. Tutte giuste!';
    Charts.bars(el('kinds'), { rows, series: sides });
  }

  /* ════ CHARTS ════ */
  function charts(answers, sides) {
    Charts.lines(el('days'), { label: `Percentuale di ${many()} giuste per giorno`, dayName, series: sides.map(s => {
      const map = new Map(); for (const a of side(answers, s)) { const p = map.get(a.day) || { day: a.day, n: 0, right: 0 }; p.n++; p.right += a.ok; map.set(a.day, p); }
      return { ...s, points: [...map.values()].sort((a, b) => a.day < b.day ? -1 : 1) }; }) });

    // from here on only the words chosen at random
    const chosenWords = answers.length; answers = answers.filter(Analysis.fair); sides = sides.filter(s => side(answers, s).length);
    for (const c of single() ? ['times', 'lengths'] : ['speeds', 'times', 'lengths', 'sounds']) el(c).closest('.card').hidden = !answers.length;
    el('fair').hidden = answers.length === chosenWords;
    el('fair').textContent = `Nei grafici qui sotto ci sono solo le ${answers.length} ${many()} scelte a caso. Le altre ${chosenWords - answers.length} erano scelte apposta, difficili o facili: cambierebbero la misura.`;
    if (!answers.length) return;

    const cut = (limits, names, measure) => {                       // only the groups between the first and the last with answers
      const all = sides.map(s => ({ ...s, bins: Analysis.bins(side(answers, s), measure, limits) })), used = names.map((_, i) => all.some(s => s.bins[i].n)), a = used.indexOf(true), b = used.lastIndexOf(true) + 1;
      return { series: all.map(s => ({ ...s, bins: s.bins.slice(a, b) })), groups: names.slice(a, b) };
    };
    if (!single()) Charts.columns(el('speeds'), { ...cut(Analysis.SPEEDS, SPEED_NAMES, Analysis.speed), unit: 'sillabe al secondo', label: 'Percentuale di parole giuste per velocità', goal: Analysis.GOAL });
    Charts.columns(el('times'), { ...cut(TIMES, TIME_NAMES, a => a.shown / 1000), unit: 'secondi', label: `Percentuale di ${many()} giuste per tempo sullo schermo`, goal: Analysis.GOAL });
    el('speed-says').textContent = sides.map(s => {
      const r = Analysis.reading(side(answers, s)), v = r.v && it(r.v);
      return `${s.name}: ` + { few: `servono almeno ${Analysis.ENOUGH} parole per una stima, ora sono ${r.n}.`, about: `8 parole su 10 sono giuste fino a circa ${v} sillabe al secondo.`,
        'at-least': `8 parole su 10 sono giuste anche alla velocità più alta provata, ${v} sillabe al secondo.`, below: `anche alla velocità più bassa provata, ${v} sillabe al secondo, le parole giuste sono meno di 8 su 10.` }[r.kind];
    }).join(' ');

    const share = (title, box, name, keys, of) => {
      const rows = keys.map(k => ({ name: name(k), values: sides.map(s => { const a = side(answers, s).filter(x => of(x) === k), right = a.filter(x => x.ok).length; return a.length ? { by: s.by, size: right / a.length, text: `${percent(right / a.length)} (${right} su ${a.length})` } : null; }).filter(Boolean) })).filter(r => r.values.length);
      Charts.bars(box, { rows, series: sides }); box.prepend(html('h3', '', title));
    };
    if (single()) {
      share('Categoria', el('lengths'), k => CATEGORIES[k], Object.keys(CATEGORIES), a => a.cat); share('Difficoltà', el('levels'), k => LEVELS[k], [1, 2, 3], a => a.level);
      return;
    }
    const long = a => Analysis.syllables(a.word).length;
    share('Sillabe della parola', el('lengths'), k => `${k} sillabe`, [...new Set(answers.map(long))].sort((a, b) => a - b), long);
    const sounds = Sounds.all.filter(k => answers.some(a => Sounds.of(a.word).includes(k))), rate = k => { const l = answers.filter(a => Sounds.of(a.word).includes(k)); return l.filter(a => a.ok).length / l.length; };
    const rows = sounds.sort((a, b) => rate(a) - rate(b)).map(k => ({ name: Sounds.name(k), values: sides.map(s => { const a = side(answers, s).filter(x => Sounds.of(x.word).includes(k)), right = a.filter(x => x.ok).length; return a.length ? { by: s.by, size: right / a.length, text: `${percent(right / a.length)} (${right} su ${a.length})` } : null; }).filter(Boolean) }));
    Charts.bars(el('sounds'), { rows, series: sides }); el('sounds').closest('.card').hidden = !rows.length;
    share('Difficoltà della parola', el('levels'), k => LEVELS[k] || String(k), [1, 2, 3], a => a.level);
  }

  /* ════ GAMES ════ */
  function gameList(list) {
    const recent = [...list].reverse(), shown = allGames ? recent : recent.slice(0, 10);
    el('games').replaceChildren(...shown.map(({ g, answers }) => {
      const d = html('details', 'game'), s = html('summary'), right = answers.filter(a => a.ok).length;
      const ways = [...new Set(answers.map(how))].join(' e ');
      s.append(html('b', '', `${dayName(day(g))}, ${clock(g)}`), html('span', '', `${right} su ${answers.length}`),
        html('span', 'meta', [THEMES[g.settings.theme], LEVELS[g.settings.level], seconds(g.settings.time), ways, g.device && g.device.kind, g.end ? '' : 'lasciata a metà'].filter(Boolean).map(String).join(' · ')));
      d.append(s);
      d.addEventListener('toggle', () => {                           // the details are built only when they are opened
        if (!d.open || d.children.length > 1) return;
        const t = html('table'), box = html('div', 'scroll');
        const speed = v => single() ? [] : [[v, 'num']];                // syllables per second say nothing about one syllable
        t.append(row([[single() ? 'Sillaba' : 'Parola'], ['Risposta'], ['Visibile', 'num'], ...speed('Sill/s'), ['Inizio', 'num'], ['Conferma', 'num'], ['Come']], 'th'), ...answers.map(a => {
          const got = html('span', a.ok ? '' : 'no', `${a.ok ? '✓' : '✗'} ${a.got || '—'}`), note = html('span', 'syl', how(a));
          if (Object.hasOwn(Analysis.PRACTICE, a.why)) note.append(`, ${Analysis.PRACTICE[a.why]}`);
          if (typeof a.keys === 'string' && a.keys.includes('<')) note.append(`, tasti ${a.keys.replaceAll('<', '⌫')}`);
          if (Array.isArray(a.mic)) { const heard = a.mic.flatMap(m => m && Array.isArray(m.guesses) ? m.guesses.map(String) : []); if (heard.length) note.append(`, sentito: ${[...new Set(heard)].join(' / ')}${Analysis.unsure(a) ? ' (incerta)' : ''}`); if (Analysis.tries(a) > 1) note.append(`, ${Analysis.tries(a)} tentativi`); }
          return row([[Analysis.syllables(a.word).join('-')], [got], [`${it(a.shown / 1000, 2)} s`, 'num'], ...speed(it(Analysis.speed(a))), [seconds(a.first), 'num'], [seconds(a.total), 'num'], [note]]);
        }));
        const del = html('button', 'danger more', '🗑 Cancella questa partita'); del.type = 'button';
        del.addEventListener('click', async () => { if (!confirm('Cancellare questa partita da questo dispositivo?')) return; await Results.remove([g.id]); await load(); say('Partita cancellata.'); });
        box.append(t); d.append(box, html('p', 'hint', `Inizio: dalla scomparsa della ${one()} alla prima lettera, o a quello che ha sentito il microfono. Conferma: fino al tasto CONFERMA.`)); if (!EXAMPLE) d.append(del);
      });
      return d;
    }));
    el('games-more').hidden = recent.length <= 10; el('games-more').textContent = allGames ? 'Mostra solo le ultime 10' : `Mostra tutte (${recent.length})`;
  }

  /* ════ FILES ════ */
  const mine = () => games.filter(g => who(g) === player());
  const fileName = end => `lettura-${label(player()).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'dati'}-${Results.now().slice(0, 10)}.${end}`;
  // .txt and not .json: Android refuses to share a file with a name it does not know
  // joined names leave under one name: the other device needs no joining
  const dataFile = () => new File([Results.toText(mine().map(g => ({ ...g, player: label(player()) })))], fileName('txt'), { type: 'text/plain' });
  function download(file) {
    const a = html('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    say(`File salvato: ${file.name}`);
  }
  async function send() {
    const file = dataFile();                                         // ready at once: sharing is allowed only right after the tap
    if (!navigator.canShare || !navigator.canShare({ files: [file] })) { download(file); say(`Qui non si può inviare direttamente. Ho salvato il file ${file.name}: allegalo a una mail.`); return; }
    try { await navigator.share({ files: [file] }); say('Fatto. Sul computer apri questa pagina e tocca Unisci un file.'); }
    catch (e) { if (e.name !== 'AbortError') { download(file); say(`L'invio non è riuscito. Ho salvato il file ${file.name}: allegalo a una mail.`); } }
  }
  async function receive(files) {
    if (EXAMPLE) { say('Questo è un esempio. Per unire un file tocca prima Torna alle partite vere.', true); scrollTo({ top: 0 }); return; }
    const sum = { added: 0, known: 0, broken: 0 }, bad = [];
    for (const f of files) {
      try { const r = await Results.fromText(await f.text()); for (const k in sum) sum[k] += r[k]; }
      catch (e) { bad.push(`${f.name}: ${e.message === 'newer-version' ? 'viene da una versione più nuova, ricarica questa pagina' : 'non è un file di questo gioco'}`); }
    }
    await load();
    const parts = [];
    if (files.length > bad.length) { parts.push(count(sum.added, 'partita nuova', 'partite nuove')); if (sum.known) parts.push(`${sum.known} già qui`); if (sum.broken) parts.push(`${sum.broken} illeggibili`); }
    const from = devices(games);
    say([parts.length ? parts.join(', ') + '.' : '', parts.length && games.length ? `Ora ${games.length === 1 ? "c'è" : 'ci sono'} ${count(games.length, 'partita', 'partite')} da ${from.map(d => d.name).join(' e ')}.` : '', ...bad].filter(Boolean).join(' '), bad.length > 0);
    scrollTo({ top: 0 });
  }
  // for Italian Excel: semicolons, decimal commas, and nothing that starts like a formula
  function table() {
    const cell = v => { let s = v === null || v === undefined ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
    const head = ['data', 'ora', 'giocatore', 'dispositivo', 'versione', 'tema', 'livello scelto', 'parola', 'divisione', 'sillabe', 'categoria', 'livello parola', 'tempo scelto ms', 'tempo misurato ms', 'aggiornamenti schermo', 'sillabe al secondo', 'modo', 'risposta', 'giusta', 'tipo di errore', 'inizio ms', 'conferma ms', 'tasti', 'sentito dal microfono', 'microfono incerto', 'tentativi a voce', 'scelta', 'gioco'];
    const lines = mine().filter(known).flatMap(g => answersOf(g).map(a => { const s = Analysis.syllables(a.word);
      return [day(g), g.start.slice(11, 19), g.player, g.device && g.device.kind, g.app, THEMES[g.settings.theme], g.settings.level, a.word, s.join('-'), s.length, a.single ? CATEGORIES[a.cat] || a.cat : a.cat, a.level, a.want, a.shown, a.frames, Analysis.speed(a), how(a), a.got, a.ok ? 'sì' : 'no',
        a.ok ? '' : Analysis.mistakes(a.word, a.got).map(k => Analysis.KINDS[k].replace(/ \(.*/, '')).join(', '), a.first, a.total, a.keys, Array.isArray(a.mic) ? a.mic.map(m => m && (Array.isArray(m.guesses) ? m.guesses.join(' / ') : m.error)).filter(Boolean).join(' | ') : '', a.by === 'mic' ? Analysis.unsure(a) ? 'sì' : 'no' : '', a.by === 'mic' ? Analysis.tries(a) : '', Object.hasOwn(Analysis.PRACTICE, a.why) ? Analysis.PRACTICE[a.why] : 'a caso', a.single ? 'lettere e sillabe' : 'parole']; }));
    return new File(['\ufeff' + [head, ...lines].map(l => l.map(cell).join(';')).join('\r\n')], fileName('csv'), { type: 'text/csv' });
  }

  el('send').addEventListener('click', send);
  el('save').addEventListener('click', () => download(dataFile()));
  el('csv').addEventListener('click', () => download(table()));
  el('open').addEventListener('click', () => el('file').click());
  el('file').addEventListener('change', async () => { const f = [...el('file').files]; el('file').value = ''; if (f.length) await receive(f); });
  el('wipe').addEventListener('click', async () => {
    const list = mine();
    if (!confirm(`Cancellare per sempre da questo dispositivo ${list.length === 1 ? 'la partita' : `tutte le ${list.length} partite`} di ${label(player())}? Se ti servono, prima tocca Salva il file.`)) return;
    await Results.remove(list.map(g => g.id)); await load(); say('Cancellato.');
  });
  for (const f of ['f-game', 'f-days', 'f-player', 'f-by', 'f-device']) el(f).addEventListener('change', () => { say(''); if (f === 'f-player') { el('f-device').value = el('f-game').value = ''; places(); } draw(); });
  el('same-do').addEventListener('click', () => {
    const k = el('same-who').value, name = label(k), me = label(player());
    if (!confirm(`${name} e ${me} sono la stessa persona? Le loro partite si vedranno insieme.`)) return;
    Results.join(k, player()); players(); draw(); say(`Le partite di ${name} ora sono insieme a quelle di ${me}.`);
  });
  el('words-more').addEventListener('click', () => { allWords = !allWords; draw(); });
  el('mixed-more').addEventListener('click', () => { allMixed = !allMixed; draw(); });
  el('games-more').addEventListener('click', () => { allGames = !allGames; draw(); });

  // a file dropped anywhere on the page
  addEventListener('dragover', e => { if (![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); document.body.classList.add('drop'); });
  addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
  addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); if (e.dataTransfer.files.length) receive([...e.dataTransfer.files]); });

  let width = innerWidth, wait;
  addEventListener('resize', () => { if (innerWidth === width) return; width = innerWidth; clearTimeout(wait); wait = setTimeout(draw, 150); });
  // back on this page after a game: show the new answers
  addEventListener('pageshow', e => { if (e.persisted) load(); });

  // ask the browser not to throw the archive away when it needs room. Firefox would open a question, the others decide alone
  if (!EXAMPLE && navigator.storage && navigator.storage.persist && !/Firefox/.test(navigator.userAgent)) navigator.storage.persist().catch(() => {});

  el('example').hidden = !EXAMPLE; el('to-example').hidden = EXAMPLE; el('open').disabled = EXAMPLE;
  load().catch(() => say('Non riesco a leggere i dati in questo browser. Se la finestra è anonima o privata, aprila normalmente.', true));
})();
