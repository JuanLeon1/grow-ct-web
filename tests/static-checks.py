#!/usr/bin/env python3
"""Static checks for the Grow CT site. No dependencies.

Run from the repo root:
    python3 tests/static-checks.py            # fails on real problems
    python3 tests/static-checks.py --strict    # also fails on pending placeholders

HARD FAILURES are things that are broken now: a nav link pointing at a section
that does not exist, a referenced file that is not in the repo, an image with no
alt text, a form control with no label, a form still pointing at a placeholder
endpoint.

WARNINGS are unfinished content — the "Before going live" list in README.md.
They do not fail the build, because a permanently red check is one nobody reads.
"""
import json
import os
import re
import subprocess
import sys
from html.parser import HTMLParser

STRICT = '--strict' in sys.argv
fails, warns = [], []

def fail(msg): fails.append(msg)
def warn(msg): warns.append(msg)

def strip_comments(html):
    """HTML comments hold example markup (e.g. the <img> to swap in for the
    product photo). Checking inside them produces false positives."""
    return re.sub(r'<!--.*?-->', '', html, flags=re.S)

PAGES = ['index.html', 'crops/index.html', 'crops/other/index.html', 'smart-garden/index.html']
raw = ''
css = open('styles.css', encoding='utf-8').read()

for page in PAGES:
    page_raw = open(page, encoding='utf-8').read()
    raw += page_raw
    html = strip_comments(page_raw)

    # ---- ids are unique, and every in-page link resolves ----------------------
    ids = re.findall(r'\bid="([^"]+)"', html)
    for dupe in {i for i in ids if ids.count(i) > 1}:
        fail(f'{page}: duplicate id="{dupe}"')

    for href in sorted(set(re.findall(r'href="#([^"]+)"', html))):
        if href not in ids:
            fail(f'{page}: link to #{href} but no element has that id')

    # ---- every locally referenced file is in the repo -------------------------
    for path in sorted(set(re.findall(r'(?:src|href)="(?!https?:|//|#|mailto:|data:)([^"]+)"', html))):
        if not os.path.exists(os.path.join(os.path.dirname(page), path.split('#')[0])):
            fail(f'{page}: referenced file is missing from the repo: {path}')

    # ---- images are described -------------------------------------------------
    for tag in re.findall(r'<img\b[^>]*>', html):
        if not re.search(r'\balt="[^"]+"', tag):
            fail(f'{page}: <img> with no alt text: {tag[:70]}')

    # ---- form controls are labelled ------------------------------------------
    for tag in re.findall(r'<(?:input|select|textarea)\b[^>]*>', html):
        if 'type="hidden"' in tag or 'name="_gotcha"' in tag:
            continue
        match = re.search(r'\bid="([^"]+)"', tag)
        has_label = (match and f'for="{match.group(1)}"' in html) or 'aria-label=' in tag
        if not has_label:
            fail(f'{page}: form control with no label: {tag[:70]}')

    # ---- links that open a new tab cannot reach back -------------------------
    for tag in re.findall(r'<a\b[^>]*>', html):
        if 'target="_blank"' in tag and 'noopener' not in tag:
            fail(f'{page}: target="_blank" without rel="noopener": {tag[:70]}')

    # ---- forms point at real endpoints ---------------------------------------
    for action in re.findall(r'<form\b[^>]*action="([^"]*)"', html):
        if 'YOUR_FORM_ID' in action:
            fail(f'{page}: form still points at a placeholder endpoint: {action}')
    form_count = len(re.findall(r'<form\b', html))
    actioned = len(re.findall(r'<form\b[^>]*action=', html))
    if form_count != actioned:
        fail(f'{page}: {form_count - actioned} form(s) have no action, so they cannot work without JS')

    # ---- heading levels do not skip -----------------------------------------
    levels = [int(m) for m in re.findall(r'<h([1-6])\b', html)]
    previous = levels[0] if levels else 1
    for level in levels[1:]:
        if level > previous + 1:
            fail(f'{page}: heading level jumps from h{previous} to h{level}')
        previous = level

    # ---- links to a crop on another page land on a guide there -----------
    for path, anchor in re.findall(r'href="([^"#:]+/)#(crop-(?!guides")[^"]+)"', html):
        target = os.path.join(os.path.dirname(page), path, 'index.html')
        if not os.path.exists(target) or f'<article class="crop-panel" id="{anchor}"' not in open(target, encoding='utf-8').read():
            fail(f'{page}: link to {path}#{anchor} but that page has no such guide')

# ---- JavaScript parses ---------------------------------------------------
for script in ('main.js', 'lang.js', 'crops.js', 'smart-garden.js', 'growpod.mjs'):
    result = subprocess.run(['node', '--check', script], capture_output=True, text=True)
    if result.returncode != 0:
        fail(f'{script} does not parse: {result.stderr.strip().splitlines()[0]}')

# ---- every crop in the 3D Grow Pod has a close-up and a guide ---------------
pod = open('growpod.mjs', encoding='utf-8').read()
listed = re.search(r'<ul class="growpod-crops">(.*?)</ul>', open('index.html', encoding='utf-8').read(), flags=re.S).group(1)
guides = open('crops/index.html', encoding='utf-8').read()
pod_crops = re.findall(r'data-crop="([a-z]+)"', listed)
if not pod_crops:
    fail('index.html: no crops listed for the 3D Grow Pod')
