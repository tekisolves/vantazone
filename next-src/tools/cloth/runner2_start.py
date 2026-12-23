"""THE RUNNER v2 AT THE START OF THE STORY: a whole tee and a courier's satchel -> public/runner2_start.glb

    python3 body.py ; python3 runner2_body.py ; python3 runner2_start.py

Under the v2 jacket the tee is only a front panel (nobody could see the rest) and the bag is a small belt pouch. In the campaign he hasn't earned the jacket yet
(src/world/heroes.js), so here is the whole shirt, worn loose over the trousers, and a real satchel: one strap from his right shoulder, the bag behind his left hip."""
from runner2_kit import *
from scipy.ndimage import map_coordinates
OUT, COVER = {}, {}; HEM = .925

# ================= THE TEE: the same cloth maths as the jacket, thinner, closed in front, short sleeves =================
def shirt():
    c = .0042; lo, hi = np.array([0., HEM - .02, -.290]), np.array([.460, 1.620, .250]); ax = [np.arange(lo[k], hi[k], c) for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); x, y, z = P[..., 0], P[..., 1], P[..., 2]; af = armb[F2].mean(1) > .55
    tor = gaussian_filter(sdf(P, VA, F2[~af]), .010 / c); arm = gaussian_filter(sdf(P, VA, F2[af]), .008 / c); sh = (A50[B['upperarm_l']] @ np.r_[JP[B['upperarm_l']], 1])[:3]; ha = (A50[B['hand_l']] @ np.r_[JP[B['hand_l']], 1])[:3]; ad = nrm(ha - sh); t = (P - sh) @ ad; ang = np.arctan2(z - sh[2], ((P - sh) @ np.array([ad[1], -ad[0], 0])))
    tor = hang(tor, c, .16, .40) - np.interp(y, [HEM, 1.02, 1.12, 1.45], [.0210, .0170, .0115, .0085])                          # (it drops from the chest, and clears the waist of the trousers)
    perp = np.linalg.norm((P - sh) - t[..., None] * ad, axis=-1); tube = perp - np.interp(t, [0, .10, .20], [.070, .076, .080]); slv = smax(smin(arm - .0095, np.where(t > -.02, tube, 9.), .018), t - .170, .003); f = smin(tor, slv, .030)
    f = f - .0040 * ridge(np.arctan2(x, z + .03) * 8 + y * 13) * np.exp(-((y - 1.000) / .060) ** 2) * (x < .26) - .0032 * ridge(y * 34 + x * 40) * np.exp(-(((x - .185) / .055) ** 2 + ((y - 1.30) / .080) ** 2)) - .0030 * ridge(t * 40 + ang) * np.exp(-((t - .110) / .040) ** 2)      # folds: over the belt line, from the armpit, in the sleeve
    f = f - .0016 * (((y < HEM + .022) & (x < .25)) | (t > .148) & (x > .245))                                                               # the turned hems
    solid = f.copy(); f = np.maximum(f, -(f + .0085)); f = smax(f, HEM + .010 * np.cos(np.arctan2(x, z + .03)) ** 2 - y, .003); f = np.where(x > .245, smax(f, t - .170, .003), f)
    rn = np.hypot(x / 1.02, z + .036); f = np.where(y > 1.44, smax(f, .0800 - rn, .004), f); f = smax(f, y - (1.553 - .062 * ss(-.050, .055, z)), .004)                                   # crew neck: high behind, a dip in front
    # the maths is done for his left half and mirrored BEFORE it becomes a surface: no seam down the middle that could open
    solid = np.concatenate([solid[:0:-1], solid]); f = np.concatenate([f[:0:-1], f]); lo = np.array([-(f.shape[0] - 1) / 2 * c, lo[1], lo[2]]); v, fc = mesh(f, lo, c, 5200, 3)
    ct = v[fc].mean(1); ax_ = np.abs(ct[:, 0]); fn = nrm(np.cross(v[fc[:, 1]] - v[fc[:, 0]], v[fc[:, 2]] - v[fc[:, 0]])); depth = lambda P: map_coordinates(solid, ((P - lo) / c).T, order=1, mode='nearest'); inside = depth(ct) < -.0045; tc = (np.c_[ax_, ct[:, 1:]] - sh) @ ad; rim = (ct[:, 1] < HEM + .045) | (tc > .125) & (ax_ > .245) | (ct[:, 1] > 1.47) & (ax_ < .13)
    v, fc = drop(v, fc, ~inside | rim); return v, fc, sh, ad, depth(v) < -.0045
