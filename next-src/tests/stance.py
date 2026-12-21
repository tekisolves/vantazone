# STANCE + RUN LOOK (0.21): the hero at rest and on the run, filmed on the open map with a fixed 60 FPS clock (the
# test machine renders a few FPS, so the game clock is stepped by hand: every frame is exactly 1/60 s of game time).
# Sheets: shots/stance_<tag>.png (rest: front, 3/4, side, back 3/4; weight shift; the gun coming up when he fires)
#         shots/run_<tag>.png   (jog and sprint: 6 side-on frames over one stride from his LEFT, 2 front, 1 from his right)
#         shots/stop_<tag>.png  (running -> stop -> settle steps into the rest stance)
# Numbers (eye-independent checks of what we fixed):
#   rest:  ankle gap vs hip width (was 1.9x), weight over one foot, gun hand low (not aiming), gun up within 0.2 s of a shot
#   run:   free hand path (forward/back, distance out from the body's middle: must never cross it), arms opposite the
#          legs (correlation), the back's lean and straightness (lower vs upper back angle)
# (a shot renders one more frame and reads the canvas in the same task: WebGL clears it once the task ends)
# usage: (server on :8765 at the repo root) python3 next-src/tests/stance.py [tag]
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
import base64, io, sys, math
tag = sys.argv[1] if len(sys.argv) > 1 else 'now'
HARNESS = """(()=>{const S=VZN.scene,P=S.player,ch=P.ch,E=VZN.engine;if(ch.holster)ch.holster.auto=false;E.stopRenderLoop();E.getDeltaTime=()=>1000/60;S.useConstantAnimationDeltaTime=true;
 const I=S.input,inp={x:0,y:0,sprint:false,fire:false};
 I.poll=function(){I.move.x=inp.x;I.move.y=inp.y;I.sprint=inp.sprint&&inp.y>.3;I.walk=false;I.mag=Math.min(1,Math.hypot(inp.x,inp.y));I.jump=false;I.roll=false;I.crouchTap=false;
   I.fire=inp.fire;if(inp.fire)I.pending=true;I.reload=I.pulse=I.melee=I.shoulder=false;};
 const V=P.pos.constructor,cam=S.activeCamera,view={a:-1.5708,d:3.2,h:.95,th:.9};
 S.onBeforeRenderObservable.add(()=>{const r=ch.root.position,yw=P.bodyYaw+view.a;cam.position.set(r.x+Math.sin(yw)*view.d,r.y+view.h,r.z+Math.cos(yw)*view.d);
   cam.setTarget(new V(r.x,r.y+view.th,r.z));cam.computeWorldMatrix(true);});
 const b=n=>ch.nodes[n+'_'+ch.tag].getAbsolutePosition();
 const measure=()=>{const fx=Math.sin(P.bodyYaw),fz=Math.cos(P.bodyYaw),rx=fz,rz=-fx,pel=b('pelvis'),o={};
   for(const n of ['pelvis','spine_01','spine_02','neck_01','Head','hand_l','hand_r','foot_l','foot_r','thigh_l','thigh_r','upperarm_l','upperarm_r'])
     {const v=b(n);o[n]={f:(v.x-pel.x)*fx+(v.z-pel.z)*fz,r:(v.x-pel.x)*rx+(v.z-pel.z)*rz,u:v.y-P.pos.y};}
   o.phase=ch.state.phase||0;o.speed=Math.hypot(P.vx,P.vz);o.tac=ch.style.pose.tac||0;o.U=ch.state.U;o.carry=ch.style.carryW;o.modes=(ch.feet.modes||[]).join('/');return o;};
 P.pos.set(250,S.worldGround(250,141.8),141.8);P.yaw=-1.2;P.bodyYaw=-1.2;P.pitch=0;
 // a clean 'studio': trees, rocks, bushes and grass tufts hidden so nothing stands between the camera and the hero
 for(const m of S.meshes)if(/^(puff|rock|Rock|tree|pine|Pine|Common|Twisted|Dead|Bush|Flower|lm|beam)/.test(m.name))m.layerMask=0;
 const hide=()=>{for(const m of S.meshes)if(m.layerMask&&/^(puff|rock|Rock|tree|pine|Pine|Common|Twisted|Dead|Bush|Flower|lm|beam|Building|Prop|Street|Sidewalk)/.test(m.name))m.layerMask=0};
 window.H={inp,view,step:n=>{hide();for(let i=0;i<n;i++)S.render()},shot:()=>{S.render();return E.getRenderingCanvas().toDataURL('image/jpeg',.85)},measure,
   home:()=>{P.pos.set(250,S.worldGround(250,141.8),141.8);P.vx=P.vz=0;P.yaw=-1.2;P.bodyYaw=-1.2;}};return 0})()"""
