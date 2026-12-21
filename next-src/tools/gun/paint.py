"""THE PISTOL, step 2: unwrap it and PAINT it (0.40).

Arcane's look = the light and the brush strokes are painted INTO the texture. Fortnite's look = big clean shapes, few
details, bright worn edges. No artist at hand, so this does what the artist does, in the same order:
  1. UNWRAP (xatlas), then bake for every texel: where it is on the gun, which way it faces, how hidden it is (ambient
     occlusion, ray traced) and how sharp the surface bends there (edge or groove).
  2. UNDERPAINTING: the material's colour, lighter and warmer facing up, cooler and darker facing down, violet (never
     black) in the corners, with broad slanted sheens on the metal.
  3. BRUSH STROKES: Hertzmann, "Painterly Rendering with Curved Brush Strokes of Multiple Sizes" (SIGGRAPH 98): big brush
     first, then smaller brushes only where the picture is still too far from the underpainting. Strokes follow the
     length of the gun, the way you would brush metal, and never cross from one part to another.
  4. EDGES: worn bright lines on the bevels, broken up by noise so they look dabbed on, plus a few chips.
Gloss needs no texture of its own: the shader reads it from the paint (bright paint = shinier) and a number per part.
"""
import numpy as np, cv2, xatlas, trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt
from guns import assemble, MAT
import sys
GUN = sys.argv[1] if len(sys.argv) > 1 else 'pistol'                # python3 paint.py pistol | rifle
W = '/home/claude/gunwork/'; OUT = 1024 if GUN == 'pistol' else 2048; N = OUT * 2; MUZ = 23.72 if GUN == 'pistol' else 71
hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
#            base       in the light  in shadow   worn edge   gloss metal  (gloss / metal go to the shader per vertex)
PAINT = {
  'steel':   ('#505a6e', '#a6b4c6', '#2b2e44', '#dce8f0', .80, 1.0),
  'frame':   ('#373c49', '#626b7c', '#22212f', '#98a3b4', .45, .6),
  'brass':   ('#c08a3e', '#f0c878', '#6a3428', '#ffedb8', .95, 1.0),
  'lacquer': ('#8a1d30', '#c43a48', '#3d0f2c', '#f08a7e', .60, .1),
  'dark':    ('#25262e', '#41454f', '#16151f', '#767e8e', .30, .3),
  'halo':    ('#ffd36a', '#ffe9a8', '#ffb84a', '#fff6d8', .0, .0),
  'bright':  ('#8e9bae', '#cdd9e4', '#474766', '#f2f8fb', .90, 1.0),
  # lit by the game itself (style/gunpaint.js); gloss 0 = light, metal says which light: 1 = the channel, .7 = what is left in the cell
  'energy':  ('#ffffff', '#ffffff', '#ffffff', '#ffffff', .0, 1.0),
  'cellglow':('#d8d8d8', '#ffffff', '#9a9a9a', '#ffffff', .0, .7),
}
NAMES = sorted(MAT, key=MAT.get)

