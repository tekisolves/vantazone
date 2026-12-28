"""THE RUNNER v4 (28 Dec 2026): all black, loose and simple, with one thread of Vanta running through him -> public/runner4_kit.glb

    python3 runner3_body.py ; python3 runner4_kit.py

Khaya: "a baggy hoodie ... same with trousers, all black, with a light strip of vanta flowing through him, getting brighter with power. Cuffed in crimson velvet wraps.
High tops with vanta accents. Keep the gear, add the satchel, make it high tech for a runner. The gloves can have vanta streams, all in good taste."
The CUT is what a battle-school uniform in today's anime has (roomy, heavy hood, tapered into the shin); no crest, no buttons, no school: it is his own.
It stands on v3's kit (same maths, same gear, laid on the new cloth) and changes nothing of it. v3 with the blue jacket stays as it was.
THE THREAD: collar bone -> shoulder -> outside of the sleeve -> back of the hand; and collar bone -> side -> outside of the leg -> wraps -> shoe. One item, `lines`, one colour.
It flows outward from his chest because the shader measures how far each point is from it (style/toon.js FLOW)."""
import pygltflib as G
import runner3_kit as K3
from runner3_kit import *
from runner3_kit import V2, F2, W2, BODY, POSED, A50, VA, armb, yb, xb, unpose, even, sdf, hang, smin, smax, mesh, mirror, drop, stroke, ridge, half, TORSO, SH, AD, LA, K2
from runner3_body import stretch
OUT, COVER = {}, {}; none = np.zeros(len(V2), bool); thread = Item()

# ================= THE HOODIE: heavy and roomy. It hangs from the shoulders, blouses over a ribbed hem, and the sleeves pool at the wrist =================
HB4 = .925
def hoodie():
    c = .0052; lo, hi = np.array([0., HB4 - .02, -.330]), np.array([.740, 1.640, .300]); ax = [np.arange(lo[k], hi[k], c) for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); x, y, z = P[..., 0], P[..., 1], P[..., 2]; af = armb[F2].mean(1) > .55
    tor = gaussian_filter(sdf(P, VA, F2[~af]), .020 / c); arm = gaussian_filter(sdf(P, VA, F2[af]), .014 / c); t = (P - SH) @ AD; q = np.arctan2(z - SH[2], ((P - SH) @ np.array([AD[1], -AD[0], 0]))); a = np.arctan2(x, z + .03)
    tor = hang(tor, c, .012, .46) - np.interp(y, [HB4, .965, .985, 1.05, 1.20, 1.36, 1.5], [.018, .020, .034, .042, .034, .022, .013])                       # full round the waist, drawn in by the rib
    tor = np.where(y < 1.42, smax(tor, x - (.226 + .22 * np.maximum(y - 1.32, 0)), .020), tor)
    perp = np.linalg.norm((P - SH) - t[..., None] * AD, axis=-1); tube = perp - np.interp(t, [0, .10, .25, LA - .12, LA - .050, LA - .036, LA], [.082, .092, .092, .088, .080, .056, .054]); slv = smin(arm - .0100, np.where(t > -.02, tube, 9.), .022); f = smin(tor, slv, .018); own = slv - tor
    f = f - .0068 * ridge(t * 21 + .8 * np.sin(q)) * np.exp(-((t - LA + .12) / .075) ** 2) - .0046 * ridge(t * 26 + 1.1 * np.sin(q)) * np.exp(-((t - .25) / .06) ** 2) * ss(-.5, .8, np.cos(q))      # folds only where cloth piles up: above the cuff, in the elbow
    f = f - .0085 * ridge(a * 3.2 + y * 13) * np.exp(-((y - 1.015) / .038) ** 2) * (x < .27)                                                                # and where it blouses over the hem
    pk = np.maximum(np.maximum(x - (.128 - .55 * np.maximum(y - 1.075, 0)), np.abs(y - 1.080) - .062), -z); f = f - .0062 * ss(.004, -.004, pk)                    # the pouch in front
    solid = f.copy(); f = smax(f, HB4 - y, .003); f = smax(f, t - (LA - .008), .003); rn = np.hypot(x, z + .036); f = np.where(y > 1.42, np.maximum(f, .070 - rn), f); f = np.maximum(f, y - (1.552 - .070 * ss(-.05, .05, z)) - .5 * ss(.15, .21, x))
    solid = np.concatenate([solid[:0:-1], solid]); f = np.concatenate([f[:0:-1], f]); lo2 = np.array([-(f.shape[0] - 1) / 2 * c, lo[1], lo[2]]); v, fc = mesh(f, lo2, c, 3300); v, fc = trimesh.remesh.subdivide_to_size(v, fc, .055); ct = v[fc].mean(1); depth = map_coordinates(solid, ((ct - lo2) / c).T, order=1, mode='nearest')
    v, fc = drop(v, fc, (depth > -.0095) & (ct[:, 1] > HB4 + .003)); m = trimesh.Trimesh(v, fc, process=True); return np.array(m.vertices), np.array(m.faces), RegularGridInterpolator(ax, own, bounds_error=False, fill_value=0.)
