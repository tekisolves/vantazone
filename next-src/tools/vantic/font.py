# VANTIC: the letters of the island's old language (next-src/LANGUAGE.md). Draws every letter with one flat pen held at a slant
# (so strokes swell and thin by themselves, like the manga lines in the rest of the game) and writes public/fonts/vantic.woff2.
#   pip install fonttools brotli shapely ; python3 tools/vantic/font.py
# How it's written: a consonant is a body; the vowel that follows it is a small mark above. So 'rilu' is two shapes, not four.
# A word that starts with a vowel puts the mark on the bare stem (typed '). In the game's code, words are typed in plain letters.
import math, os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely.geometry import Polygon, MultiPoint, Point
from shapely.ops import unary_union
from shapely.affinity import translate
OUT = os.path.join(os.path.dirname(__file__), '../../public/fonts/vantic.woff2')
A = math.radians(38); NIB, THIN = 74, 30                      # pen width, pen thickness, pen angle
nib = [(sx * NIB / 2 * math.cos(A) - sy * THIN / 2 * math.sin(A), sx * NIB / 2 * math.sin(A) + sy * THIN / 2 * math.cos(A)) for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
def stroke(pts):
    out = []
    for a, b in zip(pts, pts[1:]): out.append(MultiPoint([(p[0] + n[0], p[1] + n[1]) for p in (a, b) for n in nib]).convex_hull)
    return unary_union(out)
def arc(cx, cy, r, a, b, ry=None, n=22): return [(cx + r * math.cos(math.radians(a + (b - a) * i / n)), cy + (ry or r) * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]
def dot(x, y, r=40): return Polygon([(x, y + r * 1.15), (x + r, y), (x, y - r * 1.15), (x - r, y)])   # a diamond, like a signal on the compass
L, R, B, M, T, C = 110, 450, 60, 280, 500, 280
G = {   # the twelve bodies
 'r': [stroke(arc(C, 290, 185, 290, 610)), stroke([(C, 290), (C, 40)])],                                # the open ring and its stem: the Signal itself
 't': [stroke(arc(C, 280, 185, 40, 320)), stroke([(C - 20, 280), (R + 25, 280)])],                         # a ring with a way out
 'h': [stroke(arc(L - 60, 280, 200, 62, -62, 230)), stroke(arc(R + 60, 280, 200, 118, 242, 230)), dot(C, 280, 38)],   # two sides, one between
 'n': [stroke([(L + 10, 40)] + arc(C, 330, 165, 180, 0, 165) + [(R - 5, 210)]), stroke([(C - 25, 60), (C + 75, 250)])],
 'm': [stroke(arc(C, 280, 190, 100, 460)), dot(C, 280, 46)],                                              # the closed ring: what is held
 'k': [stroke([(L + 35, B)] + arc(C, 350, 135, 180, -40, 145)), dot(C + 45, 110, 46)],
 'l': [stroke([(R - 20, T + 10), (L + 95, 190)]), stroke(arc(L + 70, 120, 66, 60, 420))],
 's': [stroke([(L + 20, 400), (L + 150, T + 10)]), stroke([(L + 20, 235), (R - 10, T - 10)]), stroke([(L + 20, 70), (R - 10, 345)])],
 'v': [stroke(arc(C, 450, 180, 180, 360, 200)), stroke([(C, 250), (C, 40)])],                             # an open hand
 'd': [stroke(arc(C, 250, 185, 180, 0, 240)), stroke([(L - 25, 235), (R + 25, 235)]), dot(C, 95, 46)],    # a roof
 'z': [stroke([(L + 130, T + 10), (L - 15, 70)]), stroke([(R + 25, T - 10), (R - 120, 50)]), dot(C, 280, 36)],
 'y': [stroke(arc(C, 190, 180, 160, 20, 190)), stroke([(C, T + 10), (C, 50)]), stroke([(C - 95, 60), (C + 95, 60)])],
 "'": [stroke([(C, T), (C, 130)]), stroke(arc(C - 70, 130, 70, 0, -120))],                                # the bare stem
}
V = {   # the five marks, drawn back over the letter before them
 'a': [dot(C, 665, 46)],
 'e': [stroke([(C - 95, 655), (C + 95, 655)])],
 'i': [stroke([(C - 50, 610), (C + 60, 730)])],
 'o': [stroke(arc(C, 670, 62, 90, 450))],
 'u': [stroke(arc(C, 700, 95, 200, 340, 80))],
}
def glyph(shapes):
    g = unary_union(shapes).simplify(1.2); pen = TTGlyphPen(None)
    for p in (g.geoms if g.geom_type == 'MultiPolygon' else [g]):
        for ring, cw in [(p.exterior, True)] + [(i, False) for i in p.interiors]:
            c = [(round(x), round(y)) for x, y in ring.coords[:-1]]
            if ring.is_ccw == cw: c.reverse()
            pen.moveTo(c[0]); [pen.lineTo(q) for q in c[1:]]; pen.closePath()
    return pen.glyph()
W = 590; names, cmap, gl, hm = ['.notdef', 'space'], {32: 'space'}, {}, {}
e = TTGlyphPen(None).glyph(); gl['.notdef'] = gl['space'] = e; hm['.notdef'] = hm['space'] = (300, 0)
for k, s in G.items(): n = 'c_' + ('stem' if k == "'" else k); names.append(n); gl[n] = glyph(s); hm[n] = W; cmap[ord(k)] = n; cmap[ord(k.upper())] = n
for k, s in V.items(): n = 'v_' + k; names.append(n); gl[n] = glyph([translate(x, -W, 0) for x in s]); hm[n] = 0; cmap[ord(k)] = n; cmap[ord(k.upper())] = n
names.append('mid'); gl['mid'] = glyph([dot(150, 280, 40)]); hm['mid'] = 300; cmap[0xB7] = 'mid'
fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(names); fb.setupCharacterMap(cmap); fb.setupGlyf(gl)
g = fb.font['glyf']; fb.setupHorizontalMetrics({n: ((hm[n][0] if isinstance(hm[n], tuple) else hm[n]), getattr(g[n], 'xMin', 0) or 0) for n in names})
fb.setupHorizontalHeader(ascent=820, descent=-60); fb.setupNameTable({'familyName': 'VZ Vantic', 'styleName': 'Regular'}); fb.setupOS2(sTypoAscender=820, sTypoDescender=-60, usWinAscent=820, usWinDescent=80); fb.setupPost()
fb.font.flavor = 'woff2'; fb.save(OUT); print(len(names), 'glyphs', os.path.getsize(OUT), 'bytes')
