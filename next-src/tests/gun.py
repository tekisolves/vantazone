# GUN test (0.40): the painted pistol in his hands. Fixed 60 FPS clock (aim.py's harness), aim point 40 m straight ahead.
#   UPRIGHT: aiming, the top of the gun points up and the grip hangs below the barrel (it was upside down before 0.40)
#   MUZZLE:  a shot's flash sits on the real end of the barrel (< 3 cm)
#   SLIDE:   kicks back 2-3 cm on a shot and is home again 0.15 s later
#   HANDS:   the left hand is where tools/gun/support_hand.py put it (< 2 cm, < 6 deg)
#   THIGH:   standing, walking, jogging with the gun down: no part of it goes into his leg (deepest point < 3 mm)
#   BUDGET:  under 6,000 triangles drawn (0.71: the parts it can wear are there too, switched off)
import re, base64
from playwright.sync_api import sync_playwright
src = open(__file__.replace('gun.py', 'aim.py')).read()
HARNESS = re.search(r'HARNESS = """(.*?)"""', src, re.S).group(1)
ok = True
def check(name, good, text):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + name.ljust(8), text)
# how deep the gun goes into the leg: nearest skin point (hips + right thigh) for a sample of the gun's points, signed by the skin's normal
LEG = """(()=>{const P=VZN.scene.player,ch=P.ch,V=P.pos.constructor,me=ch.meshes[0],pos=me.getPositionData(true,true),nor=me.getNormalsData?me.getNormalsData(true,true):null,I=me.getVerticesData('matricesIndices'),W=me.getVerticesData('matricesWeights'),B=me.skeleton.bones.map(b=>/thigh_r|calf_r|pelvis/.test(b.name)),M=me.getWorldMatrix(),idx=ch.bare.idx,T=[]   /* (0.42: the whole leg, also what the trousers hide) */;
  const on=i=>{let w=0;for(let k=0;k<4;k++)if(B[I[i*4+k]])w+=W[i*4+k];return w>.5},w=i=>V.TransformCoordinates(new V(pos[i*3],pos[i*3+1],pos[i*3+2]),M);
  for(let i=0;i<idx.length;i+=3)if(on(idx[i])&&on(idx[i+1])&&on(idx[i+2])){const a=w(idx[i]),b=w(idx[i+1]),c=w(idx[i+2]);T.push({a,c:a.add(b).add(c).scale(1/3),n:V.Cross(b.subtract(a),c.subtract(a)).normalize()})}
  const mid=T.reduce((s,t)=>s.add(t.c),new V(0,0,0)).scale(1/T.length);let sg=0;for(const t of T)sg+=V.Dot(t.n,t.c.subtract(mid));sg=Math.sign(sg);
  let deep=-9;for(const g of ch.gear.gun.getChildMeshes()){g.computeWorldMatrix(true);const p=g.getVerticesData('position'),m=g.getWorldMatrix();for(let i=0;i<p.length;i+=3*5){const q=V.TransformCoordinates(new V(p[i],p[i+1],p[i+2]),m);let d=1e9,bt;for(const t of T){const e=V.DistanceSquared(q,t.c);if(e<d){d=e;bt=t}}
    if(d<.02){const s=-sg*V.Dot(q.subtract(bt.c),bt.n);if(s>deep)deep=s}}}return deep})()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 320, 'height': 240}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); E = pg.evaluate
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(1000)
    E(HARNESS)
    E("VZN.scene.onBeforeRenderObservable.add(()=>{const P=VZN.scene.player,st=P.ch.style,V=P.pos.constructor;st.aimPt=P.pos.add(new V(Math.sin(P.bodyYaw)*40,1.6,Math.cos(P.bodyYaw)*40))})")
    n = E("VZN.scene.player.ch.gear.gun.getChildMeshes().filter(m=>m.isEnabled()).map(m=>m.getTotalIndices()/3)"); check('BUDGET', sum(n) < 6000, f'{sum(n):.0f} triangles in {len(n)} meshes')
    E("H.home();H.inp.aim=true;H.step(70)")
    r = E("""(()=>{const ch=VZN.scene.player.ch,g=ch.gear,h=ch.nodes['hand_r_'+ch.tag],l=ch.nodes['hand_l_'+ch.tag],V=VZN.scene.player.pos.constructor,hw=h.getWorldMatrix(),lw=l.getWorldMatrix(),S=g.hold.support,ang=(a,b)=>Math.acos(Math.min(1,V.Dot(a.normalize(),b.normalize())))*57.3;
      const T=v=>V.TransformCoordinates(v,hw),N=v=>V.TransformNormal(v,hw);
      return {up:N(g.hold.up).normalize().y,grip:T(new V(-.032,.065,-.05)).y-T(new V(-.032,.15,.09)).y,pos:V.Distance(T(S.pos),l.getAbsolutePosition()),f:ang(N(S.fingers),V.TransformNormal(new V(0,1,0),lw)),t:ang(N(S.thumb),V.TransformNormal(new V(0,0,1),lw))}})()""")
    check('UPRIGHT', r['up'] > .95 and r['grip'] < -.08, f"gun's top points up {r['up']:.2f} (1 = straight up), grip {-r['grip'] * 100:.0f} cm under the barrel")
    check('HANDS', r['pos'] < .02 and r['f'] < 6 and r['t'] < 6, f"left hand {r['pos'] * 100:.1f} cm and {max(r['f'], r['t']):.0f} deg from its place on the gun")
    sl = "VZN.scene.player.ch.gear.gun.getChildMeshes().find(m=>/slide/.test(m.name)).position.y"
    E("H.inp.fire=true;H.step(1);H.inp.fire=false"); f = E("(()=>{const g=VZN.scene.player.ch.gear;g.muzzle.computeWorldMatrix(true);const a=g.muzzle.getAbsolutePosition(),F=VZN.scene.getMeshByName('flash');return F.isEnabled()?F.position.subtract(a).length():9})()")
    ys = []
    for _ in range(12): E("H.step(1)"); ys.append(E(sl))
    check('MUZZLE', f < .03, f'flash {f * 100:.1f} cm from the end of the barrel'); check('SLIDE', -.03 < min(ys) < -.018 and abs(ys[-1]) < .001, f'back {-min(ys) * 100:.1f} cm, then home')
    E("H.inp.aim=false;H.step(200)"); d = {'standing': E(LEG)}
    for name, sp in (('walking', .35), ('jogging', 1)):
        E(f"H.home();H.inp.y={sp};H.step(130)"); d[name] = -9
        for _ in range(14): E("H.step(3)"); d[name] = max(d[name], E(LEG))
    check('THIGH', max(d.values()) < .003, ' | '.join(f'{k} {v * 100:+.1f} cm' for k, v in d.items()) + ' (minus = clear of the leg)')
    check('ERRORS', not errs, str(errs[:2])); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
