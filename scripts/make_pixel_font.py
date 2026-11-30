"""Build landing/court-pixel.woff from the game's own 5x7 bitmap font.

    python3 scripts/make_pixel_font.py      (needs: pip install fonttools)

Reads the FONT table in js/gfx.js, so the landing page's text is the exact
lettering the game draws on its canvas. A few characters the game never
needs (& ( ) # and so on) are added below in the same style. Lowercase maps
to the capitals, as in the game. One pixel is 100 font units on a 1000-unit
em, so at font-size 10px, 20px, 30px... every pixel lands on whole screen
pixels and stays sharp.
"""

import pathlib
import re

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = (ROOT / 'js' / 'gfx.js').read_text()
OUT = ROOT / 'landing' / 'court-pixel.woff'

block = SRC[SRC.index('const FONT = {'):]
block = block[: block.index('};')]
glyphs = {}
for m in re.finditer(r"""^\s*(?:'(.)'|"(.)"|(\w)):\s*'([.X/]+)'""", block, re.M):
    ch = m.group(1) or m.group(2) or m.group(3)
    glyphs[ch] = m.group(4).split('/')

# Extra characters for the web page, drawn on the same 7-row grid.
EXTRA = {
    '&': '.XX../X..X./X.X../.X.../X.X.X/X..X./.XX.X',
    '(': '.X/X./X./X./X./X./.X',
    ')': 'X./.X/.X/.X/.X/.X/X.',
    '#': '.X.X./.X.X./XXXXX/.X.X./XXXXX/.X.X./.X.X.',
    '"': 'X.X/X.X/.../.../.../.../...',
    ';': './X/./././X/X',
    '_': '...../...../...../...../...../...../XXXXX',
    '@': '.XXX./X...X/X.XXX/X.X.X/X.XXX/X..../.XXX.',
    '·': './././X/././.',  # middle dot
    '×': '...../X...X/.X.X./..X../.X.X./X...X/.....',  # multiplication sign
    '♥': '...../.X.X./XXXXX/XXXXX/.XXX./..X../.....',  # heart
    '→': '...../..X../...X./XXXXX/...X./..X../.....',  # right arrow
    '←': '...../..X../.X.../XXXXX/.X.../..X../.....',  # left arrow
    '▸': '...../X..../XX.../XXX../XX.../X..../.....',  # small play triangle
    '•': '../../XX/XX/../../..',  # bullet
    '…': '...../...../...../...../...../...../X.X.X',  # ellipsis
    '’': 'X/X/./././././.',  # right single quote
}
for k, v in EXTRA.items():
    glyphs.setdefault(k, v.split('/'))

PX = 100
ASC, DESC = 800, 200


def name_for(ch):
    return 'space' if ch == ' ' else f'u{ord(ch):04X}'


order = ['.notdef'] + [name_for(c) for c in glyphs]
cmap, metrics, outlines = {}, {}, {}

notdef = TTGlyphPen(None)
notdef.moveTo((0, 0)); notdef.lineTo((0, 700)); notdef.lineTo((500, 700)); notdef.lineTo((500, 0)); notdef.closePath()
outlines['.notdef'] = notdef.glyph()
metrics['.notdef'] = (600, 0)

for ch, rows in glyphs.items():
    g = name_for(ch)
    width = len(rows[0])
    p = TTGlyphPen(None)
    for r, row in enumerate(rows):
        for i, c in enumerate(row):
            if c != 'X':
                continue
            x0, x1 = i * PX, (i + 1) * PX
            y1 = (7 - r) * PX
            y0 = y1 - PX
            # Clockwise squares (TrueType outer contours).
            p.moveTo((x0, y0)); p.lineTo((x0, y1)); p.lineTo((x1, y1)); p.lineTo((x1, y0)); p.closePath()
    outlines[g] = p.glyph()
    metrics[g] = ((width + 1) * PX, 0)
    cmap[ord(ch)] = g
    if ch.isalpha() and ch.isupper():
        cmap[ord(ch.lower())] = g

fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(order)
fb.setupCharacterMap(cmap)
fb.setupGlyf(outlines)
fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=ASC, descent=-DESC)
fb.setupNameTable({'familyName': 'Court Pixel', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=ASC, sTypoDescender=-DESC, sTypoLineGap=0, usWinAscent=ASC, usWinDescent=DESC, sCapHeight=700, sxHeight=700)
fb.setupPost()
fb.font.flavor = 'woff'
fb.save(str(OUT))
print(f'{OUT.relative_to(ROOT)}: {len(glyphs)} characters, {OUT.stat().st_size} bytes')