hv, hf, own_ = hoodie(); own = ss(-.006, .014, own_(half(hv)))[:, None]; wh = even(hv, hf, POSED.weights(hv) * (1 - own) + TORSO.weights(hv) * own, 12); HOOD4 = Target(hv, hf, wh); th_ = (hv * np.c_[np.sign(hv[:, 0] + 1e-9), np.ones(len(hv)), np.ones(len(hv))] - SH) @ AD
pv, pn = unpose(hv, igl.per_vertex_normals(hv, hf), wh, A50); ho = Item(); ho.add(pv, hf, wh, zone=np.where((hv[:, 1] < HB4 + .046) & (np.abs(hv[:, 0]) < .3) | (th_ > LA - .046), 1, 0), n=pn, ao=.95); OUT['hoodie'] = ho
COVER['hoodie'] = K3.COVER['hoodie'] | (armb > .3) & (xb < .672) | (yb > 1.43) & (yb < 1.538) & (xb > .078)
def lay4(P, o):
    P = np.asarray(P, float); m = HOOD4.m.ray.intersects_location(P, np.tile(np.asarray(o, float), (len(P), 1)), multiple_hits=False); q = np.full((len(P), 3), np.nan); q[m[1]] = m[0]; return q[~np.isnan(q[:, 0])]
def ink4(P, o, w=.0030, item=ho, zone=2, lift=.0012, **k): q = lay4(P, o); len(q) > 3 and stroke(item, HOOD4, q, w, zone, lift=lift, M=A50, taper=False, n=max(5, min(18, len(q))), **k)
FR, BK = [0, 0, -1.], [0, 0, 1.]
for s in (1, -1): ink4([(s * (.128 - .036 * k), 1.080 - .055 + .120 * k, .6) for k in np.linspace(0, 1, 7)], FR, .0034)                  # the pouch's slanted openings

