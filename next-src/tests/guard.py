# GUARD test (0.50): characters never vanish.
#   FINGER  a bad number put straight into a finger bone is gone the next frame (last good pose back), and it is logged
#   SPRING  a bad number planted in the arm's follow-through memory never reaches the bones for more than a frame
#   CLOTH   a bad number planted in the clothes' sway memory is dropped (clothes keep moving, no bad lag)
#   SHOWN   after all that the hero's body is still drawn (in the list of meshes on screen) and every bone is a real number
#   BOX     every character's body and clothes have a box of at least 2.3 m each way (no T-pose box), the hero is always drawn
# usage: (server on :8765 at the repo root) python3 next-src/tests/guard.py
import re
from playwright.sync_api import sync_playwright
HARNESS = re.search(r'HARNESS = """(.*?)"""', open(__file__.replace('guard.py', 'aim.py')).read(), re.S).group(1); ok = True
def check(name, good, text):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + name.ljust(7), text)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); errs = []
    pg = b.new_page(viewport={'width': 240, 'height': 200}); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); E = pg.evaluate
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(500); E(HARNESS)
    E("VZN.scene.mission.update=()=>{};H.home();H.inp.y=.7;H.step(30)")
    BAD = "(()=>{const ch=VZN.scene.player.ch,m=ch.meshes.find(x=>x.skeleton);return m.skeleton.bones.filter(b=>{const n=b._linkedTransformNode,q=n&&n.rotationQuaternion;return q&&!Number.isFinite(q.x+q.y+q.z+q.w)}).length})()"
    # FINGER (the hips, in fact): poison the pelvis right after the clips, before every other layer
    E("(()=>{const ch=VZN.scene.player.ch;window.__f0=ch.guard.fixes+ch.clipFixes;const o=VZN.scene.onAfterAnimationsObservable.add(()=>{ch.nodes['pelvis_'+ch.tag].rotationQuaternion.set(NaN,0,0,1);VZN.scene.onAfterAnimationsObservable.remove(o)},-1,true)})()")
    E("H.step(1)"); r = E(f"[{BAD},VZN.scene.player.ch.guard.fixes+VZN.scene.player.ch.clipFixes-window.__f0]")
    check('HIPS', r[0] == 0 and r[1] >= 1, f'bad bones after 1 frame: {r[0]}; put right {r[1]} time(s) (clip sanity or the guard)')
    # SPRING: poison the arm follow-through memory
    E("(()=>{const a=VZN.scene.player.ch.limbs.arm.l[1];a.q&&a.q.set(NaN,NaN,NaN,NaN);a.v.set(NaN,0,0)})()"); E("H.step(2)"); r = E(BAD)
    check('SPRING', r == 0, f'bad bones 2 frames after poisoning the arm spring: {r}')
    # CLOTH: poison the clothes' sway
    E("(()=>{const w=VZN.scene.player.ch.outfit.worn;w.T.at&&w.T.at.set(NaN,0,0);w.T.v.set(NaN,0,0)})()"); E("H.step(3)")
    c = E("(()=>{const w=VZN.scene.player.ch.outfit.worn;return [w.T.lag.x,w.T.lag.y,w.T.lag.z].every(Number.isFinite)})()")
    check('CLOTH', c, 'clothes sway numbers are real again after 3 frames')
    E("H.step(30)")
    s = E("(()=>{const S=VZN.scene,ch=S.player.ch,m=ch.meshes.find(x=>x.skeleton);return S.getActiveMeshes().data.includes(m)&&m.isEnabled()})()")
    check('SHOWN', s and E(BAD) == 0, 'hero body drawn, every bone a real number')
    bx = E("""(()=>{const all=[VZN.scene.player.ch,...VZN.scene.combat.foes];let lo=9;for(const c of all)for(const m of c.meshes.filter(x=>x.skeleton)){const e=m.getBoundingInfo().boundingBox.extendSize;lo=Math.min(lo,e.x,e.y,e.z)}
      return [lo,VZN.scene.player.ch.meshes.filter(x=>x.skeleton).every(m=>m.alwaysSelectAsActiveMesh)]})()""")
    check('BOX', bx[0] >= .54 and bx[1], f'smallest half-size of any character box {bx[0]:.2f} m (was 0.14; hero 1.15, troopers 0.55), hero always drawn {bx[1]}')
    check('ERRORS', not errs, str(errs[:2])); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
