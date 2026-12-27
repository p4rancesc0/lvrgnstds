/* The archive of played games, shared by every exercise and by the page for grown-ups.

   It is a small database inside this browser (IndexedDB). Nothing is ever sent anywhere: a grown-up can write
   the games to a file and open that file on another device.

   One game:
     { v: 1,                                 version of this format
       id: 'mjm3k0x1-7f3a9c',                never the same for two games: importing a file twice counts nothing twice
       exercise: 'reading/flash',            which exercise. It decides what is inside "settings" and "answers"
       lang: 'en',                           the language of the words. The first games do not have it: they are Italian
       app: '1.6.0', player: 'NAME',
       start: '2026-12-25T10:12:33.120+01:00', end: null or the same kind of date,
       device: { kind, browser, screen, frame },
       settings: { … }, answers: [ { … } ] }
   A new exercise uses the same envelope with its own name, settings and answers. The page skips what it does not know.
   Always write these values to a page with textContent: a file can contain anything. */
(() => {
  'use strict';

  const FORMAT = 'lvrgnstds-results', V = 1;
  const memory = new Map();              // used when the browser blocks the database: gone when the page closes
  let opening = null;

  function database() {
    return opening ||= new Promise(ok => {
      let r;
      try { r = indexedDB.open('lvrgnstds', 1); } catch { return ok(null); }
      r.onupgradeneeded = () => r.result.createObjectStore('games', { keyPath: 'id' });
      r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); opening = null; }; ok(r.result); };
      r.onerror = r.onblocked = () => ok(null);
    });
  }
  // runs one request and waits until it is really written
  async function run(mode, action) {
    const db = await database();
    if (!db) return null;
    return new Promise((ok, no) => {
      const t = db.transaction('games', mode), request = action(t.objectStore('games'));
      t.oncomplete = () => ok({ value: request && request.result });
      t.onerror = t.onabort = () => no(t.error);
    });
  }

  const two = (n, size = 2) => String(n).padStart(size, '0');
  // local time with its distance from UTC, so that "in the evening" stays "in the evening" on another device
  function now(d = new Date()) {
    const off = -d.getTimezoneOffset(), abs = Math.abs(off);
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}.${two(d.getMilliseconds(), 3)}`
      + `${off < 0 ? '-' : '+'}${two(Math.floor(abs / 60))}:${two(abs % 60)}`;
  }
  const newId = () => `${Date.now().toString(36)}-${Array.from(crypto.getRandomValues(new Uint8Array(4)), b => two(b.toString(16))).join('')}`;

  function device() {
    const ua = navigator.userAgent, touchMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    const first = list => (list.find(([, rx]) => rx.test(ua)) || ['?'])[0];
    return {
      kind: touchMac ? 'iPad' : first([['iPad', /iPad/], ['iPhone', /iPhone|iPod/], ['Android', /Android/], ['Windows', /Windows/], ['Mac', /Mac OS/], ['Linux', /Linux/]]),
      browser: first([['Edge', /Edg/], ['Firefox', /Firefox|FxiOS/], ['Chrome', /Chrome|CriOS/], ['Safari', /Safari/]]),
      screen: `${screen.width}x${screen.height}`,
    };
  }

  /* A player is a name without capitals, accents and extra spaces. A grown-up can join two different names: { NINA: 'ANNA' } means that
     the games of Nina belong to Anna too. The games keep the name that was used. */
  const SAME = 'lvrgnstds.same-player', key = name => String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
  let same = new Map();
  const readSame = () => { try { same = new Map(Object.entries(JSON.parse(localStorage.getItem(SAME)) || {})); } catch { /* as it was */ } };
  const keepSame = () => { try { localStorage.setItem(SAME, JSON.stringify(Object.fromEntries(same))); } catch { /* until the page closes */ } };
  readSame(); addEventListener('storage', readSame);
  const person = name => same.get(key(name)) || key(name);
  function join(from, to) { for (const [a, b] of same) if (b === from) same.set(a, to); same.set(from, to); same.delete(to); keepSame(); }
  function separate(from) { same.delete(from); keepSame(); }
  const joinedTo = to => [...same].filter(([, b]) => b === to).map(([a]) => a);

  // a new game, not saved yet
  const create = (exercise, app, player, settings) =>
    ({ v: V, id: newId(), exercise, lang: Lang.id, app, player, start: now(), end: null, device: device(), settings, answers: [] });
  // Two languages are never counted together. Games from before there were two do not say it: they are Italian
  const language = g => typeof g.lang === 'string' ? g.lang : 'it';

  const isObject = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const valid = g => isObject(g) && g.v === V && typeof g.id === 'string' && /^[\w-]{6,40}$/.test(g.id) && typeof g.exercise === 'string'
    && typeof g.player === 'string' && !Number.isNaN(Date.parse(g.start)) && isObject(g.settings) && Array.isArray(g.answers) && g.answers.every(isObject);

  async function save(game) {
    const copy = structuredClone(game);
    if (!await run('readwrite', s => s.put(copy))) memory.set(copy.id, copy);
  }
  // all games, the oldest first
  async function all() {
    const r = await run('readonly', s => s.getAll());
    return (r ? r.value : [...memory.values()]).filter(valid).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  }
  async function remove(ids) {
    ids.forEach(id => memory.delete(id));
    await run('readwrite', s => { ids.forEach(id => s.delete(id)); });
  }

  const toText = games => JSON.stringify({ format: FORMAT, v: V, exported: now(), games });

  // returns how many games were new, how many were already here, and how many could not be read
  async function fromText(text) {
    let file;
    try { file = JSON.parse(text); } catch { file = null; }
    if (!isObject(file) || file.format !== FORMAT || !Array.isArray(file.games)) throw new Error('not-a-results-file');
    if (file.v !== V) throw new Error('newer-version');
    const here = new Map((await all()).map(g => [g.id, g]));
    const count = { added: 0, known: 0, broken: 0 };
    for (const g of file.games) {
      if (!valid(g)) { count.broken++; continue; }
      const old = here.get(g.id);
      if (old && old.answers.length >= g.answers.length) { count.known++; continue; }     // the longer one wins: a game can be exported halfway
      await save(g); here.set(g.id, g);
      count.added++;
    }
    return count;
  }

  window.Results = { create, language, save, all, remove, toText, fromText, valid, now, key, person, join, separate, joinedTo };
})();
