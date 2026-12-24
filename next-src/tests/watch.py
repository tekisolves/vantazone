# THE WATCH'S OWN LANCE AND DASH (0.112): the Verdict and the March. How long you have, what answers them, what they cost you.   python3 next-src/tests/watch.py   (server on :8765)
import sys
from _studio import studio
bad = []
def ok(n, v, note=''): print(('ok  ' if v else 'FAIL'), n.ljust(9), note, flush=True); v or bad.append(n)
with studio(200, 200, url='http://localhost:8765/next/index.html?ring=duel&tod=day&gun=pistol') as (E, pg, errs):
    E("""(()=>{const S=VZN.scene;window.P=S.player;window.F=S.combat.foes[0];window.D=S.combat.duel;H.flat=[0,0];F.brain.think=()=>{F.meleeT=0;return true};P.shake=0;
      window.set=(d)=>{H.home(0);H.place([[d,0]]);F.lance?.cancel?.();D.march.stop(F);F.clearFull();F.passive=undefined;F.lancer=true;F.pause=0;F.artCd=F.marchCd=F.punchCd=99;F.wx=F.wz=0;P.vitals.reset();P.vitals.quiet=0;D.log.length=0;H.inp.guardHeld=0;H.inp.x=0;H.step(20);D.lock.take(F,true);H.step(4)};
      window.life=()=>P.vitals.hp+P.vitals.shield;window.watch=(n,f)=>{const o=[];for(let i=0;i<n;i++){f?.(i);H.step(1);o.push([F.lance?.st||'',F.lance?.n??-1,life(),F.march?F.march.i:-9,Math.hypot(P.pos.x-F.root.position.x,P.pos.z-F.root.position.z),F.root.position.x,F.root.position.z])}return o}})()""")
    # ---- the Verdict
    E("set(6.5);F.artCd=0"); r = E("watch(190)"); first = next(i for i, x in enumerate(r) if x[0] == 'beam') / 60; beats = [i / 60 for i in range(1, len(r)) if r[i][0] == 'beam' and r[i - 1][0] != 'beam']; gaps = [beats[i + 1] - beats[i] for i in range(len(beats) - 1)]
    ok('CLOCK', .9 < first < 1.4, f'the ring closes in {first:.2f} s'); ok('BARS', len(beats) == 3 and max(gaps) - min(gaps) < .06, f'three bars on one beat: {[round(g, 2) for g in gaps]} s apart')
    ok('HURTS', 30 < 150 - r[-1][2] < 60, f'stand still and take all of it: {150 - r[-1][2]:.0f} of 150')
    E("set(6.5);F.artCd=0"); r = E("watch(190,i=>{H.inp.x=F.lance?.st&&F.lance.k>.8?1:0})"); ok('SIDESTEP', 150 - r[-1][2] < 20, f'walk off the line: {150 - r[-1][2]:.0f}')
    E("set(6.5);F.artCd=0"); r = E("watch(190,i=>{H.inp.guardHeld=1})"); ok('GUARD', 150 - r[-1][2] < 25, f'guard held: {150 - r[-1][2]:.0f}, log {E("D.log.slice()")}')
    E("set(6.5);F.artCd=0"); r = E("(()=>{watch(66);let g=0;return watch(150,i=>{const L=F.lance;if(!g&&L?.st==='strike'){H.inp.guardHeld=1;g=1}})})()"); ok('PARRY', E("D.log.includes('PARRY')") and max(x[1] for x in r) < 2, f'guard raised at the last moment: {E("D.log.slice()")}, bars thrown {max(x[1] for x in r) + 1}')
    E("set(6.5);F.artCd=0;watch(40)"); E("F.hurt(20,'chest')"); r = E("watch(20)"); ok('STOPPED', not r[-1][0], 'hit him while the ring closes and there is no Verdict')
    # ---- the March
    E("set(8.5);F.marchCd=0"); r = E("watch(90)"); go = [i for i, x in enumerate(r) if x[3] >= 0]; tell = sum(1 for x in r if x[3] == -1) / 60
    ok('LINE', .24 < tell < .36, f'his line lies on the ground for {tell:.2f} s'); ok('STEPS', max(x[3] for x in r) == 2 and .3 < len(go) / 60 < .5, f'three steps in {len(go) / 60:.2f} s'); ok('ARRIVES', r[go[-1]][4] < 2.2, f'{r[0][4]:.1f} m -> {r[go[-1]][4]:.1f} m')
    j = max(((r[i + 1][5] - r[i][5]) ** 2 + (r[i + 1][6] - r[i][6]) ** 2) ** .5 for i in range(len(r) - 1)); ok('NO JUMP', j < .7, f'most in one frame {j:.2f} m: you see him come')
    E("set(8.5);F.marchCd=0;watch(30)"); E("F.hurt(20,'chest')"); r = E("watch(10)"); ok('STOP HIM', r[-1][3] == -9, 'a hit stops it')
    E("set(8.5);F.marchCd=0;F.punchCd=99"); r = E("(()=>{watch(20);return watch(110)})()"); ok('AND HITS', E("F.fighter.busy||P.vitals.shield<50||D.log.length>0"), 'he ends it with a blow')
    ok('ERRORS', not errs, errs[:3])
print('ALL GOOD' if not bad else 'FAILED: ' + ', '.join(bad)); sys.exit(1 if bad else 0)
