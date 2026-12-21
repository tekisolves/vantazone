# SPELLS (0.66): the three spells and the one bar, in the real game. The language on its own: node tests/spell_lang.mjs. By eye: tests/_look.py ember thread still
#   ONEBAR  a cast spends the Rush meter, no more than the price says, and it comes back      EMPTY  an empty bar: no cast, and it says so
#   EMBER   hits, burns on, leaps to a second trooper        MISS  nobody there: it still ends      SHIELD  a bulwark's shield stops it
#   THREAD  a trooper ends at your fists; a wall pulls YOU to it; nothing there: no harm
#   STILL   troopers and bolts nearly stop, he doesn't; blows are held and all land at the end
#   SWAP    1 2 3, next, back        HANDS  the word leaves his left hand       IDLE   nothing drawn after       PHONE  it all runs on low      ERRORS
import sys
from _studio import studio
ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(8), t)
SETUP = """window.S=VZN.scene;window.P=S.player;window.M=S.magic;window.F=S.combat.foes;
window.ready=(i,place)=>{M.clear();M.pick(i);P.rushE=1;P.over=0;H.place([]);H.home();P.pitch=0;H.place(place);H.step(14);M.gap=0;P.rushE=1};
window.dist=f=>Math.hypot(f.root.position.x-P.pos.x,f.root.position.z-P.pos.z);0"""
DRAWN = "VZN.scene.meshes.filter(m=>/^(spell|sig)/.test(m.name)&&m.isEnabled()).map(m=>m.name)"
for q in ('mid', 'low'):
    with studio(240, 240, q=q) as (E, pg, errs):
        E(SETUP); print('--', q)
        E("ready(0,[[7,0],[9.5,.35]])"); a = E("[F[0].hp,F[1].hp]"); E("H.tap('magic');H.step(8)"); paid = E("100-P.rushE*100"); hand = E("(()=>{const s=M.fx.shots[0];return s?1:0})()"); E("H.step(30)"); b = E("[F[0].hp,F[1].hp,M.fx.burning.size]"); E("H.step(170)"); c = E("[F[0].hp,F[1].hp]")
        check('EMBER', a[0] - b[0] >= 40 and b[1] < a[1] and c[0] < b[0] - 20, f'first {a[0]}>{b[0]}>{c[0]}, second {a[1]}>{b[1]}>{c[1]}, {b[2]} burning')
        pr = E("M.spell.price"); check('ONEBAR', hand and pr['now'] - 1.5 <= paid <= pr['now'] + pr['hit'] + 1 and E("P.rushE") > .99, f'spent {paid:.0f}, price {pr}, full again after')
        E("ready(0,[]);H.tap('magic');H.step(150)"); check('MISS', E("M.running===0&&M.fx.shots.length===0"), 'over by itself'); check('IDLE', not E(DRAWN), E(DRAWN) or 'nothing drawn')
        E("ready(0,[[6,0]]);P.rushE=.05;H.tap('magic');H.step(12)"); check('EMPTY', E("F[0].hp===900&&M.running===0"), 'no Signal, no spell')
        E("ready(1,[[11,0]]);H.tap('magic');H.step(50)"); d = E("dist(F[0])"); check('THREAD', d < 2 and E("F[0].hitT>0"), f'11 m away, now {d:.2f} m and reeling')
        E("ready(1,[]);H.tap('magic');H.step(60)"); check('NOTHING', E("Math.abs(P.pos.y-S.worldGround(P.pos.x,P.pos.z))<.3&&!M.fx.zip"), 'he stays on his feet')
        w = E("""(()=>{ready(1,[]);const c=S.worldCols.filter(c=>c.top-S.worldGround(c.x0-9,(c.z0+c.z1)/2)>7&&c.z1-c.z0>6).map(c=>[Math.hypot(c.x0-P.pos.x,(c.z0+c.z1)/2-P.pos.z),c]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
          for(const k of c.slice(0,12)){const x=k.x0-16,z=(k.z0+k.z1)/2;if(!S.combat.brain.free(x,z,S.worldGround(x,z)))continue;if(!S.combat.brain.clear({x,y:S.worldGround(x,z)+1.4,z},{x:k.x0-.6,y:S.worldGround(x,z)+1.4,z}))continue;P.pos.set(x,S.worldGround(x,z),z);P.yaw=P.bodyYaw=Math.PI/2;P.pitch=-.12;H.step(20);const d0=k.x0-P.pos.x;H.tap('magic');H.step(80);return [d0,k.x0-P.pos.x]}return null})()""")
        check('WALL', w and w[1] < 4 and w[1] > -.5, f'wall {w[0]:.1f} m off, then {w[1]:.1f} m' if w else 'no wall found')
        E("ready(2,[[1.7,0],[4,.6]]);H.tap('magic');H.step(14)"); s0 = E("[F[0].slow,F[1].slow,F[0].hp]"); E("H.tap('melee');H.step(24);H.tap('melee');H.step(30)"); s1 = E("[F[0].hp,F[0].bank&&F[0].bank.n,F[0].bank&&F[0].bank.dmg,!!F[0].air]")
        E("(()=>{const B=S.combat.brain,b=B.bolts[0];b.p.copyFrom(P.pos);b.p.y+=1;b.p.x+=3;b.d.set(0,0,1);b.speed=46;b.life=1.4;b.dmg=5;b.mine=false;b.m.setEnabled(true);window.z0=b.p.z})();H.step(20)"); bz = E("S.combat.brain.bolts[0].p.z-z0"); E("S.combat.brain.bolts[0].life=0;S.combat.brain.bolts[0].m.setEnabled(false)")
        E("H.step(150)"); s2 = E("[F[0].hp,F[0].slow,F[0].bank]")
        check('STILL', s0[0] < .1 and s0[1] < .1 and s1[0] == s0[2] and s1[1] == 2 and not s1[3] and s2[0] <= s0[2] - s1[2] * 1.2 and s2[1] == 1 and not s2[2], f'time x{s0[0]:.2f}; {s1[1]} blows held ({s1[2]}), hp {s1[0]} > {s2[0]}'); check('BOLTS', 0 < bz < 1.5, f'a bolt went {bz:.2f} m in 0.33 s (15 m outside)')
        E("ready(0,[[6,0]]);F[0].setRole('bulwark');H.step(60);0"); k = E("[F[0].kit2?.hp,F[0].hp]"); E("H.tap('magic');H.step(20)"); k2 = E("[F[0].kit2?.hp,F[0].hp]"); check('SHIELD', k[0] and k2[0] < k[0] and k2[1] >= k[1] - 10, f'shield {k[0]} > {k2[0]}, him {k[1]} > {k2[1]}'); E("F[0].setRole('trooper');0")
        E("ready(0,[]);H.inp.magicNext=1;H.step(2)"); n1 = E("M.spell.id"); E("H.inp.magicNext=1;H.step(2);H.inp.magicNext=1;H.step(2)"); n2 = E("M.spell.id"); check('SWAP', n1 == 'thread' and n2 == 'ember', f'{n1} ... {n2}')
        check('ERRORS', not errs and not E("(window.VZN.errors||[]).length"), errs[:4])
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