def noise(P, f, seed=0):
    """smooth 3D value noise, 0..1 (P in cm, f = cells per cm)"""
    r = np.random.default_rng(seed).random(4096).astype(np.float32); X = P * f + 500.; i = np.floor(X).astype(np.int64); t = X - i; t = t * t * (3 - 2 * t); o = 0
    for c in range(8):
        b = [(c >> k) & 1 for k in range(3)]; h = ((i[:, 0] + b[0]) * 73856093 ^ (i[:, 1] + b[1]) * 19349663 ^ (i[:, 2] + b[2]) * 83492791) & 4095
        o = o + r[h] * np.prod([t[:, k] if b[k] else 1 - t[:, k] for k in range(3)], 0)
    return o.astype(np.float32)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def unwrap():
    V, F, M, S, CN, GR = assemble(GUN)
    C = np.concatenate([V[F].reshape(-1, 3), CN.reshape(-1, 3)], 1); key = np.round(C * np.array([1e4] * 3 + [200] * 3)).astype(np.int64)
    key = np.c_[key, np.repeat(M, 3), np.repeat(S, 3)]; _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    v, n, f = C[first, :3], C[first, 3:], inv.reshape(-1, 3)
    at = xatlas.Atlas(); at.add_mesh(v.astype(np.float32), f.astype(np.uint32), n.astype(np.float32))
    co = xatlas.ChartOptions(); co.max_cost = 3.; co.normal_deviation_weight = 1.2; po = xatlas.PackOptions(); po.resolution = OUT; po.padding = 3; po.bilinear = True; po.rotate_charts = True
    at.generate(co, po); vm, idx, uv = at[0]
    print('atlas', at.width, at.height, 'charts', at.chart_count, 'used %.0f%%' % (at.utilization * 100), 'verts', len(vm))
    tri = {tuple(sorted(x)): i for i, x in enumerate(map(tuple, f))}; order = np.array([tri[tuple(sorted(vm[x]))] for x in idx])
    return dict(v=v[vm], n=n[vm], uv=uv, f=idx, mat=M[order], slide=S[order], V=V, F=F, S=S, groups=GR)

