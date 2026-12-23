"""THE RUNNER v2, step 1: his body and his head -> gunwork/hero2.npz, public/hero_r.glb, public/face_paint.webp

    python3 body.py ; python3 runner2_body.py

THE BODY  the same skeleton and the same skin, let out round every bone (BUILD): deep chest, thick arms, straight solid waist. Nothing about how he moves changes.
THE HEAD  is new. The old one had 590 triangles, and nearly 3,000 went on brows and hidden hair. Here the skull is kept, and the forms are put on it the way a sculptor
          blocks a head: brow ridge, sockets, nose wedge with its two wings, muzzle, lips, chin, jaw corners. Then it is cut down to a game mesh.
THE FACE  is DRAWN on it: brows, lids, eyes, moustache, beard, hairline, razor lines, a few ink lines. That is how it's done:
          - Spider-Verse (Sony Imageworks): lines drawn on the face, separate from the form under them; a model without them looks unfinished
          - Guilty Gear Xrd (Motomura, GDC 2015): clean planes on the face, features as crisp drawn shapes, not as shading
          He is young: no wrinkles, full cheeks, clear skin. The weight is in the brows and the heavy lids."""
import numpy as np, igl, trimesh, cv2, fast_simplification, cairo, os, pygltflib as G
from scipy.ndimage import gaussian_filter, distance_transform_edt
from skimage.measure import marching_cubes
HERE = os.path.dirname(os.path.abspath(__file__)); PUB = HERE + '/../../public/'; W = '/home/claude/gunwork/'
H = np.load(W + 'hero.npz'); V, F, R, J, WT = H['V'].astype(float), H['F'].astype(np.int64), H['R'], H['J'], H['W'].astype(float); NAMES = list(H['names']); B = {n: i for i, n in enumerate(NAMES)}; JP = np.linalg.inv(H['IB'])[:, :3, 3]
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))

# ================= THE BODY =================
# bone: (which way it runs, how much thicker side to side / top to bottom, how much front to back)
BUILD = {'pelvis': ('y', 1.15, 1.13), 'spine_01': ('y', 1.27, 1.20), 'spine_02': ('y', 1.28, 1.19), 'spine_03': ('y', 1.19, 1.17), 'neck_01': ('y', 1.20, 1.14), 'clavicle': ('y', 1.13, 1.16), 'upperarm': ('x', 1.27, 1.27), 'lowerarm': ('x', 1.22, 1.22), 'hand': ('x', 1.04, 1.04), 'thigh': ('y', 1.18, 1.17), 'calf': ('y', 1.16, 1.15), 'foot': ('y', 1.05, 1.0), 'ball': ('y', 1.05, 1.0)}
def deform(P, w):
    """let a point out round the bones it hangs on. The same function is used for his clothes, so a garment made for the old body fits the new one"""
    out = P.copy()
    for n, b in B.items():
        k = BUILD.get(n) or BUILD.get(n[:-2]); ww = w[:, b]
        if k is None or not (ww > 0).any(): continue
        ax, s1, s2 = k; c = JP[b] * ([0, 1, 1] if n.startswith('clav') else [1, 1, 1])
        if n.startswith(('spine', 'pelvis', 'clav', 'neck')): c = np.array([0, c[1], -.022])
        d = P - c; o = np.zeros_like(P)
        if ax == 'y': o[:, 0] = d[:, 0] * (s1 - 1); o[:, 2] = d[:, 2] * (s2 - 1)
        else: o[:, 1] = d[:, 1] * (s1 - 1); o[:, 2] = d[:, 2] * (s2 - 1)
        out += o * ww[:, None]
    return out
dense = lambda j, w: (lambda A: (np.add.at(A, (np.arange(len(j))[:, None], j), w), A / A.sum(1, keepdims=True))[1])(np.zeros((len(j), len(NAMES))))
BW = dense(J, WT); V2 = deform(V, BW)

