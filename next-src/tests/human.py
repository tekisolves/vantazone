# 0.92 how he says a word, and how he reacts. python3 tests/human.py [film]
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from _studio import studio, shot, strip
film = 'film' in sys.argv; only = [a for a in sys.argv[1:] if a not in ('film',)]; ok = True
def chk(c, m):
    global ok; ok &= bool(c); print('ok  ' if c else 'FAIL', m, flush=True)
with studio(330, 400, world=True, q='mid') as (E, pg, errs):
    if not film: E("VZN.engine.setHardwareScalingLevel(5);0"); shot = lambda E: None
    E("""window.P=VZN.scene.player;window.S=VZN.scene;window.C=S.combat;window.L=P.ch.limbs;window.Hu=L.human;window.V=P.pos.constructor;P.vitals.hurt=()=>{};for(const m of S.meshes)m.layerMask=0x0FFFFFFF;for(const f of C.foes)f.parked=true;
      H.go=(a=5.4,d=2.5)=>{P.flight.leave?.();P.mode='walk';P.pos.set(230,S.worldGround(230,150),150);P.vx=P.vy=P.vz=0;P.yaw=P.bodyYaw=1.57;P.pitch=0;P.rushE=1;H.view.off=false;H.view.a=a;H.view.d=d;H.view.h=1.5;H.view.th=1.05;H.step(40)};
      const N=['hand_l','hand_r','lowerarm_l','Head','spine_03'].map(b=>P.ch.nodes[b+'_'+P.ch.tag]);
      // walk one frame at a time and note where the hands are, from his own feet
      H.trace=n=>{const o=[];for(let i=0;i<n;i++){H.step(1);for(const b of N)b.computeWorldMatrix(true);o.push(N.map(b=>b.getAbsolutePosition().subtract(P.pos).asArray()))}return o};0""")
    import math
    def moves(tr, j=0): return [math.dist(a[j], b[j]) for a, b in zip(tr, tr[1:])]
    def turn(tr, j=0):   # the sharpest change of the hand's velocity in one frame (m/s per frame): a jerk shows here
        v = [[(b[j][k] - a[j][k]) * 60 for k in range(3)] for a, b in zip(tr, tr[1:])]; return max(math.dist(a, b) for a, b in zip(v, v[1:]))
    def straight(tr, a, b, j=0): return math.dist(tr[a][j], tr[b][j]) / max(1e-6, sum(moves(tr[a:b + 1], j)))
    for w in ('yari', 'situ', 'tave', 'en'):
        if only and w not in only: continue
        E(f"H.go();S.magic.pick(Math.max(0,S.magic.spells.findIndex(s=>s.steps.find(x=>x.k==='say')?.w==={w!r})));0"); T = [shot(E)]; tr = E("(()=>{P.ch.upper('Spell_Simple_Shoot');Hu.say(%r);return H.trace(3)})()" % w); T.append(shot(E))
        for n in (3, 3, 4, 6, 8, 12, 16, 20): tr += E(f"H.trace({n})"); T.append(shot(E))
        chk(max(moves(tr)) < .30 and straight(tr, 0, 30) < .82, f"{w}: the hand travels an arc (line/path {straight(tr, 0, 30):.2f}), fastest {max(moves(tr)) * 60:.0f} m/s, at most {max(moves(tr)):.2f} m in a frame")
        if film: strip(T, f'/home/claude/shots/h_{w}.jpg', 5)
    if not only or 'ward' in only:
        E("H.go(5.4,3.2);H.inp.pulseHeld=1;H.inp.pulse=1;0"); T = []; tr = []
        for n in (12, 6, 6, 8, 12, 20, 30, 40): tr += E(f"H.trace({n})"); T.append(shot(E))
        E("H.inp.pulseHeld=0;0"); late = tr[-60:]; chk(max(moves(tr)) < .15 and sum(moves(late)) > .06, f"the Almighty: scooped in ({max(moves(tr)):.2f} m a frame at most), and alive while held ({sum(moves(late)):.2f} m in the last second)")
        for n in (4, 4, 6, 10, 20, 30, 40): E(f"H.step({n})"); T.append(shot(E))
        if film: strip(T, '/home/claude/shots/h_ward.jpg', 5)
        E("H.step(90);0")
    for nm, js, ns in (('shield', "Hu.calm=9;Hu.own=0;Hu.shock(.6,P.bodyYaw+.5)", (4, 5, 8, 14, 20, 20, 30, 30)), ('bonk', "P.onBonk(40,-1,0)", (3, 4, 5, 6, 8, 12, 25, 30, 25)), ('slip', "H.inp.y=1;H.step(40);Hu.slip(true)", (3, 5, 5, 6, 8, 12, 20)), ('ouch', "Hu.shake=9;Hu.ouch()", (24, 5, 3, 3, 3, 3, 8, 20)), ('dust', "Hu.dirty=1;Hu.calm=9;Hu.rub=Hu.shake=Hu.sigh=9;H.step(60);P.pos.x+=0", (30, 12, 10, 10, 10, 12, 15, 30))):
        if only and nm not in only: continue
        E(f"H.go({'5.4,3.4'});0"); E(js + ";0"); T = []; tr = []
        for n in ns: tr += E(f"H.trace({n})"); T.append(shot(E))
        E("H.inp.y=0;0"); chk(max(max(moves(tr, j)) for j in (0, 1)) < .24, f"{nm}: smooth, hands at most {max(max(moves(tr, j)) for j in (0, 1)):.2f} m a frame, travelled {sum(moves(tr)):.1f} m")
        if film: strip(T, f'/home/claude/shots/h_{nm}.jpg', 5)
    # rushing at a tree that won't go: it was never reached before 0.92
    r = E("(()=>{H.step(60);const t=S.nature.trees.filter(t=>t.k==='giant'&&!t.gone&&S.worldGround(t.x,t.z)<20)[0];if(!t)return null;const n=Hu.n.bonk;let i=0;P.pos.set(t.x-14,S.worldGround(t.x-14,t.z),t.z);P.yaw=P.bodyYaw=1.5708;P.vx=P.vz=0;P.rushE=1;H.inp.y=1;H.inp.roll=1;H.inp.rollHeld=1;for(;i<150&&Hu.n.bonk===n&&!t.gone;i++)H.step(1);H.inp.y=0;H.inp.rollHeld=0;return [Hu.n.bonk-n,!!t.gone,P.pos.x-t.x,i]})()"); chk(r is None or r[0] or r[1], f"rushing into a giant: he bounces or it falls {r}")
    print('   ', E("JSON.stringify(Hu.n)")); chk(E("VZN.SAFE.list?.length||0") == 0 and not errs, f"no errors {errs[:2]} {E('JSON.stringify(VZN.SAFE.list?.slice?.(0,2)||[])')[:400]}")
print('RESULT', 'PASS' if ok else 'FAIL')
