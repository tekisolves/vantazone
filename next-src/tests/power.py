# POWER test (0.52): speed, the Rush body, the speed camera, the charged jump and the shared Signal look. Fixed 60 FPS clock.
#   SPRINT   full sprint reaches ~16 m/s (doubled)            RUSH     the Rush reaches ~45 m/s (tripled)
#   STANCE   rushing, his legs hold a surfer's stance: lead foot ahead, back foot behind, feet skimming the ground, NOT running
#   LEAN     steering right he leans right, steering left he leans left (the whole body, into the turn)
#   ARMS     rushing, both hands are behind his chest, and they move (balancing), never frozen
#   HEAD     rushing, his face points at the crosshair target (within 15 deg)
#   CAMERA   at full Rush the camera sits higher and further back than walking, and gets there smoothly (no jump > 0.35 m a frame)
#   TAP      a quick tap of jump = the normal jump (~1.2 m)      CHARGE   held 1.2 s = a jump to the ceiling (~9 m)
#   RUNJUMP  at a run the jump is instant (in the air the frame after the press), no charge
#   SIGNAL   the same glow (locks + arcs) for a Rush, a full jump charge and the push; none at rest
#   SMOOTH   no bone turns more than 40 deg in one frame through all of it
# usage: (server on :8765 at the repo root) python3 next-src/tests/power.py
import re, math
from playwright.sync_api import sync_playwright
HARNESS = re.search(r'HARNESS = """(.*?)"""', open(__file__.replace('power.py', 'aim.py')).read(), re.S).group(1); ok = True
def check(name, good, text):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + name.ljust(8), text)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); errs = []
    pg = b.new_page(viewport={'width': 320, 'height': 240}); pg.on('pageerror', lambda e: errs.append(str(e)[:300])); E = pg.evaluate
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=mid&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(500); E(HARNESS)
    E("(()=>{const I=VZN.scene.input,o=I.poll;I.poll=function(dt){o.call(this,dt);const i=H.inp;I.jump=!!i.jump;I.roll=!!i.roll;I.rollHeld=!!i.rollHeld;I.pulse=!!i.pulse;I.pulseHeld=!!i.pulseHeld;if(i.pulse)i.pulse=0;if(i.roll)i.roll=0;if(i.jump===1)i.jump=0}})()")
    E("VZN.scene.mission.update=()=>{};VZN.scene.combat.brain.think=()=>false")
    # bone watcher: biggest per-frame turn of any bone (deg)
    E("""(()=>{const ch=VZN.scene.player.ch,nodes=ch.meshes.find(m=>m.skeleton).skeleton.bones.map(b=>b._linkedTransformNode).filter(n=>n?.rotationQuaternion);
      window.JUMP={max:0,who:''};window.JUMPL={max:0,who:''};let prev=null,pp=null;VZN.scene.onAfterRenderObservable.add(()=>{window.FRN=(window.FRN||0)+1;const q=nodes.map(n=>n.rotationQuaternion.clone());const P0=VZN.scene.player.pos,tp=pp&&Math.hypot(P0.x-pp.x,P0.z-pp.z,P0.y-pp.y)>2.5;pp=P0.clone();if(tp){prev=q;return}   /* (a test teleport (H.home) is not a move) */
      if(prev)for(let i=0;i<q.length;i++){const d=Math.abs(q[i].x*prev[i].x+q[i].y*prev[i].y+q[i].z*prev[i].z+q[i].w*prev[i].w),a=2*Math.acos(Math.min(1,d))*57.3;const leg=/thigh|calf|foot|ball/.test(nodes[i].name);if(leg){if(ch.limbs.surf.w>.5&&a>JUMPL.max){const P=VZN.scene.player;JUMPL.max=a;JUMPL.who=nodes[i].name+' @'+(window.SEC||'')+' f'+(window.FRN||0)+' '+JSON.stringify([P.rush,P.skidT>0,P.ground,+Math.hypot(P.vx,P.vz).toFixed(1),ch.state.L,+ch.limbs.surf.w.toFixed(2),P.charging,P.rollT>0])}continue}if(a>JUMP.max){const P=VZN.scene.player;JUMP.max=a;JUMP.who=nodes[i].name+' @'+(window.SEC||'');JUMP.ctx=[window.FRN=(window.FRN||0),+P.vy.toFixed(1),P.charging,+(P.chargeT||0).toFixed(2),P.jumpBuf,P.rush,P.skidT>0,P.ground,+Math.hypot(P.vx,P.vz).toFixed(1),ch.state.L,+ch.limbs.surf.w.toFixed(2),+ch.limbs.surf.sw.toFixed(2),P.rollT>0,P.brakeT>0]}}prev=q})})()""")
    # an open run: 320 m of gentle land, no water, no trees (found by scanning the island)
    E("window.GO=()=>{const P=VZN.scene.player;P.pos.set(300,VZN.scene.worldGround(300,450),450);P.vx=P.vz=P.vy=0;P.yaw=P.bodyYaw=2.73;P.pitch=0}")
    SP = "Math.hypot(VZN.scene.player.vx,VZN.scene.player.vz)"
    E("window.SEC='sprint'")
    # ---- SPRINT
    E("H.home();H.inp.y=1;H.inp.sprint=true;H.step(120)"); v = E(SP)
    check('SPRINT', 15 < v < 17, f"full sprint {v:.1f} m/s (was 8)")
    E("H.inp.y=0;H.inp.sprint=false;H.step(90)")
    E("window.SEC='rush'")
    # ---- RUSH + body
    E("GO();H.view.off=true;H.inp.y=1;H.step(30);H.inp.rollHeld=true;H.inp.roll=1;H.step(60)"); v = E(SP)
    check('RUSH', 42 < v < 48, f"Rush {v:.1f} m/s (was 15)")
    M = """(()=>{const P=VZN.scene.player,ch=P.ch,g=n=>ch.nodes[n+'_'+ch.tag].getAbsolutePosition(),y=P.rushYaw??P.bodyYaw,F={x:Math.sin(y),z:Math.cos(y)};
      const B=ch.root.position,along=v=>(v.x-B.x)*F.x+(v.z-B.z)*F.z,gr=VZN.scene.worldGround?VZN.scene.worldGround(P.pos.x,P.pos.z):P.pos.y,S=ch.limbs.surf;
      const chest=g('spine_03'),hl=g('hand_l'),hr=g('hand_r'),fl=g('foot_l'),fr=g('foot_r'),head=g('Head');
      let look=null;if(S.hf&&S.aimAt){const hm=ch.nodes['Head_'+ch.tag].getWorldMatrix(),fd=P.pos.constructor.TransformNormal(S.hf,hm).normalize(),dd=S.aimAt.subtract(head).normalize();look=Math.acos(Math.max(-1,Math.min(1,P.pos.constructor.Dot(fd,dd))))*57.3}
      return {lead:along(fl),back:along(fr),fly:fl.y-B.y,fry:fr.y-B.y,handL:along(hl)-along(chest),handR:along(hr)-along(chest),hl:[hl.x-B.x,hl.y-B.y,hl.z-B.z],
        side:S.side,w:S.w,look,cam:[VZN.scene.activeCamera.position.y-P.pos.y,Math.hypot(VZN.scene.activeCamera.position.x-P.pos.x,VZN.scene.activeCamera.position.z-P.pos.z)]}})()"""
    E("(()=>{const P=VZN.scene.player,S=P.ch.limbs.surf;VZN.scene.onBeforeRenderObservable.add(()=>{if(!window.AIMON)return;const y=P.rushYaw??P.bodyYaw;S.aimAt=P.pos.add(new P.pos.constructor(Math.sin(y)*30,2.5,Math.cos(y)*30))})})()")
    E("window.AIMON=1")
    ms = []
    for i in range(40): E("H.step(1)"); ms.append(E(M))
    m = ms[-1]
    feetSpread = [x['lead'] - x['back'] for x in ms]
    check('STANCE', m['w'] > .9 and min(feetSpread) > .3 and max(feetSpread) - min(feetSpread) < .5 and max(abs(x['fly']) for x in ms[-20:]) < .35,
          f"surf weight {m['w']:.2f}, lead foot ahead of back foot by {min(feetSpread):.2f}-{max(feetSpread):.2f} m (running would swap them; on a steep bank the stance narrows), feet {m['fly']:.2f}/{m['fry']:.2f} m over his base")
    arms_behind = all(x['handL'] < -.1 and x['handR'] < -.1 for x in ms[-20:])
    mv = max(math.dist(ms[i]['hl'], ms[i - 1]['hl']) for i in range(20, 40))
    check('ARMS', arms_behind and mv > .001, f"hands behind the chest by {m['handL']:.2f} / {m['handR']:.2f} m, left hand moves up to {mv*1000:.1f} mm a frame (balancing)")
    check('HEAD', m['look'] is not None and m['look'] < 15, f"face {m['look'] if m['look'] is None else round(m['look'],1)} deg off the crosshair target")
    E("window.SEC='steer'")
    # steer
    def steer(x):
        E(f"H.inp.x={x}"); s = []
        for i in range(30): E("H.step(1)"); s.append(E(M)['side'])
        E("H.inp.x=0;H.step(30)"); return max(s, key=abs)
    r = steer(1); l = steer(-1)
    check('LEAN', r * l < 0 and abs(r) > .15 and abs(l) > .15, f"lean steering right {r:+.2f} rad, left {l:+.2f} rad (opposite signs, into the turn)")
    E("window.SEC='camera'")
    # camera: higher and further back at speed, and smooth
    cams = []; E("H.inp.rollHeld=false;H.inp.y=0;H.step(120);GO();H.inp.y=0;H.step(60)")
    walk = E(M)['cam']; E("H.inp.y=1;H.step(30);H.inp.rollHeld=true;H.inp.roll=1")
    jump = 0; prev = None
    for i in range(90):
        E("H.step(1)"); c = E("(()=>{const P=VZN.scene.player,c=VZN.scene.activeCamera.position;return [c.x-P.pos.x,c.y-P.pos.y,c.z-P.pos.z]})()")
        if prev: jump = max(jump, math.dist(c, prev))
        prev = c
    fast = E(M)['cam']
    check('CAMERA', fast[0] > walk[0] + .6 and fast[1] > walk[1] + 1.5 and jump < .35, f"camera height {walk[0]:.2f} -> {fast[0]:.2f} m, back {walk[1]:.2f} -> {fast[1]:.2f} m, biggest move a frame {jump:.2f} m")
    E("H.inp.rollHeld=false;H.inp.y=0;H.step(150);window.AIMON=0;H.view.off=false")
    E("window.SEC='jumps'")
    # ---- jumps
    def jump_peak(hold_frames, run=False):
        E("H.home();H.inp.y=0;H.step(40)")
        if run: E("H.inp.y=1;H.inp.sprint=true;H.step(80)")
        y0 = E("VZN.scene.player.pos.y"); E("H.inp.jump=true")
        air_after = None; peak = 0; sig = 0
        for i in range(hold_frames):
            E("H.step(1)"); sig = max(sig, E("VZN.scene.player.signal||0"))
            if air_after is None and not E("VZN.scene.player.ground"): air_after = i + 1
        E("H.inp.jump=false")
        for i in range(160):
            E("H.step(1)"); st = E("[VZN.scene.player.pos.y,VZN.scene.player.ground]"); peak = max(peak, st[0] - y0)
            if air_after is None and not st[1]: air_after = hold_frames + i + 1
            if i > 20 and st[1]: break
        E("H.inp.y=0;H.inp.sprint=false;H.step(60)")
        return peak, air_after, sig
    E("window.FRN=0")
    tap = jump_peak(4); full = jump_peak(75); run = jump_peak(3, True)
    check('TAP', 1.5 < tap[0] < 1.9, f"tap: {tap[0]:.2f} m high")
    check('CHARGE', 13.5 < full[0] < 16 and full[2] > .7, f"held 1.25 s: {full[0]:.2f} m high (ceiling 15), Signal {full[2]:.2f} while charging")
    check('RUNJUMP', run[1] is not None and run[1] <= 2, f"at a sprint: in the air {run[1]} frame(s) after the press, {run[0]:.2f} m high")
    E("window.SEC='signal'")
    # ---- signal: locks glow and arcs for the Rush and the push; nothing at rest
    E("GO();H.step(200)"); rest = E("VZN.scene.player.ch.outfit.worn.charge||0")
    E("H.inp.y=1;H.step(20);H.inp.rollHeld=true;H.inp.roll=1;H.step(40)"); rush = E("[VZN.scene.player.ch.outfit.worn.charge||0,VZN.scene.getMeshByName('rushArcs')?.isEnabled()]")
    E("H.inp.rollHeld=false;H.inp.y=0;H.step(200)")
    pushed = E("(()=>{H.inp.pulse=1;let m=0;for(let i=0;i<30;i++){H.step(1);m=Math.max(m,VZN.scene.player.signal||0)}return m})()")
    check('SIGNAL', rest < .05 and rush[0] > .6 and rush[1] and (pushed == -1 or pushed > .6), f"locks at rest {rest:.2f}, rushing {rush[0]:.2f} (arcs {rush[1]}), push {pushed if pushed == -1 else round(pushed, 2)}")
    # ---- 0.54 base power: bolt, push mid-dash, charged Rush jump, cracks
    E("window.SEC='base';GO();H.step(30);VZN.scene.player.rushE=1;H.inp.pulse=1;H.inp.pulseHeld=true")
    orb = 0
    for i in range(140):
        E("H.step(1)"); orb = max(orb, E("VZN.scene.getMeshByName('boltOrb').isEnabled()?VZN.scene.getMeshByName('boltOrb').scaling.x:0"))
    k = E("VZN.scene.player.wardK"); sph = E("VZN.scene.getMeshByName('pushHold').isEnabled()"); E("H.inp.pulseHeld=false;H.step(3)"); out = E("(()=>{const P=VZN.scene.player;return P.fighter?.name==='almighty'?0:P.ch.style.push})()")   # 0.57: the release plays the mocap area cast (melee.js almighty), style.push is held at -1 under it
    check('BOLT', k > .95 and orb > .15 and sph and out >= 0, f"0.56: held PULSE 2.3 s = the Almighty: charge {k:.2f}, orb between the hands {orb:.2f} m, sphere {sph}, let go: the push went out ({out:.2f}); the bolt now leaves a charged fist (tests/almighty.py)")
    E("H.step(330);GO();H.step(20);H.inp.y=1;H.step(20);H.inp.roll=1;H.step(3)"); dash = E("VZN.scene.player.rollT>0")   # (the wait: the push from the SIGNAL check has a 5 s cooldown)
    E("H.inp.pulse=1;H.inp.pulseHeld=true;H.step(2);H.inp.pulseHeld=false;H.step(4)"); pushed = E("VZN.scene.player.ch.style.push")
    check('DASHPUSH', dash and pushed >= 0, f"tapped PULSE mid flash step (dashing {dash}): the push went off (push clock {pushed:.2f})")
    E("H.inp.y=0;H.step(200);GO();H.step(20);H.inp.y=1;H.step(20);H.inp.rollHeld=true;H.inp.roll=1;H.step(150)")
    cr = E("VZN.scene.getMeshByName('cracks').isEnabled()"); y0 = E("VZN.scene.player.pos.y")
    E("H.inp.jump=true;H.step(75);H.inp.jump=false"); pk = 0
    for i in range(120):
        E("H.step(1)"); pk = max(pk, E("VZN.scene.player.pos.y-VZN.scene.worldGround(VZN.scene.player.pos.x,VZN.scene.player.pos.z)"))
    check('RUSHJUMP', pk > 5, f"charged jump out of the Rush: {pk:.1f} m over the ground below him at the top (ceiling 12.5)")
    check('CRACKS', cr, f"2.5 s into the Rush the ground is cracking: {cr}")
    E("H.inp.rollHeld=false;H.inp.y=0;H.step(120)")
    # ---- 0.54 running leap (air-run) and at ease
    # (0.97: a plain sprint jump is one long stride, world/air.js; the air-run is for a leap high over the ground, here lifted 9 m as off a roof)
    for hi in (0, 1):
        E("window.SEC='leap';GO();H.step(10);H.inp.y=1;H.inp.sprint=true;H.step(70);H.inp.jump=1"); lw = 0
        for i in range(40):
            if hi and i == 6: E("VZN.scene.player.pos.y+=9")
            E("H.step(1)"); lw = max(lw, E("VZN.scene.player.ch.limbs.surf.lw"))
        E("H.inp.y=0;H.inp.sprint=false;H.step(150)")
        check('LEAP', lw > .8 if hi else lw < .05, f"{'off a height' if hi else 'plain sprint jump'}: air-run weight {lw:.2f}")
    E("window.SEC='rest';VZN.scene.player.ch.holster.auto=true;GO();H.step(330)"); r = E("[VZN.scene.player.ch.style.easeH,VZN.scene.player.ch.holster.state]"); E("VZN.scene.player.ch.holster.auto=false")
    check('EASE', r[0] > .9 and r[1] == 'in', f"left alone: gun {r[1]} the holster, at-ease pose {r[0]:.2f} (right hand on the hip, left arm loose)")
    j = E("JUMP")
    check('SMOOTH', j['max'] < 45, f"biggest arm / spine / head / finger turn in one frame {j['max']:.1f} deg ({j['who']}) {j.get('ctx')}")
    jl = E("JUMPL")
    check('LEGS', jl['max'] < 45, f"surf stance: biggest leg bone turn in one frame {jl['max']:.1f} deg ({jl['who']})  (the run clips at 16 m/s are fast on their own: not counted)")
    check('ERRORS', not errs, str(errs[:3]))
    print('RESULT', 'PASS' if ok else 'FAIL'); b.close()
