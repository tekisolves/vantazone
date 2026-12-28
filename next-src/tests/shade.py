# 0.114 the painted shadows of phones: under every tree the picture is dark on the side away from the sun and clear on the sunny side, it follows
# you, it turns with the sun, and it costs next to nothing. Laptops, which have real shadows, never make one.
from playwright.sync_api import sync_playwright
ok = True
def chk(c, m):
    global ok; ok &= bool(c); print('ok  ' if c else 'FAIL', m, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    g = b.new_page(viewport={'width': 320, 'height': 160}); errs = []; g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300])); E = g.evaluate
    g.goto('http://localhost:8765/next/index.html?explore&gun=pistol&tod=day&q=low&phone'); g.wait_for_function('window.VZN&&VZN.ready', timeout=200000)
    E("""VZN.engine.stopRenderLoop();window.S=VZN.scene;window.P=S.player;window.M=S.textures.find(t=>t.name==='shadeMap');window.sun=S.lights.find(l=>l.name==='sun');
      window.box=()=>S.materials.find(m=>m.name==='land')._newUniformInstances['vec4-shBox'];window.at=(x,z)=>{const B=box(),c=M.getContext(),i=Math.round((x-B.x)*2),j=Math.round((z-B.y)*2);return i<0||j<0||i>255||j>255?-1:c.getImageData(i,j,1,1).data[0]};
      window.go=(x,z)=>{P.pos.set(x,S.worldGround(x,z),z);for(let i=0;i<4;i++)S.render()};0""")
    J = """(()=>{const d=sun.direction,f=Math.hypot(d.x,d.z),k=Math.min(1.9,f/-d.y),T=S.nature.trees.filter(t=>t.k==='leaf'&&!t.gone&&Math.hypot(t.x-P.pos.x,t.z-P.pos.z)<45);let dark=0,clear=0;for(const t of T){const l=13*t.s*.62*k;
      if(at(t.x+d.x/f*l,t.z+d.z/f*l)>90)dark++;if(at(t.x-d.x/f*l*1.6,t.z-d.z/f*l*1.6)<90)clear++}return [T.length,dark,clear]})()"""
    for x, z in ((262, 150), (250, 141.8)):
        E(f"go({x},{z})"); r = E(J); chk(r[0] and r[1] == r[0] and r[2] > r[0] * .5, f'at {x},{z}: {r[1]} of {r[0]} trees have shade behind them, {r[2]} are clear toward the sun')
    a = E("[box().x,box().y]"); E("go(300,150)"); c = E("[box().x,box().y]"); chk(c[0] > a[0] + 20, f'the picture walks with you ({a[0]:.0f} to {c[0]:.0f} m)')
    chk(all(abs(v * 2 - round(v * 2)) < 1e-6 for v in c), 'and stays on its pixel grid (no crawling edges)')
    ms = E("(()=>{const t=performance.now();for(let i=0;i<20;i++)S.shade.paint(P.pos.x+i*.01,P.pos.z);return (performance.now()-t)/20})()"); chk(ms < 6, f'painting one takes {ms:.1f} ms, about once every 9 m walked')
    chk(not errs, f'no errors {errs[:2]}'); g.close()
    g = b.new_page(viewport={'width': 320, 'height': 160}); g.goto('http://localhost:8765/next/index.html?explore&gun=pistol&tod=day&q=mid'); g.wait_for_function('window.VZN&&VZN.ready', timeout=200000)
    chk(not g.evaluate("VZN.scene.textures.some(t=>t.name==='shadeMap')"), 'a laptop makes none: it has real shadows'); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
