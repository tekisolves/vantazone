# TOON BAKE (0.9.0): offline prep that makes a character shade like anime, at zero cost on the phone.
# After the Guilty Gear Xrd talk (Motomura, GDC 2015): their artists hand-edited vertex normals so light falls in clean
# shapes, painted a vertex AO mask so folds always read as shadow, and painted outline thickness. We do the same,
# automatically:
#   1. SMOOTH SHADING NORMALS: per garment (body region), normals are welded across seams and smoothed over the
#      surface, so light falls in big clean shapes instead of blotches following every polygon.
#   2. ROUNDED FACE: face (and hair) normals are bent toward a sphere around the head. Real face normals throw nose
#      and cheek shadows that look dirty in toon shading; anime faces shade like a ball.
#   3. AO MASK into the vertex colour's BLUE channel: "proximity obscurance". Every vertex looks at the surface around
#      it (within 9 cm); surfaces in front of it block light. Armpits, inside elbows, under the collar and between the
#      legs come out dark; open surfaces stay at 1. The shader uses it to FORCE shadow there (toon.js).
# Usage: node tools/toon_io.mjs dump in.glb /tmp/c.json ; python3 tools/bake_toon.py /tmp/c.json ;
#        node tools/toon_io.mjs apply in.glb /tmp/c.json out.glb      (vertex colour R = region, G = shade stay as they are)
import json, sys
import numpy as np
from scipy.spatial import cKDTree

path = sys.argv[1]
d = json.load(open(path))
P = np.array(d['pos'], np.float64).reshape(-1, 3); N0 = np.array(d['nrm'], np.float64).reshape(-1, 3)
C = np.array(d['col'], np.float64).reshape(-1, 4); J = np.array(d['jnt']).reshape(-1, 4); W = np.array(d['wgt'], np.float64).reshape(-1, 4)
F = np.array(d['idx']).reshape(-1, 3); names = d['joints']
reg = np.round(C[:, 0] * 255).astype(int)
nv = len(P)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

# ---- 1. weld (same spot + same region) and smooth
key = np.round(P / 1e-4).astype(np.int64)
keys = key[:, 0] * 73856093 ^ key[:, 1] * 19349663 ^ key[:, 2] * 83492791 ^ reg * 2654435761
_, grp = np.unique(keys, return_inverse=True); ng = grp.max() + 1
fa = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])          # face normal * 2 * area
gn = np.zeros((ng, 3))
for k in range(3): np.add.at(gn, grp[F[:, k]], fa)
gn = unit(gn)
# adjacency between welded points inside the same garment
e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = grp[e]
ea, eb = e[:, 0], e[:, 1]
greg = np.zeros(ng, int); greg[grp] = reg
keep = (greg[ea] == greg[eb]) & (ea != eb); ea, eb = ea[keep], eb[keep]
for it in range(3):                                                         # 3 rounds of neighbour averaging
  acc = np.zeros((ng, 3)); cnt = np.zeros(ng)
  np.add.at(acc, ea, gn[eb]); np.add.at(acc, eb, gn[ea]); np.add.at(cnt, ea, 1); np.add.at(cnt, eb, 1)
  gn = unit(gn + .6 * acc / np.maximum(cnt, 1)[:, None])
Nn = gn[grp]

# ---- 2. rounded face / head
hj = names.index('Head') if 'Head' in names else -1
headW = (W * (J == hj)).sum(1) if hj >= 0 else np.zeros(nv)
heady = headW > .9
if heady.sum() > 50:
  c = P[heady].mean(0)
  lo, hi = P[heady].min(0), P[heady].max(0)
  c = c + np.array([0, -.32, 0]) * (hi - lo)                              # well below the middle: the chin and mouth face forward/up, so the lower face stays lit (a shadowed lower face read as a mask)
  sph = unit(P - c)
  # how much to round: face skin / mask (region 0) strongly, hair/brows less, eyes fully (flat, clean eyes)
  amt = np.where(reg == 0, .7, np.where(reg == 13, .45, np.where(reg >= 14, 1., 0.))) * np.clip((headW - .3) / .6, 0, 1)
  # (the face front gets the full ball; the neck below the jaw blends back to the real normals via headW)
  Nn = unit(Nn * (1 - amt[:, None]) + sph * amt[:, None])

# ---- 2b. eyebrows get their own region (17): same colour as hair, but NO outline (outlined brows looked heavy and drawn-on)
if (reg >= 14).any() and (reg == 13).any():
  ey = P[reg == 14][:, 1].mean(); eh = np.ptp(P[heady][:, 1]) if heady.sum() else .25
  hc = P[heady].mean(0); fwd = P[reg == 14].mean(0) - hc; fwd[1] = 0; fwd /= np.linalg.norm(fwd) + 1e-9   # face direction: head centre -> eyes
  pr = (P - hc) @ fwd; front = pr > pr[reg == 14].mean() + .006           # only in front of the eyes (the band of hair at the back is NOT eyebrow)
  brow = (reg == 13) & (P[:, 1] > ey) & (P[:, 1] < ey + eh * .14) & front
  reg[brow] = 17; C[brow, 0] = 17 / 255

# ---- 3. AO mask (proximity obscurance), from triangle centres as little occluding patches
cen = P[F].mean(1); area = np.linalg.norm(fa, axis=1) * .5
R = .09
tree = cKDTree(cen)
occ = np.zeros(nv)
nb = tree.query_ball_point(P, R)
for i in range(nv):
  js = nb[i]
  if not js: continue
  js = np.asarray(js); dv = cen[js] - P[i]; dist = np.linalg.norm(dv, axis=1)
  ok = dist > .006
  if not ok.any(): continue
  dv, dist, js = dv[ok], dist[ok], js[ok]
  cs = (dv @ Nn[i]) / dist
  m = cs > .2
  occ[i] = (area[js[m]] * cs[m] * (1 - dist[m] / R) / (dist[m] ** 2 + 4e-4)).sum()
ref = np.percentile(occ, 96) + 1e-9
ao = np.clip(1 - occ / ref * .8, .2, 1)
ao[reg >= 14] = np.maximum(ao[reg >= 14], .85)                            # eyes stay clean
# soften: 2 rounds of neighbour averaging over the welded surface
gao = np.zeros(ng); gc = np.zeros(ng); np.add.at(gao, grp, ao); np.add.at(gc, grp, 1); gao /= gc
for it in range(2):
  acc = np.zeros(ng); cnt = np.zeros(ng)
  np.add.at(acc, ea, gao[eb]); np.add.at(acc, eb, gao[ea]); np.add.at(cnt, ea, 1); np.add.at(cnt, eb, 1)
  gao = .5 * gao + .5 * np.where(cnt > 0, acc / np.maximum(cnt, 1), gao)
ao = gao[grp]

C[:, 2] = ao
d['nrm'] = Nn.astype(np.float32).ravel().tolist(); d['col'] = C.astype(np.float32).ravel().tolist()
json.dump(d, open(path, 'w'))
print(f'{path}: {nv} verts, {ng} welded, head verts {int(heady.sum())}, AO p5 {np.percentile(ao,5):.2f} median {np.median(ao):.2f}, <.6: {(ao<.6).mean()*100:.1f}%')
