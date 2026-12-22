# (0.85) film strips of the flight, for judging it by eye: python3 next-src/tests/_flight_film.py [names] ; writes /home/claude/shots/fly_<name>.jpg
import sys
from _studio import studio, shot, strip
UP = "const P=VZN.scene.player;P.flight.leave();P.kneelT=0;P.crash=false;P.ch.clearFull();H.home();P.prevJump=false;P.pos.y+=60;P.ground=false;P.air=.5;P.vy=0;H.inp.y=0;H.step(12);"
GL = UP + "H.inp.jump=1;H.step(1);"
FLY = GL + "H.step(20);H.inp.roll=1;H.step(1);H.step(50);"
SIDE = "H.view.a=-1.5708;H.view.d=4.4;H.view.h=1.1;H.view.th=1;"
S = {   # name: (set-up, view, frames between shots, shots, {shot: js})
  'glide': (GL, "H.view.a=-2.3;H.view.d=4.6;H.view.h=1.8;H.view.th=1;", 5, 12, {}),
  'glideback': (GL + "H.step(30)", "H.view.a=3.1416;H.view.d=4.6;H.view.h=2;H.view.th=1;", 8, 12, {2: "H.inp.x=1", 6: "H.inp.x=0;H.inp.y=-1", 9: "H.inp.y=1;VZN.scene.player.pitch=.8"}),
  'hover': (FLY, "H.view.a=.5;H.view.d=4;H.view.h=1.3;H.view.th=1;", 12, 8, {}),
  'go': (FLY, SIDE, 6, 16, {1: "H.inp.y=1", 6: "H.inp.roll=1;H.inp.rollHeld=1", 13: "H.inp.rollHeld=0;H.inp.y=0"}),
  'back': (FLY + "H.inp.y=1;H.inp.roll=1;H.inp.rollHeld=1;H.step(60)", "H.view.a=3.1416;H.view.d=5.4;H.view.h=2;H.view.th=1;", 8, 12, {2: "H.inp.x=1", 6: "H.inp.x=-1", 10: "H.inp.x=0"}),
  'game': (FLY + "H.view.off=true;H.inp.y=1;", "", 9, 16, {2: "H.inp.roll=1;H.inp.rollHeld=1", 6: "H.inp.x=1", 9: "H.inp.x=0", 11: "H.inp.rollHeld=0;H.inp.y=0"}),
  'power': (FLY, "H.view.a=.6;H.view.d=4.2;H.view.h=1.3;H.view.th=1.1;", 8, 20, {0: "H.inp.guardHeld=1", 6: "H.inp.guardHeld=0", 7: "H.inp.pulse=1;H.inp.pulseHeld=1", 12: "H.inp.pulseHeld=0", 15: "H.inp.melee=1;H.inp.meleeHeld=1", 19: "H.inp.meleeHeld=0"}),
  'meteor': (FLY + "P.pitch=1.1;H.inp.y=1;H.inp.roll=1;H.inp.rollHeld=1;H.step(25)", "H.view.a=.9;H.view.d=4.6;H.view.h=1.2;H.view.th=.8;", 4, 16, {}),
  'gun': (FLY + "VZN.scene.player.ch.holster?.draw?.();H.step(20);H.inp.aim=true;", "H.view.a=.7;H.view.d=3.4;H.view.h=1.3;H.view.th=1.1;", 8, 8, {3: "H.inp.fire=true", 5: "H.inp.fire=false"}),
}
if __name__ == '__main__':
  with studio(400, 300, world='game' in sys.argv) as (E, pg, errs):
    for n in sys.argv[1:] or S:
        s, view, every, N, ev = S[n]; E("H.view.off=false;H.inp.guardHeld=H.inp.pulseHeld=H.inp.rollHeld=H.inp.meleeHeld=0;H.inp.aim=H.inp.fire=false;H.inp.x=H.inp.y=0;" + view); E("(()=>{" + s + "})()"); T = []; L = []
        for i in range(N):
            if i in ev: E("(()=>{" + ev[i] + "})()")
            T.append(shot(E)); L.append(E("(()=>{const P=VZN.scene.player,f=P.flight;return P.mode+' '+f.v.toFixed(0)+'m/s vy'+P.vy.toFixed(0)+' h'+f.h.toFixed(1)+' '+(P.ch.state.F||'-')})()")); E(f"H.step({every - 1})")
        strip(T, f'/home/claude/shots/fly_{n}.jpg', 4, L); print(n, L[-1], errs[:3])
