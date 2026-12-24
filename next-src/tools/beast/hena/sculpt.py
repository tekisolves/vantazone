# HENA'S HEAD AND PAW, sculpted from nothing. No borrowed model: these shapes are the game's own.
#   python3 tools/beast/hena/sculpt.py public/hena.bin          (needs: numpy scipy scikit-image trimesh embreex fast-simplification)
# How: like clay. Soft lumps are melted together (a "distance field"), then skinned with triangles. The light on her uses the clay's true
# slope, not the triangles', which is why she looks round and not blocky even with few triangles.
#   HEAD   skull(), jaw()      metres. x = her left, y = up, z = forwards. (0,0,0) = where the neck joins
#   HORNS  antler()            reindeer horns: a main beam and its tines
#   PAW    paw()               palm, four toes and claws. The toes curl in the shader (src/world/hena/skin.js)
# What each corner carries: p, n, ao, kind (0 skin, with how much of it is lip and how much is inside the mouth; 1 gold, 2 horn, 3 tongue, 5 lid, 6 ear), face (snarl, brow inside, brow outside, mouth corner), part (jaw, upper lid, lower lid)
import sys, json, struct
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification, trimesh, scipy.spatial
V = lambda *a: np.array(a, float)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ell(p, c, r): q = (p - V(*c)) / V(*r); l = np.linalg.norm(q, axis=-1); g = np.linalg.norm(q / V(*r), axis=-1); return l * (l - 1) / np.maximum(g, 1e-6)
def cone(p, a, b, ra, rb):                                                # a rounded cone from a to b
    a, b = V(*a), V(*b); d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)
def path(p, pts):                                                         # a rounded, bending limb: [(x, y, z, radius), ...]
    out = None
    for a, b in zip(pts, pts[1:]): d = cone(p, a[:3], b[:3], a[3], b[3]); out = d if out is None else np.minimum(out, d)
    return out
def spline(pts, n):                                                       # the same points, joined by a smooth curve
    P = np.array(pts, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, n, endpoint=False): a, b, c, d = P[i-1:i+3]; out.append(.5 * (2*b + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t**3))
    return np.array(out + [P[-2]])
both = lambda f: (lambda p: smin(f(p), f(p * V(-1, 1, 1)), .03))          # left and right
EYE, EYE_R = V(.372, .395, .90), .165

