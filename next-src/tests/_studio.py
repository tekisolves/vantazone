# THE STUDIO: one fast start for every animation test (0.60). Opens the island, takes the clock over (fixed 60 FPS), adds every button to the
# harness and, unless you want the scenery, hides everything but the hero and the troopers, so a frame costs ~1/6 on a machine with no GPU.
#   from _studio import studio
#   with studio(w, h, world=False) as (E, pg, errs): E("H.inp.y=1;H.step(60)") ...
import re, os, io, base64, contextlib
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
HARNESS = re.search(r'HARNESS = """(.*?)"""', open(os.path.join(HERE, 'aim.py')).read(), re.S).group(1)
BTN = ['jump', 'roll', 'rollHeld', 'pulse', 'pulseHeld', 'melee', 'meleeHeld', 'guardHeld', 'magic', 'magicHeld', 'magicNext', 'crouchHeld']
@contextlib.contextmanager
def studio(w=320, h=320, world=False, q='mid', url=os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?explore&gun=pistol&tod=day' + ('&hero=' + os.environ['VZ_HERO'] if os.environ.get('VZ_HERO') else '')):   # (VZ_HERO=v2, coat or signal: which hero to test, world/heroes.js)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = b.new_page(viewport={'width': w, 'height': h}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300])); E = pg.evaluate
        pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' and not re.search(r'net::|Failed to load', m.text) else None)
        pg.goto(url + '&q=' + q)
        try: pg.wait_for_function('window.VZN&&VZN.ready', timeout=100000)
        except Exception: print('DID NOT START', errs[:6]); raise SystemExit(1)
        pg.wait_for_timeout(400); E(HARNESS)
        E("(()=>{const I=VZN.scene.input,o=I.poll,K=%s,once=['pulse','melee','roll','magic','magicNext'];I.poll=function(dt){o.call(this,dt);const i=H.inp;for(const k of K)I[k]=!!i[k];for(const k of once)if(i[k])i[k]=0;if(i.jump===1)i.jump=0}})()" % BTN)
        # 0.94 DRAW ONLY FOR A PICTURE. With no graphics chip here the drawing is done by one core, frames queue up behind the numbers and a long H.step() looks like a
        # frozen game (it cost an evening). The skeleton doesn't need the picture: draw calls are dropped except inside H.shot(). studio.draw = True puts them back
        if not getattr(studio, 'draw', False):
            E("(()=>{const g=VZN.engine._gl;window.DRAW=false;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']){const o=g[k].bind(g);g[k]=(...a)=>{if(DRAW)o(...a)}}const sh=H.shot;H.shot=()=>{DRAW=true;try{return sh()}finally{DRAW=false}}})()")
        pg.add_style_tag(content='#hud,#hud2,#xhud,#help,#ghud{display:none!important}')
        # flat ground to stand on, troopers parked, brains off
        E("""(()=>{const S=VZN.scene,P=S.player,g=S.worldGround;S.mission.update=()=>{};window.THINK=S.combat.brain.think;S.combat.brain.think=()=>false;
          H.flat=[340,68];H.home=(yaw=-1.2)=>{P.pos.set(H.flat[0],g(H.flat[0],H.flat[1]),H.flat[1]);P.vx=P.vz=P.vy=0;P.yaw=P.bodyYaw=yaw;P.pitch=0;Object.assign(H.inp,{x:0,y:0,sprint:false,fire:false,aim:false});for(const k of %s)H.inp[k]=0};H.home();
          const C=S.combat;H.place=spots=>C.foes.forEach((f,i)=>{const s=spots[i];if(!s){f.parked=true;f.root.setEnabled(false);f.lane={x:0,z:0};f.root.position.set(0,0,0);return}
            const a=P.bodyYaw+s[1];f.parked=false;f.root.setEnabled(true);f.lane={x:P.pos.x+Math.sin(a)*s[0],z:P.pos.z+Math.cos(a)*s[0]};f.spawn(f.world,f.lane,0);f.pause=60;f.hp=s[2]||900;f.dead=0;f.punchCd=99;f.readCombo=false;f.yaw=Math.atan2(P.pos.x-f.lane.x,P.pos.z-f.lane.z)});H.place([]);
          P.ch.holster?.snap(true);if(P.ch.holster)P.ch.holster.auto=false;
          H.tap=k=>{H.inp[k]=1;H.inp[k+'Held']=1;H.step(2);H.inp[k+'Held']=0}})()""" % BTN)
        if not world:
            E("""(()=>{const keep=new Set([VZN.scene.player.ch.root,...VZN.scene.combat.foes.map(f=>f.root)]);for(const m of VZN.scene.meshes){let x=m,ok=/^cape|fx|flow|bolt|push|zap|glyph|sig|boom|rush|spell|ember|thread|still|vanta/i.test(m.name);while(x&&!ok){if(keep.has(x)||x.name==='shades')ok=true;x=x.parent}if(!ok&&!/^land_/.test(m.name))m.layerMask=0}})()""")
        yield E, pg, errs
        b.close()
def shot(E):
    from PIL import Image
    return Image.open(io.BytesIO(base64.b64decode(E("H.shot()").split(',')[1])))
def strip(tiles, path, cols=8, labels=None):
    from PIL import Image, ImageDraw
    w, h = tiles[0].size; sh = Image.new('RGB', (w * cols, h * ((len(tiles) + cols - 1) // cols)))
    for i, t in enumerate(tiles):
        if labels: ImageDraw.Draw(t).text((4, 4), labels[i], fill=(255, 0, 0))
        sh.paste(t, ((i % cols) * w, (i // cols) * h))
    sh.save(path, quality=88)
