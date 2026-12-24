# THE FIGHT, HEARD (0.109): does every blow, guard, fall and Lance make its own sound, on its own frame? Judges timing and choice, not taste.
# usage: python3 next-src/tests/fight_sound.py        (server on :8765 at the repo root)
import os, sys
from _studio import studio
ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(10), t, flush=True)
URL = os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html'
LOG = """(()=>{const S=VZN.scene;window.S=S;window.LOG=[];window.fr=0;S.audio.log=(n,v,at)=>LOG.push([n,fr,+v.toFixed(2)]);window.run=(n,f)=>{for(let i=0;i<n;i++){fr++;H.step(1);f&&f(fr)}};window.at=n=>{const l=LOG.filter(x=>x[0]===n);return l.length?l[0][1]:null};window.names=()=>LOG.map(x=>x[0]);window.cnt=n=>LOG.filter(x=>x[0]===n).length})()"""
wake = lambda pg: (pg.mouse.click(230, 240), pg.wait_for_function("VZN.scene.audio.state==='running'", timeout=15000), pg.wait_for_function('VZN.scene.audio.loaded>=56', timeout=20000))
with studio(260, 260, url=URL + '?ring=duel&tod=day&gun=pistol') as (E, pg, errs):
    wake(pg); check('LOADED', True, f"{E('VZN.scene.audio.loaded')} kinds of sound are in")
    E(LOG); E("""(()=>{const P=S.player,C=S.combat,D=C.duel,f=C.foes[0];H.flat=[0,0];f.lancer=false;D.form(0);Object.assign(window,{F:f,P,D,A:D.art});f.brain.think=()=>true;D.dice=()=>.99;
      H.set=(d=1.5)=>{f.passive='still';H.home(0);P.vitals.reset();P.fighter.stop();A.cancel();P.dodgeT=0;D.lock.drop();D.perfect.tick(9);f.strung=0;f.wake=0;D.broken=0;D.away=9;S.combat.stop(0.001);H.step(2);f.blockT=0;f.hitT=0;f.stagger=0;f.shove=null;H.place([[d,0]]);f.punchCd=99;f.fighter?.stop();H.step(30);LOG.length=0;P.rushE=1};
      H.set();F.punchCd=0;F.passive=null;D.dice=()=>0;H.step(3);F.fighter.stop();F.passive='still';D.dice=()=>.99})()""")
    # ---- your blows: the right sound, on the frame he is hurt; the swing starts before it, once
    def mine(low, n=40): return E("(()=>{H.set();H.inp.crouchHeld=%d;H.inp.melee=1;let hit=null,hp=F.hp;run(%d,f=>{if(!hit&&F.hp<hp)hit=f});H.inp.crouchHeld=0;return [hit,LOG.filter(x=>x[0]!=='step')]})()" % (low, n))
    for low, s, h in ((0, 'swing', 'hitHigh'), (1, 'swingLow', 'hitLow')):
        hit, L = mine(low); t = {k: f for k, f, v in L}; check(h.upper(), t.get(h) == hit and hit and 0 < hit - t.get(s, 999) <= 14 and sum(k == s for k, *_ in L) == 1, f'{s} at {t.get(s)}, {h} at {t.get(h)}, he is hurt at {hit}')
    r = E("(()=>{H.set();H.inp.crouchHeld=1;run(150,f=>{if([1,15,35].includes(f-LOG.f0))H.inp.melee=1});return 0})()") if False else None
    E("H.set();H.inp.crouchHeld=1"); 
    for i in range(130): E(("H.inp.melee=1;" if i in (0, 14, 34) else "") + "run(1)")
    n = E("names()"); E("H.inp.crouchHeld=0"); check('SWEEP', 'swingBig' in n and 'hitHeavy' in n and 'fall' in n and n.index('hitHeavy') < n.index('fall'), f"{[x for x in n if x != 'step']}")
    # ---- guards, both ways
    E("H.set();F.blockT=2;F.guardLow=false;H.inp.melee=1;run(30)"); n = E("names()"); check('HE GUARDS', 'guard' in n and not any(x.startswith('hit') for x in n), str(n))
    def his(move, guard, early):
        E("H.set();F.fighter.start('%s')" % move)
        for i in range(90):
            t = E("F.fighter?.toHit??-1")
            if t < 0: break
            if guard and t <= early: E("H.inp.guardHeld=1")
            E("run(1)")
        E("run(4)"); n = E("LOG.map(x=>x[0])"); E("H.inp.guardHeld=0;H.step(30)"); return [x for x in n if x != 'step']
    a, b, c, d = his('jab', 0, 0), his('jab', 1, .5), his('jab', 1, .12), his('kick', 1, .5)
    check('STRUCK', 'warnBlow' in a and 'swing' in a and 'struck' in a and a.index('warnBlow') < a.index('swing') < a.index('struck'), str(a)); check('YOU GUARD', 'guard' in b and 'struck' not in b and 'reflect' not in b, str(b))
    check('PARRY', 'parry' in c and 'struck' not in c and 'guard' not in c, str(c)); check('BREAK', 'guardBreak' in d and 'struck' in d, str(d))
    # ---- the perfect strike speaks alone
    E("H.set();H.inp.melee=1;run(1)")
    for i in range(20):
        if 0 < E("P.fighter.toHit") <= .06: break
        E("run(1)")
    E("H.inp.melee=1;run(12)"); n = [x for x in E("names()") if x != 'step']; check('PERFECT', 'perfect' in n and 'hitHigh' not in n, str(n))
    # ---- the Lance: draw, the held hum follows him, full once, the beam on the snap, its end; let go early and the draw stops
    r = E("""(()=>{H.set(5);H.inp.melee=1;H.inp.meleeHeld=1;let d=0;run(75,()=>{const h=S.audio.held;if(A.loading&&A.k>.05)d=Math.max(d,Math.abs((h.lance||0)-(.25+.75*A.k)))});H.inp.meleeHeld=0;let hit=null,hp=F.hp,beam=null,loop=0,gone=null;run(70,f=>{if(!beam&&A.beaming)beam=f;if(!hit&&F.hp<hp)hit=f;if(A.beaming&&S.audio.held.beam)loop++;if(beam&&!A.beaming&&!gone)gone=[f,!!S.audio.held.beam]});
      return {d,draw:cnt('lanceDraw'),full:cnt('lanceFull'),snap:at('lanceSnap'),beamHeard:at('lanceBeam'),beam,hitHeard:at('lanceHit'),hit,loop,gone,end:at('lanceEnd'),left:Object.keys(S.audio.held)}})()""")
    check('LANCE', r['d'] < .05 and r['draw'] == r['full'] == 1 and r['beamHeard'] == r['beam'] and r['hitHeard'] == r['hit'] and r['loop'] > 5 and r['gone'] and r['end'] and r['snap'] < r['beamHeard'] and not r['left'], str(r))
    r = E("(()=>{H.set(5);H.inp.melee=1;H.inp.meleeHeld=1;run(20);H.inp.meleeHeld=0;P.knock(0,-1,6,3);run(20);return [names().filter(x=>/lance/.test(x)),Object.keys(S.audio.held)]})()"); check('CUT SHORT', 'lanceStop' in r[0] and 'lanceBeam' not in r[0] and not r[1], str(r))
    check('ERRORS', not errs, errs[:3])
