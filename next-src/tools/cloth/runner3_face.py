"""THE RUNNER v3's FACE: the same head and the same drawn face as v2, early 30s, with a higher fade cut to a point behind the ear -> public/face3_paint.webp

    python3 body.py ; python3 runner3_face.py ; then: node tools/pack_textures.mjs face3        (v2's face_paint.webp is not touched)

The drawing tools and the front view are v2's (runner2_body.py): same eyes, brows, moustache and beard. Only what is listed here is new."""
import runner2_body as F2B
from runner2_body import *
def front3():
    """v2's face, ten years on: the line beside the mouth, the cheekbone, a crisper squared hairline. Nothing sagging, nothing tired"""
    im = front(); p = Pen(-.13, 1.825)
    for s in (1, -1):
        m = lambda P: [(s * x, y) for x, y in P]
        p.ink(m([(.0262, 1.6535), (.0325, 1.6455), (.0372, 1.6365)]), .0011, WARM, .60); p.ink(m([(.0445, 1.6725), (.0530, 1.6655), (.0585, 1.6560)]), .0012, WARM, .45); p.ink(m([(.0445, 1.6880), (.0495, 1.6860)]), .0009, WARM, .45)
    a = p.get(); al, bl = a[..., 3:] / 255, im[..., 3:] / 255; o = al + bl * (1 - al); return np.dstack([np.where(o > 0, (a[..., :3] * al + im[..., :3] * bl * (1 - al)) / np.maximum(o, 1e-6), 0), o * 255])
def side3():
    yy, xx = np.mgrid[0:1024, 0:1024]; z, y = xx / S - .14, 1.825 - yy / S; rng = np.random.default_rng(1)
    # THE FADE: skin, a breath of stubble, then full in under two fingers. High at the temple, dropping towards the nape
    low = np.interp(z, [-.115, -.080, -.050, .000, .050], [1.690, 1.700, 1.716, 1.728, 1.732]); a = np.clip((y - low) / .034, 0, 1) ** 1.7; grain = cv2.GaussianBlur(rng.random((1024, 1024)).astype(np.float32), (0, 0), .8); grain = (grain - grain.mean()) / grain.std(); a = np.clip(a + grain * .13 * np.sin(np.pi * np.clip(a, 0, 1)), 0, 1)
    out = np.zeros((1024, 1024, 4)); out[..., :3] = [int(HAIR[i:i + 2], 16) for i in (5, 3, 1)]; out[..., 3] = a * 250
    # THE CUT: solid hair left standing with a hard edge. It leaves the temple as a band, swells over the ear and ends in a long point behind it; a second, thinner blade follows it down
    k = Pen(-.14, 1.825)
    k.fill([(.0525, 1.7640), (.0525, 1.7640), (.0525, 1.7440), (.0525, 1.7440), (.0300, 1.7375), (.0050, 1.7330), (-.0200, 1.7300), (-.0420, 1.7215), (-.0620, 1.7045), (-.0790, 1.6830), (-.0790, 1.6830), (-.0735, 1.7060), (-.0745, 1.7250), (-.0830, 1.7430), (-.0830, 1.7430), (-.1200, 1.7600), (-.1400, 1.7700), (-.1400, 1.8250), (-.1400, 1.8250), (.0525, 1.8250), (.0525, 1.8250)], HAIR, 1., .5)
    k.fill([(-.0870, 1.7370), (-.0870, 1.7370), (-.0840, 1.7120), (-.0920, 1.6780), (-.0920, 1.6780), (-.1010, 1.7000), (-.1080, 1.7260), (-.1080, 1.7480), (-.1080, 1.7480)], HAIR)
    # one razor line inside the band, skin showing clean through it
    m = Pen(-.14, 1.825); m.ink([(.0540, 1.7535), (.0250, 1.7470), (-.0050, 1.7430), (-.0330, 1.7360), (-.0560, 1.7190)], .0034, '#ffffff', 1., (1., .1)); cut = 1 - m.get()[..., 3] / 255
    kk = k.get(); hard = kk[..., 3] / 255 * cut; ear = .9 * np.clip(1 - np.hypot((z + .029) / .026, (y - 1.692) / .036), 0, .25) / .25; soft_ = out[..., 3] / 255 * np.clip((.0525 - z) / .0012, 0, 1) * (1 - ear) * cut; out[..., 3] = np.maximum(hard, soft_) * 255
    # sideburn: short, square. And the drawn ear and jaw strokes v2 has
    q = Pen(-.14, 1.825); q.fill([(.0180, 1.7360), (.0180, 1.7360), (.0100, 1.7340), (.0060, 1.7050), (.0060, 1.7050), (.0160, 1.7050), (.0160, 1.7050)], HAIR, .80)
    q.ink([(-.0130, 1.7120), (-.0290, 1.7175), (-.0425, 1.7030), (-.0400, 1.6820), (-.0300, 1.6680)], .0018, INK, .8); q.ink([(-.0215, 1.7060), (-.0330, 1.7030), (-.0330, 1.6880), (-.0240, 1.6800)], .0016, INK, .75); q.fill([(-.0180, 1.6980), (-.0250, 1.6990), (-.0275, 1.6880), (-.0205, 1.6830)], SHADE, .6)
    for i in range(6): q.ink([(.036 - i * .0065, 1.6250 - i * .0008), (.026 - i * .0065, 1.6110 + i * .0002)], .0011, WARM, .50)
    e = q.get(); ae, ao = e[..., 3:] / 255, out[..., 3:] / 255; al = ae + ao * (1 - ae); out[..., :3] = np.where(al > 0, (e[..., :3] * ae + out[..., :3] * ao * (1 - ae)) / np.maximum(al, 1e-6), 0); out[..., 3:] = al * 255; return out
im = np.hstack([front3(), side3()]); al = im[..., 3]; idx = distance_transform_edt(al < 3, return_distances=False, return_indices=True); im[..., :3] = im[..., :3][idx[0], idx[1]]
im = im.round().clip(0, 255).astype(np.uint8); cv2.imwrite(PUB + 'face3_paint.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 101]); bg = np.full((*im.shape[:2], 3), (66, 88, 122), float); a = im[..., 3:] / 255.; cv2.imwrite('/home/claude/gunwork/face3.png', (bg * (1 - a) + im[..., :3] * a).astype(np.uint8)); print('face3', os.path.getsize(PUB + 'face3_paint.webp') // 1024, 'KB')