def skull(p):
    m = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)
    d = ell(p, (0, .27, .22), (.50, .47, .66))                                                                   # the back of the head
    d = smin(d, cone(p, (0, -.16, -.75), (0, .06, .15), .52, .47), .25)                                          # into the neck
    d = smin(d, path(p, spline([(0, .43, .55, .33), (0, .35, 1.05, .275), (0, .20, 1.55, .215), (0, .175, 2.0, .19), (0, .20, 2.33, .175)], 5)), .17)  # the bridge of the nose: a long, slightly hollow line
    d = smin(d, path(m, spline([(.30, .06, .55, .24), (.235, .035, 1.05, .205), (.165, .01, 1.6, .165), (.135, .01, 2.05, .16), (.09, .03, 2.36, .15)], 5)), .11)  # upper lips
    d = smin(d, path(m, spline([(.36, .16, .98, .10), (.50, .10, .60, .165), (.55, .02, .12, .19), (.46, -.12, -.3, .2)], 5)), .12)                  # cheekbone, sweeping back
    for a, b in [((.50, .02, .34, .085), (.80, -.02, -.22, .006)), ((.46, -.16, .16, .075), (.70, -.28, -.36, .006))]: d = smin(d, path(m, spline([a, tuple((np.array(a) + np.array(b)) / 2 + V(.03, -.03, 0, .012)), b], 5)), .06)     # two cheek spurs
    d = smin(d, ell(m, (.100, .250, 2.40), (.112, .104, .165)), .075)                                            # nose: heavy, with flared nostrils
    for z, y, r in [(2.12, .365, .070), (1.88, .375, .062), (1.62, .40, .062), (1.34, .485, .066)]: d = smin(d, ell(p, (0, y, z), (r * 1.35, r, r * 1.6)), .06)      # knuckles of bone down the bridge
    for k in range(4): z = 1.44 + k * .165; d = smax(d, -path(m, spline([(.12, .37 - k * .02, z + .09, .006), (.215, .29 - k * .02, z, .024), (.262, .15, z - .08, .010)], 4)), .04)      # the snarl lines of an old animal: folds down both sides of the muzzle
    d = smin(d, path(m, spline([(.47, .30, .62, .03), (.60, .24, .36, .075), (.66, .26, .02, .055), (.78, .38, -.34, .006)], 5)), .05)                # a second ridge under the eye, sweeping back
    d = smin(d, path(m, spline([(.085, .43, 1.52, .032), (.205, .505, 1.17, .078), (.405, .575, .92, .128), (.565, .655, .48, .112), (.70, .82, .00, .066), (.82, 1.08, -.50, .006)], 6)), .055)  # brows: they start on the nose and sweep off the back like a wing
    d = smin(d, path(m, spline([(.0, .60, 1.0, .03), (.0, .72, .62, .07), (.0, .755, .2, .06), (0, .72, -.2, .02)], 5)), .1)                           # a low ridge on the forehead
    d = smax(d, -ell(m, (.40, .395, .945), (.205, .128, .235)), .05)                                              # eye socket: long, not round
    d = smax(d, -path(m, [(.125, .262, 2.545, .036), (.170, .225, 2.42, .034), (.185, .20, 2.30, .010)]), .03)     # nostrils: commas
    d = smax(d, -path(m, spline([(.30, .20, 1.30, .02), (.26, .17, 1.62, .034), (.225, .165, 1.95, .03), (.21, .16, 2.2, .01)], 5)), .07)              # the groove between nose and lip
    roof = path(p, spline([(0, -.13, .75, .16), (0, -.145, 1.3, .15), (0, -.14, 1.9, .125), (0, -.10, 2.28, .085)], 5)); d = smax(d, -roof, .035)     # inside of the mouth
    cut = (-.105 + .045 * np.sin((p[..., 2] - .55) * 3.6)) - p[..., 1]; d = smax(d, np.where(p[..., 2] > .5, cut, cut - (.5 - p[..., 2]) * 1.6), .045)  # the line of the lips: it rises, falls, and rises at the front
    return d
def jaw(p):
    m = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)
    d = path(m, spline([(.40, -.13, .22, .16), (.30, -.255, .65, .14), (.20, -.275, 1.2, .11), (.13, -.265, 1.75, .10), (.06, -.235, 2.14, .105)], 6))
    d = smin(d, path(p, spline([(0, -.29, .3, .22), (0, -.33, .9, .15), (0, -.32, 1.5, .10), (0, -.30, 2.0, .09)], 5)), .12)
    d = smin(d, ell(p, (0, -.31, 2.12), (.13, .10, .16)), .08)                                                    # chin
    floor = path(p, spline([(0, -.10, .5, .20), (0, -.125, 1.2, .155), (0, -.125, 1.8, .115), (0, -.10, 2.12, .075)], 5)); d = smax(d, -floor, .035)
    top = p[..., 1] - (-.128 + .045 * np.sin((p[..., 2] - .55) * 3.6)); return smax(d, np.where(p[..., 2] > .5, top, top - (.5 - p[..., 2]) * .8), .04)
def ear(p):
    m = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1); a, b = V(.50, .34, .10), V(1.02, .50, -.62); ax = (b - a) / np.linalg.norm(b - a); q = m - a; t = np.clip((q @ ax) / np.linalg.norm(b - a), 0, 1)
    n = np.cross(ax, V(0, 1, 0)); n /= np.linalg.norm(n); u = np.cross(n, ax); r = q - (t * np.linalg.norm(b - a))[..., None] * ax; w = .155 * np.sin(np.pi * np.clip(t * .82 + .18, 0, 1)) ** .8 + .004; x, y = r @ u, r @ n + .45 * (r @ u) ** 2 / .16 - .03 * np.sin(np.pi * t)
    along = np.maximum(np.abs(q @ ax - .5 * np.linalg.norm(b - a)) - .5 * np.linalg.norm(b - a), 0); return np.sqrt((np.maximum(np.abs(x) - w, 0)) ** 2 + y * y + along ** 2) - .022

