"""THE PISTOL, step 1: the model (0.40).  (how to run it: README.md)

Units: centimetres, in the hero's RIGHT HAND's own space, because the gun was designed around his real hand mesh:
x = right (his palm side), y = forward (the barrel), z = up.  X0 = the gun's middle plane.

How the parts are made (the hard-surface recipe game artists use, as code):
  - draw the part's side outline, round its corners, and push it out sideways with a BEVEL on every edge. Real objects
    have no razor edges, and a bevel is what catches the bright line of light that makes metal read as metal
  - round parts (barrel, muzzle ring, screws) are turned on a lathe, also with bevels
  - real cuts (ejection port, slash grooves, the rear sight's notch) are boolean cuts (manifold3d)
  - FACE-WEIGHTED NORMALS: at each corner the big flat face wins, so flats shade dead flat and all the roundness sits
    in the bevel. Without this, low-poly metal looks lumpy
  - triangles that can never be seen (inside other parts) are thrown away (rays from each triangle)
"""
import numpy as np, trimesh, manifold3d as m3
from shapely.geometry import Polygon
from shapely.ops import unary_union
import mapbox_earcut as earcut
from trimesh.ray.ray_pyembree import RayMeshIntersector

X0 = -3.2
BORE = 9.05          # height of the barrel's centre line
# materials (painted in paint.py): name -> number
MAT = dict(steel=0, frame=1, brass=2, lacquer=3, dark=4, halo=5, bright=6)

# ---------- outlines ----------
def rounded(poly, r, seg=3):
    """round all corners (outer and inner) with radius r"""
    return poly.buffer(-r, quad_segs=seg).buffer(2 * r, quad_segs=seg).buffer(-r, quad_segs=seg)
def clean(ring, tol=.012):
    p = np.array(ring.coords)[:-1]; keep = [0]
    for i in range(1, len(p)):
        if np.linalg.norm(p[i] - p[keep[-1]]) > tol * 3: keep.append(i)
    if np.linalg.norm(p[keep[-1]] - p[0]) < tol * 3: keep.pop()
    p = p[keep]; n = len(p)
    out = [i for i in range(n) if abs(np.cross(np.append(p[i] - p[i - 1], 0), np.append(p[(i + 1) % n] - p[i], 0))[2]) > 2e-4 * np.linalg.norm(p[i] - p[i - 1]) * np.linalg.norm(p[(i + 1) % n] - p[i])]
    return p[out]
def inset(p, b):
    """move every edge of the ring inwards by its own bevel b[i] (edge i = point i -> i+1); CCW ring = solid on the left.
    An edge that shrinks to nothing is dropped and its neighbours meet instead (the 'edge event' of a straight skeleton,
    Aichholzer & Aurenhammer), so a wide bevel can't fold over itself at a tight corner. The point count stays the same."""
    n = len(p); e = np.roll(p, -1, 0) - p; e /= np.linalg.norm(e, axis=1)[:, None]; N = np.stack([-e[:, 1], e[:, 0]], 1); live = np.ones(n, bool)
    def meet(i, j, v):                                           # where moved edge i meets moved edge j
        det = N[i, 0] * N[j, 1] - N[i, 1] * N[j, 0]; ci, cj = N[i] @ p[i] + b[i], N[j] @ p[j] + b[j]
        if abs(det) > .05: return np.array([ci * N[j, 1] - cj * N[i, 1], N[i, 0] * cj - N[j, 0] * ci]) / det
        m = N[i] + N[j]; m /= np.linalg.norm(m); return p[v] + m * (b[i] + b[j]) / 2
    while True:
        out = np.zeros_like(p)
        for v in range(n):
            i = (v - 1) % n; j = v
            while not live[i]: i = (i - 1) % n
            while not live[j]: j = (j + 1) % n
            out[v] = meet(i, j, v)
        L = ((np.roll(out, -1, 0) - out) * e).sum(1); L[~live] = 0
        if L.min() > -1e-9 or live.sum() <= 4: return out
        live[L.argmin()] = False

