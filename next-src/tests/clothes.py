# CLOTHES test (0.42): the outfits are real, layered, swappable, and cheap enough.
#   TYPES:   Hero and Enemy are both Characters, each its own type, and they don't share one piece of look
#   PAINT:   the painted folds reach the screen (they were once silently switched off in the shader)
#   LAYERS:  standing, aiming, walking, jogging, sprinting: next to no cloth from a lower layer comes out through a higher one
#   SWAP:    a piece comes off (the gloves: 0.51 the coat is off by default), another goes on, colours change, and back again, nothing left behind
#   BUDGET:  one draw call per outfit; triangles under the limit (0.53: trooper 20k -> 21k for the cloth edge lips; far troopers use the light version, which has none)
import re, io, base64
import numpy as np, cv2
from PIL import Image
from playwright.sync_api import sync_playwright
HARNESS = re.search(r'HARNESS = """(.*?)"""', open(__file__.replace('clothes.py', 'aim.py')).read(), re.S).group(1)
ok = True
def check(name, good, text):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + name.ljust(7), text)
# LAYERS, on screen: every layer gets one flat colour; a speck of shirt (or trousers) with the layer above it on all sides is a poke-through
FLAT = """(()=>{const S=VZN.scene,c=S.player.ch,o=c.outfit,B=o.built,n=B.layer.length,C=new Float32Array(n*4),U=new Set(B.under);for(let v=0;v<n;v++){const L=B.layer[v];C.set(L===5?[0,0,1,1]:L===4?[0,0,1,1]:U.has(v)?[0,1,0,1]:[1,1,1,1],v*4)}
 const M=c.heroMat.clone?null:null,St=S.materials.find(m=>m.getClassName()==='StandardMaterial').constructor,m=new St('flat',S);m.disableLighting=true;m.emissiveColor.set(1,1,1);m.transparencyMode=0;window._old=[o.material,o.getVerticesData('color')];o.setVerticesData('color',C,false,4);o.material=m;window._vis=S.meshes.filter(x=>x!==o&&x.visibility);_vis.forEach(x=>x.visibility=0);S.postProcessesEnabled=false;S.fogEnabled=false;S.clearColor.set(1,1,1,1)})()"""
UNFLAT = "(()=>{const o=VZN.scene.player.ch.outfit;o.material.dispose();o.material=_old[0];o.setVerticesData('color',_old[1],false,4);_vis.forEach(x=>x.visibility=1);VZN.scene.postProcessesEnabled=true;VZN.scene.fogEnabled=true})()"
def pokes():
    E(FLAT); worst = 0
    for a in (0, .8, 1.57, 2.4, 3.14, -.8, -1.57, -2.4):
        im = E(f"(()=>{{Object.assign(H.view,{{a:{a},d:2.2,h:1.15,th:1.5}});H.view.off=false;H.look&&H.look();VZN.scene.render();return VZN.engine.getRenderingCanvas().toDataURL('image/png')}})()")
        x = np.asarray(Image.open(io.BytesIO(base64.b64decode(im.split(',')[1]))).convert('RGB')).astype(int); blue = ((x[..., 2] > 150) & (x[..., 0] < 90) & (x[..., 1] < 90)).astype(np.uint8); low = (x[..., 1] > 150) & (x[..., 0] < 90) & (x[..., 2] < 90)
        n, lab, st, _ = cv2.connectedComponentsWithStats(low.astype(np.uint8)); bad = 0
        for k in range(1, n):
            m = (lab == k).astype(np.uint8); ring = cv2.dilate(m, np.ones((5, 5))) - m; bad += st[k, 4] if (blue[ring > 0] > 0).mean() > .8 else 0
        worst = max(worst, bad / max(blue.sum(), 1)); last = x
    Image.fromarray(last.astype(np.uint8)).save('/home/claude/shots/flat.png'); E(UNFLAT); return worst
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); errs = []
    pg = b.new_page(viewport={'width': 480, 'height': 480}); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text[:300]) if 'rror compiling' in m.text else None); E = pg.evaluate
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=mid&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(1000); E(HARNESS); E("H.home();H.step(60)")
    t = E("""(()=>{const S=VZN.scene,h=S.player.ch,f=S.combat.foes[0],up=o=>{const r=[];for(let c=o.constructor;c&&c.name;c=Object.getPrototypeOf(c))r.push(Object.getOwnPropertyNames(c.prototype).length);return r};const C=Object.getPrototypeOf(h.constructor);
      const a=Object.values(h.look.wears).map(w=>w.item+w.base),b=Object.values(f.look.wears).map(w=>w.item+w.base);return [h instanceof C&&f instanceof C&&!(f instanceof h.constructor)&&!(h instanceof f.constructor),a.filter(x=>b.includes(x)).length]})()""")
    check('TYPES', t[0] and t[1] == 0, f'both extend Character, different types; {t[1]} pieces look the same on both')
    s = E("(()=>{const e=VZN.scene.player.ch.outfit.subMeshes[0].effect,c=e.fragmentSourceCode;return ['vClothT.xyz','pt.a','clothG'].map(x=>c.includes(x)&&c.split(x).length>(x==='clothG'?2:1))})()"); check('PAINT', all(s), 'folds, trim and pattern are in the shader that runs')
    worst = {}
    for name, js in (('stand', ''), ('aim', 'H.inp.aim=true;H.step(80)'), ('walk', 'H.inp.aim=false;H.inp.y=.4;H.step(40)'), ('jog', 'H.inp.y=1;H.step(40)'), ('sprint', 'H.inp.sprint=true;H.step(50)')):
        if js: E(js)
        w = 0
        for _ in range(1 if name in ('stand', 'aim') else 3): w = max(w, pokes()); E("H.step(6)")
        worst[name] = w
    check('LAYERS', max(worst.values()) < .02, 'specks of a lower layer showing through, share of the layer above: ' + ', '.join(f'{k} {v * 100:.1f}%' for k, v in worst.items()))
    r = E("""(()=>{const c=VZN.scene.player.ch,n=()=>[c.outfit.getTotalIndices()/3,c.meshes.length,VZN.scene.meshes.length],a=n(),old=JSON.parse(JSON.stringify(c.look.wears));c.wear({hands:null});const b=n();c.wear({outer:{item:'cuirass',base:'#223344'},top:{base:'#e8dfc8'}});const d=n();
      for(const k of Object.keys(c.look.wears))if(!old[k])delete c.look.wears[k];Object.assign(c.look.wears,old);c.dress();H.step(2);return [a,b,d,n()]})()"""); check('SWAP', r[0] == r[3] and r[1][0] < r[0][0] and r[2][0] != r[1][0], f'triangles {r[0][0]:.0f} -> {r[1][0]:.0f} -> {r[2][0]:.0f} -> {r[3][0]:.0f}, nothing left behind')
    n = E("[VZN.scene.player.ch,VZN.scene.combat.foes[0]].map(c=>[c.outfit.getTotalIndices()/3,c.outfit.subMeshes.length])"); check('BUDGET', n[0][0] < 30000 and n[1][0] < 21000 and n[0][1] == n[1][1] == 1, f'hero {n[0][0]:.0f} triangles, trooper {n[1][0]:.0f}, one draw each')
    check('ERRORS', not errs, str(errs[:2])); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
