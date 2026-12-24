# FAST RUNNER (0.60): runs an existing test with the scenery hidden, so a frame costs a fraction on a machine with no GPU (4-6x quicker).
# Physics, feet and fights are the same: only drawing changes (0.103: nothing is drawn at all, as in _studio.py). Don't use it for tests that look at pictures (light, look, style, perf).
# usage: python3 next-src/tests/fast.py melee almighty limbs           (VZ_URL=http://localhost:8766 to test another build)
import sys, os, runpy, time, re
from playwright.sync_api import Page
HIDE = """(()=>{if(!window.VZN||!VZN.scene?.player||window.__fast)return;window.__fast=1;{const g=VZN.engine._gl;window.DRAW=false;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']){const o=g[k].bind(g);g[k]=(...a)=>{if(DRAW)o(...a)}}}const S=VZN.scene,keep=new Set([S.player.ch.root,...S.combat.foes.map(f=>f.root)]);
 for(const m of S.meshes){let x=m,ok=/fx|flow|glow|bolt|push|zap|shard|boom|rush|spell|muzzle|tracer|puff$/i.test(m.name);while(x&&!ok){if(keep.has(x))ok=true;x=x.parent}if(!ok)m.layerMask=0}})()"""
URL = os.environ.get('VZ_URL'); ev, go = Page.evaluate, Page.goto
def evaluate(self, js, *a, **k):
    if isinstance(js, str) and 'H.step' in js:
        try: ev(self, HIDE)
        except Exception: pass
    return ev(self, js, *a, **k)
Page.evaluate = evaluate
if URL: Page.goto = lambda self, u, *a, **k: go(self, u.replace('http://localhost:8765', URL), *a, **k)
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); bad = []
class Tee:   # (older tests print RESULT FAIL and still exit 0: read what they print)
    def __init__(self, o): self.o, self.bad, self.all = o, False, ''
    def write(self, t):
        self.all = (self.all + t)[-4000:]
        if re.search(r'RESULT FAIL|^FAIL ', self.all, re.M): self.bad = True
        return self.o.write(t)
    def flush(self): self.o.flush()
sys.stdout = tee = Tee(sys.stdout)
names = [a for a in sys.argv[1:]]; sys.argv = sys.argv[:1]
for n in names:
    t = time.time(); print('==', n, flush=True); code = 0; tee.bad, tee.all = False, ''
    try: runpy.run_path(os.path.join(here, n + '.py'), run_name='__main__')
    except SystemExit as e: code = e.code or 0
    except Exception as e: code = 1; print('CRASH', type(e).__name__, str(e)[:300])
    if code or tee.bad: bad.append(n)
    print(f'   ({time.time() - t:.0f} s)', flush=True)
print('FAST', 'ALL PASS' if not bad else 'FAILED: ' + ' '.join(bad)); sys.exit(1 if bad else 0)