# ================= THE TROUSERS: wide and long in the thigh, bloused over the wraps at the shin =================
WY = .318                                                                                                                # where the wraps take over
def trousers():
    c = .0054; lo, hi = np.array([-.010, WY - .060, -.290]), np.array([.390, 1.060, .260]); ax = [np.arange(lo[k], hi[k], c) for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); x, y, z = P[..., 0], P[..., 1], P[..., 2]; d = gaussian_filter(sdf(P, V2, F2[(armb[F2].mean(1) < .3) & (V2[F2][:, :, 1].min(1) > .10)]), .016 / c); body = d.copy(); hung = hang(d, c, .030, .55); d = d + (hung - d) * ss(-.015, .080, x)
    cx, cz = .1260 + .010 * ss(.9, .1, y), -.034 + .010 * ss(.5, .1, y); rx = np.interp(y, [WY, WY + .035, WY + .10, .55, .80], [.070, .102, .114, .110, .110]); rz = np.interp(y, [WY, WY + .035, WY + .10, .55, .80], [.078, .116, .130, .124, .124]); leg = (np.abs((x - cx) / rx) ** 2.2 + np.abs((z - cz) / rz) ** 2.2) ** (1 / 2.2) * .11 - .11
    a = np.arctan2(z - cz, x - cx); loose = d - np.interp(y, [.54, .75, .92, .985, 1.02], [.016, .018, .015, .008, .0055]); f = smin(np.maximum(loose, WY + .03 - y), np.maximum(leg, y - .82), .050); f = np.where(y < WY + .05, np.minimum(f, np.maximum(leg, -9)), f)
    f = f - .0085 * ridge(y * 22 + .7 * np.sin(a) + .2) * np.exp(-((y - WY - .070) / .050) ** 2) - .0050 * ridge(y * 17 + .8 * np.sin(a + 1)) * np.exp(-((y - .52) / .05) ** 2) * ss(.2, -.8, np.sin(a)) - .0034 * ridge(y * 30 + x * 30) * np.exp(-(((y - .885) / .04) ** 2 + ((x - .06) / .06) ** 2)) * (z > -.05)      # it piles up on the wraps, folds behind the knee, creases at the hip
    f = np.where(y < .885, smax(f, .0065 - x, .008), f); f = smax(f, WY - .030 - y, .003); f = np.maximum(f, y - 1.022)
    v, fc = mesh(f, lo, c, 1900); ct = v[fc].mean(1); fn = nrm(np.cross(v[fc[:, 1]] - v[fc[:, 0]], v[fc[:, 2]] - v[fc[:, 0]])); lid = (ct[:, 1] > 1.018) | (ct[:, 1] < WY - .026) | (ct[:, 0] < .001) & (np.abs(fn[:, 0]) > .8); v, fc = drop(v, fc, ~lid); v[np.abs(v[:, 0]) < .0045, 0] = 0; return mirror(v, fc)
v, f = trousers(); leg_ = np.where(v[:, 0] >= 0, 1, -1); w = np.zeros((len(v), len(NAMES)))
for s in (1, -1): w[leg_ == s] = K2.LT[s].weights(v[leg_ == s])
w[:, [B['foot_l'], B['foot_r'], B['ball_l'], B['ball_r']]] *= .05; w /= w.sum(1, keepdims=True); w = even(v, f, w, 14)
for q in 'lr': a, b = B['thigh_' + q], B['calf_' + q]; both = w[:, a] + w[:, b]; k = ss(.700, .400, v[:, 1]); near = ss(.80, .72, v[:, 1]); w[:, b] += near * (both * k - w[:, b]); w[:, a] = both - w[:, b]
tr = Item(); tr.add(v, f, w, zone=0, ao=.95); TROU4 = Target(v, f, w); OUT['trousers'] = tr; COVER['trousers'] = (yb < 1.0) & (yb > WY + .02) & (armb < .3)
LEG4 = {s: Target(v, f[(v[f][:, :, 0] * s > -.001).all(1)], w) for s in (1, -1)}
def tline(s, P, d, wd, item=tr, zone=2, **k): T = LEG4[s]; m = T.m.ray.intersects_location(np.asarray(P, float), np.tile(np.asarray(d, float), (len(P), 1)), multiple_hits=False); q = np.full((len(P), 3), np.nan); q[m[1]] = m[0]; q = q[~np.isnan(q[:, 0])]; len(q) > 3 and stroke(item, T, q, wd, zone, taper=False, n=min(18, len(q)), **k)
for s in (1, -1): tline(s, [(s * (.100 + .060 * k), .945 - .115 * k, .5) for k in np.linspace(0, 1, 8)], [0, 0, -1], .0032)            # the slanted hip pocket

