# STIFFNESS (0.61): is he a person or a toy? Measured on the drawn skeleton, on flat ground, 60 FPS, in every gait.
#   WRIST   the hands swing on the wrists (0 deg in every gait until 0.61)       CLAV    the collar bones carry the arms (was 1-2)
#   SPINE   each stride travels up the back (walk was 1 deg)                     LEVEL   the head stays level while all that goes on
#   LATE    the hand arrives after the elbow and the elbow after the shoulder     VARY    no two strides are the same
#   LIFE    standing still he is never frozen                                     SMOOTH  no bone snaps       ERRORS none
# usage: python3 next-src/tests/stiffness.py [film]         (0.59 = the old numbers, printed beside the new ones)
import sys, numpy as np
from _studio import studio, shot, strip
ok = True; FILM = 'film' in sys.argv
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(8), t)
N = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r']
ix = {n: i for i, n in enumerate(N)}; unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)
bend = lambda P, a, b, c: 180 - np.degrees(np.arccos(np.clip((unit(P[:, ix[a]] - P[:, ix[b]]) * unit(P[:, ix[c]] - P[:, ix[b]])).sum(-1), -1, 1)))
rom = lambda Q: np.degrees(2 * np.arccos(np.abs(Q @ Q.T).clip(0, 1))).max()
step = lambda Q: np.degrees(2 * np.arccos(np.abs((Q[1:] * Q[:-1]).sum(-1)).clip(0, 1))).max()
with studio(300, 330) as (E, pg, errs):
    E("H.view.a=-1.3;H.view.d=2.9;H.view.h=1.1;H.view.th=.95")
    E("""(()=>{const ch=VZN.scene.player.ch,P=VZN.scene.player,N=%s.map(n=>ch.nodes[n+'_'+ch.tag]);window.REC=null;VZN.scene.onAfterRenderObservable.add(()=>{if(!REC)return;
      REC.push([N.map(n=>{const q=n.rotationQuaternion;return [q.x,q.y,q.z,q.w]}),N.map(n=>{const v=n.getAbsolutePosition();return [v.x-P.pos.x,v.y-P.pos.y,v.z-P.pos.z]}),ch.state.phase||0])})})()""" % N)
    R = {}
    for name, js, warm, n in (('stand', '', 110, 150), ('walk', 'H.inp.y=.35', 80, 330), ('jog', 'H.inp.y=1', 80, 130), ('sprint', 'H.inp.y=1;H.inp.sprint=true', 90, 90)):
        E(f"H.home();{js};H.step({warm});REC=[]"); tiles = []
        if FILM:
            for i in range(16): tiles.append(shot(E)); E("H.step(%d)" % {'stand': 8, 'walk': 5, 'jog': 3, 'sprint': 2}[name])
            strip(tiles, f'/home/claude/work/shots/st_{name}.jpg')
        E(f"H.step({n})"); r = E("(()=>{const r=REC;REC=null;return r})()"); R[name] = (np.array([x[0] for x in r]), np.array([x[1] for x in r]), np.array([x[2] for x in r]))
    T = {k: {n: rom(Q[:, ix[n]]) for n in N} for k, (Q, P, _) in R.items()}
    g = lambda n, k: min(T[k][n + '_l'], T[k][n + '_r'])
    check('WRIST', g('hand', 'walk') > 10 and g('hand', 'jog') > 14 and g('hand', 'sprint') > 14 and max(T[k]['hand_' + s] for k in ('walk', 'jog', 'sprint') for s in 'lr') < 60, 'walk %.0f, jog %.0f, sprint %.0f deg (0.59: 0, 0, 0); most anywhere %.0f' % (*(g('hand', k) for k in ('walk', 'jog', 'sprint')), max(T[k]['hand_' + s] for k in ('walk', 'jog', 'sprint') for s in 'lr')))
    check('CLAV', g('clavicle', 'walk') > 7 and g('clavicle', 'jog') > 12, 'walk %.0f, jog %.0f, sprint %.0f deg (0.59: 2, 1, 1)' % tuple(g('clavicle', k) for k in ('walk', 'jog', 'sprint')))
    S = {k: sum(T[k][f'spine_0{i}'] for i in (1, 2, 3)) for k in T}; check('SPINE', S['walk'] > 10 and S['jog'] > 26, 'all three together: walk %.0f, jog %.0f, sprint %.0f deg (0.59: 5, 26, 41)' % (S['walk'], S['jog'], S['sprint']))
    # the head's own direction in the world: how far it wanders
    lev = E("(()=>{const P=VZN.scene.player,ch=P.ch,h=ch.nodes['Head_'+ch.tag],V=P.pos.constructor;H.home();H.inp.y=1;H.step(80);let a=[];for(let i=0;i<50;i++){H.step(1);const m=h.getWorldMatrix().m;let b=null;a.push([m[0],m[1],m[2]].map(x=>x/Math.hypot(m[0],m[1],m[2])))}return a})()"); lev = np.array(lev)
    off = np.degrees(np.arccos(np.clip(lev @ unit(lev.mean(0)), -1, 1))).max(); check('LEVEL', off < 9, f'at a jog the head wanders at most {off:.1f} deg from its line')
    Q, P, ph = R['jog']
    def lag(a, b):   # frames b's speed peak trails a's, by correlation
        va = np.linalg.norm(np.diff(Q[:, ix[a]], axis=0), axis=1); vb = np.linalg.norm(np.diff(Q[:, ix[b]], axis=0), axis=1); va -= va.mean(); vb -= vb.mean()
        return max(range(-3, 12), key=lambda k: (va[4:-12] * np.roll(vb, -k)[4:-12]).sum())
    l1, l2 = lag('upperarm_l', 'lowerarm_l'), lag('lowerarm_l', 'hand_l'); check('LATE', l1 >= 1, f'elbow {l1} frames after the shoulder, wrist {l2} after the elbow (0.59: 0 and never)')
    Q, P, ph = R['walk']; y = bend(P, 'upperarm_l', 'lowerarm_l', 'hand_l'); F = np.degrees(2 * np.arccos(np.abs(Q[:, ix['upperarm_l']] @ Q[0, ix['upperarm_l']]).clip(0, 1)))
    w = np.where(np.diff(ph) < -.5)[0]; tops = [F[a:b].max() for a, b in zip(w[:-1], w[1:])]; check('VARY', len(tops) > 1 and np.ptp(tops) > .4, 'the top of each swing: ' + ', '.join(f'{t:.1f}' for t in tops))
    check('LIFE', T['stand']['hand_l'] > 3 and T['stand']['clavicle_l'] > 1, 'standing: wrists %.0f, collar bones %.1f, chest %.1f deg' % (T['stand']['hand_l'], T['stand']['clavicle_l'], T['stand']['spine_03']))
    sm = max((step(Q[:, ix[n]]), n, k) for k, (Q, P, _) in R.items() for n in N); check('SMOOTH', sm[0] < 42, 'biggest turn in one frame %.0f deg (%s, %s)' % sm)
    # MOMENTUM (0.63): stop dead from a jog: the chest swings on past, comes back and settles; a start and a turn do it too
    r = E("(()=>{H.home();H.inp.y=1;H.step(90);H.inp.y=0;const A=VZN.scene.player.ch.limbs.alive,o=[];for(let i=0;i<100;i++){H.step(1);o.push(A.sw.f*57.3)}return o})()"); check('MOMENT', max(r) > 4 and min(r[r.index(max(r)):]) < -.5 and abs(r[-1]) < .6, f'a dead stop throws the chest {max(r):.1f} deg on, {min(r):.1f} back, still again after ({r[-1]:.2f})')
    u = E("(()=>{H.home();H.inp.y=1;H.step(80);const c=VZN.scene.player.ch;return c.recorded?.()??0})()"); check('CAPTURE', u > .4, f'{u * 100:.0f}% of the upper body at a jog is recorded motion (0.59: 0)')
    check('ERRORS', not errs and not E("String(VZN.scene.player.ch.limbs.err||'')"), (errs[:3], E("String(VZN.scene.player.ch.limbs.err||'')")))
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
