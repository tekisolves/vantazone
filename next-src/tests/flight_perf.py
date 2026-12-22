# 0.85 what flying costs, on the phone profile and the laptop one: draw calls, triangles, script time, against standing on the same spot
from playwright.sync_api import sync_playwright
ok = True
JS = """(async(mode)=>{const S=VZN.scene,E=VZN.engine,P=S.player,g=S.worldGround,I=S.input;const c0=I.poll;
 let n0=0,tri=0,dm=0,tm=0,sc=[];const x=60,z=160;P.flight.leave();P.pos.set(x,g(x,z)+(mode==='ground'?0:mode==='low'?4:45),z);P.yaw=Math.PI/2;P.pitch=mode==='ground'||mode==='low'?.05:.12;P.vx=P.vy=P.vz=0;
 if(mode!=='ground'){P.ground=false;P.air=1;if(mode==='glide'){P.mode='walk';}else P.flight.start()}
 let f=0;I.poll=function(dt){c0.call(this,dt);I.move.x=0;I.move.y=mode==='ground'?0:1;I.rollHeld=mode==='boost'||mode==='low';I.roll=I.rollHeld&&f===1;I.jump=mode==='glide'&&f===1;I.crouchHeld=false};
 const gl=E._gl,D=['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'],old={};let dr=0,tr=0;for(const k of D){old[k]=gl[k].bind(gl);gl[k]=(...a)=>{dr++;const cnt=k.startsWith('drawE')?a[1]:a[2],inst=k.endsWith('Instanced')?a[a.length-1]:1;if(a[0]===4)tr+=cnt/3*inst;return old[k](...a)}}
 E.stopRenderLoop();E.getDeltaTime=()=>33;for(f=0;f<44;f++){dr=tr=0;const t=performance.now();S.render();const ms=performance.now()-t;if(f>8){dm=Math.max(dm,dr);tm=Math.max(tm,tr);sc.push(ms)}if(f%8===0)await new Promise(r=>setTimeout(r,0))}
 for(const k of D)delete gl[k];I.poll=c0;sc.sort((a,b)=>a-b);return {mode:P.mode,v:P.flight.v|0,alt:P.pos.y-g(P.pos.x,P.pos.z)|0,draws:dm,tris:Math.round(tm/1000),ms:+sc[sc.length>>1].toFixed(1),ink:P.flightFx.mesh.isEnabled(),pts:P.flightFx.mesh.getTotalVertices()}})"""
FX = """(()=>{const P=VZN.scene.player,o=P.flightFx.update,N=200;const F=Object.assign(Object.create(P.flight),{on:true});const t=performance.now();for(let i=0;i<N;i++)P.flightFx.update(1/30,F,P);return +((performance.now()-t)/N).toFixed(3)})()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for name, q, vp, touch in [('PHONE', 'low&phone', (800, 360), True), ('LAPTOP', 'mid', (960, 540), False)]:
        c = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.goto('http://localhost:8765/next/index.html?explore&tod=day&q=' + q); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(2500); base = None
        for m in ('ground', 'glide', 'boost', 'low'):
            r = pg.evaluate(JS + f"('{m}')"); base = base or r; print(name, m, r)
            if touch: ok &= r['tris'] < 360 and r['draws'] < 260
        print(name, 'ink, script per frame:', pg.evaluate(FX), 'ms', errs[:2]); ok &= not errs; c.close()
    b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