# ================= THE HIGH TOPS: black, padded at the ankle, flat thick sole =================
def shoe():
    lo, hi, c = np.array([.010, -.040, -.230]), np.array([.255, .235, .200]), .0039; ax = [np.arange(lo[k], hi[k], c) for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); d = sdf(P, V2, F2[(V2[F2][:, :, 1].max(1) < .5) & (V2[F2][:, :, 0].min(1) > 0)]); x, y, z = P[..., 0], P[..., 1], P[..., 2]; g = gaussian_filter(d, .010 / c); cx = .1185
    toe = (np.abs((x - cx) / .055) ** 2.6 + np.abs((y - .012) / .045) ** 2.6 + np.abs((z - .080) / .086) ** 2.6) ** (1 / 2.6) * .046 - .046; top = .172 + .010 * ss(-.09, -.13, z) - .010 * ss(-.05, .02, z)
    up = g - .0125 - .0070 * np.exp(-((y - .148) / .022) ** 2) - .0030 * np.exp(-((y - .100) / .018) ** 2); upper = np.maximum(smax(smin(up, toe, .030), -(y + .002), .004), y - top)                                    # two rolls of padding round the ankle
    tongue = np.sqrt(((x - cx) / .030) ** 4 + ((y - .160) / .052) ** 4 + ((z + .012 + .20 * (y - .15)) / .013) ** 2) * .013 - .013; upper = smin(upper, np.maximum(tongue, -g - .014), .008); upper = upper - .0030 * ss(.055, .043, y)
    plan = gaussian_filter(np.where((y < .060) & (y > .0), upper, 1).min(1), .012 / c)[:, None, :]; base = np.broadcast_to(plan, d.shape) - .0090; roll = .009 * ss(.11, .17, z); top_ = .0320 + .004 * ss(.10, .15, z); upper = smax(upper, top_ - .006 - y, .002); sole = smax(smax(base, y - top_, .003), -.0205 + roll - y, .002)
    return [(*mesh(q, lo, c, n), zone) for q, n, zone in ((upper, 980, 0), (sole, 460, 1))]
SHOE = shoe(); FEET = ['foot_{}', 'ball_{}', 'calf_{}']; sn = Item(); k7 = np.linspace(0, 1, 9)
for s, sd_ in ((1, 'l'), (-1, 'r')):
    for v, f, zone in SHOE:
        v = v * [s, 1, 1]; f = f if s > 0 else f[:, ::-1]; w = even(v, f, BODY.weights(v, [b.format(sd_) for b in FEET]), 5); sn.add(v, f, w, zone=zone, ao=.75 + .25 * ss(.02, .06, v[:, 1]) if zone == 0 else .95)
        if zone == 0: UP = Target(v, f, w)
        else: SO = Target(v, f, w)
    cx = s * .1185
    def on(P, w_=.0032, z_=2, T=UP, lift=.0012, item=sn): stroke(item, T, P, w_, z_, lift=lift, taper=False, n=len(P))
    for sg in (1, -1): on([(cx + sg * (.034 + .006 * k), .062 + .100 * k, .056 - .078 * k) for k in k7]); on([(cx + sg * .062, .034 + .070 * k, -.112 - .012 * np.sin(np.pi * k)) for k in k7]); on([(cx + sg * .064, .080 + .030 * k, -.120 + .100 * k) for k in k7], .0028)
    a = np.linspace(-1.3, 1.3, 11); on(np.stack([cx + np.sin(a) * .064, .058 - .020 * np.abs(np.sin(a)), .060 + np.cos(a) * .040], 1), .0036)
    for k in range(7):                                                                                                   # laces, all the way up
        q = np.linspace(-1, 1, 6); t_ = (k + .5) / 7; P_ = np.stack([cx + .026 * q, .062 + .096 * t_ + 0 * q, .056 - .076 * t_ ** .8 + 0 * q], 1); o_ = nrm([0, .55 - .35 * t_, .80]); h_ = UP.m.ray.intersects_location(P_ + o_ * .12, np.tile(-o_, (6, 1)), multiple_hits=False); P_ = P_.copy(); P_[h_[1]] = h_[0]; len(h_[1]) > 3 and stroke(sn, UP, P_[np.sort(h_[1])], .0060, 1, lift=.0030, taper=False, n=6)
    for a0 in np.linspace(-np.pi, np.pi, 7)[:-1]: a = np.linspace(a0, a0 + np.pi / 3 + .03, 10); on(np.stack([cx + np.sin(a) * .085, .0100 + .008 * ss(.11, .17, -.030 + np.cos(a) * .185), -.030 + np.cos(a) * .185], 1), .0070, 2, SO, .0028, thread)      # the thread ends as a line round the sole (in arcs: each one knows which way it faces)
    on([(cx + s * .066, .036 + .118 * k, -.060 - .030 * np.sin(np.pi * k)) for k in np.linspace(0, 1, 9)], .0052, 2, UP, .0014, thread); on([(cx, .050 + .105 * k, -.150) for k in np.linspace(0, 1, 6)], .0052, 2, UP, .0014, thread)
