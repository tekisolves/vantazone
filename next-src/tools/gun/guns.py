"""THE ARSENAL (0.71): every gun as parts in GROUPS. A group is a piece the game moves or swaps on its own: the slide, the bolt, the
cell (the Vanta cartridge), a sight, a muzzle... (model.py has the methods: outlines pushed out with bevels, lathes, real cuts.)
Everything is in the hero's RIGHT HAND's space in centimetres (x right, y forward, z up), so the grip fits his real hand on every gun.

THE DESIGN. Vanta, the dark that listens, is kept in a glass CELL. The gun lets it out a drop at a time: it runs up a channel you can
see, through the rings round the barrel, and leaves as light. A cell that has given all it had comes out white hot. So you can read
the gun without a number: how full the glass is, what colour it burns, how fast the light runs.
Shapes: Fortnite's big readable masses, Call of Duty's working parts, and the island's own marks: the 12-degree slash, brass, wine lacquer,
and a word of Vantic cut into the side and lit from within (rifle: 'yari', fire; pistol: 'rilu', signal)."""
import numpy as np, os
from shapely.geometry import Polygon, box, LineString
from shapely.ops import unary_union
from shapely import affinity
import model as Mo
from model import extrude, lathe, cut, rounded, slash, ROUND, CHAMF, SOFT2, X0, BORE, corner_normals
MAT = dict(Mo.MAT, energy=7, cellglow=8)      # energy: the lit channel. cellglow: what is left in the cell (the shader empties it)
HERE = os.path.dirname(os.path.abspath(__file__))

def glyphs(word, h):
    """a Vantic word as outlines (from the game's own font), h cm high, starting at (0, 0)"""
    from fontTools.ttLib import TTFont
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    f = TTFont(os.path.join(HERE, '../../public/fonts/vantic.woff2')); gs, cm, up = f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm; x = 0; polys = []
    for ch in word:
        g = cm.get(ord(ch))
        if not g: continue
        pen = DecomposingRecordingPen(gs); gs[g].draw(pen); ring = []; rings = []
        for op, a in pen.value:
            if op == 'moveTo': ring = [a[0]]
            elif op == 'lineTo': ring.append(a[0])
            elif op == 'qCurveTo':
                pts = [ring[-1]] + list(a); q0 = pts[0]
                for i in range(1, len(pts) - 1):
                    c = pts[i]; e = pts[i + 1] if i == len(pts) - 2 else ((c[0] + pts[i + 1][0]) / 2, (c[1] + pts[i + 1][1]) / 2)
                    for t in (.34, .67, 1): ring.append(((1 - t) ** 2 * q0[0] + 2 * t * (1 - t) * c[0] + t * t * e[0], (1 - t) ** 2 * q0[1] + 2 * t * (1 - t) * c[1] + t * t * e[1]))
                    q0 = e
            elif op == 'curveTo':
                p0 = ring[-1]
                for t in (.25, .5, .75, 1): ring.append(tuple((1 - t) ** 3 * p0[k] + 3 * t * (1 - t) ** 2 * a[0][k] + 3 * t * t * (1 - t) * a[1][k] + t ** 3 * a[2][k] for k in (0, 1)))
            elif op in ('closePath', 'endPath') and len(ring) > 2: rings.append(ring)
        shape = None
        for r in sorted((Polygon(r).buffer(0) for r in rings), key=lambda p: -p.area): shape = r if shape is None else shape.difference(r) if shape.contains(r.representative_point()) else shape.union(r)
        if shape is not None: polys.append(affinity.translate(shape, x, 0))
        x += f['hmtx'][g][0]
    u = unary_union(polys); b = u.bounds; k = h / (b[3] - b[1]); return affinity.scale(affinity.translate(u, -b[0], -b[1]), k, k, origin=(0, 0)).simplify(.02)
def plates(shape, x, hw, bevel=.02):
    """thin raised pieces from a (multi)polygon"""
    out = []
    for p in (shape.geoms if hasattr(shape, 'geoms') else [shape]):
        p = p.buffer(0)
        if p.geom_type == 'Polygon' and p.area > .004: out.append(extrude(p, hw, bevel, SOFT2, x))
    return out
