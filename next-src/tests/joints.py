# JOINTS test (0.52): skin and clothes bend alike, the shoulder lifts with the arm, and the hand never moves because of it.
#   RAMP     at the shoulder, elbow, wrist, knee and ankle, the body's skin and his outfit hand over between the two bones on the same
#            curve (child bone's share, in 2 cm steps across the joint, within 0.1). Before 0.52 the sleeve's elbow ramp was 4x wider
#            than the skin's: bend the arm and they parted ("the arm snaps off the joint")
#   SHRUG    arms straight up: the collar bones turn up with them (>= 15 deg); arms down by his sides: they don't (< 2 deg)
#   EXACT    the shoulder rhythm and forearm twist never move the hand: hand position with them on vs off, same frame, < 3 mm
#   UNIT     the ramp maths alone (node tests/unit/skinfix.test.mjs)
# usage: (server on :8765 at the repo root) python3 next-src/tests/joints.py
import re, subprocess, os
from playwright.sync_api import sync_playwright
HARNESS = re.search(r'HARNESS = """(.*?)"""', open(__file__.replace('joints.py', 'aim.py')).read(), re.S).group(1); ok = True
def check(name, good, text):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + name.ljust(7), text)
u = subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'unit', 'skinfix.test.mjs')], capture_output=True, text=True)
check('UNIT', u.returncode == 0, (u.stdout + u.stderr).strip()[:200])
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); errs = []
    pg = b.new_page(viewport={'width': 240, 'height': 240}); pg.on('pageerror', lambda e: errs.append(str(e)[:300])); E = pg.evaluate
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=mid&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(500); E(HARNESS)
    E("VZN.scene.mission.update=()=>{};VZN.scene.combat.brain.think=()=>false")
    # (0.99: his WHOLE body is compared, covered or not; soft things that lie loose on top, the fur, the scarf and the locs, are left out)
    # ---- RAMP: child share per 2 cm bin across each joint, body vs outfit
    r = E("""(()=>{const ch=VZN.scene.player.ch,body=ch.meshes.find(m=>m.skeleton&&!m.name.startsWith('outfit')),out={};
      const share=(m,pa,cn,nx)=>{const B=m.skeleton.bones,jp=n=>{const M=B.find(x=>x.name==n).getAbsoluteInverseBindMatrix().clone().invert();return [M.m[12],M.m[13],M.m[14]]};
        const P=m.getVerticesData('position'),J=m.getVerticesData('matricesIndices'),W=m.getVerticesData('matricesWeights'),pi=B.findIndex(x=>x.name==pa),ci=B.findIndex(x=>x.name==cn),J0=jp(cn),J1=nx?jp(nx):null;
        let d=J1?[J1[0]-J0[0],J1[1]-J0[1],J1[2]-J0[2]]:(()=>{const a=jp(pa);return [J0[0]-a[0],J0[1]-a[1],J0[2]-a[2]]})();const L=Math.hypot(...d);d=d.map(x=>x/L);const bins={};
        const idx=m===body?ch.bare.idx:m.getIndices(),used=new Set(idx);for(let v=0;v<P.length/3;v++){if(!used.has(v)||(m===ch.outfit&&m.built.loose[v]))continue;let wp=0,wc=0;for(let k=0;k<4;k++){if(J[v*4+k]==pi)wp+=W[v*4+k];if(J[v*4+k]==ci)wc+=W[v*4+k]}if(wp+wc<.3)continue;
          const t=(P[v*3]-J0[0])*d[0]+(P[v*3+1]-J0[1])*d[1]+(P[v*3+2]-J0[2])*d[2],k=Math.round(t*50);if(Math.abs(k)>3)continue;(bins[k]=bins[k]||[]).push(wc/(wp+wc))}
        const o={};for(const k in bins)if(bins[k].length>=3)o[k]=bins[k].reduce((a,b)=>a+b)/bins[k].length;return o};
      for(const [pa,cn,nx] of [['clavicle_l','upperarm_l','lowerarm_l'],['upperarm_l','lowerarm_l','hand_l'],['lowerarm_l','hand_l',null],['thigh_l','calf_l','foot_l'],['calf_l','foot_l','ball_l'],['upperarm_r','lowerarm_r','hand_r'],['thigh_r','calf_r','foot_r']]){
        const a=share(body,pa,cn,nx),c=share(ch.outfit,pa,cn,nx);let worst=0,n=0;for(const k in a)if(k in c){worst=Math.max(worst,Math.abs(a[k]-c[k]));n++}out[cn]=[+worst.toFixed(3),n]}return out})()""")
    bad = {k: v for k, v in r.items() if v[1] and v[0] > .1}
    check('RAMP', not bad and sum(v[1] for v in r.values()) >= 8, f"worst skin-vs-cloth share gap per joint (gap, bins compared): {r}")
    # ---- SHRUG + EXACT: force the arms to a spot after all layers (but before the anatomy), compare
    E("""(()=>{const S=VZN.scene,P=S.player,L=P.ch.limbs;window.FORCE=null;const ap=L.anatomy.apply.bind(L.anatomy);
      L.anatomy.apply=()=>{const f=window.FORCE;if(f){const m=P.ch.root.getWorldMatrix(),V=P.pos.constructor,F=V.TransformNormal(V.Forward(),m).normalize(),R=V.TransformNormal(V.Right(),m).normalize(),U=V.Up();
        for(const sd of ['l','r']){const sh=L.arm[sd][0].node.getAbsolutePosition(),sg=Math.sign(V.Dot(sh.subtract(L.neck.getAbsolutePosition()),R));
          L.reach(sd,sh.add(R.scale(sg*f[0])).addInPlace(U.scale(f[1])).addInPlace(F.scale(f[2])),R.scale(sg*.4).addInPlace(U.scale(-.6)).addInPlace(F.scale(-.5)).normalize(),1)}}
        window.HB=['l','r'].map(s=>L.arm[s][2].node.getAbsolutePosition().clone());ap();window.HA=['l','r'].map(s=>L.arm[s][2].node.getAbsolutePosition().clone())}})()""")
    def pose(f):
        E(f"window.FORCE={f};H.home();H.step(25)")
        rh = E("VZN.scene.player.ch.limbs.anatomy.stats.rhythm")
        moved = E("Math.max(...[0,1].map(i=>HB[i].subtract(HA[i]).length()))")
        return rh, moved
    up = pose([.08, .6, .05]); down = pose([.12, -.55, .02]); front = pose([.25, .05, .5])
    check('SHRUG', up[0] > .26 and down[0] < .035, f"collar bone turn: arms up {up[0]*57.3:.1f} deg, arms down {down[0]*57.3:.1f} deg, arms out front {front[0]*57.3:.1f} deg")
    check('EXACT', max(up[1], down[1], front[1]) < .003, f"hand moved by the anatomy layer: up {up[1]*1000:.2f} mm, down {down[1]*1000:.2f} mm, front {front[1]*1000:.2f} mm")
    E("window.FORCE=null")
    check('ERRORS', not errs, str(errs[:3]))
    print('RESULT', 'PASS' if ok else 'FAIL'); b.close()