OUT['shoes'] = sn; COVER['shoes'] = (yb < .150)

# ================= THE WRAPS: crimson velvet, wound round the shin from the shoe up to the knee cloth =================
wr = Item()
for s, sd_ in ((1, 'l'), (-1, 'r')):
    pick = (V2[F2][:, :, 0] * s > .01).all(1) & (V2[F2][:, :, 1].max(1) < .55); CALF = Target(np.vstack([V2, LEG4[s].v]), np.vstack([F2[pick], LEG4[s].f[(LEG4[s].v[LEG4[s].f][:, :, 1].max(1) < WY + .004)] + len(V2)]), np.vstack([W2, LEG4[s].w])); allow = ['calf_' + sd_, 'foot_' + sd_]
    ys = np.linspace(.166, WY - .022, 6)
    for i, y_ in enumerate(ys):
        r_mid = np.array([s * (.118 + .006 * (y_ - .16) / .16), y_, -.052 + .012 * (y_ - .16) / .16]); tilt = (.16 + .05 * np.sin(i * 2.1)) * (1 if i % 2 else -.8); v, f, mid, nn, tn, up = loop(CALF, r_mid, [np.cos(tilt), np.sin(tilt), 0], [0, .06 * (-1) ** i, 1], off=.0045 + .0016 * (i % 2), thick=.0062, width=.040, n=18, wave=.003)
        wr.add(v, f, BODY.weights(v, ['calf_' + sd_] if y_ > .20 else allow), zone=0 if i % 2 else 1, ao=np.repeat([.45, .80, 1, 1, .72, .40], 18))
    # the loose end, tucked and hanging on the outside
    p = mid[int(np.argmax(mid[:, 0] * s))] + [s * .004, -.004, 0]; K_ = 7; k = np.linspace(0, 1, K_); C = p + np.stack([s * (.006 + .016 * k), -.135 * k, -.030 * k ** 1.5 + .006 * np.sin(k * 7)], 1); half_ = np.stack([0 * k, .003 * np.ones(K_), .015 + .006 * k], 1); v = np.vstack([C - half_, C + half_, C - half_ + [s * .003, 0, 0], C + half_ + [s * .003, 0, 0]]); g1 = grid(2, K_)
    f = np.vstack([facing(v[:2 * K_], g1, C.mean(0) + [s * .1, 0, 0]), facing(v[2 * K_:], g1, C.mean(0) - [s * .1, 0, 0]) + 2 * K_]); wr.add(v, f, fixed(len(v), **{'calf_' + sd_: 1.}), zone=0, ao=.9, sway=np.tile(k * .8, 4))
OUT['wraps'] = wr; COVER['wraps'] = (yb > .150) & (yb < WY + .02)