sv, sf, SH_, AD_, sl = shirt(); sn = np.nan_to_num(igl.per_vertex_normals(sv, sf)); ws = even(sv, sf, POSED.weights(sv)); SHIRT = Target(sv.copy(), sf, ws); tee_ = Item()
def slay(P, o): P = np.asarray(P, float); m = SHIRT.m.ray.intersects_location(P, np.tile(o, (len(P), 1)), multiple_hits=False); q = np.full((len(P), 3), np.nan); q[m[1]] = m[0] if len(m[1]) else q[:0]; return q[~np.isnan(q[:, 0])]
def sink(P, o, w=.0028, **k): q = slay(P, o); len(q) > 3 and stroke(tee_, SHIRT, q, w, 2, M=A50, n=max(5, min(12, len(q))), **k)
F_, B_ = [0, 0, -1.], [0, 0, 1.]; k9 = np.linspace(0, 1, 9)
for s in (1, -1):
    for x0, y0, x1, y1 in ((.175, 1.335, .115, 1.255), (.170, 1.275, .125, 1.180), (.120, 1.045, .085, .965), (.045, 1.030, .030, .955)): sink([(s * (x0 + (x1 - x0) * k), y0 + (y1 - y0) * k - .006 * np.sin(np.pi * k), .6) for k in k9], F_)
    for x0, y0, x1, y1 in ((.185, 1.330, .120, 1.230), (.165, 1.220, .120, 1.120), (.110, 1.040, .070, .965)): sink([(s * (x0 + (x1 - x0) * k), y0 + (y1 - y0) * k + .006 * np.sin(np.pi * k), -.6) for k in k9], B_)
sink([(.020 * np.sin(k * 5), 1.010 + .030 * k, .6) for k in k9], F_, .0024)

# the ribbed neckband: a soft flat tube laid along the opening, so the collar has a clean round edge
NB = 40; th = np.linspace(0, 2 * np.pi, NB, endpoint=False); dn = np.stack([np.sin(th), 0 * th, np.cos(th)], 1); C_ = np.array([0, 0, -.036]); ring_p = np.full((NB, 3), np.nan)
for rad in np.arange(.078, .135, .002):                                    # (walk outwards from his neck until there is shirt below)
    need = np.isnan(ring_p[:, 0]); P = C_ + dn[need] * rad + [0, 1.75, 0]; h, ri, ti = SHIRT.m.ray.intersects_location(P, np.tile([0, -1., 0], (len(P), 1)), multiple_hits=False); idx = np.where(need)[0]
    for q, k in zip(h, ri):
        if q[1] > 1.44: ring_p[idx[k]] = q
rr_ = np.hypot(ring_p[:, 0], ring_p[:, 2] + .036); yy = ring_p[:, 1]; rr_, yy = fill(rr_), fill(yy)
for _ in range(3): rr_, yy = [(np.roll(q, 1) + 2 * q + np.roll(q, -1)) / 4 for q in (rr_, yy)]
rr_ = (rr_ + rr_[(-np.arange(NB)) % NB]) / 2; yy = (yy + yy[(-np.arange(NB)) % NB]) / 2; mid_n = C_ + dn * (rr_ + .002)[:, None] + np.c_[0 * yy, yy, 0 * yy]
q = np.linspace(0, 2 * np.pi, 6, endpoint=False); T_ = nrm(np.roll(mid_n, -1, 0) - np.roll(mid_n, 1, 0)); up_ = nrm(np.cross(T_, dn)); up_ *= np.sign(up_[:, 1])[:, None]; ln = nrm(up_ * .80 - dn * .60); fl = nrm(np.cross(T_, ln)); fl *= np.sign((fl * (dn + [0, .5, 0])).sum(1))[:, None]      # (it leans in towards his neck)
v = np.array([mid_n[i] + ln[i] * np.cos(b) * .0090 + fl[i] * np.sin(b) * .0042 for i in range(NB) for b in q]); f = grid(NB, 6, True); f = np.vstack([f, np.array([t for j in range(6) for t in (((NB - 1) * 6 + j, (NB - 1) * 6 + (j + 1) % 6, j), ((NB - 1) * 6 + (j + 1) % 6, (j + 1) % 6, j))])])
tm = trimesh.Trimesh(v, f, process=False); f = f if tm.volume > 0 else f[:, ::-1]; wn = np.repeat(SHIRT.weights(mid_n), 6, 0); pv, pn = unpose(v, igl.per_vertex_normals(v, f), wn, A50); tee_.add(pv, f, wn, zone=1, n=pn, ao=.95)

