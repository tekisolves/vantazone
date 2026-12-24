# THE RING (0.103, next/?ring): high and low, guard, parry, break, perfect strike, lock-on. Fixed 60 FPS clock, one opponent, no map: quick to run.
# usage: python3 next-src/tests/ring.py [film]      (server on :8765 at the repo root)
import os, sys, time
from _studio import studio, shot, strip
ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(9), t, flush=True)
FILM = 'film' in sys.argv; OUT = os.environ.get('VZ_SHOTS', '/tmp') + '/ring_'; t0 = time.time()
with studio(300, 300, url=os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?ring=duel&tod=day&gun=pistol') as (E, pg, errs):
    print(f'     started in {time.time() - t0:.1f} s')
    E("""(()=>{const S=VZN.scene,P=S.player,C=S.combat,D=C.duel,f=C.foes[0];H.flat=[0,0];f.lancer=false;f.form='M_Stance_Loop';D.form(0);window.F=f;window.P=P;window.D=D;f.think0=f.brain.think;f.brain.think=()=>true;
      H.set=(d=1.5,o={})=>{f.passive='still';H.home(0);P.vitals.reset();P.fighter.stop();P.dodgeT=0;D.lock.drop();D.perfect.tick(9);f.strung=0;f.wake=0;D.broken=0;D.away=9;S.combat.stop(0.001);H.step(2);f.habit?.forget();f.blockT=0;f.hitT=0;f.stagger=0;f.shove=null;H.place([[d,0]]);Object.assign(f,{punchCd:99},o);f.fighter?.stop();H.step(70);D.log.length=0;f.hp=900};
      D.dice=()=>.99;                                         // (nobody guards unless a test says so)
      window.ALL=0;const h=P.vitals.hurt;P.vitals.hurt=(n,q)=>{const a=P.vitals.hp+P.vitals.shield;h(n,q);ALL+=a-P.vitals.hp-P.vitals.shield};
      window.LANDS=[];H.strike=n=>f.fighter.start(n);                      // the trooper throws this
      H.toHit=()=>f.fighter?.toHit??-1})()""")
    E("H.set();F.punchCd=0;F.passive=null;D.dice=()=>0;H.step(3);F.fighter.stop();F.passive='still';D.dice=()=>.99")   # (makes his fighter)
    def film(name, n, every=3):
        t = []
        for i in range(n):
            if i % every == 0: t.append(shot(E))
            else: E("H.step(1)")
        strip(t, OUT + name + '.jpg', 8)
    def until(js, n=90):
        for i in range(n):
            if E(js): return i
            E("H.step(1)")
        return -1
    CAM = "H.view.a=%s;H.view.d=3.1;H.view.h=1.05;H.view.th=.8"; E(CAM % '-1.35')
    tap = lambda low=False: E("H.inp.crouchHeld=%d;H.tap('melee');H.step(1)" % low)
    hp = lambda: 900 - E("F.hp")
    # ---- your blows
    E("H.set()"); tap(); n = E("P.fighter.name"); E("H.step(16)"); d = hp(); r = E("F.state.F"); check('HIGH', n == 'jab' and d > 30 and r == 'M_Hit_Head2', f'{n} took {d}, his answer {r}')
    E("H.set()"); tap(True); n = E("P.fighter.name"); near = 9; low = 9
    for i in range(24):
        E("H.step(1)")
        if E("F.hp") < 900: break
    foot = E("(()=>{const a=P.ch.nodes['foot_r_'+P.ch.tag].getAbsolutePosition(),b=F.nodes['calf_l_'+F.tag].getAbsolutePosition(),c=F.nodes['foot_l_'+F.tag].getAbsolutePosition();return [a.y,Math.min(a.subtract(b).length(),a.subtract(c).length(),a.subtract(b.add(c).scale(.5)).length())]})()")
    E("H.step(8)"); r = E("F.state.F"); check('LOW', n == 'shin' and hp() > 30 and r == 'M_Hit_Leg' and foot[0] < .6, f'{n} took {hp()}, his answer {r}; foot {foot[0]:.2f} m up, {foot[1]:.2f} m from his shin'); E("H.inp.crouchHeld=0")
    seen = []; E("H.set();H.inp.crouchHeld=1")
    for i in range(130):
        if i in (0, 14, 34): E("H.tap('melee')")
        E("H.step(1)"); m = E("P.fighter.name"); a = E("!!F.air||F.down>0")
        if m and (not seen or seen[-1] != m): seen.append(m)
        if a and 'DOWN' not in seen: seen.append('DOWN')
    E("H.inp.crouchHeld=0"); check('SWEEP', 'legsweep' in seen and 'DOWN' in seen, f'{seen}, took {hp()}')
    seen = []; E("H.set()")
    for i in range(100):
        if i in (0, 14, 32): tap(i == 14)
        E("H.step(1)"); m = E("P.fighter.name")
        if m and (not seen or seen[-1] != m): seen.append(m)
    E("H.inp.crouchHeld=0"); check('MIX', seen[:3] == ['jab', 'shin', 'flurry'], f'high, low, high in one combo: {seen}')
    # ---- his guard
    def guarded(g, low, hold=0): 
        E("H.set();F.blockT=2;F.guardLow=%s;F.play('%s',.3,1)" % (str(g == 'low').lower(), 'M_Low_Block' if g == 'low' else 'M_Block'))
        if hold: E("H.inp.melee=1;H.inp.meleeHeld=1;H.step(%d);F.blockT=2;H.inp.meleeHeld=0;H.step(30)" % hold)
        else: tap(low); E("H.step(26)")
        E("H.inp.crouchHeld=0"); return hp(), E("D.log.slice()")
    a, b, c, d = guarded('high', False), guarded('low', True), guarded('high', True), guarded('low', False); e = guarded('high', False, 30)
    check('GUARD HE', a[0] == 0 and b[0] == 0 and c[0] > 0 and d[0] > 0, f'high on high {a[0]}, low on low {b[0]}, low on high {c[0]}, high on low {d[0]}')
    check('BREAK', e[0] > 0 and 'GUARD BROKEN' in e[1], f'a heavy into a guard: {e}')
    # ---- your guard
    def taken(move, guard=None, early=.5, slide=False):
        E("H.set();ALL=0;H.strike('%s')" % move)
        for i in range(90):
            t = E("H.toHit()")
            if t < 0: break
            if guard and t <= early: E("H.inp.guardHeld=1;H.inp.crouchHeld=%d" % (guard == 'low'))
            E("H.step(1)")
        E("H.step(3)"); r = [E("ALL"), E("D.log.slice()"), E("P.fighter.name"), E("F.hitT")]; E("H.inp.guardHeld=0;H.inp.crouchHeld=0;H.step(30)"); return r
    R = {(m, g): taken(m, g) for m in ('jab', 'shin', 'kick') for g in (None, 'high', 'low')}
    f = {k: v[0] for k, v in R.items()}; check('GUARD YOU', f['jab', 'high'] < f['jab', None] / 2 and f['shin', 'low'] < f['shin', None] / 2 and f['jab', 'low'] == f['jab', None] and f['shin', 'high'] == f['shin', None], str({f'{a} on {b}': v for (a, b), v in f.items()}))
    check('HEAVY', f['kick', 'high'] == f['kick', None] and 'GUARD BROKEN' in R['kick', 'high'][1], f"his kick through a guard: {R['kick', 'high'][:2]}")
    check('FEEL', R['jab', None][2] == 'ouchHigh' and R['shin', None][2] == 'ouchLow' and R['kick', None][2] == 'ouchHeavy', f"he answers with {R['jab', None][2]}, {R['shin', None][2]}, {R['kick', None][2]}")
    q = [taken(m, 'high', .12) for m in ('jab', 'shin', 'kick')]; check('PARRY', all(x[0] == 0 and 'PARRY' in x[1] and x[3] > 1 for x in q), f'{[(x[0], x[1], round(x[3], 2)) for x in q]}')
    # ---- the perfect strike: a second press at every moment round the hit of the cross
    def second(at):   # at: s from the hit (- before)
        E("H.set();P.fighter.start('cross')"); t = 0
        for i in range(60):
            h = E("P.fighter.toHit"); done = h < 0; t = t + 1 / 60 if done else -h
            if t >= at - .004: E("H.inp.melee=1"); break
            E("H.step(1)")
        E("H.step(14)"); return hp(), 'PERFECT STRIKE' in E("D.log.slice()")
    s = {a: second(a) for a in (-.16, -.06, -.03, .02, .06, .3)}; check('PERFECT', [v[1] for v in s.values()] == [False, True, True, True, True, False] and s[-.03][0] == 88 and s[.06][0] >= 88, str(s))
    # hammering the button at 10 presses a second must not do it often
    E("H.set();window.PF=0;const _s=D.ink.strike;D.ink.strike=(...a)=>{PF++;_s(...a)};0")
    for i in range(300):
        if i % 6 == 0: E("H.tap('melee');F.hp=900")
        else: E("H.step(1)")
    check('HAMMER', E("PF") <= 3, f'{E("PF")} perfect strikes from hammering for 6 s')
    # ---- lock-on
    E("H.set(2);H.tap('melee');H.step(50);window.A0=Math.atan2(P.pos.x-F.root.position.x,P.pos.z-F.root.position.z);H.inp.x=1"); off = 0; dmin, dmax = 9, 0
    for i in range(110):
        E("H.step(1)"); o, d = E("(()=>{const q=F.root.position,a=Math.atan2(q.x-P.pos.x,q.z-P.pos.z)-P.yaw;return [Math.abs(Math.atan2(Math.sin(a),Math.cos(a))),Math.hypot(q.x-P.pos.x,q.z-P.pos.z)]})()")
        if i > 25: off = max(off, o); dmin = min(dmin, d); dmax = max(dmax, d)
    turn = E("(()=>{const a=Math.atan2(P.pos.x-F.root.position.x,P.pos.z-F.root.position.z)-A0;return Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))})()"); E("H.inp.x=0;H.step(5)")
    check('LOCK', E("P.lockOn===F") and off < .5 and dmax < 4, f'walking right took him {turn * 57.3:.0f} deg round, never more than {off * 57.3:.0f} deg off him, {dmin:.1f} to {dmax:.1f} m away')
    E("VZN.scene.input.look.dx=1.2;H.step(3)"); check('LET GO', not E("!!P.lockOn"), 'a quick look away lets go')
    # a sidestep beats his jab, not his hook
    def step(m):
        E("H.set(1.6);D.lock.take(F);H.step(20);ALL=0;H.strike('%s')" % m)
        for i in range(90):
            t = E("H.toHit()")
            if t < 0: break
            if t < .42: E("H.inp.x=1")
            E("H.step(1)")
        E("H.step(3);H.inp.x=0"); return E("ALL")
    a, b = step('jab'), step('hook'); check('SIDESTEP', a == 0 and b > 0, f'stepping round: his jab took {a}, his hook {b}')
    # ---- 0.104 on his feet: what makes a fighter look solid. A planted foot doesn't move, feet never cross, the hips never pop
    E("window.BN=(c,n)=>c.nodes[n+'_'+c.tag].getAbsolutePosition();window.FT=c=>{const f=c.feet,r=c.root.position,y=P.bodyYaw;return ['l','r'].map(s=>{const b=BN(c,'ball_'+s);return [b.x,b.y,b.z]}).concat([[BN(c,'pelvis').y,c.state.F,f.steps]])};0")
    def feet(js, n, who='P.ch', every=None, d=1.7):
        E(f"H.set({d});D.lock.take(F);H.step(40);" + js); last = None; slide = 0; cross = 9; hip = []; pop = 0; F0 = set(); s0 = E(who + ".feet.steps")
        for i in range(n):
            if every: every(i)
            E("H.step(1)"); a = E("FT(%s)" % who); q = E("(()=>{const c=%s,o=c===F?P.pos:F.root.position,r=c.root.position,h=Math.atan2(o.x-r.x,o.z-r.z);return [Math.cos(h),-Math.sin(h)]})()" % who); F0.add(a[2][1])
            cross = min(cross, (a[1][0] - a[0][0]) * q[0] + (a[1][2] - a[0][2]) * q[1]); hip.append(a[2][0])
            if last:
                for k in (0, 1):
                    if a[k][1] < .055 and last[k][1] < .055: slide = max(slide, ((a[k][0] - last[k][0]) ** 2 + (a[k][2] - last[k][2]) ** 2) ** .5 * 60)
                pop = max(pop, abs(a[2][0] - last[2][0]) * 100)
                if abs(a[2][0] - last[2][0]) > .045: print('     pop', i, last[2], a[2], E('[F.hp,F.dead,F.down,!!F.air,F.root.position.x,F.root.position.z]'))
            last = a
        E("H.inp.x=H.inp.y=0"); return dict(slide=round(slide, 2), cross=round(cross, 2), hip=round((max(hip) - min(hip)) * 100, 1), pop=round(pop, 1), steps=E(who + ".feet.steps") - s0, F=F0)
    r = feet("", 144); check('STANCE', 2 < r['hip'] < 9 and r['slide'] < .15 and r['F'] == {'M_Stance_Loop'}, f"standing: hips ride {r['hip']} cm, a planted foot drifts {r['slide']} m/s at most")
    for name, js in (('right', "H.inp.x=1"), ('left', "H.inp.x=-1"), ('in', "F.passive='still';H.inp.y=.8"), ('back', "H.inp.y=-1")):
        r = feet(js, 60); check('STEP ' + name[:4], r['slide'] < .6 and r['cross'] > .02 and r['steps'] >= (3 if name == 'in' else 5) and r['pop'] < 1.6, str(r))
    for n, F0 in ((1, 'M_Stance2_Loop'), (2, 'M_Stance3_Loop')):
        r = feet(f"D.form({n})", 120); m = feet(f"D.form({n});H.inp.x=1", 60); E("D.form(%d);H.set();H.tap('melee');H.step(60)" % n); b = [hp(), E("P.ch.state.F")]
        check(f'FORM {n + 1}', r['F'] <= {F0, 'M_Stance_Loop'} and r['slide'] < .6 and m['cross'] > .02 and m['slide'] < .6 and r['pop'] < 3.5 and b[0] > 30 and b[1] == F0, f"{F0}: standing {r}, stepping {m}, a jab from it took {b[0]} and he is back in it")
    E("D.form(0);H.step(10)")
    def taps(i):
        if i in (1, 15, 36): E("H.tap('melee')")
    r = feet("", 100, every=taps); check('NO POP', r['pop'] < 4 and None not in r['F'], f"a combo from the stance and back: hips move {r['pop']} cm in a frame at most, {r['hip']} in all; clips {sorted(map(str, r['F']))}")
    r = feet("F.passive=null;F.brain.think=F.think0;F.punchCd=1;D.dice=Math.random", 240, 'F', d=3); check('HIS FEET', r['steps'] >= 1 and r['pop'] < 5.5, f"the trooper: {r}"); E("D.dice=()=>.99;F.brain.think=()=>{F.restF='M_Stance_Loop';return true}")
    # ---- 0.105 THE LANCE: held it fills, let go it flies, pressed again and held it goes on; beams meet; he keeps his balance all the way through
    E("window.A=D.art;window.MID=()=>{const p=BN(P.ch,'pelvis'),l=BN(P.ch,'ball_l'),r=BN(P.ch,'ball_r'),dx=l.x-r.x,dz=l.z-r.z;return [((p.x-r.x)*dx+(p.z-r.z)*dz)/(dx*dx+dz*dz),Math.hypot(dx,dz)]};0")
    def lance(hold, again=0, d=5, js=''):
        E(f"H.set({d});P.rushE=1;D.lock.take(F);H.step(20);{js};H.inp.melee=1;H.inp.meleeHeld=1"); st = []; mid = []; pop = 0; y0 = None; run = 0
        for i in range(hold + 70 + again):
            if i == hold: E("H.inp.meleeHeld=0")
            if again and i == hold + 12: E("H.inp.melee=1;H.inp.meleeHeld=1")
            if again and i == hold + 12 + again: E("H.inp.meleeHeld=0")
            E("H.step(1)"); s, m, y = E("[A.st,MID(),BN(P.ch,'pelvis').y]")
            if s and (not st or st[-1] != s): st.append(s)
            if s: mid.append(m[0]); run += s == 'beam'
            if y0 is not None: pop = max(pop, abs(y - y0) * 100)
            if y0 is not None and abs(y - y0) > .04: print('     drop', i, s, y0, y, E('P.ch.state.F'))
            y0 = y
        wide = E("MID()")[1]; E("H.inp.meleeHeld=0"); return dict(st=st, mid=(round(min(mid or [0]), 2), round(max(mid or [0]), 2)), pop=round(pop, 1), hp=hp(), beam=round(run / 60, 2))
    a = lance(80); check('LANCE', a['st'] == ['draw', 'hold', 'strike', 'beam', 'after'] and a['hp'] > 180, str(a)); check('BALANCE', a['mid'][0] > .2 and a['mid'][1] < .8 and a['pop'] < 4, f"his middle stays {a['mid'][0]:.0%} to {a['mid'][1]:.0%} of the way between his feet, hips move {a['pop']} cm in a frame at most")
    b = lance(80, 90); check('HELD', b['beam'] > a['beam'] + .8 and b['hp'] > a['hp'], f"pressed again and held: {b['beam']} s of beam (alone {a['beam']}), took {b['hp']}")
    c = lance(24, d=1.3); check('SHORT', 'beam' not in c['st'] and c['hp'] > 60, f"let go early, close up: {c['st']}, took {c['hp']}")
    check('EMPTY', lance(80, 300, js="P.rushE=.2")['beam'] < 3, 'a held beam ends when his Signal does')
    E("H.set(5);D.lock.take(F);H.step(20);H.inp.melee=1;H.inp.meleeHeld=1;H.step(40)"); st = E("A.st"); E("H.inp.meleeHeld=1;P.vitals.hurt(1,null);D.art.cancel();H.inp.meleeHeld=0;H.step(30)"); check('STOPPED', st in ('draw', 'hold') and E("P.ch.state.F") == 'M_Stance_Loop' and not E("P.artOn"), 'knocked out of it he is back in his stance')
    def clash(rate):
        E("H.set(6);F.lancer=true;P.rushE=1;D.lock.take(F);F.lance&&F.lance.cancel();H.step(10);F.lance.begin();F.lance.meant=1.32;H.inp.melee=1;H.inp.meleeHeld=1;ALL=0"); met = 0; out = ''
        for i in range(520):
            if i == 82: E("H.inp.meleeHeld=0")
            if i == 95: E("H.inp.melee=1;H.inp.meleeHeld=1")
            on = E("!!D.clash"); met += on
            if on and rate and i % rate == 0: E("H.inp.melee=1")
            E("H.step(1)"); L = E("D.log.join(' ')")
            if 'OVERPOWERED' in L: out = 'won' if 'YOU OVER' in L else 'lost'; break
        E("H.inp.meleeHeld=0;H.step(20)"); r = (out, round(met / 60, 1), hp(), round(E("ALL"))); E("H.step(120)"); return r
    w, l = clash(9), clash(0); check('CLASH', w[0] == 'won' and w[2] > 200 and l[0] == 'lost' and l[3] > 20, f'tapping 7 a second: {w}; not tapping: {l}'); E("F.lancer=false;F.lance.cancel();H.step(5)")
    # ---- a real fight: he moves, strikes and guards on his own for 25 s while you do nothing, then while you attack
    E("H.set(3);F.passive=null;F.lancer=false;F.brain.think=F.think0;F.punchCd=.5;D.dice=Math.random;ALL=0;window.MV={};window.GD=0"); 
    for i in range(500): E("H.step(3);{const n=F.fighter?.name;if(n)MV[n]=1;if(P.vitals.down||P.vitals.hp<40)P.vitals.reset()}")
    check('ALIVE', len(E("Object.keys(MV)")) >= 3 and E("ALL") > 50, f'in 25 s he threw {E("Object.keys(MV)")} and took {E("ALL")} off a man standing still')
    E("D.log.length=0;window.N=0")
    for i in range(120): E("P.vitals.reset();F.hp=900;H.inp.crouchHeld=0;H.tap('melee');H.step(16);N+=D.log.filter(x=>x==='HE BLOCKED IT').length;D.log.length=0")
    n = E("N"); check('LEARNS', n > 8, f'only high blows for 35 s: he blocked {n}')
    best = run = 0; hits = 0; E("P.vitals.reset();F.hp=900;H.step(120)")
    for i in range(110):                                      # a steady beat, the tempo that locked him up for ever before DUEL.string
        a = E("P.vitals.reset();F.hp=900;H.tap('melee');H.step(16);[F.hp<900,F.freeT>.25||F.blockT>0||F.down>0]"); run = 0 if a[1] else run + 1; best = max(best, run)
    check('NO TRAP', best < 9, f'most beats in a row he was helpless: {best} of 110')
    check('ERRORS', not errs and E("VZN.SAFE.count") == 0, str(errs[:3]) + str(E("VZN.SAFE.list.slice(0,3).map(x=>x.where+': '+x.msg)")))
    if FILM:
        E("D.dice=()=>.99;F.brain.think=()=>true")
        for name, js, n in [('low', "P.fighter.start('shin')", 48), ('sweep', "P.fighter.start('legsweep')", 72), ('guardlow', "F.passive='still';H.inp.guardHeld=1;H.inp.crouchHeld=1;H.strike('shin')", 60), ('guardhigh', "H.inp.guardHeld=1;H.strike('jab')", 48), ('hithigh', "H.strike('jab')", 60), ('hitlow', "H.strike('shin')", 72)]:
            E("H.inp.guardHeld=0;H.inp.crouchHeld=0;H.set();" + js); film(name, n)
        E("H.inp.guardHeld=0;H.inp.crouchHeld=0;H.view.off=true;H.set();P.fighter.start('cross');D.lock.take(F)"); until("P.fighter.toHit<.05"); E("H.inp.melee=1"); film('perfect', 24, 2)
    print(f'     {time.time() - t0:.0f} s in all')
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
