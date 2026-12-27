// Checks the texts of every language: nothing missing, nothing left over, nothing written outside lang/.
//
// Usage: node tests/lang_review.js        (no browser, one second)
// Exit code 1 if a check fails.

const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const LANGS = fs.readdirSync(path.join(ROOT, 'lang')).sort();
const WORLDS = ['original', 'neon-arcade', 'gameboy', 'snes'];
const PAGES = ['index.html', 'grown-ups/index.html', 'games/times-tables/index.html', ...['reading', 'syllables'].flatMap(g => WORLDS.map(w => `games/${g}/${w}.html`))];
const ITALIAN_ONLY = f => f.startsWith('games/syllables/');          // its syllables make sense only in Italian

const fails = []; let passed = 0;
const check = (cond, msg) => { cond ? passed++ : fails.push(msg); };
const none = (list, msg) => check(!list.length, `${msg}: ${[...new Set(list)].join(', ')}`);

// what these language files say, as the browser sees it
function load(lang, files) {
  const c = vm.createContext({ document: { createElement: () => ({}), head: { append() {} } }, addEventListener() {}, localStorage: { getItem: () => lang }, navigator: {} });
  vm.runInContext(read('shared/lang.js').replace(/^const Lang/m, 'globalThis.Lang'), c);
  for (const f of files) vm.runInContext(read(f), c);
  return vm.runInContext('Lang', c);
}
const scripts = page => [...read(page).matchAll(/<script src="([^"?]+)/g)].map(m => path.join(path.dirname(page), m[1]));

/* The keys that a source asks for. Lang.t('a.b') is a whole key. T() and O() put the name of the part in front (see the top of the file).
   A key can be put together: `level.${n}` and 'game.end.'+n stand for every key that begins like that. */
