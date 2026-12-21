# 0.48 SOAK: the game must never stop. Long random play, on a fixed but jittery clock (frames of 16..250 ms, like a phone that
# stutters), on the phone path, high quality and the arena; plus two deliberate accidents. Checks:
#   RUN      N frames of random input (move, sprint, jump, slide, rush, aim, fire, push, melee, reload, look) with no error,
#            no NaN in the hero, and the safety net (safety.js) never had to catch anything
#   FLAT     nothing piles up: live GPU buffers, meshes and the JS heap stay flat after the warm-up (a slow leak is a crash later)
#   BREAK    a system that throws every frame is added on purpose: the game keeps running and the hero keeps moving
#   GPU      the graphics context is lost and restored on purpose: the game comes back and goes on
# usage: python3 next-src/tests/soak.py [frames per run, default 6000]   (6000 frames = ~4 game minutes per run at the mean step)
import sys, json, random
from playwright.sync_api import sync_playwright
N = int(sys.argv[1]) if len(sys.argv) > 1 else 6000
RUNS = [('phone', 'http://localhost:8765/next/index.html?explore&gun=pistol&q=low&phone'), ('high', 'http://localhost:8765/next/index.html?explore&gun=pistol&q=high'),
        ('arena', 'http://localhost:8765/next/index.html?q=low')]
ok = True
def check(name, good, text):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + name.ljust(6), text, flush=True)
GLCOUNT = """(()=>{const W=window.GLC={cb:0,db:0,ct:0,dt:0};for(const C of [WebGLRenderingContext,WebGL2RenderingContext]){const P=C.prototype;
  const w=(n,k)=>{const o=P[n];P[n]=function(...a){W[k]++;return o.apply(this,a)}};w('createBuffer','cb');w('deleteBuffer','db');w('createTexture','ct');w('deleteTexture','dt')}})()"""
HARNESS = """(()=>{const S=VZN.scene,E=VZN.engine,I=S.input;const loop=E._activeRenderLoops?.[0];E.stopRenderLoop();E.setHardwareScalingLevel(6);
  const K=window.K={x:0,y:1,sprint:0,walk:0,jump:0,roll:0,rollHeld:0,crouch:0,crouchTap:0,fire:0,aim:0,reload:0,pulse:0,melee:0,shoulder:0,dx:0,dy:0};
  const o=I.poll.bind(I);I.poll=function(dt){o(dt);I.move.x=K.x;I.move.y=K.y;I.mag=Math.min(1,Math.hypot(K.x,K.y));I.sprint=!!K.sprint;I.walk=!!K.walk;I.jump=!!K.jump;I.roll=!!K.roll;I.rollHeld=!!K.rollHeld;
    I.crouch=!!K.crouch;I.crouchTap=!!K.crouchTap;I.fire=!!K.fire;I.aim=!!K.aim;I.reload=!!K.reload;I.pulse=!!K.pulse;I.melee=!!K.melee;I.shoulder=!!K.shoulder;I.look.dx+=K.dx;I.look.dy+=K.dy;
    K.jump=K.roll=K.crouchTap=K.reload=K.pulse=K.melee=K.shoulder=0;};
  // (loop = the game's own frame function, with its safety net: main.js)
  window.ST=n=>{for(let i=0;i<n;i++){E._deltaTime=[16,16,33,33,50,100,250][Math.random()*7|0];E.beginFrame();if(loop)loop();else S.render();E.endFrame();}};   // (begin/end frame like the engine does: frame-tracked GPU data depends on it)
  window.SNAP=()=>{const P=S.player,M=performance.memory;return {p:[+P.pos.x.toFixed(1),+P.pos.y.toFixed(1),+P.pos.z.toFixed(1)],m:P.mode,
    nan:[P.pos.x,P.pos.y,P.pos.z,P.vx,P.vy,P.vz,P.yaw].some(v=>typeof v==='number'&&!isFinite(v)),safe:VZN.SAFE.count,live:GLC.cb-GLC.db,tex:GLC.ct-GLC.dt,meshes:S.meshes.length,heap:M?Math.round(M.usedJSHeapSize/1e6):-1,frame:S.getFrameId()}};})()"""