def tube(prof, r_in, seg=20, at=(0, 0, 0)):
    """a hollow turned part, open through the middle (you can look down it): outer profile [(y, r)...], a straight bore of r_in"""
    import trimesh
    ring = [(prof[0][0], r_in)] + prof + [(prof[-1][0], r_in)]; ring = ring + [(prof[0][0], r_in)]; V, F = [], []; n = len(ring); ang = np.arange(seg) / seg * 2 * np.pi + np.pi / seg
    for t, r in ring:
        for a in ang: V.append((r * np.cos(a), t, r * np.sin(a)))
    for k in range(n - 1):
        for i in range(seg): j = (i + 1) % seg; a0, b0 = k * seg, (k + 1) * seg; F += [(a0 + i, b0 + i, b0 + j), (a0 + i, b0 + j, a0 + j)]
    m = trimesh.Trimesh(np.array(V) + np.array(at), np.array(F), process=False); m.merge_vertices(); m.update_faces(m.nondegenerate_faces()); trimesh.repair.fix_normals(m); return m

GRIP = Polygon([(1.2, 7.35), (1.55, 6.72), (3.4, 6.42), (6.6, 6.3), (7.45, 5.6), (7.45, 4.2), (7.15, 3.4), (6.55, 2.4), (6.05, 1.0), (5.45, -1.), (4.55, -4.2), (4.25, -5.5),
                (8.3, -5.5), (8.95, -3.5), (9.7, -2.), (10.2, -.5), (10.7, 1.), (11.0, 2.4), (11.35, 3.6), (12.0, 5.1), (13.2, 5.45)])

# ================================================================ THE PISTOL, refined
def pistol():
    parts = [(m, mat, 'slide' if s else 'frame') for m, mat, s in Mo.build()]
    foot = Mo.MAT['brass']                                       # the old brass foot becomes the cell's own foot (it leaves with the cell)
    parts = [(m, mat, 'cell' if mat == foot and m.vertices[:, 2].max() < -5.2 else g) for m, mat, g in parts]
    P = lambda m, mat, g='frame': parts.append((m, MAT[mat], g))
    # the channel: light along the slide, behind three slashes, both sides, and the word on the frame
    for sd in (1, -1):
        for i in range(3): P(extrude(slash(16.72 + i * 1.1, 8.32, 10.28, .31), .06, .02, SOFT2, X0 + sd * 1.36), 'energy', 'slide')
        P(extrude(slash(8.5, 8.35, 8.72, 7.3), .05, .02, SOFT2, X0 + sd * 1.56), 'energy', 'slide')
        g = glyphs('rilu', 1.05); w = g.bounds[2]; g = affinity.translate(g if sd > 0 else affinity.scale(g, -1, 1, origin=(w / 2, 0)), 14.2, 5.72)
        for m in plates(g, X0 + sd * 1.5, .055): P(m, 'energy')
    P(lathe([(23.2, .5), (23.7, .5), (23.72, .62), (23.2, .62)], 'y', (X0, 0, BORE), 20), 'energy')            # the ring in the muzzle
    P(extrude([(10.4, 9.5), (14.7, 9.5), (15.0, 10.5), (10.4, 10.5)], .5, .1, SOFT2, X0 + .3), 'energy')        # the chamber, seen when the slide is back
    # THE CELL: a glass canister up the grip; its lower end shows under the grip, so you always see what is left
    P(extrude(rounded(Polygon([(4.7, -5.2), (8.0, -5.2), (10.0, 1.8), (10.4, 4.6), (7.9, 4.6), (7.2, 1.8)]), .3, 2), .82, .22, ROUND, X0), 'cellglow', 'cell')
    P(extrude(rounded(Polygon([(4.2, -7.5), (8.3, -7.5), (8.55, -6.45), (4.0, -6.45)]), .2, 2), 1.18, .2, ROUND, X0), 'cellglow', 'cell')
    P(extrude(rounded(Polygon([(3.7, -8.3), (8.0, -8.3), (8.5, -7.9), (8.4, -7.4), (3.9, -7.4)]), .18, 2), 1.4, .24, ROUND, X0), 'brass', 'cell')
    # long cell
    for m, mat, g in [p for p in parts if p[2] == 'cell']:
        q = m.copy(); v = q.vertices.copy(); low = v[:, 2] < -6.2; v[low] += [0, -.75, -2.6]; q.vertices = v; parts.append((q, mat, 'cellX'))
    # GLASS SIGHT on the slide: a frame, a pane that is only its rim, the dot
    P(cut(extrude(rounded(Polygon([(5.6, 11.4), (8.6, 11.4), (8.4, 14.6), (6.6, 14.6)]), .25, 2), 1.35, .22, SOFT2, X0), [extrude(rounded(Polygon([(4, 12.05), (10, 12.05), (10, 14.2), (4, 14.2)]), .3, 2), 1.02, .001, SOFT2, X0)]), 'dark', 'holo')
    P(lathe([(6.9, .11), (6.96, .11)], 'y', (X0, .0, 13.1), 10), 'energy', 'holo'); P(tube([(6.9, .62), (6.96, .62)], .53, 24, (X0, 0, 13.1)), 'energy', 'holo')
    # MUZZLES: the long nose (range) and the quiet one
    b = rounded(Polygon([(22.3, 7.5), (27.6, 7.5), (28.3, 8.4), (27.7, 10.7), (22.3, 10.7)]), .16, 2)
    P(cut(extrude(b, 1.45, .3, CHAMF, X0), [lathe([(21, .7), (30, .7)], 'y', (X0, 0, BORE), 18)] + [extrude(slash(23.7 + i * 1.4, 8.0, 10.2, .6), 2., .001, SOFT2, X0) for i in range(3)]), 'steel', 'brake')
    P(lathe([(23.4, .74), (27.4, .74), (27.4, .6), (23.4, .6)], 'y', (X0, 0, BORE), 18), 'energy', 'brake')
    P(tube([(23.4, 1.2), (23.7, 1.42), (24.3, 1.42), (24.45, 1.3), (33.4, 1.3), (33.55, 1.42), (34.2, 1.42), (34.5, 1.15)], .62, 20, (X0, 0, BORE)), 'frame', 'sup')
    for y in (26.2, 28.4, 30.6): P(tube([(y, 1.34), (y + .34, 1.34)], 1.2, 20, (X0, 0, BORE)), 'energy', 'sup')
    return parts