const bare = source => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');       // without comments
function asked(source, prefix) {
  const keys = [], starts = []; source = bare(source).replace(/T = \(key, values\).*/, '');
  for (const m of source.matchAll(/\b(Lang\.t|Lang\.has|T|O)\(/g)) {
    const before = m[1].startsWith('Lang') ? '' : prefix; if (before === null) continue;
    let depth = 0, i = m.index + m[0].length, quote = ''; const from = i;                    // the first argument
    for (; i < source.length; i++) { const c = source[i]; if (quote) { if (c === quote) quote = ''; continue; } if (/['"`]/.test(c)) quote = c; else if (/[([{]/.test(c)) depth++; else if (/[)\]}]/.test(c)) { if (!depth) break; depth--; } else if (c === ',' && !depth) break; }
    const arg = source.slice(from, i).replace(/[=!]==\s*'[^']*'/g, '');                       // 'mic' in  m === 'mic' ? …  is not a key
    if (arg.includes('.dataset.')) continue;                                                  // a key that stands in the page itself, checked there
    for (const [, one, two, tail] of arg.matchAll(/(?:'([^']*)'|`([^`]*)`)(\s*\+)?/g)) { const k = before + (one ?? two); if (k === before) continue; if (tail || k.includes('${')) starts.push(k.split('${')[0]); else keys.push(k); }
  }
  return { keys, starts };
}
const PREFIX = { 'games/times-tables/game.js': 'tables.', 'grown-ups/page.js': 'grown.' };

// texts that exist only in Italian: what the letters and syllables add, and their card on the landing page
const shared = Object.keys(load('it', ['lang/it/reading.js', 'lang/it/grown-ups.js']).get('texts'));
const ITALIAN = new Set([...Object.keys(load('it', ['lang/it/syllables.js']).get('texts')).filter(k => !shared.includes(k)), 'landing.syllables', 'landing.syllables.how']);

const used = {}, everything = Object.fromEntries(LANGS.map(l => [l, {}]));
for (const page of PAGES) {
  const html = read(page), src = scripts(page), files = src.filter(f => f.startsWith('lang/')), langs = ITALIAN_ONLY(page) ? ['it'] : LANGS;
  none(src.filter(f => !fs.existsSync(path.join(ROOT, f))), `${page}: files that do not exist`);
  check(src[0] === 'shared/lang.js', `${page}: shared/lang.js must be the first script`);
  // the texts must be there before the page appears: right after the last element, before the other scripts
  check((html.match(/Lang\.apply\(\)/g) || []).length === 1 && html.indexOf('data-t', html.indexOf('Lang.apply()')) < 0, `${page}: Lang.apply() must come once, after all elements`);
  same(langs.map(l => files.filter(f => f.startsWith(`lang/${l}/`)).map(f => path.basename(f)).filter(f => !page.startsWith('grown-ups') || !['words.js', 'syllables.js'].includes(f))), `${page}: the languages do not load the same files`);
  none(files.filter(f => !langs.includes(f.split('/')[1])), `${page}: files of a language that this page does not have`);

  const own = src.filter(f => !f.startsWith('lang/'));
  // a part with data-lang is only for that language: a <section> or an <li> without others inside
  const html_keys = l => [...html.replace(/<(section|li)\b[^>]*data-lang="(\w+)"[\s\S]*?<\/\1>/g, (part, _, only) => only === l ? part : '').matchAll(/data-t(?:-label)?="([^"]+)"/g)].map(m => m[1]);
  const code = own.map(f => asked(read(f), PREFIX[f] ?? null)); code.push(asked([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n'), null));
  const asks = code.flatMap(c => c.keys), starts = code.flatMap(c => c.starts).filter(s => s);
  for (const l of langs) {
    const L = load(l, files.filter(f => f.startsWith(`lang/${l}/`))), texts = L.get('texts'), keys = [...html_keys(l), ...asks.filter(k => l === 'it' || !ITALIAN.has(k))]; Object.assign(everything[l], texts);
    none(keys.filter(k => !L.has(k)), `${page}, ${l}: missing texts`);
    none(starts.filter(s => !Object.keys(texts).some(k => k.startsWith(s))), `${page}, ${l}: no text begins like this`);
    (used[l] ||= []).push(...keys, ...Object.keys(texts).filter(k => starts.some(s => k.startsWith(s))), ...keys.map(k => `${k}.syllables`));
    check(/^[a-z]{2}-[A-Z]{2}$/.test(L.locale || ''), `${page}, ${l}: no locale`);
  }

  // no words in the page itself, except the names of the four worlds and what a search engine reads
  const left = html.replace(/<head>[\s\S]*?<\/head>|<script[\s\S]*?<\/script>|<!--[\s\S]*?-->|<svg[\s\S]*?<\/svg>/g, '').replace(/\b(?:COSMO|ARCADE|GAMEBOY|SNES)\b|v\d+\.\d+\.\d+/g, '');
  none((left.replace(/<[^>]*>/g, ' ').match(/\p{L}{2,}[^\n]*/gu) || []).map(s => s.trim()), `${page}: texts that belong in lang/`);
  none([...left.matchAll(/ (?:aria-label|title|placeholder|alt)="([^"]*\p{L}[^"]*)"/gu)].map(m => m[1]), `${page}: labels that belong in lang/`);
}
function same(lists, msg) { check(lists.every(l => JSON.stringify(l) === JSON.stringify(lists[0])), `${msg}: ${JSON.stringify(lists)}`); }

// texts that nobody asks for
const microphone = Object.keys(load('it', ['lang/it/microphone.js']).get('texts'));                 // explain() in shared/mic.js puts these together
for (const l of LANGS) none(Object.keys(everything[l]).filter(k => !used[l].includes(k) && !microphone.includes(k)), `${l}: texts that nobody uses`);

// the scripts: no sentence outside lang/. A sentence is two words in a row between quotes
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]);
const EXCEPT = ['games/syllables/mic-test.js', 'games/syllables/mic-watch.js', 'games/reading/music.js'];       // a test page for Italian syllables, not linked from the site, and names of songs that no page shows
const NOT_A_TEXT = /^(use strict|on spaced|no speech|start-failed)|[{}<>;=]|gradient|cubic-bezier|\d(px|vw|ms|s)\b|var\(--|^[a-z-]+( [a-z]+(-[a-z]+)+)+$|^(show|danger|fb-|btn|l-box|mic-|set-|cat-|diff-|hud-)/;
for (const f of ['shared', 'games', 'grown-ups'].flatMap(walk).filter(f => f.endsWith('.js') && !EXCEPT.includes(f))) {
  none([...bare(read(f)).matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)].map(m => m[1] ?? m[2]).filter(s => /\p{L}{2,}[,!?.…]* \p{L}{2,}|[àèéìòù]/u.test(s) && !NOT_A_TEXT.test(s)), `${f}: texts that belong in lang/`);
}

// the same texts in every language, with the same values and the same tags inside. Only the letters and syllables are Italian
if (LANGS.length > 1) {
  const base = load('it', walk('lang/it').filter(f => !f.endsWith('syllables.js'))).get('texts');
  const holes = s => [...new Set([...s.matchAll(/\{(\w+)|<(\w+)/g)].map(m => m[1] || `<${m[2]}>`))].sort().join();
  for (const l of LANGS.filter(l => l !== 'it')) {
    const t = load(l, walk(`lang/${l}`)).get('texts');
    none(Object.keys(base).filter(k => !(k in t) && !ITALIAN.has(k)), `${l}: texts that exist only in Italian`); none(Object.keys(t).filter(k => !(k in base)), `${l}: texts that do not exist in Italian`);
    none(Object.keys(t).filter(k => k in base && holes(t[k]) !== holes(base[k])), `${l}: other values or tags than in Italian`);
  }
}
// the English words: the levels as they are described in lang/en/words.js, and the words that sound the same
{
  const L = load('en', ['lang/en/words.js', 'lang/en/rules.js']), words = Object.values(L.get('words')).flatMap(c => Object.entries(c)).flatMap(([level, list]) => list.trim().split(/\s+/).map(w => ({ w, plain: w.replaceAll('-', ''), level: +level })));
  const { syllables, sameSound } = L.get('rules'), names = l => l.map(x => x.w), plain = new Set(words.map(x => x.plain));
  none(names(words.filter(x => !/^[A-Z]{2,10}$/.test(x.plain) || !/^[A-Z]+(-[A-Z]+)*$/.test(x.w))), 'en: words with other signs, or too long');
  none(words.map(x => x.plain).filter((w, i, all) => all.indexOf(w) !== i), 'en: words that are there twice');
  none(names(words.filter(({ w, plain, level }) => (level === 1) !== (plain.length === 3) || level === 2 && w.includes('-'))), 'en: words on the wrong level');
  none(names(words.filter(x => syllables(x.plain).join('-') !== x.w)), 'en: words with other syllables');
  none(words.filter(x => sameSound(x.plain).some(s => !/^[A-Z]+$/.test(s) || s === x.plain)).map(x => x.w), 'en: wrong entries in the words that sound the same');
  none([...read('lang/en/rules.js').match(/TWINS = `([^`]*)`/)[1].matchAll(/(?:^|[|\n]) *([A-Z]+)/g)].map(m => m[1]).filter(w => !plain.has(w)), 'en: words that sound the same as a word that is not in the list');
}
console.log(`Languages (${LANGS.join(', ')}): ${passed} checks passed, ${fails.length} failed.`);
fails.forEach(f => console.log(' -', f.slice(0, 900)));
process.exit(fails.length ? 1 : 0);
