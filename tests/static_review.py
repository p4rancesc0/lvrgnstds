#!/usr/bin/env python3
"""Static review of the four reading-game themes.

Usage:  python3 tests/static_review.py [themes_folder]   (default: games/reading; the words come from lang/it/words.js next to it)

Prints: integrity (JS syntax, balanced CSS, duplicate ids), a matrix of key
features, the feedback overlay background, the word bank table, likely
difficulty-rule violations, how many words each category has per level, and
font sizes computed at 390/820/1180 px.

Exit code 1 on a blocking error (invalid JS, unbalanced CSS, duplicate ids,
broken word bank). Everything else is a warning.
"""
import re, subprocess, sys, os, tempfile, unicodedata
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
D = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'games', 'reading')
SKINS = ['original', 'neon-arcade', 'gameboy', 'snes']
TMP = tempfile.mkdtemp(prefix='reading_static_')
blocking = []

def strip(s):
    return unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode()

def read(s):
    return open(os.path.join(D, s + '.html'), encoding='utf-8').read()


# ── 1. integrity and key features ─────────────────────────────────────
print("=== 1. INTEGRITY AND KEY FEATURES ===")
rows = {}
for s in SKINS:
    h = read(s)
    js = '\n'.join(re.findall(r'<script>([\s\S]*?)</script>', h))
    jsf = os.path.join(TMP, s + '.js')
    open(jsf, 'w', encoding='utf-8').write(js)
    r = subprocess.run(['node', '--check', jsf], capture_output=True, text=True)
    css = h.split('<style>')[1].split('</style>')[0]
    ids = re.findall(r'id="([^"]+)"', h)
    dup = [k for k, v in Counter(ids).items() if v > 1]
    ac = re.search(r'id="real-input"[\s\S]*?autocomplete="([^"]+)"', h)
    rows[s] = {
        'js_syntax_ok': r.returncode == 0,
        'css_balanced': css.count('{') == css.count('}'),
        'dup_ids': ','.join(dup) or '-',
        'input_autocomplete': ac.group(1) if ac else '?',
        'form_wrapper': '<form autocomplete="off"' in h,
        'tap_box_focus_iOS_only': bool(re.search(r"if\(isIOS\)\{[\s\S]{0,400}?boxes-area'\)\.onclick", h)),
        'one_sound_engine': 'sound.js' in h and 'music.js' in h and 'Sound.wake().then' in h and 'new AudioContext' not in h and 'webkitAudioContext' not in h,
        'accent_tolerant': 'stripAccents(G.typed' in h,
        'word_stage_collapse': '.word-stage.collapsed' in h and "classList.add('collapsed')" in h,
        'bg_clip_text_titles': h.count('background-clip:text'),
        'speech_or_drawn_kbd': 'answer-modes.js' in h and 'shared/mic.js' in h,
        'shared_player_name': 'shared/player.js' in h and 'Player.upper()' in h,
        'effects_on_one_canvas': 'effects.js' in h and 'fx.party(' in h and '.appendChild(c)' not in h,
    }
    if r.returncode != 0:
        blocking.append(f"{s}: invalid JS: {r.stderr.strip()[:200]}")
    if not rows[s]['css_balanced']:
        blocking.append(f"{s}: unbalanced CSS braces")
    if dup:
        blocking.append(f"{s}: duplicate ids {dup}")
keys = list(rows[SKINS[0]].keys())
print(f"{'check':26}" + ''.join(f"{s:>14}" for s in SKINS))
for k in keys:
    print(f"{k:26}" + ''.join(f"{str(rows[s][k]):>14}" for s in SKINS))

# ── 2. feedback overlay ─────────────────────────────────────────────
print("\n=== 2. FEEDBACK OVERLAY (#fb-layer), must be opaque ===")
for s in SKINS:
    h = read(s)
    for kind in ('ok', 'err'):
        m = re.search(r'#fb-layer\.fb-' + kind + r'\s*\{([^}]*)\}', h)
        bg = re.search(r'background:([^;]+)', m.group(1)).group(1) if m else '?'
        low_alpha = bool(re.search(r'rgba\([^)]*,\s*0?\.\d+\s*\)', bg))
        print(f"{s:12} {kind:3} {bg:50} {'⚠ TRANSPARENT' if low_alpha else 'ok'}")

# ── 3. word bank ──────────────────────────────────────────────────────
print("\n=== 3. WORD BANK ===")
WORDS = os.path.join(D, '../../lang/it/words.js')
src = open(WORDS, encoding='utf-8').read()
bank = [(w, cat, lvl) for cat, body in re.findall(r"^  (\w+): \{\n(.*?)^  \},", src, re.S | re.M)
        for lvl, ws in re.findall(r"(\d): `([^`]*)`", body) for w in ws.split()]
