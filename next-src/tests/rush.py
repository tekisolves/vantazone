# 0.46 SIGNAL RUSH: hold the dash. Checks the moves and films them (shots in /home/claude/shots/rush_*.jpg):
#  - a tap is still the flash step (short, then out at a run)
#  - holding carries the blink on into the Rush: ~45 m/s (0.52: was 15), held, the meter drains, the streak and the arcs are on, his locks go blue
#  - steering: the heading carves (it can't snap), and follows the stick
#  - letting go flows into a sprint (no stop) when you push on; with no stick, a skid stop
#  - a Rush jump keeps the speed and goes higher than a sprint jump
#  - the body is never broken: knees bend the right way, feet above the ground, no joint folded past what a person can do
# Run from the repo root's server on :8765.
import os, base64, math
from playwright.sync_api import sync_playwright
src = open(__file__.replace('rush.py', 'stance.py')).read()
HARNESS = src[src.index('HARNESS = """') + 13:src.index('"""', src.index('HARNESS = """') + 13)]
# the harness's input + roll (tap) and rollHeld (hold), jump
HARNESS = HARNESS.replace("const I=S.input,inp={x:0,y:0,sprint:false,fire:false};", "const I=S.input,inp={x:0,y:0,sprint:false,fire:false,hold:false,tap:false,jump:false};")
HARNESS = HARNESS.replace("I.jump=false;I.roll=false;", "I.jump=inp.jump;inp.jump=false;I.roll=inp.tap;inp.tap=false;I.rollHeld=inp.hold;")
ok = True; errs = []
def chk(c, msg):
    global ok
    print(('ok  ' if c else 'FAIL') + ' ' + msg); ok &= bool(c)