ROUND = [(0, 1), (.134, .5), (.5, .134), (1, 0)]                 # (how far in, how far down from the side face) x bevel
CHAMF = [(0, 1.12), (.10, .84), (.84, .10), (1.12, 0)]           # a flat 45-degree chamfer with softened edges
SOFT2 = [(0, 1), (.293, .293), (1, 0)]                           # 2 steps, for small parts
def extrude(poly, hw, bevel=.2, prof=ROUND, x=0., half=None):
    """side outline (y, z) -> solid of half-width hw around plane x. bevel = number or f(midpoint, normal)->number"""
    poly = Polygon(poly) if not isinstance(poly, Polygon) else poly
    from shapely.geometry.polygon import orient
    poly = orient(poly, 1.); rings = [clean(poly.exterior)] + [clean(h) for h in poly.interiors]
    V, F = [], []
    def add(v): i = len(V); V.extend(v); return i
    caps = {1: [], -1: []}
    for p in rings:
        n = len(p); e = np.roll(p, -1, 0) - p; L = np.linalg.norm(e, axis=1)[:, None]; N = np.stack([e[:, 1], -e[:, 0]], 1) / L; mid = p + e / 2
        b = np.array([bevel(m, q) if callable(bevel) else bevel for m, q in zip(mid, N)])
        bv = (b + np.roll(b, 1)) / 2                             # the bevel at each corner = mean of its two edges
        cols = []
        for s in (1, -1):
            for a, d in (prof if s == 1 else prof[::-1]):
                q = inset(p, b * a) if a else p
                cols.append(add([(x + s * (hw - bv[i] * d), *q[i]) for i in range(n)]))
            caps[s].append((cols[-1] if s == 1 else cols[len(prof)], n))
        for k in range(len(cols) - 1):
            A, B = cols[k], cols[k + 1]
            if k == len(prof) - 1: continue                      # (that's the cap, below)
            for i in range(n):
                j = (i + 1) % n; F += [(A + i, B + i, B + j), (A + i, B + j, A + j)]
        A, B = cols[-1], cols[0]                                 # the straight wall between the two sides
        for i in range(n): j = (i + 1) % n; F += [(A + i, B + i, B + j), (A + i, B + j, A + j)]
    for s in (1, -1):
        pts, ends, idx = [], [], []
        for a, n in caps[s]:
            for i in range(n):
                q = np.array(V[a + i][1:])
                if np.linalg.norm(q - np.array(V[a + (i - 1) % n][1:])) > 1e-6: pts.append(q); idx.append(a + i)
            ends.append(len(pts))
        T = earcut.triangulate_float64(np.array(pts), np.array(ends, np.uint32)).reshape(-1, 3)
        for t in T: F.append(tuple(idx[i] for i in t))
    m = trimesh.Trimesh(np.array(V, float), np.array(F), process=False); m.merge_vertices(digits_vertex=5); m.update_faces(m.nondegenerate_faces(height=1e-7)); m.remove_unreferenced_vertices()
    # make the triangles face outwards consistently
    trimesh.repair.fix_normals(m, multibody=False); return m

def lathe(prof, axis='y', at=(0, 0, 0), seg=20):
    """prof = [(distance along the axis, radius)...] closed solid of revolution"""
    V, F = [], []; n = len(prof); ang = np.arange(seg) / seg * 2 * np.pi + np.pi / seg
    for t, r in prof:
        for a in ang:
            c, s = r * np.cos(a), r * np.sin(a); V.append({'y': (c, t, s), 'x': (t, c, s), 'z': (c, s, t)}[axis])
    for k in range(n - 1):
        for i in range(seg): j = (i + 1) % seg; a, b = k * seg, (k + 1) * seg; F += [(a + i, b + i, b + j), (a + i, b + j, a + j)]
    for k in (0, n - 1):
        c = len(V); t = prof[k][0]; V.append({'y': (0, t, 0), 'x': (t, 0, 0), 'z': (0, 0, t)}[axis])
        for i in range(seg): F.append((k * seg + i, k * seg + (i + 1) % seg, c))
    m = trimesh.Trimesh(np.array(V, float) + np.array(at), np.array(F), process=False); m.merge_vertices(); m.update_faces(m.nondegenerate_faces()); trimesh.repair.fix_normals(m); return m

def to_m3(m): return m3.Manifold(m3.Mesh(np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.uint32)))
def from_m3(M): k = M.to_mesh(); return trimesh.Trimesh(np.array(k.vert_properties)[:, :3].astype(float), np.array(k.tri_verts), process=False)
def cut(m, tools):
    M = to_m3(m); assert M.status() == m3.Error.NoError, M.status()
    for t in tools: M = M - to_m3(t)
    return from_m3(M)
