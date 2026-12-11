# FONT SUBSETS (0.9.0): VANTA ZONE's three fonts, cut down to only the characters the game uses, as woff2.
# Latin fonts keep basic Latin + punctuation. The Japanese font keeps ONLY the Japanese characters found in
# next-src/src/style/identity.js (plus digits and a few marks), so it's a few KB instead of several MB.
# Sources (all SIL Open Font License, free, from Google Fonts via the @expo-google-fonts npm packages):
#   Saira Condensed (Omnibus-Type), Zen Kaku Gothic New (Yoshimichi Ohira), JetBrains Mono (JetBrains)
# Usage: npm pack the three @expo-google-fonts packages into /tmp/fnt/x (see CHANGES 0.9.0), then
#        python3 tools/subset_fonts.py        -> next-src/public/fonts/*.woff2
import glob, os, re
from fontTools import subset
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = '/tmp/fnt/x'
OUT = os.path.join(ROOT, 'next-src/public/fonts'); os.makedirs(OUT, exist_ok=True)
ident = open(os.path.join(ROOT, 'next-src/src/style/identity.js'), encoding='utf8').read()
jp = sorted({c for c in ident if ord(c) > 0x2FF})
LATIN = ''.join(chr(c) for c in range(0x20, 0x7F)) + '·–—•°×←→↑↓…'
def find(pat):
  m = glob.glob(os.path.join(SRC, '**', pat), recursive=True)
  if not m: raise SystemExit('missing font ' + pat)
  return m[0]
JOBS = [('display-600', 'SairaCondensed_600SemiBold.ttf', LATIN), ('display-700', 'SairaCondensed_700Bold.ttf', LATIN),
        ('display-800', 'SairaCondensed_800ExtraBold.ttf', LATIN), ('mono-500', 'JetBrainsMono_500Medium.ttf', LATIN),
        ('mono-700', 'JetBrainsMono_700Bold.ttf', LATIN), ('jp-500', 'ZenKakuGothicNew_500Medium.ttf', ''.join(jp) + '0123456789/·・ '),
        ('jp-700', 'ZenKakuGothicNew_700Bold.ttf', ''.join(jp) + '0123456789/·・ ')]
for name, file, text in JOBS:
  o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['*']; o.name_IDs = ['*']; o.notdef_outline = True
  f = subset.load_font(find(file), o); s = subset.Subsetter(o); s.populate(text=text); s.subset(f)
  out = os.path.join(OUT, name + '.woff2'); subset.save_font(f, out, o)
  print(f'{name}: {os.path.getsize(out) // 1024} KB')
print('JP characters:', ''.join(jp))