with studio(260, 260) as (E, pg, errs):
    wake(pg); E(LOG); E("Object.assign(window,{P:S.player,C:S.combat,F:S.combat.foes})")
    r = E("(()=>{H.home();H.place([[3,0],[4,.4],[4,-.4],[5,0]]);H.step(30);LOG.length=0;H.inp.pulse=1;H.inp.pulseHeld=1;H.step(2);H.inp.pulseHeld=0;let down=null;run(120,f=>{if(!down&&F.some(x=>x.down>0))down=f});return [at('fall'),down,cnt('fall'),cnt('hitHeavy')]})()"); check('THROWN', r[0] and r[0] == r[1] and r[2] >= 3, f'four men pushed: first back on the ground at frame {r[1]}, heard {r[0]}, {r[2]} falls')
    r = E("""(()=>{H.home();H.place([[8,0,10]]);H.step(20);LOG.length=0;const f=F[0];f.hurt(50,'chest');let low=null,y0=f.nodes['pelvis_'+f.tag].getAbsolutePosition().y,g=f.root.position.y;const ys=[];run(110,k=>{const y=f.nodes['pelvis_'+f.tag].getAbsolutePosition().y-g;ys.push(y);if(low===null&&y<.32)low=k});return [at('fall'),low,Math.min(...ys)]})()"""); check('SHOT', r[0] and r[1] and abs(r[0] - r[1]) <= 9, f'he drops: his hips are down at frame {r[1]}, heard at {r[0]} (lowest {r[2]:.2f} m)')
    r = E("(()=>{H.home();H.place([]);H.step(20);LOG.length=0;P.pos.y+=14;P.ground=false;P.vy=-3;run(120);return names()})()"); check('LANDING', 'fall' in r and 'land' in r, str([x for x in r if x != 'step']))
    r = E("(()=>{H.home();H.place([]);H.step(20);LOG.length=0;H.inp.y=1;H.inp.roll=1;H.inp.rollHeld=1;run(70);H.inp.rollHeld=0;H.inp.y=0;run(40);return names()})()"); check('RUSH STOP', 'slide' in r, str([x for x in r if x not in ('step', 'zap')]))
    r = E("(()=>{H.home();H.place([[1.8,0]]);H.step(10);LOG.length=0;P.vitals.reset();P.vitals.hurt(5,F[0].root.position);return names()})()"); check('BOLT', r == ['hurt'], f'a plain hurt is still the plain sound: {r}')
    check('ERRORS', not errs, errs[:3])
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
