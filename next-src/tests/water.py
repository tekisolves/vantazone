# 0.120 the water: white where it meets the land, pale over the shallows, deep further out, and it moves.
from playwright.sync_api import sync_playwright
ok = True
def chk(c, m):
    global ok; ok &= bool(c); print('ok  ' if c else 'FAIL', m, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    g = b.new_page(viewport={'width': 300, 'height': 300}); errs = []; g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300])); E = g.evaluate
    g.goto('http://localhost:8765/next/index.html?explore&gun=pistol&tod=day&q=low&phone'); g.wait_for_function('window.VZN&&VZN.ready', timeout=200000)
    # from straight above the south beach: how white and how blue the water is, by its depth
    r = E("""(()=>{VZN.engine.stopRenderLoop();const S=VZN.scene,P=S.player,V=P.pos.constructor;P.pos.set(400,S.worldGround(400,498),498);for(let i=0;i<4;i++)S.render();S.meshes.forEach(m=>{if(m.name!=='water')m.setEnabled(false)});const c=S.activeCamera,w=S.meshes.find(m=>m.name==='water').material;c.position.set(400,30,512);c.setTarget(new V(400,-.54,512.01));S.onBeforeRenderObservable.clear();
      const keep=w._colors3.sunC.clone();w.setColor3('sunC',keep.scale(0));   // (the foam alone first: sun sparks are white too)
      const cv=document.createElement('canvas');cv.width=cv.height=300;const x=cv.getContext('2d',{willReadFrequently:true}),grab=()=>{S.render();x.drawImage(VZN.engine.getRenderingCanvas(),0,0,300,300);return x.getImageData(0,0,300,300).data},f=Math.tan(c.fov/2)*30.5;const sum=()=>{const d=grab(),R={edge:[0,0],shallow:[0,0,0],far:[0,0,0]};for(let j=4;j<296;j+=3)for(let i=4;i<296;i+=3){const X=400+(i/150-1)*f,Z=512-(j/150-1)*f,dep=-.54-S.worldGround(X,Z),o=(j*300+i)*4,white=d[o]>175&&d[o+1]>195;if(dep>.0&&dep<.18){R.edge[0]++;R.edge[1]+=white}else if(dep>.3&&dep<1){R.shallow[0]++;R.shallow[1]+=d[o+1];R.shallow[2]+=white}else if(dep>2){R.far[0]++;R.far[1]+=d[o+1];R.far[2]+=white}}return R};
      const a=sum(),A=grab();w.setFloat('time',7.3);const B=grab();let n=0;for(let i=0;i<A.length;i+=4)if(Math.abs(A[i]-B[i])>12)n++;w.setColor3('sunC',keep);const D=sum();return {a,moved:n/90000,sparks:D.far[2]/D.far[0]}})()""")
    a = r['a']; edge = a['edge'][1] / max(1, a['edge'][0]); far = a['far'][2] / max(1, a['far'][0])
    chk(a['edge'][0] > 20 and edge > .35 and far < .03, f"foam: {edge * 100:.0f}% of the very edge is white, {far * 100:.1f}% of the deep water"); chk(a['shallow'][1] / a['shallow'][0] > a['far'][1] / a['far'][0] + 8, 'the shallows are paler than the deep')
    chk(r['sparks'] < .10, f"sun sparks from straight above at noon: {r['sparks'] * 100:.1f}% of the deep water, a sprinkle")
    chk(r['moved'] > .02, f"it moves ({r['moved'] * 100:.0f}% of the picture changes in a few seconds)"); chk(not errs, f'no errors {errs[:2]}'); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