# ================= THE SATCHEL =================
bag = Item(); BODYW = lambda P: fixed(len(P), pelvis=.86, spine_01=.08, thigh_l=.06); steel, tan = 2, 1; under = (sv[sf][:, :, 1].mean(1) < 1.56) & ~sl[sf].all(1); ON = Target(sv, sf[under], ws)
hi_, lo_ = np.array([-.118, 1.512, -.045]), np.array([.196, .985, -.060]); u_ = nrm(hi_ - lo_); c = (hi_ + lo_) / 2
v, f, mid, nn, tn, up = loop(ON, c, [0, 0, 1.], u_, off=.0008, thick=.0070, width=.040, n=52); wS = ON.weights(np.tile(mid - nn * .008, (6, 1)), ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_r']); pv, pn = unpose(v, igl.per_vertex_normals(v, f), wS, A50); bag.add(pv, f, wS, n=pn, ao=np.repeat([.35, .8, 1, 1, .8, .35], 52)); s_ = np.linspace(0, 2 * np.pi, 52, endpoint=False)
i = min((i for i in range(52) if np.cos(s_[i]) > .3), key=lambda i: abs(mid[i][1] - 1.330)); bv, bf = frame(mid[i] - nn[i] * .002, tn[i], up, nn[i], .040, .054, .0080, .0065); bag.add(bv, bf, np.tile(wS[i], (len(bv), 1)), zone=steel)
j = min((i for i in range(52) if np.cos(s_[i]) > .3), key=lambda i: abs(mid[i][1] - 1.275)); bv, bf = box(mid[j] + nn[j] * .0005, tn[j], up, nn[j], .016, .047, .0080); bag.add(bv, bf, np.tile(wS[j], (len(bv), 1)), ao=.85)            # the keeper loop under it
ph = 1.92; o = nrm(np.array([np.sin(ph), 0, np.cos(ph)])); x = nrm(np.cross([0, 1., 0], o)); Y = np.array([0, 1., 0]); allv = np.vstack([sv, TROU.v]); T2 = Target(allv, np.vstack([sf, TROU.f + len(sv)]), np.vstack([ws, TROU.w]))
CY = .872; r = np.nanmax([T2.last(np.array([[0, y, -.035]]) + x * q, o[None], .45)[0] for y in (.80, .88, .95) for q in (-.09, 0, .09)]); base = np.array([0, CY, -.035]) + o * (r + .004)                          # (it stands off the widest thing behind it, so nothing pokes through)
W_, H_, D_ = .262, .205, .070
def part(cn, w, h, d, zone, rd=.10, ao=None): v, f = box(cn, x, Y, o, w, h, d, rd); bag.add(v, f, BODYW(v), zone=zone, ao=ao if ao is not None else .55 + .45 * ss(CY - H_ / 2 - .01, CY, v[:, 1]))
part(base + o * D_ / 2, W_, H_, D_, 0, .08)                                                                                        # the body of the bag
part(base + o * D_ / 2 + x * (W_ / 2 + .004), .012, H_ * .90, D_ * .72, tan, .1); part(base + o * D_ / 2 - x * (W_ / 2 + .004), .012, H_ * .90, D_ * .72, tan, .1)                        # gussets
# the flap: over the top and two thirds down the front, corners rounded, a stitched border
def flap(grow, off, th, z):
    prof = [(-.004, H_ / 2 + .003 + off), (D_ * .5, H_ / 2 + .009 + off), (D_ + .003 + off, H_ / 2 - .004 + off * .4), (D_ + .008 + off, .030), (D_ + .009 + off, -.022), (D_ + .007 + off, -.052 - grow)]; n = 13; q = np.linspace(-1, 1, n); rows = []
    for k, (d, h) in enumerate(prof): last_ = k == len(prof) - 1; rows.append(np.array([base + x * a * (W_ / 2 + .007 + grow) + o * d + Y * (h + (.034 * max(0, (abs(a) - .72) / .28) ** 2 if last_ else 0)) for a in q]))
    v = np.vstack(rows); f = facing(v, grid(len(prof), n), base + o * D_ * .3 - Y * .02); nv = igl.per_vertex_normals(v, f); m = len(v); edge = [i for i in range(n)][::-1] + [k * n for k in range(1, len(prof))] + [(len(prof) - 1) * n + i for i in range(1, n)] + [k * n + n - 1 for k in range(len(prof) - 2, 0, -1)]
    vv = np.vstack([v, v - nv * th]); ff = [tuple(t) for t in f]
    for a, b in zip(edge, edge[1:] + edge[:1]): ff += [(a, b, a + m), (b, b + m, a + m)]
    ff = np.array(ff); side = ff[len(f):]; fn = np.cross(vv[side[:, 1]] - vv[side[:, 0]], vv[side[:, 2]] - vv[side[:, 0]]); ctr = v.mean(0); bad = (fn * (vv[side].mean(1) - ctr)).sum(1) < 0; side[bad] = side[bad][:, ::-1]; ff[len(f):] = side; bag.add(vv, ff, BODYW(vv), zone=z, ao=np.r_[np.full(m, .98), np.full(m, .45)])
flap(.004, .0, .006, 0); flap(-.010, .0022, .004, tan)
for sx in (-1, 1):                                                                                                                 # two closing straps with buckles, and the rings the shoulder strap runs through
    p = base + x * sx * .066 + o * (D_ + .0125); part(p + Y * .004, .022, .108, .0060, 0, .1, .95); bv, bf = frame(p - Y * .030 + o * .0020, x, Y, o, .034, .030, .0060, .0055); bag.add(bv, bf, BODYW(bv), zone=steel); part(p - Y * .066, .022, .036, .0055, 0, .2, .8)
    part(base + x * sx * (W_ / 2 - .012) + o * D_ * .45 + Y * (H_ / 2 + .012), .026, .034, .012, 0, .1, .9); bv, bf = frame(base + x * sx * (W_ / 2 - .012) + o * (D_ * .45 - .004) + Y * (H_ / 2 + .034), x, Y, o, .034, .026, .0055, .0070); bag.add(bv, bf, BODYW(bv), zone=steel)
# from each ring up to where the strap leaves his body, so the bag really hangs from it
low = np.argmin(mid[:, 1]); order = [(low + k) % 52 for k in range(-7, 8)]; ends = (mid[order[0]], mid[order[-1]]); nx = [(e - base) @ x for e in ends]; pair = ((1, 0), (-1, 1)) if nx[0] > nx[1] else ((1, 1), (-1, 0))
for sx, e in pair:
    a = base + x * sx * (W_ / 2 - .012) + o * D_ * .45 + Y * (H_ / 2 + .036); idx = order[0] if e == 0 else order[-1]; b = mid[idx] + nn[idx] * .003; q = np.linspace(0, 1, 7)[:, None]; m_ = a + (b - a) * q + (o * .012) * np.sin(np.pi * q); T_ = nrm(np.gradient(m_, axis=0)); out = nrm(o * .7 + nn[idx] * .5); sd = nrm(np.cross(T_, out)); no = nrm(np.cross(sd, T_)); no *= np.sign((no * out).sum(1))[:, None]
    v = np.vstack([m_ + sd * a_ + no * h for a_, h in ((-.018, -.003), (-.018, .0035), (.018, .0035), (.018, -.003))]); f = grid(4, 7, True) if False else np.array([t for r_ in range(4) for k in range(6) for t in ((r_ * 7 + k, r_ * 7 + k + 1, (r_ + 1) % 4 * 7 + k), (r_ * 7 + k + 1, (r_ + 1) % 4 * 7 + k + 1, (r_ + 1) % 4 * 7 + k))]); g_c = np.tile(m_, (4, 1)); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); f = f if (fn * (v[f].mean(1) - g_c[f].mean(1))).sum() > 0 else f[:, ::-1]
    k_ = np.tile(ss(.55, 1., np.linspace(0, 1, 7)), 4)[:, None]; w = BODYW(v) * (1 - k_) + np.tile(wS[idx], (len(v), 1)) * k_; bag.add(v, f, w, ao=.9)