dups = [w for w, c in Counter(w for w, _, _ in bank).items() if c > 1]
odd = [w for w, _, _ in bank if not re.fullmatch(r'[A-ZÀÈÉÌÒÙ]{2,10}', w)]
if not bank or dups or odd:
    blocking.append(f"words.js: {len(bank)} words, duplicates {dups}, not 2-10 capital letters {odd}")
print("Words:", len(bank), "| duplicates:", dups or 'none')
cats = sorted(set(c for _, c, _ in bank))
tab = defaultdict(lambda: defaultdict(int))
for w, c, d in bank:
    tab[c][int(d)] += 1
print(f"{'category':12} {'d1':>4} {'d2':>4} {'d3':>4} {'tot':>5}")
for c in cats:
    print(f"{c:12} {tab[c][1]:>4} {tab[c][2]:>4} {tab[c][3]:>4} {sum(tab[c].values()):>5}")
print(f"{'TOTAL':12} {sum(tab[c][1] for c in cats):>4} {sum(tab[c][2] for c in cats):>4} {sum(tab[c][3] for c in cats):>4} {len(bank):>5}")

V = set('AEIOU')
def syllables(w):  # spelling-based estimate, NOT a replacement for a speech therapist's judgement
    s = re.sub(r'(SC|C|G)I(?=[AEOU])', r'\1', strip(w))
    s = re.sub(r'(Q|G)U(?=[AEIO])', r'\1', s)
    return sum(max(1, sum(1 for ch in g if ch in 'AEO')) for g in re.findall(r'[AEIOU]+', s))
def has_double(w):
    w = strip(w); return any(w[i] == w[i+1] and w[i] not in V for i in range(len(w) - 1))
def has_cluster(w):
    w = strip(w); return any(w[i] not in V and w[i+1] not in V for i in range(len(w) - 1))
issues = defaultdict(list)
for w, c, d in bank:
    d = int(d)
    if w[-1] in 'ÀÈÉÌÒÙ': issues['stress on last syllable (rule asks for plain words)'].append(f"{w}(d{d})")
    if d == 1 and (has_double(w) or has_cluster(w)): issues['d1 with double/cluster consonant'].append(w)
    if d == 1 and re.search(r'[AEIOU]{2}', strip(w)): issues['d1 with diphthong/hiatus (not CV-CV)'].append(w)
    if d in (1, 2) and syllables(w) >= 3: issues['d1/d2 but ≥3 syllables (estimate)'].append(f"{w}(d{d})")
    if d == 3 and syllables(w) <= 2: issues['d3 but 2 syllables (estimate)'].append(w)
    if len(w) >= 9: issues['≥9 letters (small boxes on a phone)'].append(w)
for k, v in issues.items():
    print(f"- {k} [{len(v)}]: {', '.join(v)}")

# ── 4. short word lists ────────────────────────────────────────────────
print("\n=== 4. Settings with fewer words than asked (the game is shorter) ===")
for c in cats:
    have = [sum(1 for b in bank if b[1] == c and int(b[2]) <= d) for d in (1, 2, 3)]
    print(f"  {c:11} easy {have[0]:>3}  medium {have[1]:>3}  hard {have[2]:>3}")

# ── 5. font sizes ─────────────────────────────────────────────────
print("\n=== 5. FONTS (px at 390 phone / 820 iPad / 1180 iPad landscape) ===")
def clamp_eval(expr, vw):
    m = re.match(r'clamp\(([\d.]+)px,\s*([\d.]+)vw,\s*([\d.]+)px\)', expr)
    if m:
        lo, v, hi = map(float, m.groups()); return max(lo, min(hi, v * vw / 100))
    m = re.match(r'([\d.]+)px', expr)
    return float(m.group(1)) if m else None
SELS = ['.set-lbl', '.diff-pill', '.cat-pill', '.slider-ends', '.enter-hint', '.fin-recap',
        '.fb-era-lbl', '.hud-prog', '.hud-cat', '.phase-lbl', '.coin-prompt']
common = open(os.path.join(D, 'common.css'), encoding='utf-8').read()
for s in SKINS:
    h = read(s); out = []
    for sel in SELS:
        rule = re.escape(sel) + r'(?:\s*,[^{}]*)?\s*\{[^}]*?font-size:([^;]+);'
        m = re.search(rule, common) or re.search(rule, h)      # common.css wins over the theme
        if m:
            vals = [clamp_eval(m.group(1).strip(), w) for w in (390, 820, 1180)]
            if None not in vals:
                flag = '⚠' if vals[1] < 12 else ''
                out.append(f"{sel}={'/'.join(f'{v:.0f}' for v in vals)}{flag}")
    print(s, ' | '.join(out))
print("⚠ = below 12px on iPad")

print("\n=== RESULT ===")
if blocking:
    print("BLOCKING ERRORS:"); [print(" -", b) for b in blocking]; sys.exit(1)
print("No blocking errors (the warnings above still need a look).")
