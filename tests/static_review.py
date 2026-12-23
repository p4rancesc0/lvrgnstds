#!/usr/bin/env python3
"""Static review of the four reading-game themes.

Usage:  python3 tests/static_review.py [themes_folder]   (default: games/reading)

Prints: integrity (JS syntax, balanced CSS, duplicate ids), a matrix of key
features, the feedback overlay background, the word bank table, likely
difficulty-rule violations, settings where buildList() ignores the chosen
difficulty or category, and font sizes computed at 390/820/1180 px.

Exit code 1 on a blocking error (invalid JS, unbalanced CSS, duplicate ids,
word bank different between themes). Everything else is a warning.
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

BANK_RE = r"\{ w:'([^']+)', cat:'([a-z]+)', diff:(\d) \}"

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
    m_conf = re.search(r"function spawnConfetti[\s\S]*?(\w+(?:\('[\w-]+'\))?)\.appendChild\(c\)", h)
    rows[s] = {
        'js_syntax_ok': r.returncode == 0,
        'css_balanced': css.count('{') == css.count('}'),
        'dup_ids': ','.join(dup) or '-',
        'input_autocomplete': ac.group(1) if ac else '?',
        'form_wrapper': '<form autocomplete="off"' in h,
        'tap_box_focus_iOS_only': bool(re.search(r"if\(isIOS\)\{[\s\S]{0,400}?boxes-area'\)\.onclick", h)),
        'music_warmup+await': '_mac.resume().catch' in h and 'getMusicAC().resume().then' in h,
        'accent_tolerant': 'stripAccents(G.typed' in h,
        'word_stage_collapse': '.word-stage.collapsed' in h and "classList.add('collapsed')" in h,
        'wc_pill_styled': '.wc-pill {' in h and '.wc-pill.active' in h,
        'bg_clip_text_titles': h.count('background-clip:text'),
        'speech_or_drawn_kbd': bool(re.search(r'SpeechRecognition|webkitSpeech|vkbd|drawn-key', h)),
        'shared_player_name': 'shared/player.js' in h and 'Player.upper()' in h,
        'confetti_parent': m_conf.group(1) if m_conf else '?',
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
        m = re.search(r'#fb-layer\.show\.fb-' + kind + r'\s*\{([^}]*)\}', h)
        bg = re.search(r'background:([^;]+)', m.group(1)).group(1) if m else '?'
        low_alpha = bool(re.search(r'rgba\([^)]*,\s*0?\.\d+\s*\)', bg))
        print(f"{s:12} {kind:3} {bg:50} {'⚠ TRANSPARENT' if low_alpha else 'ok'}")

# ── 3. word bank ──────────────────────────────────────────────────────
print("\n=== 3. WORD BANK ===")
bank = re.findall(BANK_RE, read('original'))
same = all(re.findall(BANK_RE, read(s)) == bank for s in SKINS)
if not same:
    blocking.append("BANK differs between themes: it must be identical in all 4 files")
print("Words:", len(bank), "| identical in all 4 files:", same)
print("Duplicates:", [w for w, c in Counter(w for w, _, _ in bank).items() if c > 1] or 'none')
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
    if len(w) >= 9: issues['≥9 letters (boxes wrap to two rows)'].append(w)
for k, v in issues.items():
    print(f"- {k} [{len(v)}]: {', '.join(v)}")

# ── 4. buildList: silent fallback ──────────────────────────────────
print("\n=== 4. buildList(): settings that ignore difficulty/category ===")
def build(diff, cat, wc):
    pool = [b for b in bank if (int(b[2]) == 1 if diff == 1 else int(b[2]) <= 2 if diff == 2 else True)
            and (cat == 'all' or b[1] == cat)]
    if len(pool) >= wc: return 'ok'
    pool = [b for b in bank if cat == 'all' or b[1] == cat]
    if len(pool) >= wc: return 'IGNORES difficulty'
    return 'IGNORES difficulty AND category'
bad = [(c, d, n, build(d, c, n)) for c in ['all'] + cats for d in (1, 2, 3) for n in (10, 15, 20) if build(d, c, n) != 'ok']
print(f"Combinations: {(len(cats) + 1) * 9}, with fallback: {len(bad)}")
for c, d, n, st in bad:
    print(f"  {c:11} diff{d} {n:>2} words: {st}")
print("Note: this simulation mirrors the CURRENT buildList() logic. If you change it, update build() above.")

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
for s in SKINS:
    h = read(s); out = []
    for sel in SELS:
        m = re.search(re.escape(sel) + r'\s*\{[^}]*?font-size:([^;]+);', h)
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