for crop in pod_crops:
    article = re.search(rf'<article class="crop-panel" id="crop-{crop}".*?</article>', guides, flags=re.S)
    if not article or 'class="crop-facts"' not in article.group(0) or 'class="crop-block"' not in article.group(0):
        fail(f'crops/index.html: no instructions for {crop}, which the 3D Grow Pod shows')
    if not re.search(rf"^  {crop}: \{{ name: ", pod, flags=re.M):
        fail(f'growpod.mjs: no close-up in CROPS for {crop}')

# ---- every sentence is in i18n/, in Spanish and Portuguese -----------------
class PageText(HTMLParser):
    """Collects the same pieces of text lang.js looks up: one per text node."""
    VOID = {'meta', 'link', 'img', 'br', 'input', 'source', 'hr'}

    def __init__(self):
        super().__init__()
        self.found, self.skipping, self.text = set(), [], ''

    def flush(self):
        self.found.add(' '.join(self.text.split()))
        self.text = ''

    def handle_starttag(self, tag, attrs):
        self.flush()
        attrs = dict(attrs)
        skip = bool(self.skipping and self.skipping[-1]) or tag in ('script', 'style') \
            or attrs.get('translate') == 'no' or 'data-i18n' in attrs
        if not skip:
            self.found.update(' '.join((attrs.get(a) or '').split()) for a in ('alt', 'aria-label', 'placeholder'))
        if tag not in self.VOID:
            self.skipping.append(skip)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in self.VOID:
            self.skipping.pop()

    def handle_endtag(self, tag):
        self.flush()
        self.skipping.pop()

    def handle_comment(self, data): self.flush()

    def handle_data(self, data):
        if not self.skipping[-1:] == [True]:
            self.text += data

# Names, addresses and samples that read the same in every language.
SAME = {'Grow CT', '© 2026 Grow CT.', 'Westport, CT', 'Wakeman Town Farm', '+ Filling in the Blanks', 'Instagram',
        'Staples High School • Westport, CT', 'Derin Leon', 'Derin Leon ·', 'Levi Fieldman', 'James Papp',
        'Mateo Riera', 'Jane Smith', 'Smart Garden Sign-Up — Grow CT',
        'Month Year'}  # replaced by main.js; the smart garden title is in smart-garden.js
for page in PAGES + ['research/index.html']:
    page_raw = open(page, encoding='utf-8').read()
    have = {}
    for name in re.findall(r'src="[./]*(i18n/[^"]+)"', page_raw):
        found = re.search(r'\|\| \{\}, (\{.*\})\);', open(name, encoding='utf-8').read(), flags=re.S)
        try:
            have.update(json.loads(found.group(1)))
        except (AttributeError, ValueError) as err:
            fail(f'{name}: not valid JSON inside, probably a missing or extra comma or quote: {err}')
    for english, pair in have.items():
        if not (isinstance(pair, list) and len(pair) == 2 and all(pair)):
            fail(f'{page}: needs exactly one Spanish and one Portuguese translation: "{english[:60]}"')
    reader = PageText()
    reader.feed(page_raw)
    for text in sorted(reader.found - set(have) - SAME):
        if re.search(r'[A-Za-z]{3}', text) and '@' not in text:
            fail(f'{page}: not translated in i18n/: "{text[:60]}"')

# ---- the smart garden form is fully translated ----------------------------
garden = open('smart-garden.js', encoding='utf-8').read()
used = set(re.findall(r'data-i18n="([^"]+)"', open('smart-garden/index.html', encoding='utf-8').read()))
for lang in ('es', 'pt'):
    block = re.search(rf'^  {lang}: \{{\n(.*?)^  \}},', garden, flags=re.S | re.M)
    have = set(re.findall(r'^    (\w+):', block.group(1), flags=re.M)) if block else set()
    for key in sorted(used - have):
        fail(f'smart-garden.js: "{key}" has no {lang} translation')

# ---- CSS is at least balanced -------------------------------------------
if css.count('{') != css.count('}'):
    fail(f"styles.css braces unbalanced: {css.count('{')} open, {css.count('}')} close")

# ---- unfinished content -------------------------------------------------
for pattern, label in [
    ('YOUR_FORM_ID', 'Formspree placeholder'),
    ('REPLACE-WITH-YOUR-CAMPAIGN', 'GoFundMe placeholder'),
    ('Bio coming soon', 'team bio placeholder'),
    ('Price: TBD', 'unset price'),
    ('photo coming soon', 'missing photo'),
]:
    count = raw.count(pattern)
    if count:
        warn(f'{count}x {label} ({pattern})')

# ---- report -------------------------------------------------------------
for message in warns:
    print(f'  warn  {message}')
for message in fails:
    print(f'  FAIL  {message}')

if STRICT and warns:
    print(f'\n{len(warns)} placeholder(s) remain and --strict was passed.')
if fails:
    print(f'\n{len(fails)} check(s) failed.')
    sys.exit(1)
if STRICT and warns:
    sys.exit(1)
print(f'\nAll static checks passed{f" ({len(warns)} warning(s))" if warns else ""}.')