# ================= THE HEAD =================
HS, HC = 1.045, np.array([0, 1.600, -.017])                                     # a touch larger, to sit right on the wider shoulders
SKH = F[(R[F] == 0).all(1) & (V[F][:, :, 1].max(1) > 1.50) & (np.abs(V[F][:, :, 0]).max(1) < .16)]
def head():
    c = .0024; lo, hi = np.array([-.0012, 1.478, -.135]), np.array([.118, 1.835, .140]); ax = [np.arange(lo[k], hi[k], c) for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); sh = P.shape[:3]
    d = np.asarray(igl.signed_distance(P.reshape(-1, 3), V, SKH, igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0]).reshape(sh); full = np.concatenate([d[::-1][:-1], d], 0); g = gaussian_filter(full, .0052 / c)[len(d) - 1:]; g = g + .0016      # (smoothed planes: the mirror half is there so the middle line stays round)
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; ax_ = np.abs(x)
    ell = lambda C, r: (lambda q: (q - 1) * min(r))(np.sqrt(((ax_ - C[0]) / r[0]) ** 2 + ((y - C[1]) / r[1]) ** 2 + ((z - C[2]) / r[2]) ** 2))
    def cap(a, b, ra, rb):
        a, b = np.array(a), np.array(b); ab = b - a; q = np.stack([ax_, y, z], -1) - a; t = np.clip((q @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(q - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
    smin = lambda a, b, k: np.minimum(a, b) - np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k); smax = lambda a, b, k: -smin(-a, -b, k); f = g
    f = smin(f, ell((.049, 1.677, .040), (.019, .013, .022)), .014)              # cheekbone, soft: he is young
    f = smin(f, ell((.036, 1.644, .050), (.020, .024, .022)), .014)              # full cheek
    f = smin(f, ell((.0485, 1.622, .004), (.0135, .021, .028)), .012)              # jaw corner: square
    f = smin(f, cap((.0520, 1.6080, .0020), (.0200, 1.5930, .0700), .0095, .0100), .008)   # the jaw line, straight from the corner to the chin
    f = smin(f, ell((0, 1.632, .076), (.031, .021, .0195)), .016)                # the muzzle the mouth sits on
    f = smin(f, ell((0, 1.595, .078), (.0225, .0130, .0165)), .010)               # chin: broad
    f = smin(f, cap((.010, 1.7165, .0800), (.047, 1.7235, .0635), .0105, .0085), .012)   # brow ridge: heavy, low at the nose
    f = smax(f, -ell((.0325, 1.6995, .0945), (.0205, .0098, .0165)), .008)       # the socket under it
    f = smin(f, ell((.0325, 1.6985, .0615), (.0185, .0125, .0170)), .004)        # the eye itself, a gentle bulge (the eye is drawn on it)
    f = smin(f, cap((0, 1.7120, .0800), (0, 1.6640, .0985), .0085, .0105), .010)  # nose: bridge
    f = smin(f, ell((0, 1.6585, .1010), (.0135, .0115, .0135)), .007)            #   tip: round
    f = smin(f, ell((.0150, 1.6545, .0905), (.0092, .0080, .0115)), .0055)       #   wings: broad
    f = smax(f, -ell((.0085, 1.6470, .0980), (.0045, .0040, .0060)), .003)       #   nostrils
    f = smin(f, cap((.003, 1.6362, .0950), (.0245, 1.6305, .0815), .0052, .0032), .005)  # upper lip
    f = smin(f, cap((0, 1.6235, .0935), (.0200, 1.6262, .0815), .0068, .0038), .005)     # lower lip: full
    f = smax(f, -cap((0, 1.6298, .1035), (.0275, 1.6278, .0855), .0022, .0014), .002)    # the line between them
    f = smax(f, -ell((0, 1.6115, .1030), (.018, .0045, .0110)), .006)            # the dip under the lip
    ear = np.sqrt(((ax_ - .0800 + .35 * (z + .022)) / .0085) ** 2 + ((y - 1.6880 + .22 * (z + .03)) / .0300) ** 2 + ((z + .0290) / .0185) ** 2) * .0085 - .0085; ear = smax(ear, -(np.sqrt(((ax_ - .0905 + .35 * (z + .022)) / .0070) ** 2 + ((y - 1.6920) / .0190) ** 2 + ((z + .0265) / .0105) ** 2) * .0070 - .0070), .002); f = smin(f, ear, .010)
    f = np.maximum(f, 1.492 - y); f = np.concatenate([f[::-1][:-1], f], 0); org = np.array([ax[0][0] - (len(ax[0]) - 1) * c, lo[1], lo[2]]); v, t, _, _ = marching_cubes(np.pad(f, 1, constant_values=1).astype(np.float32), 0, spacing=(c,) * 3); v = v - c + org; v[:, 0] -= (v[:, 0].max() + v[:, 0].min()) / 2
    m = trimesh.Trimesh(v, t, process=True); t = m.faces if m.volume > 0 else m.faces[:, ::-1]; return np.array(m.vertices), np.array(t)
hv, hf = head()
q = fast_simplification.simplify(hv.astype(np.float32), hf.astype(np.int32), target_count=4600, agg=3); hv, hf = np.array(q[0], float), np.array(q[1]).astype(np.int64)    # (a game mesh: flat places lose triangles first, so the features keep theirs)

# ================= THE DRAWING =================
# One picture, two views side by side: his face from the front (left half) and his head from the side (right half, used for both sides). The shader
# (style/toon.js FACE) lays them on the head like a slide projector would. Written in metres on the head itself, so a line sits exactly where the form is.
S = 1024 / .26
class Pen:
    def __init__(s, ox, oy, flip=1): s.sf = cairo.ImageSurface(cairo.FORMAT_ARGB32, 1024, 1024); s.c = cairo.Context(s.sf); s.ox, s.oy = ox, oy; s.c.set_antialias(cairo.ANTIALIAS_BEST)
    def pt(s, p): return ((p[0] - s.ox) * S, (s.oy - p[1]) * S)
    def col(s, h, a=1.): h = h.lstrip('#'); s.c.set_source_rgba(*[int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], a)
    def path(s, P, close=True, tight=.5):
        """a smooth line through the points (Catmull-Rom). A point written twice is a sharp corner"""
        P = [np.array(p, float) for p in P]; n = len(P); s.c.new_path(); s.c.move_to(*s.pt(P[0])); m = n if close else n - 1
        for i in range(m):
            a, b = P[i], P[(i + 1) % n]
            if np.allclose(a, b): continue
            p0 = P[(i - 1) % n] if close or i else a; p3 = P[(i + 2) % n] if close or i + 2 < n else b
            s.c.curve_to(*s.pt(a + (b - p0) * tight / 3), *s.pt(b - (p3 - a) * tight / 3), *s.pt(b))
        if close: s.c.close_path()
    def fill(s, P, h, a=1., tight=.5): s.path(P, True, tight); s.col(h, a); s.c.fill()
    def ink(s, P, w, h='#160d0d', a=1., taper=(.15, .1)):
        """a brush line: thin where it starts and ends, full in the middle (w = its widest, metres)"""
        P = np.array(P, float); t = np.linspace(0, 1, len(P)); u = np.linspace(0, 1, 40); from scipy.interpolate import PchipInterpolator as I
        q = np.stack([I(t, P[:, 0])(u), I(t, P[:, 1])(u)], 1) if len(P) > 2 else P[0] + (P[1] - P[0]) * u[:, None]; d = np.gradient(q, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9; n = np.stack([-d[:, 1], d[:, 0]], 1)
        ww = w / 2 * (taper[0] + (1 - taper[0]) * np.clip(u / .35, 0, 1) ** .7) * (taper[1] + (1 - taper[1]) * np.clip((1 - u) / .45, 0, 1) ** .8); poly = np.r_[q + n * ww[:, None], (q - n * ww[:, None])[::-1]]; s.c.new_path(); [s.c.line_to(*s.pt(p)) for p in poly]; s.c.close_path(); s.col(h, a); s.c.fill()
    def dot(s, p, r, h, a=1., sx=1.): s.c.save(); s.c.translate(*s.pt(p)); s.c.scale(r * S * sx, r * S); s.c.arc(0, 0, 1, 0, 7); s.c.restore(); s.col(h, a); s.c.fill()
    def get(s): a = np.ndarray((1024, 1024, 4), np.uint8, s.sf.get_data()).astype(float); al = a[..., 3:] / 255; return np.dstack([np.where(al > 0, a[..., :3] / np.maximum(al, 1e-6), 0), a[..., 3]])
HAIR, INK, SHADE, WARM = '#15100f', '#170d0c', '#3d1f17', '#7a3527'
def front():
    p = Pen(-.13, 1.825); rng = np.random.default_rng(3)
    for s in (1, -1):
        m = lambda P: [(s * x, y) for x, y in P]
        # soft drawn shade: one flat step, hard-edged, like the sheet. Under the brow, beside the nose, under the lip and the cheekbone
        p.fill(m([(.010, 1.7125), (.024, 1.7100), (.044, 1.7115), (.054, 1.7060), (.047, 1.7035), (.030, 1.7060), (.014, 1.7035), (.0115, 1.6900), (.0085, 1.7000)]), SHADE, .40)
        p.fill(m([(.0120, 1.6900), (.0135, 1.6720), (.0225, 1.6590), (.0245, 1.6520), (.0215, 1.6500), (.0170, 1.6600), (.0105, 1.6720)]), SHADE, .26)
        # THE EYE: heavy straight upper lid that cuts the iris, white clear on both sides, the iris small and dark: he looks at you from under it
        eye = [(.0205, 1.6952), (.0205, 1.6952), (.0265, 1.6982), (.0370, 1.6988), (.0465, 1.6975), (.0480, 1.6965), (.0480, 1.6965), (.0420, 1.6930), (.0320, 1.6915), (.0245, 1.6930)]
        p.fill(m(eye), '#e6ddd0'); p.c.save(); p.path(m(eye)); p.c.clip()
        p.dot((s * .0335, 1.6972), .0062, '#2e1a11'); p.dot((s * .0335, 1.6972), .0047, '#4d2e1c'); p.dot((s * .0335, 1.6972), .0026, '#0d0808'); p.fill(m([(.018, 1.7030), (.050, 1.7030), (.050, 1.6992), (.036, 1.6998), (.020, 1.6972)]), SHADE, .55); p.dot((.0335 - .0018, 1.6985) if s > 0 else (-.0335 - .0018, 1.6985), .0011, '#ffffff', .95); p.c.restore()
        p.fill(m([(.0185, 1.6935), (.0185, 1.6935), (.0250, 1.7006), (.0372, 1.7022), (.0480, 1.6998), (.0525, 1.6955), (.0525, 1.6955), (.0468, 1.6966), (.0370, 1.6978), (.0268, 1.6970)]), INK)     # the lid: a thick brush stroke, flicked out at the corner
        p.ink(m([(.0240, 1.6920), (.0330, 1.6900), (.0440, 1.6925)]), .0010, INK, .75); p.ink(m([(.0215, 1.7030), (.0320, 1.7062), (.0455, 1.7050)]), .0011, INK, .70)
        p.ink(m([(.0225, 1.6862), (.0310, 1.6832), (.0395, 1.6845)]), .0010, WARM, .55)                                     # the one line under the eye: a little tired, not old
        # THE BROW: thick, straight, dropping hard to the nose
        p.fill(m([(.0080, 1.7090), (.0080, 1.7090), (.0085, 1.7210), (.0240, 1.7285), (.0410, 1.7330), (.0520, 1.7300), (.0600, 1.7190), (.0600, 1.7190), (.0500, 1.7205), (.0400, 1.7202), (.0240, 1.7150)]), HAIR)
        for k in range(7): x = .013 + k * .0065; p.ink(m([(x, 1.7205 + .0008 * k), (x + .0050, 1.7285 + .0004 * k - .0012 * max(0, k - 4))]), .0016, HAIR)     # a few hairs breaking the top edge
        p.ink(m([(.0058, 1.7230), (.0050, 1.7150), (.0066, 1.7085)]), .0011, INK, .55)                                      # the frown, one short line each side
        # THE NOSE: wing, nostril, and one line down the shaded side only
        p.ink(m([(.0195, 1.6625), (.0248, 1.6570), (.0238, 1.6500), (.0185, 1.6480)]), .0013, INK, .70); p.fill(m([(.0040, 1.6468), (.0080, 1.6492), (.0112, 1.6482), (.0115, 1.6470), (.0085, 1.6460)]), INK, .85)
        # MOUSTACHE: full, parted in the middle, dropping past the corners of the mouth. Jagged underneath, like cut hair
        p.fill(m([(.0008, 1.6430), (.0008, 1.6430), (.0075, 1.6468), (.0165, 1.6452), (.0275, 1.6395), (.0345, 1.6300), (.0362, 1.6200), (.0362, 1.6200), (.0318, 1.6235), (.0275, 1.6300), (.0275, 1.6300), (.0225, 1.6322), (.0150, 1.6342), (.0070, 1.6354), (.0008, 1.6348), (.0008, 1.6348)]), HAIR)
        # mouth: full lips, corners straight, a hint down
        p.ink(m([(0, 1.6298), (.0100, 1.6303), (.0200, 1.6292), (.0275, 1.6275)]), .0024, INK, 1., (.9, .1))
        # BEARD: a full chin beard, joined to the patch under the lip, coming down to a blunt point with a few hairs breaking the edge
        p.fill(m([(0, 1.6085), (0, 1.6085), (.0075, 1.6075), (.0160, 1.6090), (.0232, 1.6065), (.0262, 1.5990), (.0250, 1.5900), (.0205, 1.5810), (.0120, 1.5735), (0, 1.5700), (0, 1.5700)]), HAIR)
        for x0, y0, x1, y1 in ((.0225, 1.6010, .0300, 1.5925), (.0225, 1.5930, .0278, 1.5835), (.0170, 1.5850, .0215, 1.5750), (.0090, 1.5790, .0120, 1.5680)): p.ink(m([(x0, y0), (x1, y1)]), .0042, HAIR, 1., (1., 0.))
        for x0, y0, x1, y1 in ((.031, 1.6010, .0335, 1.5950), (.0355, 1.6040, .0385, 1.5985), (.030, 1.5935, .0325, 1.5885)): p.ink(m([(x0, y0), (x1, y1)]), .0010, HAIR, .55)      # (a little stubble going back along the jaw)
        # ink shading, the Spider-Verse way: a few parallel strokes where the cheek turns under, not a gradient
        for k in range(5): p.ink(m([(.0585 - k * .0030, 1.6430 - k * .0050), (.0500 - k * .0030, 1.6330 - k * .0050)]), .0011, WARM, .55)
    lip = [(-.0225, 1.6275), (-.0110, 1.6285), (0, 1.6278), (.0110, 1.6285), (.0225, 1.6275), (.0150, 1.6190), (0, 1.6168), (-.0150, 1.6190)]; p.c.set_operator(cairo.OPERATOR_DEST_OVER); p.fill(lip, '#77423a', .62); p.c.set_operator(cairo.OPERATOR_OVER)
    p.ink([(-.0100, 1.6160), (0, 1.6142), (.0100, 1.6160)], .0015, INK, .7); p.fill([(-.0045, 1.6135), (.0045, 1.6135), (.0028, 1.6070), (-.0028, 1.6070)], HAIR)
    p.ink([(-.0080, 1.6500), (0, 1.6478), (.0080, 1.6500)], .0012, INK, .55); p.fill([(-.006, 1.690), (-.0015, 1.690), (-.0005, 1.668), (-.0045, 1.664)], '#d59a78', .30)       # (light down the bridge, on one side only: drawn light, like the sheets)
    # the hairline: sharp, squared
    p.fill([(-.13, 1.83), (.13, 1.83), (.13, 1.7645), (.13, 1.7645), (.0530, 1.7640), (.0530, 1.7640), (.0250, 1.7665), (0, 1.7655), (-.0250, 1.7665), (-.0530, 1.7640), (-.0530, 1.7640), (-.13, 1.7645), (-.13, 1.7645)], HAIR, 1., .25); return p.get()
def side():
    p = Pen(-.14, 1.825); yy, xx = np.mgrid[0:1024, 0:1024]; z, y = xx / S - .14, 1.825 - yy / S; rng = np.random.default_rng(1)
    # THE FADE: skin at the ear and the nape, stubble, then full. The dreads start at about 1.768
    low = np.interp(z, [-.115, -.075, -.050, .000, .050], [1.655, 1.668, 1.700, 1.716, 1.722]); k = np.clip((y - low) / .046, 0, 1); front = .0525 - .55 * np.clip(1.735 - y, 0, 1); a = k ** 1.5
    grain = cv2.GaussianBlur(rng.random((1024, 1024)).astype(np.float32), (0, 0), .8); grain = (grain - grain.mean()) / grain.std(); a = np.clip(a + grain * .13 * np.sin(np.pi * np.clip(a, 0, 1)), 0, 1); a *= np.clip((front - z) / .0012, 0, 1); a *= 1 - .9 * np.clip(1 - np.hypot((z + .029) / .026, (y - 1.692) / .036), 0, .25) / .25
    out = np.zeros((1024, 1024, 4)); out[..., :3] = [int(HAIR[i:i + 2], 16) for i in (5, 3, 1)]; out[..., 3] = a * 250
    # THE RAZOR LINES: two cut from the temple to behind the ear, one short one that branches down. Skin shows clean through them, with a hard edge
    m = Pen(-.14, 1.825)
    for P, w in (([(.0600, 1.7465), (.0180, 1.7535), (.0020, 1.7440)], .0040), ([(.0020, 1.7440), (-.0300, 1.7540), (-.0720, 1.7400), (-.1010, 1.7470)], .0040), ([(.0600, 1.7365), (.0215, 1.7430), (.0050, 1.7335)], .0030), ([(.0050, 1.7335), (-.0270, 1.7430), (-.0660, 1.7285)], .0030), ([(-.0660, 1.7285), (-.0900, 1.7120)], .0026)):
        for a0, b0 in zip(P[:-1], P[1:]): m.ink([a0, b0], w, '#ffffff', 1., (1., 1.)); m.dot(b0, w / 2, '#ffffff')
    out[..., 3] *= 1 - m.get()[..., 3] / 255
    # the ear: a few drawn lines that never move (the film's "built into the model" kind)
    q = Pen(-.14, 1.825); q.ink([(-.0130, 1.7120), (-.0290, 1.7175), (-.0425, 1.7030), (-.0400, 1.6820), (-.0300, 1.6680)], .0018, INK, .8); q.ink([(-.0215, 1.7060), (-.0330, 1.7030), (-.0330, 1.6880), (-.0240, 1.6800)], .0016, INK, .75); q.fill([(-.0180, 1.6980), (-.0250, 1.6990), (-.0275, 1.6880), (-.0205, 1.6830)], SHADE, .6)
    for k in range(6): q.ink([(.036 - k * .0065, 1.6250 - k * .0008), (.026 - k * .0065, 1.6110 + k * .0002)], .0011, WARM, .50)                                                     # strokes under the jaw
    e = q.get(); ae, ao = e[..., 3:] / 255, out[..., 3:] / 255; al = ae + ao * (1 - ae); out[..., :3] = np.where(al > 0, (e[..., :3] * ae + out[..., :3] * ao * (1 - ae)) / np.maximum(al, 1e-6), 0); out[..., 3:] = al * 255; return out
im = np.hstack([front(), side()]); al = im[..., 3]; idx = distance_transform_edt(al < 3, return_distances=False, return_indices=True); im[..., :3] = im[..., :3][idx[0], idx[1]]      # (the colour runs on under the clear parts, so a line's edge never picks up a pale fringe)
im = im.round().clip(0, 255).astype(np.uint8); cv2.imwrite(PUB + 'face_paint.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 101]); cv2.imwrite(W + 'face_paint.png', im)

# ================= PUT TOGETHER =================
BODY_T = trimesh.Trimesh(V, F[(R[F] < 13).all(1)], process=False)
def near_w(P):
    f = F[(R[F] < 13).all(1)]; d, fi, c = igl.point_mesh_squared_distance(P, V, f); t = V[f[fi]]; bc = np.nan_to_num(np.asarray(igl.barycentric_coordinates(c, t[:, 0].copy(), t[:, 1].copy(), t[:, 2].copy()))).clip(0, 1) + 1e-6; bc /= bc.sum(1, keepdims=True); w = np.einsum('vk,vkb->vb', bc, BW[f[fi]]); return w / w.sum(1, keepdims=True)
hw = near_w(hv); k = ss(1.575, 1.600, hv[:, 1] + .35 * np.clip(hv[:, 2], 0, 1))[:, None]; one = np.zeros((1, len(NAMES))); one[0, B['Head']] = 1; hw = hw * (1 - k) + one * k                    # (everything from the jaw up is skull: it turns as one piece)
hv2 = deform(HC + (hv - HC) * HS, hw); hn = igl.per_vertex_normals(hv2, hf); mesh = trimesh.Trimesh(hv2, hf, process=False)
fib = np.arange(40) + .5; D = np.stack([np.cos(np.pi * (1 + 5 ** .5) * fib) * np.sqrt(1 - (1 - 2 * fib / 40) ** 2), 1 - 2 * fib / 40, np.sin(np.pi * (1 + 5 ** .5) * fib) * np.sqrt(1 - (1 - 2 * fib / 40) ** 2)], 1); occ = np.zeros(len(hv2)); tot = np.zeros(len(hv2))
for d in D: u = hn @ d; ok = u > .1; hit = np.zeros(len(hv2), bool); hit[ok] = mesh.ray.intersects_any(hv2[ok] + hn[ok] * .0012, np.tile(d, (ok.sum(), 1))); occ += np.where(ok & ~hit, u, 0); tot += np.where(ok, u, 0)
hao = np.clip(.25 + .85 * occ / np.maximum(tot, 1e-6), 0, 1)
hj = np.argsort(-hw, 1)[:, :4]; hww = np.take_along_axis(hw, hj, 1); hww /= hww.sum(1, keepdims=True)
gl = G.GLTF2().load(PUB + 'hero_tee.glb'); blob = gl.binary_blob(); P = gl.meshes[0].primitives[0]; A = P.attributes; T = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i): a = gl.accessors[i]; v = gl.bufferViews[a.bufferView]; n = NC[a.type]; d = T[a.componentType]; o = (v.byteOffset or 0) + (a.byteOffset or 0); st = v.byteStride or n * d().nbytes; return np.stack([np.frombuffer(blob, d, n, o + q * st) for q in range(a.count)])
oC, oN, IBM = acc(A.COLOR_0), acc(A.NORMAL).astype(float), acc(gl.skins[0].inverseBindMatrices); kept = ~((R[F] >= 13).any(1) | ((R[F] == 0).all(1) & (V[F][:, :, 1].min(1) > 1.525) & (np.abs(V[F][:, :, 0]).max(1) < .13))); u, inv = np.unique(F[kept], return_inverse=True); bf = inv.reshape(-1, 3)
flip = -1 if ((np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) * oN[F[:, 0]]).sum(1) > 0).mean() < .5 else 1
bn = igl.per_vertex_normals(V2, F); bn *= np.sign((bn * oN).sum(1))[:, None]; hC = np.zeros((len(hv2), 4)); hC[:, 1] = 1; hC[:, 2] = hao; hC[:, 3] = 1
nv = np.vstack([V2[u], hv2]); nn = np.vstack([oN[u], hn]); nc = np.vstack([oC[u], hC]); nj = np.vstack([J[u], hj]); nw = np.vstack([WT[u] / WT[u].sum(1, keepdims=True), hww]); nf = np.vstack([bf, (hf if flip > 0 else hf[:, ::-1]) + len(u)])
out = b''; gl.bufferViews, gl.accessors = [], []
def put(a, typ, comp, mm=False, target=None): 
    global out
    b = a.tobytes(); gl.bufferViews.append(G.BufferView(buffer=0, byteOffset=len(out), byteLength=len(b), target=target)); out += b + b'\0' * (-len(b) % 4); gl.accessors.append(G.Accessor(bufferView=len(gl.bufferViews) - 1, componentType=comp, count=a.size if typ == 'SCALAR' else len(a), type=typ, min=a.min(0).tolist() if mm else None, max=a.max(0).tolist() if mm else None)); return len(gl.accessors) - 1
P.attributes = G.Attributes(POSITION=put(nv.astype(np.float32), 'VEC3', 5126, True, 34962), NORMAL=put(nn.astype(np.float32), 'VEC3', 5126, False, 34962), COLOR_0=put(nc.astype(np.float32), 'VEC4', 5126, False, 34962), JOINTS_0=put(nj.astype(np.uint16), 'VEC4', 5123, False, 34962), WEIGHTS_0=put(nw.astype(np.float32), 'VEC4', 5126, False, 34962)); P.indices = put(nf.astype(np.uint16).ravel(), 'SCALAR', 5123, False, 34963); gl.skins[0].inverseBindMatrices = put(IBM.astype(np.float32), 'MAT4', 5126)
gl.buffers = [G.Buffer(byteLength=len(out))]; gl.set_binary_blob(out); gl.save(PUB + 'hero_r.glb')
np.savez(W + 'hero2.npz', V=nv, F=nf if flip > 0 else nf[:, ::-1], J=nj, W=nw, R=np.r_[R[u], np.zeros(len(hv2), int)], IB=H['IB'], names=H['names'], HS=HS, HC=HC)
print('body', len(bf), 'head', len(hf), 'triangles (was', len(F), ')', 'winding', flip, os.path.getsize(PUB + 'hero_r.glb') // 1024, 'KB')