# ================================================================ THE RIFLE
def rifle():
    parts = []; W = 1.75
    def P(m, mat, g='frame'):
        if m.volume < 0: m.invert()                              # (a cage full of holes can come out inside out)
        parts.append((m, MAT[mat], g))
    # LOWER: the grip his hand already knows, trigger, and a deep well for the cell in front of it
    low = unary_union([GRIP, Polygon([(-3.2, 7.4), (-2.4, 5.2), (3.2, 5.2), (7.6, 5.4), (13, 5.4), (17.6, 4.2), (17.9, 1.0), (24.6, 2.4), (25.4, 7.4)])])
    lw = extrude(rounded(low, .3, 2), 1.3, .3, ROUND, X0)
    well = Polygon([(18.75, -2), (23.9, -.9), (25.0, 7.2), (19.6, 7.2)])
    P(cut(lw, [extrude(well, 1.02, .001, SOFT2, X0)]), 'frame')
    for sd in (1, -1):                                           # the well's cheeks: heavy, slashed, with a brass lip
        P(extrude(rounded(Polygon([(17.7, .8), (24.7, 2.2), (26.2, 6.9), (18.9, 6.9)]), .2, 2), .36, .24, CHAMF, X0 + sd * 1.42), 'steel')
        P(extrude(rounded(Polygon([(17.75, .55), (24.6, 1.95), (24.75, 2.6), (17.9, 1.2)]), .08, 1), .22, .1, SOFT2, X0 + sd * 1.72), 'brass')
        P(extrude(slash(20.0, 3.0, 5.9, .5), .06, .02, SOFT2, X0 + sd * 1.8), 'energy')
    g = Polygon([(10.6, 2.42), (16.0, 2.36), (17.9, 3.0), (18.4, 5.7), (11.4, 5.7)]).difference(rounded(Polygon([(11.2, 2.98), (15.7, 2.98), (16.95, 3.5), (17.2, 5.3), (17.1, 6.2), (12.0, 6.2)]), .4, 3))
    P(extrude(g.buffer(-.08, quad_segs=2).buffer(.16, quad_segs=2).buffer(-.08, quad_segs=2), .66, .17, SOFT2, X0), 'frame')
    tr = Polygon([(12.9, 5.8), (13.15, 4.7), (13.5, 3.9), (14.05, 3.2), (13.95, 3.05), (13.2, 3.5), (12.75, 4.3), (12.3, 5.8)]); P(extrude(tr.buffer(.06, quad_segs=2), .38, .1, SOFT2, X0), 'brass')
    gp = rounded(Polygon([(7.85, 3.9), (7.0, 2.2), (6.5, .9), (5.9, -1.1), (5.05, -4.1), (4.95, -4.85), (8.0, -4.85), (8.5, -3.5), (9.25, -2.), (9.75, -.5), (10.2, .9), (10.4, 2.2), (9.7, 3.9)]), .35, 2)
    for sd in (1, -1):
        P(extrude(gp, .34, .3, ROUND, X0 + sd * 1.26), 'lacquer')
        P(lathe([(-.1, .62), (.02, .62), (.1, .5), (.06, .42)] if sd > 0 else [(.1, .62), (-.02, .62), (-.1, .5), (-.06, .42)], 'x', (X0 + sd * 1.62, 8.15, .9), 16), 'brass')
        for y, z, r in ((15.2, 6.1, .26), (1.4, 6.1, .26)): P(lathe([(-.1, r), (.06, r), (.1, r * .7)] if sd > 0 else [(.1, r), (-.06, r), (-.1, r * .7)], 'x', (X0 + sd * 1.32, y, z), 10), 'bright')
    P(extrude(rounded(Polygon([(4.3, -5.4), (8.35, -5.4), (8.5, -6.1), (4.1, -6.1)]), .15, 2), 1.3, .2, ROUND, X0), 'brass')
    # UPPER: a long angular receiver, its back cut like a blade, a deep trench along each side for the channel
    up = rounded(Polygon([(-5.4, 6.7), (26.2, 6.7), (27.4, 8.0), (26.6, 11.9), (25.7, 12.5), (-2.6, 12.5), (-5.9, 9.6)]), .18, 2)
    sb = lambda m, n: .72 if n[1] > .75 else .46 if n[1] > .3 else .3 if abs(n[0]) > .5 else .14
    tools = [extrude(slash(-1.6, 8.1, 9.3, 14.6), .34, .001, SOFT2, X0 + sd * (W - .02)) for sd in (1, -1)]
    tools += [extrude([(14.4, 7.6), (21.6, 7.6), (22.2, 10.6), (14.4, 10.6)], .9, .001, SOFT2, X0 + sd * (W + .3)) for sd in (1, -1)]           # the breech: you see the bolt work
    for sd in (1, -1): tools += [extrude(slash(22.9 + i * .95, 7.6, 10.8, .4), .3, .001, SOFT2, X0 + sd * (W + .1)) for i in range(3)]
    P(cut(extrude(up, W, sb, CHAMF, X0), tools), 'steel')
    for sd in (1, -1):
        P(extrude(slash(-1.3, 8.38, 9.02, 14.1), .05, .02, SOFT2, X0 + sd * (W - .3)), 'energy')              # the channel
        g = glyphs('yari', 1.55); w = g.bounds[2]; g = affinity.translate(g if sd > 0 else affinity.scale(g, -1, 1, origin=(w / 2, 0)), 1.2, 9.85)
        for m in plates(g, X0 + sd * (W + .02), .06): P(m, 'energy')
        P(extrude(slash(8.8, 10.2, 10.55, 4.4), .1, .05, SOFT2, X0 + sd * (W + .02)), 'brass')
    P(extrude([(14.6, 7.9), (21.6, 7.9), (21.9, 10.2), (14.6, 10.2)], .72, .1, SOFT2, X0), 'dark')
    # THE BOLT: a bright carriage that runs back 4 cm with every shot, lit where it holds the charge; its handle is on the left, where the hand is
    P(extrude(rounded(Polygon([(15.3, 8.0), (20.9, 8.0), (21.3, 10.1), (15.3, 10.1)]), .14, 2), 1.18, .16, SOFT2, X0), 'bright', 'bolt')
    for sd in (1, -1): P(extrude(slash(16.6, 8.5, 9.6, .5), .06, .02, SOFT2, X0 + sd * 1.2), 'energy', 'bolt'); P(extrude(slash(18.2, 8.5, 9.6, .5), .06, .02, SOFT2, X0 + sd * 1.2), 'energy', 'bolt')
    P(extrude(rounded(Polygon([(18.9, 9.0), (20.7, 9.0), (21.0, 10.0), (19.3, 10.0)]), .2, 3), .85, .2, ROUND, X0 - 2.15), 'brass', 'bolt')
    # RAIL with teeth, brass inlay
    rail = Polygon([(-2.4, 12.4), (26, 12.4), (26, 13.15), (-2.4, 13.15)]); rail = rail.difference(unary_union([box(-1.6 + i * 1.75, 12.85, -.8 + i * 1.75, 13.5) for i in range(16)])); P(extrude(rail, .78, .07, SOFT2, X0), 'dark')
    # HANDGUARD: a shell with long slashes; inside it the barrel, wound with rings of light
    hg = rounded(Polygon([(26.6, 5.9), (44.6, 6.5), (46.4, 7.6), (45.7, 10.9), (44.6, 11.7), (26.6, 12.3)]), .2, 2)
    hsb = lambda m, n: .8 if n[1] > .7 else .8 if n[1] < -.7 else .3
    hole = [extrude(slash(28.4 + i * 4.1, 7.5, 10.9, 2.2), 3., .001, SOFT2, X0) for i in range(4)] + [lathe([(25, 1.32), (48, 1.32)], 'y', (X0, 0, BORE), 20)]
    P(cut(extrude(hg, 1.95, hsb, CHAMF, X0), hole), 'frame')
    for sd in (1, -1): P(extrude(rounded(Polygon([(27.2, 6.15), (43.8, 6.7), (43.5, 7.15), (27.2, 6.75)]), .06, 1), .12, .06, SOFT2, X0 + sd * 1.86), 'brass')
    P(lathe([(24, .78), (24.1, .86), (56.0, .86), (56.3, .74)], 'y', (X0, 0, BORE), 18), 'bright')
    for i in range(8): y = 27.6 + i * 2.05; P(tube([(y, 1.1), (y + .12, 1.2), (y + .62, 1.2), (y + .74, 1.1)], .8, 18, (X0, 0, BORE)), 'energy')
    P(lathe([(46.2, 1.5), (46.5, 1.62), (47.6, 1.62), (47.9, 1.3), (48.3, 1.2)], 'y', (X0, 0, BORE), 18), 'brass')
    P(extrude(rounded(Polygon([(49.4, 9.6), (51.6, 9.6), (51.2, 12.6), (50.3, 13.2), (49.9, 12.6)]), .12, 2), .42, .12, SOFT2, X0), 'dark')      # gas block, a fin like a tooth
    # HEAT FINS on top of the handguard: they stand up when the barrel is hot and let the steam out
    for i in range(6): P(extrude(rounded(Polygon([(28.2 + i * 2.6, 11.3), (30.2 + i * 2.6, 11.2), (30.7 + i * 2.6, 12.5), (28.7 + i * 2.6, 12.62)]), .1, 2), 1.02, .12, SOFT2, X0), 'steel', 'vents')
    for i in range(6): P(extrude(rounded(Polygon([(28.5 + i * 2.6, 10.7), (30.0 + i * 2.6, 10.7), (30.0 + i * 2.6, 11.35), (28.5 + i * 2.6, 11.4)]), .06, 1), .9, .06, SOFT2, X0), 'energy', 'vents')
    # THE CELL: a leaning glass canister in a steel cage, brass foot with a pull ring
    lean = lambda z: 18.9 + (z + 8) * .115
    can = Polygon([(lean(-6.2), -6.2), (lean(-6.2) + 4.3, -5.4), (lean(6.6) + 4.3, 6.6), (lean(6.6), 6.6)])
    def cell(g, dz=0):
        c = Polygon([(lean(-6.2 - dz), -6.2 - dz), (lean(-6.2 - dz) + 4.3, -5.4 - dz), (lean(6.6) + 4.3, 6.6), (lean(6.6), 6.6)])
        P(extrude(rounded(c.buffer(-.25), .3, 2), .74, .22, ROUND, X0), 'cellglow', g)
        slots = [Polygon([(lean(z) + .75, z), (lean(z) + 3.55, z + .52), (lean(z + 1.75) + 3.55, z + 2.27), (lean(z + 1.75) + .75, z + 1.75)]) for z in np.arange(-5.2 - dz, -.9, 2.45)]
        cage = rounded(c, .35, 2).difference(unary_union([rounded(s, .25, 2) for s in slots])); P(extrude(cage, .94, .16, SOFT2, X0), 'steel', g)
        z = -6.3 - dz; P(extrude(rounded(Polygon([(lean(z) - .35, z - .5), (lean(z) + 4.6, z + .42), (lean(z) + 4.75, z + 1.35), (lean(z) - .2, z + .43)]), .2, 2), 1.22, .24, ROUND, X0), 'brass', g)
        ring = LineString([(lean(z) + 1.2, z - .3), (lean(z) + 1.1, z - 1.5), (lean(z) + 2.9, z - 1.2), (lean(z) + 3.0, z)]).buffer(.2); P(extrude(ring, .2, .07, SOFT2, X0), 'brass', g)
    cell('cell'); cell('cellX', 3.6)
    # STOCKS
    st = unary_union([rounded(Polygon([(-5.2, 11.6), (-5.2, 8.2), (-12, 7.6), (-24.6, 8.9), (-25.6, 12.0), (-24.4, 12.4), (-12, 11.9)]), .3, 2), rounded(Polygon([(-20.6, 9.4), (-26.2, 9.4), (-26.9, 1.2), (-24.9, .4), (-22.6, 3.6)]), .4, 2), rounded(Polygon([(-7.2, 8.8), (-23.6, 4.6), (-23.2, 2.9), (-6.6, 7.2)]), .2, 2)])
    P(extrude(rounded(st, .22, 2), 1.15, .3, ROUND, X0), 'frame', 'stock')
    for sd in (1, -1): P(extrude(rounded(Polygon([(-11.4, 10.9), (-11.0, 8.6), (-21.6, 9.6), (-22.0, 11.4)]), .3, 2), .3, .22, ROUND, X0 + sd * 1.1), 'lacquer', 'stock'); P(extrude(slash(-9.7, 9.0, 11.2, .5), .12, .05, SOFT2, X0 + sd * 1.16), 'brass', 'stock')
    P(extrude(rounded(Polygon([(-25.6, 12.2), (-27.3, 11.6), (-28.0, 1.6), (-26.5, .5)]), .3, 2), 1.45, .35, ROUND, X0), 'dark', 'stock')
    tubeS = lathe([(-5, 1.0), (-20.6, 1.0), (-20.8, .8)], 'y', (X0, 0, 9.9), 14); P(tubeS, 'bright', 'stockL')
    P(extrude(rounded(Polygon([(-18.6, 11.2), (-22.6, 11.2), (-23.6, 3.2), (-22.2, 2.6), (-20.8, 7.0), (-18.4, 8.6)]), .25, 2), .9, .2, ROUND, X0), 'frame', 'stockL'); P(extrude(rounded(Polygon([(-22.4, 11.5), (-23.6, 11.2), (-24.6, 3.0), (-23.5, 2.3)]), .2, 2), 1.15, .25, ROUND, X0), 'dark', 'stockL')
    # SIGHTS. irons: a notch and a post, folded forward under a glass
    foot = rounded(Polygon([(-1.6, 13.0), (1.6, 13.0), (1.0, 13.9), (-1.0, 13.9)]), .12, 2); P(extrude(foot, .7, .1, SOFT2, X0), 'dark', 'irons')
    P(tube([(-.35, .62), (-.25, .74), (.25, .74), (.35, .62)], .53, 24, (X0, 0, 14.85)), 'dark', 'irons')                                    # (a thin ring: you look through it, not at it)
    for sx in (-1, 1): P(extrude(rounded(Polygon([(42.2, 11.2), (45.6, 11.2), (44.9, 13.6), (43.9, 15.5), (43.3, 15.5)]), .12, 2), .11, .05, SOFT2, X0 + sx * .78), 'dark', 'irons')   # two wings...
    P(extrude(rounded(Polygon([(43.2, 11.4), (44.8, 11.4), (44.2, 14.85), (43.8, 14.85)]), .06, 2), .17, .05, SOFT2, X0), 'dark', 'irons'); P(lathe([(43.55, .20), (43.75, .20)], 'y', (X0, .0, 14.62), 12), 'halo', 'irons')   # ...and a lit post between them
    # holo: an open frame like a small gate, ring and dot in it
    P(cut(extrude(rounded(Polygon([(5.2, 13.0), (12.4, 13.0), (12.0, 17.9), (7.4, 17.9), (5.6, 14.6)]), .35, 2), 1.85, .34, CHAMF, X0), [extrude(rounded(Polygon([(2, 14.1), (15, 14.1), (15, 17.35), (2, 17.35)]), .4, 2), 1.42, .001, SOFT2, X0)]), 'frame', 'holo')
    for sd in (1, -1): P(extrude(slash(6.9, 13.3, 13.9, 3.6), .06, .02, SOFT2, X0 + sd * 1.88), 'energy', 'holo')
    P(tube([(9.4, .72), (9.46, .72)], .645, 28, (X0, 0, 15.7)), 'energy', 'holo'); P(lathe([(9.4, .085), (9.46, .085)], 'y', (X0, 0, 15.7), 10), 'energy', 'holo')
    for a in range(4): P(extrude(Polygon([(9.4, 15.7 + .72), (9.46, 15.7 + .72), (9.46, 15.7 + 1.0), (9.4, 15.7 + 1.0)]), .03, .005, SOFT2, X0) if a == 0 else extrude(Polygon([(9.4, 15.7 - 1.0), (9.46, 15.7 - 1.0), (9.46, 15.7 - .72), (9.4, 15.7 - .72)]), .03, .005, SOFT2, X0), 'energy', 'holo') if a < 2 else None
    # scope: a short tube you look through, on two feet
    P(tube([(3.2, 2.0), (3.5, 2.25), (5.2, 2.25), (6.0, 1.8), (13.6, 1.8), (14.6, 2.35), (17.6, 2.5), (17.9, 2.3)], 1.62, 24, (X0, 0, 16.0)), 'frame', 'scope')
    P(tube([(17.0, 1.75), (17.05, 1.75)], 1.62, 24, (X0, 0, 16.0)), 'energy', 'scope')
    for y in (6.6, 12.2): P(extrude(rounded(Polygon([(y - .7, 13.0), (y + .9, 13.0), (y + .7, 15.2), (y - .5, 15.2)]), .12, 2), .8, .14, SOFT2, X0), 'dark', 'scope'); P(tube([(y - .5, 1.96), (y + .7, 1.96)], 1.78, 20, (X0, 0, 16.0)), 'brass', 'scope')
    P(lathe([(-.6, .75), (.5, .75), (.65, .55)], 'x', (X0 + 2.2, 9.7, 16.0), 14), 'brass', 'scope'); P(lathe([(-.6, .75), (.5, .75), (.65, .55)], 'z', (X0, 9.7, 18.2), 14), 'brass', 'scope')
    P(extrude(Polygon([(12.0, 15.98), (12.05, 15.98), (12.05, 16.02), (12.0, 16.02)]), .9, .004, SOFT2, X0), 'energy', 'scope'); P(extrude(Polygon([(12.0, 15.1), (12.05, 15.1), (12.05, 15.8), (12.0, 15.8)]), .02, .004, SOFT2, X0), 'energy', 'scope'); P(lathe([(12.0, .07), (12.05, .07)], 'y', (X0, 0, 16.0), 10), 'energy', 'scope')
    # MUZZLES. claws: three blades round a ring of light. brake: heavy, slashed. quiet: a long can with rings
    P(lathe([(54.8, 1.0), (55.0, 1.2), (56.6, 1.2), (56.9, 1.0)], 'y', (X0, 0, BORE), 18), 'brass', 'claws'); P(tube([(56.8, .86), (57.6, .86)], .6, 18, (X0, 0, BORE)), 'energy', 'claws')
    import trimesh
    for k in range(3):
        m = extrude(rounded(Polygon([(55.6, 1.0), (57.0, 1.32), (60.6, 1.05), (61.6, .62), (59.0, .74), (56.4, .72)]), .06, 1), .34, .12, SOFT2, 0.); R = trimesh.transformations.rotation_matrix(np.radians(90 + 120 * k), [0, 1, 0]); m.apply_transform(R); m.apply_translation([X0, 0, BORE]); P(m, 'steel', 'claws')
    b = rounded(Polygon([(54.6, 7.4), (61.0, 7.2), (62.0, 8.4), (61.4, 10.9), (54.6, 10.7)]), .2, 2); P(cut(extrude(b, 1.7, .4, CHAMF, X0), [lathe([(53, .72), (64, .72)], 'y', (X0, 0, BORE), 18)] + [extrude(slash(56.0 + i * 1.75, 7.9, 10.3, .8), 3., .001, SOFT2, X0) for i in range(3)]), 'steel', 'brake'); P(lathe([(55, .76), (61, .76), (61, .62), (55, .62)], 'y', (X0, 0, BORE), 18), 'energy', 'brake')
    P(tube([(54.6, 1.3), (54.9, 1.62), (55.8, 1.62), (56.0, 1.5), (69.2, 1.5), (69.4, 1.62), (70.2, 1.62), (70.6, 1.3)], .66, 20, (X0, 0, BORE)), 'frame', 'sup')
    for y in (58.4, 61.6, 64.8): P(tube([(y, 1.54), (y + .42, 1.54)], 1.4, 20, (X0, 0, BORE)), 'energy', 'sup')
    # GRIPS under the handguard: straight (steady) and slanted (quick)
    P(extrude(rounded(Polygon([(32.6, 6.4), (37.0, 6.5), (36.6, 4.6), (36.2, -1.2), (35.4, -2.2), (33.6, -2.2), (32.9, -1.2), (32.9, 4.6)]), .4, 3), 1.2, .45, ROUND, X0), 'dark', 'gripV'); P(lathe([(-.3, 1.1), (.0, 1.2), (.3, 1.1)], 'z', (X0, 34.5, -2.2), 14), 'brass', 'gripV')
    P(extrude(rounded(Polygon([(29.6, 6.3), (41.6, 6.6), (39.4, 5.2), (33.2, 2.4), (30.8, 2.6), (29.8, 4.4)]), .35, 3), 1.15, .4, ROUND, X0), 'lacquer', 'gripA'); P(extrude(rounded(Polygon([(29.4, 6.45), (41.9, 6.75), (41.4, 6.2), (29.6, 5.85)]), .06, 1), 1.24, .1, SOFT2, X0), 'brass', 'gripA')
    return parts