def rand_input():
    a = {'x': random.choice([0, 0, 0, -1, 1, -.5, .5]), 'y': random.choice([1, 1, 1, 0, -1, .6]), 'sprint': int(random.random() < .6), 'walk': int(random.random() < .05),
         'rollHeld': int(random.random() < .15), 'fire': int(random.random() < .25), 'aim': int(random.random() < .25), 'crouch': int(random.random() < .05),
         'dx': random.choice([0, 0, .02, -.02, .08, -.08, .3]), 'dy': random.choice([0, 0, .01, -.01])}
    for k in ('jump', 'roll', 'crouchTap', 'reload', 'pulse', 'melee', 'shoulder'):
        if random.random() < .12: a[k] = 1
    return a
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'])
    for name, url in RUNS:
        random.seed(48 + len(name))
        pg = b.new_page(viewport={'width': 480, 'height': 270}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('crash', lambda: errs.append('PAGE CRASHED'))
        pg.add_init_script(GLCOUNT); pg.goto(url); pg.wait_for_function('window.VZN&&VZN.ready', timeout=240000); pg.wait_for_timeout(600); pg.evaluate(HARNESS)
        done, warm, worst, nan = 0, None, None, False
        NN = N // 4 if name == 'high' else N   # (high quality is slow to draw in software: a quarter of the frames)
        while done < NN:
            pg.evaluate('(a)=>Object.assign(K,a)', rand_input()); n = random.choice([5, 10, 20, 45]); pg.evaluate(f'ST({n})'); done += n
            s = pg.evaluate('SNAP()'); nan |= s['nan']
            if warm is None and done >= min(1500, NN // 3): pg.evaluate('window.gc&&gc()'); warm = pg.evaluate('SNAP()')
            if errs or s['nan']: break
        pg.evaluate('window.gc&&gc()'); end = pg.evaluate('SNAP()'); warm = warm or end
        check('RUN', not errs and not nan and end['safe'] == 0, f"{name}: {done} frames, at {end['p']} ({end['m']}); errors {errs[:2]}; safety catches {end['safe']}")
        check('FLAT', end['live'] - warm['live'] < 40 and end['meshes'] - warm['meshes'] < 40 and (end['heap'] < 0 or end['heap'] - warm['heap'] < 40),
              f"{name}: GPU buffers {warm['live']} -> {end['live']}, meshes {warm['meshes']} -> {end['meshes']}, heap {warm['heap']} -> {end['heap']} MB")
        if name == 'phone':
            # BREAK: a system that throws every frame. Expected errors are allowed here (they are the point); the game must go on
            f0, x0 = end['frame'], end['p']; pg.evaluate("VZN.scene.onBeforeRenderObservable.add(function brokenOnPurpose(){ throw new Error('broken on purpose') })")
            pg.evaluate("Object.assign(K,{x:0,y:1,sprint:1,fire:0,aim:0})"); pg.evaluate('ST(60)'); s = pg.evaluate('SNAP()')
            moved = abs(s['p'][0] - x0[0]) + abs(s['p'][2] - x0[2])
            check('BREAK', s['frame'] - f0 >= 60 and s['safe'] > 0 and moved > 1 and not s['nan'], f"60 frames with a system throwing every frame: {s['frame'] - f0} frames ran, hero moved {moved:.1f} m, caught {s['safe']} (logged {len(pg.evaluate('VZN.SAFE.list'))})")
            # GPU: lose and restore the context (the render loop is ours here, so run frames by hand around it)
            pg.evaluate("window.LX=VZN.engine._gl.getExtension('WEBGL_lose_context');LX.loseContext()"); pg.wait_for_timeout(800)
            pg.evaluate("LX.restoreContext()"); pg.wait_for_timeout(6000); f1 = pg.evaluate('VZN.scene.getFrameId()'); pg.evaluate('ST(30)'); f2 = pg.evaluate('VZN.scene.getFrameId()')
            check('GPU', f2 - f1 >= 30 and not pg.evaluate('VZN.engine._gl.isContextLost()'), f'context lost and restored; {f2 - f1} frames after')
        pg.close()
    print('RESULT', 'PASS' if ok else 'FAIL'); b.close()
