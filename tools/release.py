#!/usr/bin/env python3
"""Versions and releases.

Each part of the site has its own x.y.z version, shown on its pages:
  x = the game changes in a big way    y = something new    z = a fix

  python3 tools/release.py                     check versions, changelog and tags
  python3 tools/release.py bump reading 1.3.0  write a new version in the pages of one part
  python3 tools/release.py publish             tag, create the GitHub releases, then push main

`publish` pushes main last, because a push to main updates the live site.
It needs an open pull request with the same last commit. GitHub marks it as merged when main arrives.
It can be run again if it stops halfway.
"""
import json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
READING = [f'games/reading/{t}.html' for t in ('original', 'neon-arcade', 'gameboy', 'snes')]


def lang(*names):
    """These files of every language, as git understands them."""
    return [f'lang/*/{n}.js' for n in names]


EVERY = ['shared/lang.js', 'shared/player.js', *lang('shared')]
FONTS = ['shared/fonts.css', 'shared/font']
ICONS = ['games/reading/icons.js', 'games/reading/icons']
PARTS = {   # name: (title, pages that show the version, everything the part is made of)
    'landing': ('Landing page', ['index.html'], ['index.html', *EVERY, *FONTS, *ICONS, *lang('landing'), 'lang/*/about']),
    'reading': ('Reading game', READING, ['games/reading', *EVERY, *FONTS, 'shared/mic.js', 'shared/mic-start.js', 'shared/results.js', 'shared/sounds.js', *lang('microphone', 'reading', 'words', 'rules')]),
    'grown-ups': ('Page for grown-ups', ['grown-ups/index.html'],
                  ['grown-ups', 'games/syllables/hear.js', 'shared/lang.js', 'shared/results.js', 'shared/sounds.js', *lang('shared', 'grown-ups', 'syllables', 'words', 'rules', 'example')]),
    'syllables': ('Letters and syllables', ['games/syllables/mic-test.html', *(p.replace('reading', 'syllables') for p in READING)],
                  ['games/syllables', 'games/reading', *EVERY, *FONTS, 'shared/mic.js', 'shared/mic-start.js', 'shared/results.js', 'shared/sounds.js', *lang('microphone', 'reading', 'syllables', 'rules', 'mic-test')]),
    'times-tables': ('Il Giro delle Tabelline', ['games/times-tables/index.html'],
                     ['games/times-tables', *EVERY, *ICONS, *lang('times-tables')]),
}
LABEL = re.compile(r'(app-version"[^>]*>v)(\d+\.\d+\.\d+)(<)')
LOCAL = re.compile(r'((?:src|href)="(?!https?:|data:)[^"?]+\.(?:js|css))(?:\?v=([^"]*))?(")')


def run(*cmd, ok=False):
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    if r.returncode and not ok:
        sys.exit(f"FAILED: {' '.join(cmd[:4])}\n{r.stderr.strip()}")
    return r


def key(version):
    return tuple(map(int, version.split('.')))


def notes(part, version):
    text = (ROOT / 'CHANGELOG.md').read_text(encoding='utf-8')
    m = re.search(rf'^## {part} {re.escape(version)} .*\n([\s\S]*?)(?=^## |\Z)', text, re.M)
    return m[1].strip() if m else ''


def check(released=False):
    """Return ({part: version}, [errors])."""
    versions, errors = {}, []
    for part, (_, pages, files) in PARTS.items():
        found = set()
        for page in pages:
            html = (ROOT / page).read_text(encoding='utf-8')
            labels = [m[1] for m in LABEL.findall(html)]
            if len(labels) != 1:
                errors.append(f'{page}: expected one version label, found {len(labels)}')
            found.update(labels)
            found.update(v or 'none' for _, v, _ in LOCAL.findall(html))
        if len(found) != 1 or 'none' in found:
            errors.append(f'{part}: mixed versions {sorted(found)}, run "bump"')
            continue
        version = versions[part] = found.pop()
        tags = run('git', 'tag', '--list', f'{part}-v*').stdout.split()
        last = max((t.rsplit('-v', 1)[1] for t in tags), key=key, default='0.0.0')
        state = 'released'
        if key(version) < key(last):
            errors.append(f'{part}: {version} is older than the released {last}')
        elif version == last:
            if run('git', 'diff', '--quiet', f'{part}-v{last}', '--', *files, ok=True).returncode:
                errors.append(f'{part}: changed since {last}, it needs a new version')
        else:
            state = f'new, last release {last}'
            if released:
                errors.append(f'{part}: {version} is not released yet, run "publish"')
        if not notes(part, version):
            errors.append(f'{part}: no "## {part} {version} (date)" entry in CHANGELOG.md')
        print(f'{part:13} {version:8} {state}')
    return versions, errors


def bump(part, version):
    if part not in PARTS or not re.fullmatch(r'\d+\.\d+\.\d+', version):
        sys.exit(f"usage: bump <{'|'.join(PARTS)}> <x.y.z>")
    for page in PARTS[part][1]:
        p = ROOT / page
        html = LABEL.sub(rf'\g<1>{version}\g<3>', p.read_text(encoding='utf-8'))
        p.write_text(LOCAL.sub(rf'\g<1>?v={version}\g<3>', html), encoding='utf-8')
    print(f'{part} is now {version}. Describe it in CHANGELOG.md.')


def open_pull_request():
    """Number of the open pull request that ends with the current commit, or None."""
    head = run('git', 'rev-parse', 'HEAD').stdout.strip()
    found = run('gh', 'pr', 'list', '--base', 'main', '--state', 'open', '--limit', '100', '--json', 'number,headRefOid').stdout
    return next((p['number'] for p in json.loads(found) if p['headRefOid'] == head), None)


def publish():
    versions, errors = check()
    if run('git', 'branch', '--show-current').stdout.strip() != 'main':
        errors.append('not on main')
    if run('git', 'status', '--porcelain').stdout:
        errors.append('uncommitted changes')
    run('git', 'fetch', '--tags', 'origin')
    if run('git', 'merge-base', '--is-ancestor', 'origin/main', 'HEAD', ok=True).returncode:
        errors.append('origin/main has commits that are missing here')
    if run('git', 'diff', '--quiet', 'origin/main', 'HEAD', ok=True).returncode and not open_pull_request():
        errors.append('no open pull request ends with this commit: push the branch and open one')
    if errors:
        sys.exit('NOT PUBLISHED\n- ' + '\n- '.join(errors))
    for part, version in versions.items():
        tag, title = f'{part}-v{version}', f'{PARTS[part][0]} {version}'
        if run('git', 'rev-parse', '-q', '--verify', f'refs/tags/{tag}', ok=True).returncode:
            run('git', 'tag', '-a', tag, '-m', f'{title}\n\n{notes(part, version)}')
        run('git', 'push', 'origin', f'refs/tags/{tag}')
        if run('gh', 'release', 'view', tag, ok=True).returncode:
            run('gh', 'release', 'create', tag, '--verify-tag', '--title', title, '--notes', notes(part, version))
            print('released', tag)
    run('git', 'push', 'origin', 'main')
    print('pushed main: the live site updates in about a minute')


if __name__ == '__main__':
    args = sys.argv[1:]
    if args[:1] == ['bump'] and len(args) == 3:
        bump(*args[1:])
    elif args == ['publish']:
        publish()
    elif args in ([], ['check'], ['check', '--released']):
        problems = check('--released' in args)[1]
        if problems:
            sys.exit('- ' + '\n- '.join(problems))
    else:
        sys.exit(__doc__)