GUNS = dict(pistol=pistol, rifle=rifle)
def assemble(name):
    parts = GUNS[name](); groups = list(dict.fromkeys(p[2] for p in parts)); V, F, M, S, o = [], [], [], [], 0
    for m, mat, g in parts: V.append(m.vertices); F.append(m.faces + o); o += len(m.vertices); M += [mat] * len(m.faces); S += [groups.index(g)] * len(m.faces)
    V, F, M, S = np.vstack(V), np.vstack(F), np.array(M), np.array(S)
    ar = Mo.trimesh.Trimesh(V, F, process=False).area_faces; k = ar > 1e-6; F, M, S = F[k], M[k], S[k]
    CN = np.zeros((len(F), 3, 3)); vis = np.zeros(len(F), bool)
    for i, g in enumerate(groups):                               # judged with only the frame round it: swapped and moving parts never hide each other for good
        CN[S == i] = corner_normals(V, F[S == i]); idx = np.nonzero((S == i) | (S == 0))[0]; vis[idx[S[idx] == i]] = Mo.cull_hidden(V, F[idx])[S[idx] == i]
    return V, F[vis], M[vis], S[vis], CN[vis], groups
if __name__ == '__main__':
    import sys
    for n in sys.argv[1:] or GUNS:
        V, F, M, S, N, G = assemble(n); print(n, len(F), {g: int((S == i).sum()) for i, g in enumerate(G)}, (V.max(0) - V.min(0)).round(1))
        os.makedirs('/home/claude/gunwork', exist_ok=True); np.savez(f'/home/claude/gunwork/{n}_model.npz', V=V, F=F, M=M, S=S, N=N, G=np.array(G))