def slash(y, z0, z1, w, lean=.2126):      # the game's 12-degree slash shape (IDENTITY.md 5), in the side view
    d = (z1 - z0) * lean; return [(y, z0), (y + w, z0), (y + w + d, z1), (y + d, z1)]

# ---------- the gun ----------
def build():
    parts = []                                                   # (mesh, material, moves with the slide?)
    P = lambda m, mat, slide=False: parts.append((m, MAT[mat], slide))
    # SLIDE: a chunky bar, wide flat chamfers on top, the nose cut back like a blade stroke
    so = rounded(Polygon([(1.7, 6.95), (21.3, 6.95), (22.15, 8.1), (21.55, 10.75), (20.9, 11.2), (3.5, 11.2), (2.05, 10.2)]), .16, 2)
    def sb(m, n): return .62 if n[1] > .75 else .42 if n[1] > .3 else .26 if abs(n[0]) > .5 else .12
    slide = extrude(so, 1.55, sb, CHAMF, X0)
    tools = []
    # ejection port (right side + top): the brass barrel shows inside
    tools.append(extrude([(10.2, 9.35), (14.9, 9.35), (15.35, 11.6), (10.2, 11.6)], 1.2, .001, SOFT2, X0 + 1.02))
    # slash grooves: 6 at the back (to grab the slide), 3 long ones at the front (our signature cut), both sides
    for sd in (1, -1):
        for i in range(6): tools.append(extrude(slash(3.0 + i * .78, 7.55, 10.35, .36), .3, .001, SOFT2, X0 + sd * 1.72))
        for i in range(3): tools.append(extrude(slash(16.6 + i * 1.1, 8.2 + i * .0, 10.4, .55), .4, .001, SOFT2, X0 + sd * 1.72))
    tools.append(lathe([(18.5, 1.1), (24, 1.1)], 'y', (X0, 0, BORE), 20))        # the barrel's way out
    P(cut(slide, tools), 'steel', True)
    # top rib (brass, with the sights on it): the part you see most from the game camera
    P(extrude(rounded(Polygon([(4.6, 11.0), (9.7, 11.0), (9.7, 11.5), (4.75, 11.5)]), .08, 1), .58, .14, SOFT2, X0), 'brass', True)
    P(extrude(rounded(Polygon([(15.7, 11.0), (20.1, 11.0), (19.9, 11.5), (15.7, 11.5)]), .08, 1), .58, .14, SOFT2, X0), 'brass', True)
    # brass inlay line along each side, slashed ends
    for sd in (1, -1): P(extrude(slash(8.2, 7.45, 7.95, 7.9), .13, .07, SOFT2, X0 + sd * 1.52), 'brass', True)
    # sights: rear with a notch and two dots, front blade with one dot (HALO: "you")
    rs = extrude(rounded(Polygon([(2.95, 11.0), (5.0, 11.0), (4.7, 12.05), (3.35, 12.1)]), .12, 2), 1.05, .14, SOFT2, X0)
    P(cut(rs, [extrude([(2, 11.5), (6, 11.5), (6, 13), (2, 13)], .24, .001, SOFT2, X0)]), 'dark', True)
    P(extrude(rounded(Polygon([(18.5, 11.2), (20.4, 11.2), (19.9, 12.0), (18.9, 12.0)]), .1, 2), .24, .08, SOFT2, X0), 'dark', True)
    for dx in (-.58, .58): P(lathe([(3.0, .13), (3.25, .13)], 'y', (X0 + dx, .13, 11.68), 8), 'halo', True)
    P(lathe([(18.5, .13), (18.8, .13)], 'y', (X0, .08, 11.68), 8), 'halo', True)
    # BARREL + muzzle ring (a stepped brass collar with a dark bore)
    P(lathe([(9.8, .74), (9.9, .84), (19, .84), (22.4, .84)], 'y', (X0, 0, BORE), 20), 'bright')
    P(lathe([(20.0, .5), (23.6, .5), (23.75, .64), (23.75, .98), (23.55, 1.16), (23.05, 1.16), (22.9, 1.02), (22.65, 1.02), (22.5, 1.18), (21.75, 1.18), (21.75, .62)], 'y', (X0, 0, BORE), 20), 'brass')
    P(lathe([(21.0, .5), (21.05, .5)], 'y', (X0, 0, BORE), 20), 'dark')
    P(lathe([(20.5, .40), (22.15, .40), (22.3, .28), (22.3, .16), (21.9, .12)], 'y', (X0, 0, 7.62), 12), 'steel', True)
    # FRAME: dust cover + tang + grip core, one outline
    body = unary_union([Polygon([(1.2, 7.35), (1.55, 6.72), (3.4, 6.42), (6.6, 6.3), (7.45, 5.6), (7.45, 4.2), (7.15, 3.4), (6.55, 2.4), (6.05, 1.0), (5.45, -1.), (4.55, -4.2), (4.25, -5.5),
                              (8.3, -5.5), (8.95, -3.5), (9.7, -2.), (10.2, -.5), (10.7, 1.), (11.0, 2.4), (11.35, 3.6), (12.0, 5.1), (13.2, 5.45), (19.2, 5.55), (20.6, 6.2), (20.9, 7.0), (2.4, 7.0)])])
    P(extrude(rounded(body, .3, 2), 1.18, .3, ROUND, X0), 'frame')
    # dust-cover cheeks: wider front of the frame, with a slashed back end
    P(extrude(rounded(Polygon([(12.7, 5.75), (18.9, 5.85), (20.2, 6.35), (20.45, 6.9), (12.95, 6.9)]), .12, 2), 1.5, .2, CHAMF, X0), 'frame')
    # trigger guard
    g = Polygon([(10.6, 2.42), (16.0, 2.36), (17.65, 3.2), (18.3, 5.7), (11.4, 5.7)]).difference(rounded(Polygon([(11.2, 2.98), (15.7, 2.98), (16.75, 3.6), (17.0, 5.3), (16.9, 6.2), (12.0, 6.2)]), .4, 3))
    P(extrude(g.buffer(-.08, quad_segs=2).buffer(.16, quad_segs=2).buffer(-.08, quad_segs=2), .66, .17, SOFT2, X0), 'frame')
    # trigger: a curved brass blade
    tr = Polygon([(12.9, 5.8), (13.15, 4.7), (13.5, 3.9), (14.05, 3.2), (13.95, 3.05), (13.2, 3.5), (12.75, 4.3), (12.3, 5.8)])
    P(extrude(tr.buffer(.06, quad_segs=2), .38, .1, SOFT2, X0), 'brass')
    # GRIP PANELS: wine lacquer, raised, soft edges; a brass medallion and two screws
    gp = rounded(Polygon([(7.85, 3.9), (7.0, 2.2), (6.5, .9), (5.9, -1.1), (5.05, -4.1), (4.95, -4.85), (8.0, -4.85), (8.5, -3.5), (9.25, -2.), (9.75, -.5), (10.2, .9), (10.4, 2.2), (9.7, 3.9)]), .35, 2)
    for sd in (1, -1):
        P(extrude(gp, .34, .3, ROUND, X0 + sd * 1.26), 'lacquer')
        P(lathe([(-.1, .62), (.02, .62), (.1, .5), (.06, .42)], 'x', (X0 + sd * 1.62, 8.15, .9), 16) if sd > 0 else lathe([(.1, .62), (-.02, .62), (-.1, .5), (-.06, .42)], 'x', (X0 + sd * 1.62, 8.15, .9), 16), 'brass')
        P(lathe([(-.1, .25), (.04, .25), (.08, .18)], 'x', (X0 + sd * 1.6, 6.75, -4.1), 10) if sd > 0 else lathe([(.1, .25), (-.04, .25), (-.08, .18)], 'x', (X0 + sd * 1.6, 6.75, -4.1), 10), 'brass')
        # pins through the frame
        for y, z, r in ((12.35, 6.2, .24), (9.4, 5.2, .24)): P(lathe([(-.1, r), (.06, r), (.1, r * .7)] if sd > 0 else [(.1, r), (-.06, r), (-.1, r * .7)], 'x', (X0 + sd * 1.18, y, z), 10), 'bright')
    # magazine base: a brass foot
    P(extrude(rounded(Polygon([(3.95, -5.4), (8.45, -5.4), (8.75, -6.05), (8.4, -6.5), (3.75, -6.5), (3.55, -6.0)]), .18, 2), 1.5, .26, ROUND, X0), 'brass')
    # slide stop + safety (left side, by the thumb), magazine button
    P(extrude(rounded(Polygon([(8.6, 6.1), (12.2, 6.3), (12.2, 6.75), (9.2, 6.8), (8.5, 6.6)]), .1, 2), .16, .07, SOFT2, X0 - 1.26), 'bright')
    P(extrude(rounded(Polygon([(3.0, 6.75), (5.9, 6.7), (6.1, 7.15), (3.1, 7.35)]), .12, 2), .15, .07, SOFT2, X0 - 1.6), 'bright')
    P(lathe([(.1, .36), (-.06, .36), (-.12, .26)], 'x', (X0 - 1.2, 11.0, 3.95), 12), 'bright')
    # hammer: a ring behind the slide
    hm = Polygon([(2.6, 7.2), (1.25, 7.35), (.55, 8.6), (.75, 9.5), (1.55, 9.6), (2.0, 8.9), (2.6, 8.6)]).buffer(-.12).buffer(.12, quad_segs=2).difference(Polygon([(1.2, 8.35), (1.45, 8.35), (1.6, 8.75), (1.4, 9.1), (1.15, 9.0)]).buffer(.08, quad_segs=2))
    P(extrude(hm, .36, .12, SOFT2, X0), 'bright')
    return parts

