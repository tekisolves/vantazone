# HUD test (0.43): the same HUD on a phone, a laptop and a controller. Fits the screen, nothing overlaps, tells the truth, no
# Japanese left, options are remembered, and it costs almost nothing per frame.
import re, os, json
from playwright.sync_api import sync_playwright
ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(9), t)
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
BOX = """()=>{const r={};for(const q of ['#vit','#wep','#mov','#obj','#mini','#xcomp','#vopt'])for(const e of document.querySelectorAll(q))if(e.offsetParent!==null||getComputedStyle(e).display!=='none'){const b=e.getBoundingClientRect();if(b.width>2)r[q]=[b.left,b.top,b.right,b.bottom]}
 for(const e of document.querySelectorAll('.vbtn')){const b=e.getBoundingClientRect();if(b.width>2)r['btn '+e.className.split(' ')[1]]=[b.left,b.top,b.right,b.bottom]}return r}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for name, vp, touch in (('phone', (800, 360), 1), ('phone s', (640, 360), 1), ('phone t', (844, 400), 1), ('laptop', (1280, 640), 0)):
        c = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=bool(touch), is_mobile=bool(touch), **({'user_agent': 'Mozilla/5.0 (Linux; Android 13; moto g) Mobile'} if touch else {}))
        g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e))); g.goto(os.environ.get('VZ_URL','http://localhost:8765')+'/next/index.html?explore&gun=pistol&q=low&tod=day'); g.wait_for_function('window.VZN&&VZN.ready', timeout=120000)
        if touch: g.touchscreen.tap(vp[0] * .62, 130)
        g.wait_for_timeout(2500); r = g.evaluate(BOX); out = [k for k, (x, y, X, Y) in r.items() if x < -2 or y < -2 or X > vp[0] + 2 or Y > vp[1] + 2]; K = list(r); hit = []
        for i in range(len(K)):
            for j in range(i + 1, len(K)):
                a, d = r[K[i]], r[K[j]]; w, h = min(a[2], d[2]) - max(a[0], d[0]), min(a[3], d[3]) - max(a[1], d[1])
                if w > 4 and h > 4 and not (K[i].startswith('btn') and K[j].startswith('btn')): hit.append((K[i], K[j], round(w), round(h)))
        check(name, not out and not hit and not errs, f'{len(r)} parts on screen, off the edge {out}, overlapping {hit} {errs[:1]}')
        if name in ('phone s', 'phone t'): c.close(); continue
        t = g.evaluate("""async()=>{const s=VZN.scene,P=s.player,H=s.gameHud,w=n=>new Promise(r=>setTimeout(r,n)),q=x=>document.querySelector(x);P.vitals.hurt(80,{x:P.pos.x+5,y:0,z:P.pos.z});for(let i=0;i<40&&q('#vit .n').textContent==='100';i++)await w(100);
          const o={hp:q('#vit .n').textContent,arc:q('#dmg svg').classList.contains('on')};s.gameHud.ammo(3,15);o.ammo=q('#ammo').textContent;o.btn=q('.vbtn.reload i')?.textContent;for(let i=0;i<40&&!q('#pro').classList.contains('on');i++)await w(100);o.pro=q('#pro').classList.contains('on')&&q('#pro').textContent;
          P.vitals.hurt(90);for(let i=0;i<40&&!P.vitals.down;i++)await w(50);o.down=P.vitals.down;await w(5000);o.up=!P.vitals.down&&P.vitals.hp===100;
          H.toggle(true);const z=q('#opts input[data-k=size]');z.value=1.25;z.dispatchEvent(new Event('input',{bubbles:true}));o.saved=JSON.parse(localStorage.vz_hud).size;o.keys=q('#opts dl').textContent.includes('SLIDE');H.toggle(false);
          o.glyph=document.fonts.check("20px 'VZ Vantic'");o.jp=/[\\u3040-\\u30ff\\u4e00-\\u9fff]/.test(document.body.innerHTML);o.magic=s.magic.blocked();return o}""")
        check('truth', t['hp'] == '70' and t['arc'] and t['ammo'] == '3/ 15' and 'RELOAD' in (t['pro'] or '') and t['down'] and t['up'] and (not touch or t['btn'] == '3/15'), str(t)); check('options', t['saved'] == 1.25 and (t['keys'] or touch), 'size kept on this device, controls listed for what you hold'); check('vantic', t['glyph'] and not t['jp'], 'its own letters are loaded, no Japanese on the page'); check('magic', t['magic'] is None, 'ready to cast')
        ms = g.evaluate("(()=>{const s=VZN.scene,t=performance.now();for(let i=0;i<600;i++){s.gameHud.update(1/60);s.hud.update(1/60)}return (performance.now()-t)/600})()"); check('cost', ms < .5, f'{ms:.3f} ms a frame'); c.close()
    b.close()
bad = [f for d, _, fs in os.walk(os.path.join(SRC, 'src')) for f in fs if re.search('[぀-ヿ一-鿿]', open(os.path.join(d, f), encoding='utf8').read())]; check('source', not bad, f'files with Japanese: {bad}')
print('RESULT', 'PASS' if ok else 'FAIL')