def skin(f, lo, hi, step, tris):                                          # clay -> triangles, with the clay's own slope at every corner
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi - lo) / step).astype(int) + 1; ax = [lo[i] + np.arange(n[i]) * step for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1); D = np.concatenate([f(G[i:i+16]) for i in range(0, n[0], 16)]); v, t, _, _ = marching_cubes(D, 0, spacing=(step,) * 3); v += lo
    if len(t) > tris: v, t = fast_simplification.simplify(v.astype(np.float32), t.astype(np.int32), target_count=tris, agg=4); v = v.astype(float)
    for _ in range(3): v -= grad(f, v) * f(v)[:, None] * .8                # put every corner back exactly on the clay
    nrm = grad(f, v); face = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); flip = np.einsum('ij,ij->i', face, nrm[t].mean(1)) < 0; t[flip] = t[flip][:, ::-1]; return v, t, nrm
def grad(f, v, e=.004): g = np.stack([f(v + V(*(e * (np.arange(3) == i)))) - f(v - V(*(e * (np.arange(3) == i)))) for i in range(3)], -1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
def tube(pts, sides, n, end=True, flat=1.):                               # a smooth tube along a curve, with pointed ends
    C = spline(pts, n); P, R = C[:, :3], C[:, 3]; T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); u = np.cross(T[0], V(.3, .2, 1)); u /= np.linalg.norm(u); v, nr, t = [], [], []; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    for i in range(len(P)):
        u = u - T[i] * (u @ T[i]); u /= np.linalg.norm(u); w = np.cross(T[i], u); sl = (R[min(i+1, len(R)-1)] - R[max(i-1, 0)]) / max(L[min(i+1, len(R)-1)] - L[max(i-1, 0)], 1e-6)
        for k in range(sides): a = k / sides * 2 * np.pi; o = np.cos(a) * u + np.sin(a) * w * flat; v.append(P[i] + o * R[i]); q = o - T[i] * sl; nr.append(q / np.linalg.norm(q))
    for i in range(len(P) - 1):
        for k in range(sides): a, b = i * sides + k, i * sides + (k + 1) % sides; t += [[a, b, a + sides], [b, b + sides, a + sides]]
    v, nr, t = np.array(v), np.array(nr), np.array(t); f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); fl = np.einsum('ij,ij->i', f, nr[t].mean(1)) < 0; t[fl] = t[fl][:, ::-1]; return v, t, nr, np.repeat(L / L[-1], sides)

S = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); blob = lambda p, c, r: np.exp(-(((p - V(*c)) / V(*r)) ** 2).sum(-1))
class Heap:                                                               # everything that ends up in one mesh
    def __init__(s): s.v, s.n, s.t, s.k, s.face, s.part, s.uv, s.c = [], [], [], [], [], [], [], 0
    def add(s, v, t, n, kind, face=None, part=None, uv=None): m = len(v); s.v.append(v); s.n.append(n); s.t.append(np.asarray(t) + s.c); s.k.append(np.broadcast_to(np.asarray(kind, float), (m,))); s.face.append(np.zeros((m, 4)) if face is None else face); s.part.append(np.zeros((m, 3)) if part is None else np.broadcast_to(part, (m, 3))); s.uv.append(np.zeros((m, 2)) if uv is None else uv); s.c += m
    def done(s): return [np.concatenate(x) for x in (s.v, s.n, s.t, s.k, s.face, s.part, s.uv)]
def mirror(v, t, n): return v * V(-1, 1, 1), t[:, ::-1], n * V(-1, 1, 1)
def feel(p):                                                              # how much each corner takes part in each expression
    m = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], -1); snarl = np.clip(blob(m, (.17, .0, 1.85), (.16, .15, .48)) + .6 * blob(m, (.13, .22, 2.0), (.1, .1, .42)), 0, 1); bi = blob(m, (.24, .55, 1.12), (.17, .12, .26)); bo = blob(m, (.54, .69, .42), (.20, .24, .36)); return np.stack([snarl, bi, bo, blob(m, (.33, -.06, .85), (.15, .15, .28))], -1)