# ================= THE GEAR: v3's own pieces (holster, belt, slate, spool, pouch, cells, strap, pen, watch), laid on the new cloth =================
src = open(HERE_ + '/runner3_kit.py').read() if (HERE_ := os.path.dirname(os.path.abspath(__file__))) else ''; cut = lambda a, b: src[src.index(a):src.index(b)]
N_ = dict(vars(K3)); N_.update(TROU=TROU4, hv_=hv, hf_=hf, wh=wh, JACK=HOOD4, lamp=Item(), OUT={}, COVER={}); exec(cut('# ================= THE HOLSTER', 'zip_ = Item()') + '\n' + cut('# 6 THE WATCH', "OUT['zip'] = zip_"), N_)
OUT['holster'], COVER['holster'] = N_['hs_'], none; gear, lamp = N_['g_'], N_['lamp']; OUT['gear'], COVER['gear'] = gear, none; OUT['lights'], COVER['lights'] = lamp, none

# ================= THE SATCHEL: a courier's bag made by people who build scanners. A hard shell that sits against his back hip, never swings into his legs =================
st_ = Item(); HIP4 = Target(np.vstack([TROU4.v, hv]), np.vstack([TROU4.f, hf + len(TROU4.v)]), np.vstack([TROU4.w, wh])); phi = 2.25; d_ = nrm(np.array([np.sin(phi), 0, np.cos(phi)])); r_ = np.nanmax(HIP4.last(np.array([[0, q, -.030] for q in (.92, .99, 1.06)]), np.tile(d_, (3, 1)), .5)); Y = nrm(np.array([0, 1., 0])); O = d_; X = nrm(np.cross(Y, O)); C = np.array([0, .985, -.030]) + O * (r_ + .034); BWs = lambda P: fixed(len(P), pelvis=.75, spine_01=.25)
put = lambda c, w_, h_, d2, z, rnd=.12, item=st_: (lambda vf: item.add(*sharp(*vf), BWs(vf[0])[vf[1].ravel()], zone=z))(box(c, X, Y, O, w_, h_, d2, rnd))
put(C, .200, .150, .060, 0, .16); put(C + O * .018 + Y * .030, .206, .096, .034, 1, .14); put(C + O * .036 - Y * .030, .150, .010, .006, 2); put(C + O * .038 + Y * .010, .046, .024, .010, 2, .2)                # shell, lid, rail, latch
put(C - Y * .078 + O * .002, .150, .012, .040, 1, .2)
for q in (-1, 1): put(C + X * q * .104, .014, .110, .036, 1, .2); put(C + X * q * .076 + O * .0365 + Y * .030, .006, .070, .005, 2, .1, lamp)      # side rails; two lit slots: how full the bag's lock is
OUT['satchel'] = st_; COVER['satchel'] = none

# ================= THE GLOVES: a strap at the wrist, and two threads over the back of each hand =================
gl4 = Item()
for s in (1, -1):                                                                                                        # (v3's white cuff stood off the wrist like a plate when the hand bent. A flat strap bends with it)
    v, f, mid, nn, tn, up = loop(BODY, np.array([s * .7030, 1.4545, -.066]), [0, 1, 0], [0, 0, 1], off=.0062, thick=.0042, width=.026, n=18); w = fixed(len(v), **{('hand_l' if s > 0 else 'hand_r'): .45, ('lowerarm_l' if s > 0 else 'lowerarm_r'): .55}); gl4.add(v, f, w, zone=1, ao=np.repeat([.35, .8, 1, 1, .8, .35], 18))
    v, f = box(mid[2] + nn[2] * .0034, tn[2], up, nn[2], .016, .014, .0040, .15); gl4.add(*sharp(v, f), np.tile(w[:1], (f.size, 1)), zone=2)
