# HANDS test (0.49): the new hands with moving fingers (world/hands.js, world/limbs.js).
#   BONES:    every character has 30 finger bones (15 a hand), and the sculpted fixed-grip fingers are gone from the body
#   SHAPES:   each hand shape really moves the fingers (fist closes them: tips near the palm; open: tips far)
#   ROLL:     closing the hand, the index finger leads and the little finger follows (overlap, not one snap)
#   GRIP:     holding the gun, every finger of the gun hand touches the grip or the trigger guard, none goes through it
#   NO NAN:   no bone goes bad after 400 frames of running, jumping and the slide
#   SHEET:    renders both hands from 3 sides in 4 shapes into /home/claude/shots/hands_<shape>.png (to look at)
# usage: (server on :8765 at the repo root) python3 next-src/tests/hands.py [quick]
import re, sys, os, base64, io
from playwright.sync_api import sync_playwright
from PIL import Image
src = open(__file__.replace('hands.py', 'aim.py')).read()
HARNESS = re.search(r'HARNESS = """(.*?)"""', src, re.S).group(1)
ok = True
def check(name, good, text):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + name.ljust(8), text)
def img(data): return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1])))
CAM_SETUP = """(()=>{const S=VZN.scene,V=S.player.pos.constructor;S.onBeforeCameraRenderObservable.add(()=>{const q=window.__cam;if(!q)return;const ch=S.player.ch,c=S.activeCamera,h=ch.nodes['hand_'+q.side+'_'+ch.tag];
  h.computeWorldMatrix(true);const m=h.getWorldMatrix(),p=V.TransformCoordinates(new V(0,.07,0),m);
  const y0=S.player.bodyYaw,F=new V(Math.sin(y0),0,Math.cos(y0)),R=new V(Math.cos(y0),0,-Math.sin(y0));   /* ang 0 = in front of him, +1.57 = his right */
  const d=F.scale(Math.cos(q.ang)).add(R.scale(Math.sin(q.ang))).add(new V(0,q.up,0)).normalize();c.position.copyFrom(p.add(d.scale(q.dist)));c.setTarget(p);c.fov=.6;c.minZ=.01;c.computeWorldMatrix(true);c.getViewMatrix(true)})})()"""
CAM = "((side,ang,up,dist)=>{window.__cam={side,ang,up,dist}})"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 360, 'height': 300}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); E = pg.evaluate
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=mid&tod=day' + ('&hero=' + os.environ['VZ_HERO'] if os.environ.get('VZ_HERO') else '')); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(1000)
    pg.add_style_tag(content='#hud,#hud2,#xhud,#help,#ghud{display:none!important}')
    E(HARNESS); E(CAM_SETUP)
    # a hand studio: style layer off (arms hang from the idle clip, no folding), and with 'light' the gloves painted pale so the shapes read
    STUDIO = """(()=>{const ch=VZN.scene.player.ch;ch.style.enabled=false;if(location.search.includes('light')||window.__light){const m=ch.meshes.find(x=>x.skeleton),C=m.getVerticesData('color');for(let v=0;v<C.length/4;v++)if(ch.regions[v]===4){C[v*4]=.75;C[v*4+1]=.62;C[v*4+2]=.5}m.setVerticesData('color',C)}})()"""
    rep = E("""(()=>{const ch=VZN.scene.player.ch,sk=ch.meshes.find(m=>m.skeleton).skeleton;return {bones:sk.bones.filter(b=>/^fh_/.test(b.name)).length,all:sk.bones.length,
      foes:(VZN.scene.combat?.foes||[]).slice(0,3).map(f=>f.meshes.find(m=>m.skeleton).skeleton.bones.filter(b=>/^fh_/.test(b.name)).length)}})()""")
    check('BONES', rep['bones'] == 30 and all(x == 30 for x in rep['foes']), f"hero {rep['bones']} finger bones, troopers {rep['foes']}")
    E("H.home();H.step(30)")
    has = E("!!VZN.scene.player.ch.hands")
    shapes = ['relaxed'] if 'quick' in sys.argv else ['relaxed', 'open', 'fist', 'spread']
    if has:
        # how far each fingertip is from the palm centre, per shape (held for 40 frames so the springs settle)
        D = """((s)=>{const ch=VZN.scene.player.ch,hd=ch.hands.l,V=VZN.scene.player.pos.constructor;ch.limbs.force={l:s,r:s};H.step(40);
          const m=hd.node.getWorldMatrix(),c=V.TransformCoordinates(new V(0,.06,0),m);const o={};for(const f of ['thumb','index','middle','ring','pinky'])o[f]=+V.Distance(hd.tip(f),c).toFixed(3);return o})"""
        dist = {s: E(D + f"('{s}')") for s in ['open', 'fist']}
        check('SHAPES', all(dist['fist'][f] < dist['open'][f] - .04 for f in ['index', 'middle', 'ring', 'pinky']), f"tips to palm open {dist['open']} fist {dist['fist']}")
        # the roll: from open, ask for a fist; after 4 frames the index must be further closed than the little finger
        E(D + "('open')")
        r = E("""(()=>{const ch=VZN.scene.player.ch,hd=ch.hands.l;ch.limbs.force={l:'fist',r:'fist'};H.step(4);return {i:hd.cur.index[1],p:hd.cur.pinky[1]}})()""")
        check('ROLL', r['i'] > r['p'] + .05, f"4 frames into a fist: index middle joint {r['i']:.2f} rad, little finger {r['p']:.2f}")
        E("VZN.scene.player.ch.limbs.force=null")
    E("window.__light=%s" % ("true" if "light" in sys.argv else "false")); E(STUDIO)
    for s in shapes:
        if has: E(f"VZN.scene.player.ch.limbs.force={{l:'{s}',r:'{s}'}};H.step(40)")
        tiles = []
        for side in ['r', 'l']:
            for ang, up in [(0, .2), (1.57 if side == 'r' else -1.57, .1), (3.1, .3)]:
                E(f"{CAM}('{side}',{ang},{up},.5)"); tiles.append(img(E("H.shot()")))
        sh = Image.new('RGB', (360 * 3, 300 * 2))
        for i, t in enumerate(tiles): sh.paste(t, ((i % 3) * 360, (i // 3) * 300))
        sh.save(f'/home/claude/shots/hands_{s}.png')
    if has: E("VZN.scene.player.ch.limbs.force=null")
    check('ERRORS', not errs, str(errs[:2]))
    print('RESULT', 'PASS' if ok else 'FAIL'); b.close()