def img(s): return Image.open(io.BytesIO(base64.b64decode(s.split(',')[1])))
def ang(m, a, b): return math.degrees(math.atan2(m[b]['f'] - m[a]['f'], m[b]['u'] - m[a]['u']))   # (m: one measure() result)
def sheet(tiles, cols, fn, W=260):
    rows = (len(tiles) + cols - 1) // cols; out = Image.new('RGB', (W * cols, W * rows))
    for i, (n, im) in enumerate(tiles):
        w, h = im.size; s = min(w, h); im = im.crop(((w - s) // 2, (h - s) // 2, (w + s) // 2, (h + s) // 2)).resize((W, W))
        ImageDraw.Draw(im).text((5, W - 15), n, fill=(255, 255, 0)); out.paste(im, ((i % cols) * W, (i // cols) * W))
    out.save(fn)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    errs = []; cur = {}
    def fresh():   # a fresh page for each section (in this software renderer the picture can turn black for good after a
        # while; the 0.20 build does the same, so it's the test renderer, not the game)
        if cur.get('pg'): cur['pg'].close()
        pg = b.new_page(viewport={'width': 360, 'height': 360}); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000)
        pg.evaluate(HARNESS); cur['pg'] = pg
    fresh(); E = lambda js: cur['pg'].evaluate(js); ok = True
    def view(a, d=2.6, h=1.0, th=.95): E(f"H.view.a={a};H.view.d={d};H.view.h={h};H.view.th={th}")
    # ---- REST
    E("H.step(150)"); m = E("H.measure()")
    gap = abs(m['foot_l']['r'] - m['foot_r']['r']); hips = abs(m['thigh_l']['r'] - m['thigh_r']['r'])
    over = m['pelvis']['r'] - (m['foot_l']['r'] + m['foot_r']['r']) / 2
    print('REST ankle gap %.2f m = %.2fx hip width (was 1.9x) | hips %.3f m toward his %s foot | gun hand %.2f m up, %.2f m fwd | upper %s carry %.2f | feet %s' % (
        gap, gap / max(hips, 1e-3), abs(over), 'right' if over > 0 else 'left', m['hand_r']['u'], m['hand_r']['f'], m['U'], m['carry'], m['modes']))
    ok &= gap / hips < 1.4 and m['hand_r']['u'] < 1.15
    bal = m['Head']['f'] - (m['foot_l']['f'] + m['foot_r']['f']) / 2
    print('REST balance: head %.3f m %s of the middle of the feet (within 5 cm = over the feet)' % (abs(bal), 'ahead' if bal > 0 else 'behind')); ok &= abs(bal) < .05
    rp, rb = ang(m, 'pelvis', 'spine_01'), ang(m, 'spine_01', 'neck_01')
    print('REST stomach: pelvis tilt %.0f deg vs back %.0f deg (hinge %.0f, <= 4: no belly out)' % (rp, rb, abs(rp - rb))); ok &= abs(rp - rb) <= 4
    tiles = []
    for nm, a in [('front', 0), ('3/4', -.7), ('side', -1.5708), ('back 3/4', -2.4)]:
        view(a); E("H.step(1)"); tiles.append(('rest ' + nm, img(E("H.shot()"))))
    # weight shift: the other leg after a while
    E("VZN.scene.player.shiftT=0"); E("H.step(90)"); view(0); E("H.step(1)"); tiles.append(('weight shift', img(E("H.shot()"))))
    # ---- STOP: run, let go, watch him come to rest (settle steps)
    fresh()
    E("H.home()"); view(-.9, 3.0, 1.0, .9); E("H.inp.y=1"); E("H.step(120)"); E("H.inp.y=0")
    st = []
    for i in range(8):
        E("H.step(8)"); mm = E("H.measure()"); st.append(('stop +%.2fs %s' % ((i + 1) * 8 / 60, mm['modes']), img(E("H.shot()"))))
    E("H.step(60)"); mm = E("H.measure()"); st.append(('settled', img(E("H.shot()"))))
    g2 = abs(mm['foot_l']['r'] - mm['foot_r']['r']); print('STOP: after 2 s the ankle gap is %.2f m (feet %s)' % (g2, mm['modes'])); ok &= g2 < .32
    sheet(st, 9, f'/home/claude/shots/stop_{tag}.png', 220)
    # ---- RUN
    fresh()
    rt = []
    for gait, spr in [('jog', 'false'), ('sprint', 'true')]:
        # (0.52: sprint is 16 m/s now: from home he'd be in the river in 2.5 s. An open 320 m run instead, the same one tests/power.py uses)
        E("H.home();(()=>{const P=VZN.scene.player;P.pos.set(300,VZN.scene.worldGround(300,450),450);P.vx=P.vz=0;P.yaw=P.bodyYaw=2.73})()"); view(-1.5708, 2.7, .95, .9); E(f"H.inp.y=1;H.inp.sprint={spr}"); E("H.step(150)")
        frames = []
        for i in range(24):
            E("H.step(2)"); frames.append((E("H.measure()"), E("H.shot()")))
        fr = sorted(frames, key=lambda f: f[0]['phase']); pick = [fr[int(i * len(fr) / 6)] for i in range(6)]
        for mm, s in pick: rt.append(('%s %.2f' % (gait, mm['phase']), img(s)))
        for a, nm in [(0, 'front'), (0, 'front'), (1.5708, 'his right')]:
            view(a, 2.9, .95, .9); E("H.step(5)"); rt.append((gait + ' ' + nm, img(E("H.shot()"))))
        E("H.inp.y=0;H.inp.sprint=false"); E("H.step(120)")
        M = [f[0] for f in frames]; H = [x['hand_l'] for x in M]
        hf = [h['f'] for h in H]; ff = [x['foot_l']['f'] for x in M]
        # timing: fit one sine over the stride clock to the left hand's and the left foot's forward travel; arms work in
        # opposition to the legs, so their peaks should be half a stride apart (180 degrees)
        def peak(vals):
            c = sum(v * math.cos(2 * math.pi * x['phase']) for v, x in zip(vals, M)); s2 = sum(v * math.sin(2 * math.pi * x['phase']) for v, x in zip(vals, M))
            return math.degrees(math.atan2(s2, c))
        corr = ((peak(hf) - peak(ff)) % 360)
        av = lambda x: sum(x) / len(x)
        back = av([ang(x, 'spine_01', 'neck_01') for x in M]); pt = av([ang(x, 'pelvis', 'spine_01') for x in M])
        tw = [x['upperarm_l']['f'] - x['upperarm_r']['f'] for x in M]; twd = (peak(tw) - peak(hf) + 180) % 360 - 180
        bob = max(x['pelvis']['u'] for x in M) - min(x['pelvis']['u'] for x in M); lo = av([ang(x, 'spine_01', 'spine_02') for x in M]); hi = av([ang(x, 'spine_02', 'neck_01') for x in M])
        print('%s %.1f m/s | free hand: %.2f..%.2f m fwd of hips, %.2f..%.2f m out from the middle, %.2f..%.2f m high | left hand peak vs left foot peak %.0f deg apart (180 = opposition) | back lean %.0f deg (lower %.0f, upper %.0f)' % (
            gait, M[-1]['speed'], min(hf), max(hf), -max(h['r'] for h in H), -min(h['r'] for h in H), min(h['u'] for h in H), max(h['u'] for h in H), corr, back, lo, hi))
        print('   one mass: pelvis %.0f deg vs back %.0f deg (hinge %.0f, <= 8) | hip bob %.3f m | shoulder twist leads the forward arm by %.0f deg (|x| < 60 = in step), size %.3f m' % (pt, back, abs(pt - back), bob, twd, (max(tw) - min(tw)) / 2))
        ok &= 135 < corr < 225 and max(h['r'] for h in H) < -.08 and back < 27 and abs(hi - lo) < 8 and abs(pt - back) <= 8 and bob < .13 and abs(twd) < 60
    sheet(rt, 9, f'/home/claude/shots/run_{tag}.png', 220)
    # ---- FIRE
    fresh()
    # fire: the gun must be up within ~0.2 s
    E("H.home()"); E("H.step(200)"); view(-.7); E("H.inp.fire=true"); E("H.step(1)"); E("H.inp.fire=false"); E("H.step(11)"); m2 = E("H.measure()")
    tiles.append(('fire +0.2 s', img(E("H.shot()"))))
    print('FIRE: 0.2 s after the shot: gun hand %.2f m up (rest %.2f), upper %s, carry weight %.2f' % (m2['hand_r']['u'], m['hand_r']['u'], m2['U'], m2['carry']))
    ok &= m2['carry'] < .3 and    m2['hand_r']['u'] > m['hand_r']['u'] + .2
    E("H.step(150)"); view(-.7); E("H.step(1)"); tiles.append(('gun back down', img(E("H.shot()"))))
    sheet(tiles, 4, f'/home/claude/shots/stance_{tag}.png')
    print('errors', errs); print('RESULT', 'PASS' if ok and not errs else 'FAIL'); b.close()