# ---------- face-weighted normals ----------
def corner_normals(V, F, smooth=52.):
    """a normal per triangle corner. Triangles in one flat face count as one big face (its full area is the weight)"""
    m = trimesh.Trimesh(V, F, process=False); n = m.face_normals; A = m.area_faces
    key = np.unique(np.round(V * 2000).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1)
    par = np.arange(len(F))
    def find(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    K = key[F]; ed = {}
    for f, k in enumerate(K):
        for a, b in ((0, 1), (1, 2), (2, 0)): ed.setdefault((min(k[a], k[b]), max(k[a], k[b])), []).append(f)
    for fs in ed.values():
        for f in fs[1:]:
            if n[f] @ n[fs[0]] > .9998: par[find(f)] = find(fs[0])
    g = np.array([find(i) for i in range(len(F))]); GA = np.bincount(g, A, len(F))
    at = {}
    for f, k in enumerate(K):
        for c in range(3): at.setdefault(k[c], []).append(f)
    out = np.zeros((len(F), 3, 3)); cs = np.cos(np.radians(smooth))
    for f, k in enumerate(K):
        for c in range(3):
            s = np.zeros(3); seen = set()
            for h in at[k[c]]:
                if n[h] @ n[f] > cs and g[h] not in seen: seen.add(g[h]); s += n[h] * GA[g[h]]
            out[f, c] = s / max(np.linalg.norm(s), 1e-9)
    return out

def cull_hidden(V, F, rays=96, seed=1):
    """True for triangles that can be seen: some ray from some point on it gets out of the gun"""
    S = 100.; m = trimesh.Trimesh(V * S, F, process=False); R = RayMeshIntersector(m); rng = np.random.default_rng(seed)
    n = m.face_normals; vis = np.zeros(len(F), bool); T = m.vertices[F]
    for k in range(rays):
        b = rng.dirichlet((1, 1, 1), len(F)); p = (T * b[:, :, None]).sum(1); d = rng.normal(size=(len(F), 3)); d /= np.linalg.norm(d, axis=1)[:, None]
        d += n * 1.02; d /= np.linalg.norm(d, axis=1)[:, None]; vis |= R.intersects_first(p + n * .05, d) < 0
    return vis

def assemble():
    V, F, M, S, o = [], [], [], [], 0
    for m, mat, sl in build():
        V.append(m.vertices); F.append(m.faces + o); o += len(m.vertices); M += [mat] * len(m.faces); S += [sl] * len(m.faces)
    V, F, M, S = np.vstack(V), np.vstack(F), np.array(M), np.array(S)
    ar = trimesh.Trimesh(V, F, process=False).area_faces; k = ar > 1e-6; F, M, S = F[k], M[k], S[k]
    # the slide moves back when he fires, so judge the frame WITHOUT the slide and the slide WITH everything
    CN = np.zeros((len(F), 3, 3)); vis = np.zeros(len(F), bool)
    for sl in (False, True): CN[S == sl] = corner_normals(V, F[S == sl])
    vis[S] = cull_hidden(V, F)[S]; a = cull_hidden(V, F); moved = V.copy(); moved[np.unique(F[S])] -= [0, 2.6, 0]; vis |= a | cull_hidden(moved, F)
    return V, F[vis], M[vis], S[vis], CN[vis]

if __name__ == '__main__':
    V, F, M, S, N = assemble(); print('triangles', len(F), 'slide', S.sum(), 'size', (V.max(0) - V.min(0)).round(1))
    np.savez('/home/claude/gunwork/model.npz', V=V, F=F, M=M, S=S, N=N)