ST = """(()=>{const P=VZN.scene.player,ch=P.ch,b=n=>ch.nodes[n+'_'+ch.tag].getAbsolutePosition(),g=VZN.scene.worldGround;
 const ang=(a,b2,c)=>{const u=a.subtract(b2),v=c.subtract(b2);return Math.acos(Math.max(-1,Math.min(1,u.normalize().dot(v.normalize()))))*57.3};
 const f={x:Math.sin(P.bodyYaw),z:Math.cos(P.bodyYaw)};
 const knee=s=>{const t=b('thigh_'+s),c=b('calf_'+s),ft=b('foot_'+s);const fw=(c.x-(t.x+ft.x)/2)*f.x+(c.z-(t.z+ft.z)/2)*f.z;return {a:ang(t,c,ft),fw}};
 const kl=knee('l'),kr=knee('r'),fl=b('foot_l'),fr=b('foot_r');
 const elbow=s=>ang(b('upperarm_'+s),b('lowerarm_'+s),b('hand_'+s));
 return {sp:Math.hypot(P.vx,P.vz),rush:!!P.rush,E:P.rushE,yaw:P.bodyYaw,hy:P.rushYaw??0,x:P.pos.x,y:P.pos.y,z:P.pos.z,g:P.ground,
  kl:kl.a,kr:kr.a,kfl:kl.fw,kfr:kr.fw,el:elbow('l'),er:elbow('r'),
  footL:fl.y-g(fl.x,fl.z),footR:fr.y-g(fr.x,fr.z),head:b('Head').y-P.pos.y,
  charge:ch.outfit?.worn?.charge??0,L:ch.state.L,pose:Object.entries(ch.style.pose).filter(([k,v])=>v>.2).map(([k,v])=>k).join(','),posed:(P.skidT>0||P.sliding>.3||P.kneelT>0||ch.state.L==='Fixing_Kneeling'),streak:!!VZN.scene.getMeshByName('rushStreak')?.isEnabled(),arcs:!!VZN.scene.getMeshByName('rushArcs')?.isEnabled(),fov:VZN.scene.activeCamera.fov}})()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 480, 'height': 360}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?explore&gun=pistol&q=low&tod=day' + ('&hero=' + os.environ['VZ_HERO'] if os.environ.get('VZ_HERO') else '')); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000)
    pg.evaluate(HARNESS); pg.evaluate('H.home()'); E = pg.evaluate
    def shot(name):
        d = E('H.shot()'); open(f'/home/claude/shots/rush_{name}.jpg', 'wb').write(base64.b64decode(d.split(',')[1]))
    seen = []
    worst = {'knee': 999, 'kneeBack': 0, 'foot': 9, 'elbow': 999}; where = {}; phase = ['start']
    def low(k, v, less=True):
        if (v < worst[k]) if less else (v > worst[k]): worst[k] = v; where[k] = phase[0] + ' ' + str(len(seen))
    def watch(n, film=None, every=6):
        out = []
        for i in range(n):
            E('H.step(1)'); s = E(ST); out.append(s); seen.append(s)
            for k in ('kl', 'kr'): low('knee', s[k])
            if not s['posed']:   # (kneeling poses put a knee down on purpose: the knee checks are for running and jumping)
                for k in ('kfl', 'kfr'): low('kneeBack', s[k])
                if s['g']: low('foot', min(s['footL'], s['footR']))
            low('elbow', min(s['el'], s['er']))
            if film and i % every == 0: shot(f'{film}_{i:03d}')
            if film: phase[0] = film
        return out
    E('H.step(30)')
    # 1. a tap is the flash step
    a = E(ST); E('H.inp.y=1;H.inp.tap=true'); s = watch(30); e = s[-1]
    chk(not any(x['rush'] for x in s) and 3.5 < e['sp'] < 9, f"tap: flash step only, out at a run ({e['sp']:.1f} m/s), no Rush")
    E('H.inp.y=0;H.step(60);H.home();H.step(20)')
    # 2. hold: into the Rush (side view, filmed)
    E('H.view.a=-1.5708;H.view.d=3.6;H.inp.y=1;H.inp.tap=true;H.inp.hold=true'); s = watch(90, 'side', 9); e = s[-1]
    chk(e['rush'] and 40 < e['sp'] < 48, f"hold: Rush at {e['sp']:.1f} m/s")
    chk(e['E'] < .78 and e['E'] > .5, f"meter drains while rushing ({e['E']:.2f} after 1.5 s)")
    chk(e['streak'] and e['arcs'], f"streak {e['streak']} and arcs {e['arcs']} are on")
    chk(e['charge'] > .8, f"his locks are charged ({e['charge']:.2f})")
    chk(e['fov'] > 1.12, f"camera widens ({e['fov']:.2f} rad)")
    # front and three-quarter views mid-rush
    E('H.view.a=0;H.view.d=4.2'); watch(24, 'front', 6); E('H.view.a=-2.4;H.view.d=4'); watch(24, 'back3q', 6)
    # 3. steering: stick hard right, the heading carves round (never a snap)
    E('H.view.a=-1.5708'); h0 = E(ST)['hy']; s = watch(40, 'turn', 8); steps = [abs(math.atan2(math.sin(s[i]['hy'] - (s[i - 1]['hy'] if i else h0)), math.cos(s[i]['hy'] - (s[i - 1]['hy'] if i else h0)))) for i in range(len(s))]
    E('H.inp.x=1;H.inp.y=0'); s = watch(40); d = s[-1]['hy'] - s[0]['hy']; mx = max(abs(math.atan2(math.sin(s[i]['hy'] - s[i - 1]['hy']), math.cos(s[i]['hy'] - s[i - 1]['hy']))) for i in range(1, len(s)))
    chk(abs(math.atan2(math.sin(d), math.cos(d))) > 1.35 and mx < .085, f"steering carves: turned {abs(d)*57.3:.0f} deg (stick right = 90 deg off the view) in 0.65 s, never more than {mx*57.3:.1f} deg a frame")
    chk(all(x['sp'] > 10 for x in s), f"a hard carve keeps the speed up (lowest {min(x['sp'] for x in s):.1f} m/s)")
    # 4. Rush jump
    E('H.inp.x=0;H.inp.y=1'); watch(20); a = E(ST); E('H.inp.jump=true'); s0 = watch(3); E('H.inp.jump=false'); s = s0 + watch(57, 'jump', 5); top = max(x['y'] for x in s) - a['y']   # (0.54: in the Rush a jump goes on release: holding it charges a bigger one)
    land = next((x for x in s[3:] if x['g']), s[-1])
    chk(top > 1.9 and math.hypot(land['x'] - a['x'], land['z'] - a['z']) > 9, f"Rush jump: {top:.2f} m high, {math.hypot(land['x'] - a['x'], land['z'] - a['z']):.1f} m long, still rushing after: {s[-1]['rush']}")
    # 5. let go, pushing on: straight into a sprint
    E('H.inp.hold=false;H.inp.sprint=true'); s = watch(40, 'release', 6)
    chk(not s[-1]['rush'] and min(x['sp'] for x in s) > 6, f"let go while pushing on: flows into a run (lowest {min(x['sp'] for x in s):.1f} m/s, ends {s[-1]['sp']:.1f})")
    # 6. rush, let go with no stick: a skid stop
    E('H.inp.sprint=false;H.inp.tap=true;H.inp.hold=true'); watch(40); E('H.inp.hold=false;H.inp.y=0'); s = watch(50, 'stop', 5)
    chk(s[-1]['sp'] < 1.5, f"let go with no stick: he stops ({s[-1]['sp']:.1f} m/s)")
    # 7. the meter runs out: the Rush ends by itself, and it refills
    E('H.home();H.step(5);H.inp.y=1;H.inp.tap=true;H.inp.hold=true'); s = watch(400); r = [x['rush'] for x in s]
    print('long', [(i, x['rush'], round(x['E'], 2), round(x['sp'], 1)) for i, x in enumerate(s) if i % 40 == 0 or (i and x['rush'] != s[i - 1]['rush'])])
    end = next((i for i in range(1, len(s)) if s[i - 1]['rush'] and not s[i]['rush']), None)
    chk(end is not None and s[end]['E'] < .02, f"still holding, the meter runs dry and the Rush ends by itself (frame {end}, E {s[end]['E'] if end else -1:.2f})")
    E('H.inp.hold=false;H.inp.y=0'); s = watch(150); chk(s[-1]['E'] > .6, f"meter refills ({s[-1]['E']:.2f} after 2.5 s)")
    chk(worst['knee'] > 18 and worst['kneeBack'] > -.04, f"knees: never folded past 18 deg ({worst['knee']:.0f}; the ninja tuck is the tightest), never bent backwards ({worst['kneeBack']*100:.1f} cm)")
    chk(worst['foot'] > -.08, f"feet never sink into the ground ({worst['foot']*100:.1f} cm)")
    chk(worst['elbow'] > 25, f"elbows never fold past 25 deg ({worst['elbow']:.0f})")
    print('worst values seen in:', where)
    for k, w in where.items():
        i = int(w.split()[-1]) - 1; x = seen[i]; print(k, w, {q: (round(v, 2) if isinstance(v, float) else v) for q, v in x.items() if q in ('kl','kr','kfl','kfr','footL','footR','g','sp','rush','y','L','pose')})
    b.close()
print('errors', errs[:3]); print('RESULT', 'PASS' if ok and not errs else 'FAIL')
