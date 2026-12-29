"""HIS MOUTH OPENS NOW: hero.py painted the inside of it nearly black (it never opened). This puts the teeth, gums and tongue back into the head's picture, a little in the shade.
python tools/runner5/mouth.py <rocketbox folder>   (run once after pack.py)"""
import sys, os, numpy as np
from PIL import Image, ImageFilter
D = os.path.dirname(os.path.abspath(__file__)) + '/../../public/runner5/'; src = Image.open(sys.argv[1] + '/Assets/Avatars/Adults/Male_Adult_12/Textures/m007_head_color.tga').convert('RGB')
for name in ('h_color', 'h_color_s'):
    im = Image.open(D + name + '.webp').convert('RGB'); n = im.size[0]; a = np.asarray(im).astype('f4') / 255; s = np.asarray(src.resize((n, n), Image.LANCZOS)).astype('f4') / 255
    y, x = np.mgrid[0:n, 0:n] * 1100 / n; tooth = np.clip((s.min(2) - .28) / .22, 0, 1)[..., None]                       # (teeth are the only pale thing in there)
    into = np.clip((y - 657) / 3, 0, 1) * np.clip((222 - x) / 3, 0, 1); into = into[..., None]; new = s * (.62 * (1 - tooth) + 1.0 * tooth) * (1 - tooth) + tooth * np.minimum(s * np.array([1.02, .99, .93]) , .86)
    Image.fromarray(((a * (1 - into) + new * into) * 255 + .5).clip(0, 255).astype('u1')).save(D + name + '.webp', quality=88, method=6); print(name, n, os.path.getsize(D + name + '.webp'))