OUT['satchel'] = bag; COVER['satchel'] = np.zeros(len(V2), bool)
# the strap presses the shirt down, and shades it along both sides
d_, _ = cKDTree(mid).query(sv); press = np.clip(1 - d_ / .034, 0, 1) * ~sl; ao_ = np.clip(.95 - .5 * sl, 0, 1) * (1 - .40 * np.clip(1 - np.abs(d_ - .024) / .012, 0, 1) * ~sl); tcv = ((sv * np.c_[np.sign(sv[:, 0] + 1e-9), np.ones((len(sv), 2))]) - SH_) @ AD_
hemz = (sv[:, 1] < HEM + .024) & (np.abs(sv[:, 0]) < .25) | (tcv > .150) & (np.abs(sv[:, 0]) > .245) | (np.hypot(sv[:, 0], sv[:, 2] + .036) < .096) & (sv[:, 1] > 1.44); pv, pn = unpose(sv - sn * (press ** .5 * .0035)[:, None], sn, ws, A50); tee_.add(pv, sf, ws, zone=np.where(sl | hemz, 1, 0), n=pn, ao=ao_)
OUT['tee'] = tee_; COVER['tee'] = (yb > .97) & (xb < .365) & (np.hypot(xb, V2[:, 2] + .036) > .098) & (yb < 1.56) | (yb > .97) & (yb < 1.44) & (xb < .365) | (xb > .670) & (armb > .5)          # (his skin under the shirt, and under the glove cuffs the jacket's sleeves used to hide, isn't drawn, so it can never show through)
for k_, it_ in OUT.items():
    a_ = it_.arrays(); bad = [q for q in 'vnuwc' if not np.isfinite(a_[q]).all()]; bad and print('BAD', k_, bad)
if __name__ == '__main__': save(PUB + 'runner2_start.glb', 'r2s_', OUT, COVER)