def head(tris=(9000, 3200)):
    H = Heap(); v, t, n = skin(skull, (-.98, -.78, -1.32), (.98, 1.05, 2.68), .019, tris[0]); m = np.abs(v[:, 0]); inside = S(.02, .06, -skullshell(v)) * (v[:, 2] > .55); lip = blob(np.stack([m, v[:, 1], v[:, 2]], -1), (.14, .24, 2.5), (.16, .13, .16)); lipline = S(.055, .015, np.abs(v[:, 1] - (-.105 + .045 * np.sin((v[:, 2] - .55) * 3.6)))) * (v[:, 2] > .62)
    soft = np.stack([np.maximum(lip, lipline * .8), inside], -1); jawish = .55 * blob(np.stack([m, v[:, 1], v[:, 2]], -1), (.42, -.16, .3), (.2, .13, .35)) * (v[:, 1] < .0); H.add(v, t, n, 0, feel(v), np.stack([jawish, 0 * m, 0 * m], -1), soft)
    v, t, n = skin(jaw, (-.75, -.72, -.1), (.75, .1, 2.42), .017, tris[1]); H.add(v, t, n, 0, None, (1, 0, 0), np.stack([.7 * S(-.21, -.15, v[:, 1]) * S(.5, .8, v[:, 2]), S(.1, .4, n[:, 1]) * S(0, .05, .25 - .06 * v[:, 2] - np.abs(v[:, 0])) * S(.35, .5, v[:, 2])], -1))
    v, t, n = skin(ear, (-1.12, .1, -.75), (1.12, .72, .3), .014, 1500); H.add(v, t, n, 6, None, None, np.stack([S(.1, -.6, v[:, 2]), 0 * v[:, 2]], -1))
    # TEETH: gold, slender, a little uneven. The four long ones show even with her mouth shut
    lipy = lambda z: -.105 + .045 * np.sin((z - .55) * 3.6)
    for z, x, l, r in [(2.30, .045, .045, .018), (2.27, .095, .055, .020), (2.14, .150, .40, .058), (1.94, .165, .12, .027), (1.80, .185, .24, .044), (1.56, .195, .12, .027), (1.36, .215, .13, .028), (1.16, .235, .10, .026)]:
        a = tube([(x, lipy(z) + .055, z, r), (x + .008, lipy(z) - l * .45, z + .004, r * .8), (x - .004, lipy(z) - l, z - .03 * l / .2, .003)], 6, 3); [H.add(q[0], q[1], q[2], 1, feel(q[0])) for q in (a[:3], mirror(*a[:3]))]
    for z, x, l, r in [(2.13, .045, .09, .020), (2.04, .112, .33, .050), (1.86, .135, .10, .024), (1.66, .155, .115, .025), (1.46, .175, .10, .024), (1.26, .195, .10, .024)]:
        a = tube([(x, lipy(z) - .085, z, r), (x + .012, lipy(z) - .02 + l * .4, z, r * .8), (x + .008, lipy(z) - .02 + l, z - .03, .003)], 6, 3); [H.add(q[0], q[1], q[2], 1, None, (1, 0, 0)) for q in (a[:3], mirror(*a[:3]))]
    a = tube([(0, -.24, .7, .13), (0, -.215, 1.2, .125), (0, -.20, 1.65, .10), (0, -.175, 1.95, .05), (0, -.165, 2.03, .008)], 10, 4, flat=1.); a[0][:, 1] = -.2 + (a[0][:, 1] + .2) * .35; H.add(a[0], a[1], a[2], 3, None, (1, 0, 0), np.full((len(a[0]), 2), 1.))   # tongue
    # EYELIDS: two shells round each eye that turn on the eye itself, so they never sink into it
    for up in (1, 0):
        th = np.linspace(-.06, 1., 8) * np.pi * .52; ph = np.linspace(-1.05, 1.05, 13) * np.pi / 2; v = np.array([[np.sin(b) * np.cos(a), np.sin(a) * (1 if up else -1), np.cos(b) * np.cos(a)] for a in th for b in ph]); t = [[i * 13 + k, i * 13 + k + 1, i * 13 + k + 13] for i in range(7) for k in range(12)] + [[i * 13 + k + 1, i * 13 + k + 14, i * 13 + k + 13] for i in range(7) for k in range(12)]; t = np.array(t); f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); fl = np.einsum('ij,ij->i', f, v[t].mean(1)) < 0; t[fl] = t[fl][:, ::-1]
        edge = np.repeat(np.linspace(0, 1, 8), 13); R = turn(EYE_OUT); w = (v @ R.T); q = EYE + w * EYE_R * 1.075; [H.add(a, b, c, 5, None, (0, up, 1 - up), np.stack([edge, edge], -1)) for a, b, c in ((q, t, w), mirror(q, t, w))]
    # HORNS: reindeer. A long beam that goes back, out and up again, a brow tine that reaches forward, and tines off the back of the beam
    beam = [(.235, .60, .30, .098), (.36, .94, .02, .090), (.60, 1.32, -.34, .080), (.88, 1.78, -.50, .068), (1.02, 2.28, -.40, .052), (.98, 2.72, -.12, .034), (.86, 3.02, .14, .006)]
    for pts, sd, k in [(beam, 9, 6), ([(.30, .78, .15, .06), (.37, 1.02, .42, .052), (.40, 1.30, .66, .038), (.38, 1.56, .80, .005)], 7, 5), ([(.58, 1.28, -.31, .056), (.72, 1.44, -.62, .045), (.84, 1.70, -.92, .030), (.88, 1.96, -1.08, .005)], 7, 5), ([(.92, 1.90, -.50, .050), (1.14, 2.08, -.66, .040), (1.32, 2.36, -.72, .024), (1.38, 2.60, -.68, .004)], 7, 5), ([(1.02, 2.36, -.36, .040), (1.12, 2.62, -.42, .030), (1.18, 2.90, -.36, .004)], 6, 5)]:
        a = tube(pts, sd, k); U = np.stack([a[3], np.tile(np.arange(sd) / sd, len(a[0]) // sd)], -1); H.add(a[0], a[1], a[2], 2, None, None, U); b = mirror(*a[:3]); H.add(*b, 2, None, None, U)
    # BEAST: gold spines down the bridge and over the brows, a ruff of horn round the jaw, a row of hooks under it
    def spike(pts, kind, part=None, sd=6, k=4):
        a = tube(pts, sd, k); U = np.stack([a[3], np.tile(np.arange(sd) / sd, len(a[0]) // sd)], -1); return a, kind, part, U
    def put(a, kind, part, U, both_=True): [H.add(q[0], q[1], q[2], kind, None, part, U if kind == 2 else None) for q in ((a[:3], mirror(*a[:3])) if both_ else (a[:3],))]
    for z, y, l in [(1.90, .43, .10), (1.64, .455, .13), (1.36, .54, .17), (1.06, .66, .22), (.72, .77, .28), (.36, .79, .17)]: put(*spike([(0, y - .06, z + .03, .040 + l * .10), (0, y + l * .45, z - l * .30, .030 + l * .06), (0, y + l * .8, z - l * 1.1, .003)], 1), both_=False)
    for (x, y, z), l in [((.40, .66, .84), .20), ((.55, .74, .54), .28), ((.67, .84, .20), .36)]: put(*spike([(x, y - .05, z, .044), (x + l * .22, y + l * .42, z - l * .35, .034), (x + l * .34, y + l * .62, z - l * 1.15, .003)], 1))
    for (x, y, z), d, l, r in [((.58, .14, .18), (.62, .30, -.85), .85, .085), ((.60, -.02, .10), (.72, .02, -.80), 1.0, .090), ((.55, -.18, .10), (.66, -.24, -.80), .90, .080), ((.46, -.32, .16), (.46, -.52, -.76), .70, .066)]:
        c = V(x, y, z); D = V(*d); put(*spike([(*c, r), (*(c + D * l * .45 + V(.05, 0, 0)), r * .72), (*(c + D * l * .82 + V(.02, .06, -.02)), r * .40), (*(c + D * l + V(-.02, .16, .0)), .004)], 2, None, 7, 4))
    for z, x, l in [(1.95, .10, .13), (1.66, .15, .17), (1.36, .19, .21), (1.05, .235, .26), (.74, .29, .32)]: put(*spike([(x, -.31, z, .040), (x + .03, -.36 - l * .5, z - l * .35, .030), (x + .035, -.36 - l * .72, z - l * 1.1, .003)], 2, (1, 0, 0), 6, 3))
    return H.done()
EYE_OUT = V(.80, .10, .60)                                                # which way each eye looks when it looks straight ahead
def turn(d): d = d / np.linalg.norm(d); x = np.cross(V(0, 1, 0), d); x /= np.linalg.norm(x); y = np.cross(d, x); return np.stack([x, y, d], 1)
def skullshell(p): return path(p, spline([(0, -.13, .75, .17), (0, -.145, 1.3, .16), (0, -.14, 1.9, .135), (0, -.10, 2.28, .095)], 5)) * -1 * -1

# PAW: palm at (0,0,0), toes reach along +z, back of the paw is up. part = (which toe 0..3, how far along the toe 0..1, 0)
TOES = [(-.15, .0, .02, -.42), (-.055, .02, .10, -.10), (.06, .02, .10, .14), (.145, -.02, -.04, .85)]     # x, y, z of each knuckle, and how far it splays (radians). The last is the thumb
def paw():
    H = Heap(); f = lambda p: smin(smin(ell(p, (0, .01, -.05), (.245, .135, .245)), cone(p, (0, .03, -.36), (0, .02, -.1), .165, .165), .1), np.minimum.reduce([ell(p, (x, y + .015, z), (.108, .108, .125)) for x, y, z, _ in TOES]), .05); v, t, n = skin(f, (-.34, -.2, -.52), (.34, .22, .32), .016, 900); H.add(v, t, n, 0)
    for i, (x, y, z, a) in enumerate(TOES):
        L = .52 if i < 3 else .40; d = V(np.sin(a), 0, np.cos(a)); at = lambda s, h=0: V(x, y + h, z) + d * s * L
        q = tube([(*at(-.05), .104), (*at(.22, .035), .092), (*at(.45, .035), .106), (*at(.72, .03), .086), (*at(1., .015), .090), (*at(1.12, .0), .04)], 9, 4); s = ((q[0] - V(x, y, z)) @ d) / L; H.add(q[0], q[1], q[2], 0, None, np.stack([np.full(len(s), i), np.clip(s, 0, 1.0), 0 * s], -1))
        q = tube([(*at(.92, .02), .080), (*at(1.16, .055), .083), (*at(1.44, .035), .066), (*at(1.72, -.05), .038), (*at(1.92, -.18), .003)], 7, 4); H.add(q[0], q[1], q[2], 1, None, np.stack([np.full(len(q[0]), i), np.ones(len(q[0])), 0 * q[3]], -1), np.stack([q[3], q[3]], -1))
    return H.done()

def lighter(H, tris):                                                      # the same shape with fewer triangles, for phones. Each corner takes its paint from the nearest old one
    v, n, t, *rest = H; w, q = fast_simplification.simplify(v.astype(np.float32), t.astype(np.int32), target_count=tris, agg=3); near = scipy.spatial.cKDTree(v + n * 1e-4).query(w)[1]; q = q.astype(int); f = np.cross(w[q[:, 1]] - w[q[:, 0]], w[q[:, 2]] - w[q[:, 0]]); back = np.einsum('ij,ij->i', f, n[near][q].mean(1)) < 0; q[back] = q[back][:, ::-1]; print('  turned round:', back.sum(), 'of', len(q)); return (w.astype(float), n[near], q, *[r[near] for r in rest])

# THE HEAD PIECE of her harness. It is laid on the clay itself, so it fits her and nobody else. kind 1 = gold, 7 = silk (u across, v along)
def top(x, z, lo=.2, hi=1.3):                                             # how high her skull is at this point
    x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float)); a, b = np.full(x.shape, lo), np.full(x.shape, hi)
    for _ in range(26): m = (a + b) / 2; d = skull(np.stack([x, m, z], -1)); a = np.where(d < 0, m, a); b = np.where(d < 0, b, m)
    return (a + b) / 2
def tackle():
    H = Heap(); nx, nz = 11, 13; gx, gz = np.meshgrid(np.linspace(-1, 1, nx), np.linspace(0, 1, nz)); X = gx * (.33 - .10 * gz ** 2 - .05 * (1 - gz) ** 3); Z = .13 - .80 * gz - .05 * np.abs(gx) ** 2 * (1 - 2 * gz); Y = top(X, Z)
    edge = np.maximum(np.abs(gx) ** 6, np.abs(gz * 2 - 1) ** 10); Y = Y + .040 - .034 * edge; v = np.stack([X, Y, Z], -1).reshape(-1, 3); t = np.array([[i * nx + k, (i + 1) * nx + k, i * nx + k + 1] for i in range(nz - 1) for k in range(nx - 1)] + [[i * nx + k + 1, (i + 1) * nx + k, (i + 1) * nx + k + 1] for i in range(nz - 1) for k in range(nx - 1)])
    f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); fl = f[:, 1] < 0; t[fl] = t[fl][:, ::-1]; n = np.zeros_like(v); f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); [np.add.at(n, t[:, k], f) for k in range(3)]; n /= np.linalg.norm(n, axis=1, keepdims=True); H.add(v, t, n, 7, None, None, np.stack([gx.ravel(), gz.ravel()], -1))
    y = float(top(.27, .16)); hoop = [(-.285, y - .05, .15, .030), (-.255, y + .15, .135, .027), (-.15, y + .33, .115, .030), (0, y + .38, .105, .034), (.15, y + .33, .115, .030), (.255, y + .15, .135, .027), (.285, y - .05, .15, .030)]; a = tube(hoop, 8, 5); H.add(a[0], a[1], a[2], 1)
    for s in (-1, 1):                                                     # two cords of silk from the hoop, back over the skull and away under the mane
        z = np.linspace(.14, -.62, 7); x = .285 + .09 * np.sin(np.linspace(0, 2.4, 7)); a = tube([(s * p, float(top(p, q)) + .012, q, .024) for p, q in zip(x, z)], 6, 3); H.add(a[0], a[1], a[2], 7, None, None, np.stack([np.zeros(len(a[0])), a[3] * 2], -1))
        c = V(s * .285, y - .02, .15); a = tube([(*(c + V(0, .05 * np.sin(q), .05 * np.cos(q))), .014) for q in np.linspace(0, 6.6, 9)], 5, 2); H.add(a[0], a[1], a[2], 1)
    return H.done()

def shade(v, n, t, reach, rays=48):                                       # baked shade: how much sky each corner can see
    m = trimesh.Trimesh(v, t, process=False); rng = np.random.default_rng(4); d = rng.normal(size=(rays, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); o = v + n * .012; hit = np.zeros(len(v)); tot = np.zeros(len(v))
    for k in d:
        up = np.where((n @ k)[:, None] < 0, -k, k); w = np.abs(n @ k); loc, ri, _ = m.ray.intersects_location(o, up, multiple_hits=False); far = np.full(len(v), 9.); far[ri] = np.linalg.norm(loc - o[ri], axis=1); hit += w * np.clip(1 - far / reach, 0, 1); tot += w
    return 1 - hit / tot
def pack(name, H, reach):
    v, n, t, k, face, part, uv = H; ao = shade(v, n, t, reach); print(name, len(t), 'triangles', len(v), 'corners'); return dict(p=v, n=n, a=np.concatenate([ao[:, None], k[:, None], uv], 1), face=face, part=part), t
if __name__ == '__main__':
    lo = '--lite' in sys.argv; meta, blob_ = {}, b''
    for name, H, reach in [('head', head(), .5), ('headLite', head((3000, 1000)), .5), ('paw', paw(), .25), ('pawLite', lighter(paw(), 1050), .25), ('headInk', lighter(head((3000, 1000)), 5600), .5), ('tackle', tackle(), .3)]:
        A, t = pack(name, H, reach); meta[name] = {'n': len(A['p']), 'tris': len(t), 'at': {}}
        for key, arr in list(A.items()) + [('i', t)]:
            arr = np.asarray(arr); s = 1 if key == 'i' else (2000 if key == 'p' else 100 if key in 'a' else 10000 if key in ('n', 'face') else 5000); raw = arr.astype('<u2') if key == 'i' else np.clip(np.round(arr * s), -32767, 32767).astype('<i2'); raw = raw.tobytes(); raw += b'\0' * (-len(raw) % 4); meta[name]['at'][key] = [len(blob_), arr.size, arr.shape[1], s]; blob_ += raw
    meta['ridge'] = [[round(float(z), 3), round(float(top(.10, z)) + .035, 4)] for z in np.linspace(.25, -.95, 13)]; meta['crown'] = [0, float(top(0, -.10)) + .03, -.10]; y = float(top(.27, .16)); meta['hoop'] = [.12, y + .36, .11]; meta['eye'] = {'at': EYE.tolist(), 'r': EYE_R, 'out': EYE_OUT.tolist()}; h = json.dumps(meta).encode(); h += b' ' * (-len(h) % 4); open(sys.argv[1], 'wb').write(struct.pack('<I', len(h)) + h + blob_); print('wrote', sys.argv[1], 4 + len(h) + len(blob_), 'bytes')
