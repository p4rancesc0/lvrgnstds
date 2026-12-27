#!/usr/bin/env python3
"""Makes the four pages of the syllables game from the four pages of the reading game.

Both games must behave in exactly the same way, so they run the same code. Only the list, the mini keyboard and
some texts are different: they are in games/syllables/. Run this after every change to a page of the reading game.

  python3 tools/syllable_pages.py         write the pages
  python3 tools/syllable_pages.py check   exit code 1 if a page is not up to date
"""
import re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FROM, TO = ROOT / 'games/reading', ROOT / 'games/syllables'
WORLDS = ('original', 'neon-arcade', 'gameboy', 'snes')
TEXTS = [   # (in the reading game, in the syllables game), each exactly once in every page
    ('<br>LEGGE!</div>', '<br>SILLABE!</div>'),
    ("document.title = `${Player.name()} legge!`;", "document.title = `${Player.name()}: sillabe!`;"),
    ('<title>Leggi!</title>', '<title>Sillabe!</title>'),
    ("font-size='90'>📖</text>", "font-size='90'>🔤</text>"),
    ('name="apple-mobile-web-app-title" content="Leggi!"', 'name="apple-mobile-web-app-title" content="Sillabe!"'),
    ('NUMERO DI PAROLE', 'NUMERO DI SILLABE'),
    ('PAROLA <span id="word-num">', 'SILLABA <span id="word-num">'),
    ('GUARDA LA PAROLA!', 'GUARDA BENE!'),
    ("tocca e di' la parola", "tocca e di' cosa hai visto"),
    ('>disegnata</span>', '>con poche lettere</span>'),
    ('>bisillabe piane</span>', '>vocali e simili</span>'),
    ('>+ doppie e ponti</span>', '>+ CHI, SCI, GLI</span>'),
    ('>+ trisillabe</span>', '>+ BRA, STRA</span>'),
    ('<script src="words.js', '<script src="hear.js?v=0"></script>\n<script src="list.js'),
]
NATIVE = re.compile(r'\n *<div class="[^"]*im-pill active" data-im="native">.*</div>')
MODULE = re.compile(r'((?:src|href)=")(?!hear\.js|list\.js)([\w-]+\.(?:js|css)\?)')


def once(html, old, new, page):
    if html.count(old) != 1:
        sys.exit(f'{page}: expected once, found {html.count(old)} times: {old}')
    return html.replace(old, new)


def make(world, version):
    html = (FROM / f'{world}.html').read_text(encoding='utf-8')
    for old, new in TEXTS:
        html = once(html, old, new, world)
    html, n = NATIVE.subn('', html)                       # no keyboard of the device: it has too many letters
    if n != 1:
        sys.exit(f'{world}: the button for the keyboard of the device was found {n} times')
    html = MODULE.sub(r'\g<1>../reading/\g<2>', html)
    html = once(html, '</head>', '<link rel="stylesheet" href="syllables.css?v=0">\n</head>', world)
    html = once(html, '<head>', '<head>\n<!-- Made by tools/syllable_pages.py from the reading game. Do not edit it here. -->', world)
    html = re.sub(r'\?v=[\d.]+"', f'?v={version}"', html)
    return re.sub(r'(app-version">v)[\d.]+', rf'\g<1>{version}', html)


def main():
    version = re.search(r'app-version"[^>]*>v([\d.]+)<', (TO / 'mic-test.html').read_text(encoding='utf-8'))[1]
    old = []
    for world in WORLDS:
        page, html = TO / f'{world}.html', make(world, version)
        if page.exists() and page.read_text(encoding='utf-8') == html:
            continue
        old.append(world)
        if sys.argv[1:] != ['check']:
            page.write_text(html, encoding='utf-8')
    print(('not up to date: ' if sys.argv[1:] == ['check'] else 'written: ') + ', '.join(old) if old else 'all pages are up to date')
    sys.exit(1 if old and sys.argv[1:] == ['check'] else 0)


if __name__ == '__main__':
    main()