OUT['gloves'], COVER['gloves'] = gl4, none; gb = G.GLTF2().load(PUB + 'hero_r.glb'); blob = gb.binary_blob(); a_ = gb.accessors[gb.skins[0].inverseBindMatrices]; bv_ = gb.bufferViews[a_.bufferView]; IB = np.frombuffer(blob, np.float32, a_.count * 16, (bv_.byteOffset or 0) + (a_.byteOffset or 0)).reshape(-1, 4, 4); jn_ = [gb.nodes[j].name for j in gb.skins[0].joints]
for s, sd_ in ((1, 'l'), (-1, 'r')):
    M = np.linalg.inv(IB[jn_.index('hand_' + sd_)].T); pnx = -1 if sd_ == 'r' else 1; to = lambda q: (M @ np.r_[q, 1])[:3]
    for zz in (.020, -.012):
        pts = np.array([[-pnx * (.0245 - .004 * k), .000 + .078 * k, zz * (.35 + .85 * k)] for k in np.linspace(0, 1, 6)]); wd = .0024; v = np.array([to(q + [0, 0, e]) for e in (-wd, wd) for q in pts]); f = grid(2, 6); f = facing(v, f, to([0, .04, 0])); thread.add(v, f, fixed(len(v), **{'hand_' + sd_: 1.}), zone=2)

# ================= HIS HEAD: the short cut, the earrings and the hood are v3's, copied in so only this one file has to be downloaded =================
for k_ in ('hood', 'hoodup', 'crop', 'ear'): OUT[k_], COVER[k_] = K3.OUT[k_], K3.COVER[k_]

# ================= THE THREAD =================
for s in (1, -1):
    ax2 = np.array([AD[0] * s, AD[1], 0]); c0 = SH * [s, 1, 1]; up_ = nrm(np.array([-ax2[1], ax2[0], 0])); up_ = up_ * np.sign(up_[1])
    ink4([c0 + ax2 * t + up_ * .30 + [0, 0, -.004 + .03 * np.sin(t * 5)] for t in np.linspace(-.095, LA - .055, 24)], -up_, .0066, thread, 2, .0020)                        # over the shoulder and down the outside of the sleeve
    ink4([(s * (.095 + .020 * k), 1.485 - .10 * k, .6) for k in np.linspace(0, 1, 6)], FR, .0066, thread, 2, .0020); ink4([(s * (.115 + .055 * k ** .8), 1.385 - .30 * k, .6) for k in np.linspace(0, 1, 12)], FR, .0066, thread, 2, .0020)     # from the collar bone down his side
    ink4([(s * .6, 1.075 - .10 * k, .055 - .070 * k) for k in np.linspace(0, 1, 6)], [-s, 0, 0], .0066, thread, 2, .0020)
    tline(s, [(s * .6, .955 - (.955 - WY - .045) * k, -.012 - .018 * np.sin(k * 3.1)) for k in np.linspace(0, 1, 18)], [-s, 0, 0], .0066, thread, 2, lift=.0020)                      # outside of the leg
ink4([(0, 1.452 - .36 * k, -.6) for k in np.linspace(0, 1, 14)], BK, .0066, thread, 2, .0020)                              # and one down his back
OUT['lines'] = thread; COVER['lines'] = none
for k_, it_ in OUT.items():
    a_ = it_.arrays(); bad = [q for q in 'vnuwc' if not np.isfinite(a_[q]).all()]; bad and print('BAD', k_, bad)
arm_ = [B[n + q] for n in ('upperarm_', 'lowerarm_', 'hand_') for q in 'lr']
for k_, it_ in OUT.items():
    if k_ in ('hood', 'hoodup', 'crop', 'ear'): continue                                                                  # (v3's own, already moved out with his longer arms)
    for i in range(len(it_.p['v'])): it_.p['v'][i] = stretch(it_.p['v'][i], np.asarray(it_.p['w'][i])[:, arm_].sum(1))
if __name__ == '__main__': save(PUB + 'runner4_kit.glb', 'r4_', OUT, COVER)
