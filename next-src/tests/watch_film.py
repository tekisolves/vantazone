# THE WATCH'S TWO MOVES ON FILM (0.112): the Verdict and the March. -> $VZ_SHOTS/watch_<name>.jpg   (server on :8765 at the repo root)
import os
from _studio import studio, shot, strip
OUT = os.environ.get('VZ_SHOTS', '/tmp') + '/watch_'
with studio(420, 260, url=os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?ring=duel&tod=day&gun=pistol') as (E, pg, errs):
    E("(()=>{const S=VZN.scene;window.P=S.player;window.F=S.combat.foes[0];window.D=S.combat.duel;F.lancer=true;F.brain.think=()=>{F.meleeT=0;return true};H.flat=[0,0];H.home(0);H.place([[6.5,0]]);F.lancer=true;F.passive=undefined;F.marchCd=99;F.artCd=99;H.step(20)})()")
    E("Object.assign(H.view,{a:2.85,d:3.6,h:1.75,th:1.25});D.lock.take(F,true);H.step(10)")
    E("F.artCd=0;F.pause=0"); tiles, log = [], []
    for i in range(18):
        E("H.step(7)"); tiles.append(shot(E)); log.append(E("(F.lance?.st||'-')+' n'+(F.lance?.n??'')+' hp'+Math.round(P.vitals.hp)"))
    strip(tiles, OUT + 'verdict.jpg', 6, log); print(log)
    E("P.vitals.reset?.();H.home(0);H.place([[8.5,.15]]);F.passive=undefined;F.artCd=99;F.marchCd=99;H.step(20);D.lock.take(F,true);F.marchCd=0;F.pause=0;Object.assign(H.view,{a:2.85,d:3.6,h:1.75,th:1.25})"); tiles, log = [], []
    for i in range(18):
        E("H.step(2)" if i > 5 else "H.step(3)"); tiles.append(shot(E)); log.append(E("(F.march?'i'+F.march.i:'-')+' d'+Math.hypot(P.pos.x-F.root.position.x,P.pos.z-F.root.position.z).toFixed(1)+' k'+F.stride.k.toFixed(1)+' v'+F.stride.v.toFixed(0)"))
    strip(tiles, OUT + 'march.jpg', 6, log); print(log); print(errs[:4])