def bake(g, size):
    uv, f = g['uv'] * size, g['f']; T = np.full((size, size), -1, np.int32)
    for i, t in enumerate(uv[f]): cv2.fillPoly(T, [np.round((t - .5) * 256).astype(np.int32)], i, shift=8)
    y, x = np.nonzero(T >= 0); t = T[y, x]; a, b, c = [uv[f[t, k]] for k in range(3)]; p = np.stack([x + .5, y + .5], 1)
    d = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]); d[np.abs(d) < 1e-9] = 1e-9
    w1 = ((p[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (p[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])) / d; w2 = ((b[:, 0] - a[:, 0]) * (p[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (p[:, 0] - a[:, 0])) / d
    w = np.stack([1 - w1 - w2, w1, w2], 1).clip(0, 1); w /= w.sum(1)[:, None]
    P = (g['v'][f[t]] * w[:, :, None]).sum(1); Nn = (g['n'][f[t]] * w[:, :, None]).sum(1); Nn /= np.linalg.norm(Nn, axis=1)[:, None]
    return T, y, x, t, P.astype(np.float32), Nn.astype(np.float32)

def occlusion(g, P, n, tri_of, rays=56, far=3.2):
    # each piece is shaded by the frame and itself only: the other sights and muzzles aren't there at the same time
    grp = g['slide'][tri_of]; res = np.ones(len(P), np.float32)
    for i in range(len(g['groups'])):
        k = grp == i
        if k.any(): res[k] = occlusion1(g['V'], g['F'][(g['S'] == i) | (g['S'] == 0)], P[k], n[k], rays, far)
    return res
def occlusion1(GV, GF, P, n, rays, far):
    S = 100.; R = RayMeshIntersector(trimesh.Trimesh(GV * S, GF, process=False)); rng = np.random.default_rng(3); occ = np.zeros(len(P), np.float32)
    for k in range(rays):
        d = rng.normal(size=P.shape).astype(np.float32); d /= np.linalg.norm(d, axis=1)[:, None]; d += n; d /= np.linalg.norm(d, axis=1)[:, None] + 1e-6     # cosine-weighted
        o = (P + n * .02) * S; tri = R.intersects_first(o, d); h = tri >= 0
        a = R.mesh.vertices[R.mesh.faces[tri[h], 0]]; nn = R.mesh.face_normals[tri[h]]; dist = np.abs(((a - o[h]) * nn).sum(1) / ((d[h] * nn).sum(1) + 1e-9)) / S
        occ[h] += np.clip(1 - dist / far, 0, 1)
    return 1 - occ / rays

def curvature(P, n, r):
    """how the surface bends within r cm: > 0 on an outside edge, < 0 in a groove (mean offset of the neighbours along the normal)"""
    K = 28
    sub = np.random.default_rng(1).permutation(len(P))[:max(20000, int(len(P) * min(1, (.10 / r) ** 2 * 1.5)))]; T = cKDTree(P[sub]); Ps, ns = P[sub], n[sub]
    d, j = T.query(P, K, distance_upper_bound=r * 1.6, workers=-1); ok = j < len(sub); j[~ok] = 0
    ok &= (ns[j] * n[:, None]).sum(2) > -.3; w = ok * np.exp(-(np.where(ok, d, 9) / r) ** 2)
    return (((P[:, None] - Ps[j]) * n[:, None]).sum(2) * w).sum(1) / (w.sum(1) + 1e-6) / r

def flow(g, T, t):
    """for every texel: which way on the texture is 'along the gun' (from the triangle's own 3D -> 2D map)"""
    f, uv, v = g['f'], g['uv'] * N, g['v']; e1, e2 = v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]; u1, u2 = uv[f[:, 1]] - uv[f[:, 0]], uv[f[:, 2]] - uv[f[:, 0]]
    along = np.zeros((len(f), 3)); along[:, 1] = 1; grip = np.isin(g['mat'], [MAT['lacquer']]); along[grip] = [0, .36, .93]
    J = np.stack([e1, e2], 2); JT = np.einsum('nki,nkj->nij', J, J) + np.eye(2) * 1e-9; ab = np.linalg.solve(JT, np.einsum('nki,nk->ni', J, along)[:, :, None])[:, :, 0]
    out = ab[:, :1] * u1 + ab[:, 1:] * u2; L = np.linalg.norm(out, axis=1); flat = np.linalg.norm(np.cross(e1, e2), axis=1) + 1e-9
    scale = np.sqrt(np.abs(u1[:, 0] * u2[:, 1] - u1[:, 1] * u2[:, 0]) / flat); weak = L < .35 * scale; out[weak] = [1, 0]; L[weak] = 1     # (a face square-on to the barrel has no 'along')
    return (out / np.maximum(L, 1e-6)[:, None])[t]

def stroke_paint(ref, label, fx, fy, inside, seed=5):
    """Hertzmann 98, in the texture: paint `ref` with three brushes, big to small"""
    rng = np.random.default_rng(seed); h, w = label.shape; can = cv2.GaussianBlur(ref, (0, 0), 14); can = np.where(inside[..., None], can * .97, can).astype(np.float32); cnt = 0
    for R, thr, maxL, minL in ((20, .030, 9, 4), (10, .040, 8, 3), (5, .050, 7, 2)):
        sm = blur_in(ref, label, inside, R * .5); D = np.abs(can - sm).sum(2) * inside; g = max(3, int(R * .9)); gy, gx = np.mgrid[g // 2:h:g, g // 2:w:g]; pts = np.stack([gx.ravel(), gy.ravel()], 1); rng.shuffle(pts)
        Dm = cv2.blur(D.astype(np.float32), (g, g))
        for x0, y0 in pts:
            if not inside[y0, x0] or (R < 20 and Dm[y0, x0] < thr): continue
            c = sm[y0, x0]; L = label[y0, x0]; P = []; s = 1 if rng.random() < .5 else -1; x, y = float(x0), float(y0); jit = rng.normal(0, .13)
            for k in range(maxL):
                xi, yi = int(x), int(y)
                if not (0 <= xi < w and 0 <= yi < h) or label[yi, xi] != L: break
                if k > minL and np.abs(sm[yi, xi] - can[yi, xi]).sum() < np.abs(sm[yi, xi] - c).sum(): break
                P.append((x, y)); a, b = fx[yi, xi] * s, fy[yi, xi] * s; ca, sa = np.cos(jit), np.sin(jit); x += (a * ca - b * sa) * R * .9; y += (a * sa + b * ca) * R * .9
            P = np.array(P); pad = R + 3; x1, y1 = np.maximum(P.min(0).astype(int) - pad, 0); x2, y2 = np.minimum(P.max(0).astype(int) + pad, [w, h]); roi = np.zeros((y2 - y1, x2 - x1), np.uint8)
            q = np.round((P - [x1, y1]) * 16).astype(np.int32)
            cv2.polylines(roi, [q], False, 255, int(R * rng.uniform(1.0, 1.7)), cv2.LINE_AA, 4) if len(P) > 1 else cv2.circle(roi, tuple(q[0]), R * 8, 255, -1, cv2.LINE_AA, 4)
            a = roi.astype(np.float32) / 255 * (label[y1:y2, x1:x2] == L) * .82; col = np.clip(c * (1 + rng.normal(0, .035)) + rng.normal(0, .010, 3), 0, 1)
            # bristles: two thin lines inside the stroke, one lighter, one darker
            can[y1:y2, x1:x2] += (col - can[y1:y2, x1:x2]) * a[..., None]
            if len(P) > 1:
                for dk in (1.055, .95):
                    o = rng.uniform(-.45, .45) * R; nrm = np.array([-(P[-1] - P[0])[1], (P[-1] - P[0])[0]]); nrm = nrm / (np.linalg.norm(nrm) + 1e-6) * o; br = np.zeros_like(roi)
                    cv2.polylines(br, [np.round((P + nrm - [x1, y1]) * 16).astype(np.int32)], False, 255, max(1, int(R * .22)), cv2.LINE_AA, 4); b = br.astype(np.float32) / 255 * a * .7
                    can[y1:y2, x1:x2] += (np.clip(col * dk, 0, 1) - can[y1:y2, x1:x2]) * b[..., None]
            cnt += 1
    print('strokes', cnt); return can
def blur_in(img, label, inside, s):
    """blur that ignores the empty texture around the parts"""
    m = inside.astype(np.float32); return cv2.GaussianBlur(img * m[..., None], (0, 0), s) / np.maximum(cv2.GaussianBlur(m, (0, 0), s), 1e-3)[..., None]

def main():
    g = unwrap()
    # the slow bakes run at the final size, then are enlarged; the painting happens at double size
    T, y, x, t, P, n = bake(g, OUT); ao = occlusion(g, P, n, t); c1 = curvature(P, n, .10); c2 = curvature(P, n, .28)
    def up(val):
        im = np.zeros((OUT, OUT), np.float32); im[y, x] = val; ins = T >= 0; j = distance_transform_edt(~ins, return_distances=False, return_indices=True); im = im[j[0], j[1]]
        return cv2.resize(im, (N, N), interpolation=cv2.INTER_CUBIC)
    AO, C1, C2 = cv2.GaussianBlur(up(ao), (0, 0), 2.), up(c1), up(c2)
    T, y, x, t, P, n = bake(g, N); inside = T >= 0; ao, c1, c2 = AO[y, x], C1[y, x], C2[y, x]
    np.savez(W + GUN + '_bake.npz', ao=ao, c1=c1, c2=c2, y=y, x=x)
    m = g['mat'][t]; tab = {k: np.array([hx(PAINT[nm][i]) for nm in NAMES]) for i, k in enumerate(('base', 'lit', 'shade', 'edge'))}; B, Li, Sh, Ed = [tab[k][m] for k in ('base', 'lit', 'shade', 'edge')]
    metal = np.array([PAINT[nm][5] for nm in NAMES])[m]; glow = np.isin(m, [MAT['halo'], MAT['energy'], MAT['cellglow']])
    # 2. UNDERPAINTING
    up_ = n[:, 2]; hgt = np.clip((P[:, 2] + 6) / 18, 0, 1); big = noise(P, .55, 1); mid = noise(P * [1, .45, 1], 1.7, 2)
    lit = np.clip(.50 * up_ + .10 * n[:, 1] + .62 * (hgt - .62) * (m != MAT['lacquer']) + .30 * (big - .5) + .16 * (mid - .5), -1, 1)
    # broad slanted sheens on the flat sides of metal (12 degrees, the game's slash): the painter's shorthand for polish
    q = P[:, 1] - P[:, 2] * .2126 * 2.2; band = np.maximum.reduce([ss(w, w * .55, np.abs(q - c)) * a for c, w, a in ((4.2, .9, .5), (12.6, 1.5, 1.), (14.9, .35, .7), (19.4, .8, .7))])
    lit = lit + band * metal * np.abs(n[:, 0]) * .42
    col = B + (Li - B) * np.clip(lit, 0, 1)[:, None] * 1.0 + (Sh - B) * np.clip(-lit * 1.15, 0, 1)[:, None]
    occ = ss(.18, .92, ao); col = col * (np.array([.36, .31, .40]) + (1 - np.array([.36, .31, .40])) * occ[:, None]); col = np.where(glow[:, None], B, col)
    # lacquer: long dark and light grain, like polished wood under red lacquer
    gr = noise(np.stack([P[:, 0] * 1.2, (P[:, 1] - P[:, 2] * .38) * 4.2, P[:, 2] * .35], 1), 1., 7); lac = m == MAT['lacquer']; col[lac] *= (.80 + .42 * gr[lac])[:, None]
    rad = np.hypot(P[:, 0] + 3.2, P[:, 2] - 9.05); bore = (rad < .56) & (P[:, 1] > 19) & (P[:, 1] < MUZ); col[bore] *= .22      # the inside of the barrel is dark
    img = np.zeros((N, N, 3), np.float32); img[y, x] = np.clip(col, 0, 1)
    # parts (chart + material) as labels, so a stroke can't cross onto its neighbour
    lab = np.zeros((N, N), np.int32); _, cc = cv2.connectedComponents(inside.astype(np.uint8), connectivity=4); lab[y, x] = cc[y, x] * 8 + m
    d = flow(g, T, t); fx, fy = np.zeros((2, N, N), np.float32); fx[y, x], fy[y, x] = d[:, 0], d[:, 1]
    # 3. STROKES
    can = stroke_paint(img, lab, fx, fy, inside); k = .30; out = (can * (1 - k) + img * k)[y, x]
    # 4. EDGES: a dark line in the grooves, worn bright paint on the bevels, chips of bare metal
    out *= (1 - .55 * ss(.05, .22, -c1))[:, None]
    nz = noise(P * [1, .5, 1], 1.5, 11) * .7 + noise(P, 4.5, 12) * .3; e = ss(.045, .15, c1 * 1. + (nz - .5) * .13) * ss(.25, .6, ao) * ~bore * (.62 + .38 * np.clip(up_ + .6, 0, 1)); soft = ss(.03, .16, c2) * .22 * ss(.3, .7, ao)
    out += (Li * 1.05 - out) * (soft * ~glow)[:, None]; out += (Ed - out) * (e * .80 * ~glow)[:, None]
    chip = ss(.60, .66, noise(P, 2.2, 21)) * ss(.06, .12, c2 + (noise(P, 9., 22) - .5) * .06) * (metal > .5); out += (Ed * .92 - out) * (chip * .7)[:, None]
    out = np.where(glow[:, None], B, out); fin = np.zeros((N, N, 3), np.float32); fin[y, x] = np.clip(out, 0, 1)
    # bleed the paint past the edges of every piece so no background shows at a distance (mip maps)
    j = distance_transform_edt(~inside, return_distances=False, return_indices=True); fin = fin[j[0], j[1]]; tex = cv2.resize(fin, (OUT, OUT), interpolation=cv2.INTER_AREA)
    cv2.imwrite(W + GUN + '_paint.png', (tex[:, :, ::-1] * 255).round().astype(np.uint8)); np.savez(W + GUN + '.npz', groups=np.array(g['groups']), v=g['v'], n=g['n'], uv=g['uv'], f=g['f'], mat=g['mat'], slide=g['slide'])
if __name__ == '__main__': main()
