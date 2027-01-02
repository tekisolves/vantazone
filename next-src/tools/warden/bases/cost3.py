import re
from playwright.sync_api import sync_playwright
H=re.search(r'HARNESS = """(.*?)"""',open('/tmp/main/next-src/tests/aim.py').read(),re.S).group(1)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':800,'height':360},has_touch=True,is_mobile=True,user_agent='Mozilla/5.0 (Linux; Android 13; moto g) Mobile');g=c.new_page();E=g.evaluate
    g.goto('http://localhost:8765/next/index.html?explore&gun=pistol&tod=day');g.wait_for_function('window.VZN&&VZN.ready',timeout=200000);g.wait_for_timeout(2500)
    print(E("Object.keys(VZN.scene||{}).concat(Object.keys(VZN)).join()")[:900])
    print(E("""(()=>{const s=VZN.scene.scene||VZN.scene;const f=(VZN.scene.combat||VZN.combat).foes;const tri=r=>r.getChildMeshes(false).filter(m=>m.isEnabled(false)).reduce((a,m)=>a+m.getTotalIndices()/3,0);return JSON.stringify(f.map(q=>[q.role,q.clan,q.boss?'boss':'',q.parked?'parked':'out',Math.round(tri(q.ch.root)),q.ch.root.getChildMeshes().length]))})()"""))
    E(H);E("VZN.engine.stopRenderLoop();(()=>{const gl=VZN.engine._gl;window.C=0;window.TR=0;for(const k of ['drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced']){const o0=gl[k].bind(gl);gl[k]=(m,n,t,o,i)=>{C++;TR+=(k.startsWith('drawArrays')?t:n)/3*(k=='drawElementsInstanced'?i:k=='drawArraysInstanced'?o:1);return o0(m,n,t,o,i)}}})()")
    print(E("(()=>{const f=VZN.scene.combat?.foes||VZN.combat.foes;return JSON.stringify(f[0].ch.root.getChildMeshes(false).map(m=>[m.name.slice(0,26),m.isEnabled(false),m.isVisible,Math.round(m.getTotalIndices()/3)]))})()"))
    R="(()=>{for(let i=0;i<20;i++)VZN.scene.render();C=TR=0;for(let i=0;i<20;i++)VZN.scene.render();return [C/20,Math.round(TR/20)]})()"
    E("VZN.scene.player.yaw=-1.57");print('none',E(R))
    print(E("Object.keys(VZN.scene.mission||VZN.mission||{}).join()"))
    for d in(5,10,15,25,40,60):
        print(d,E('''(d)=>{const S=VZN.scene,q=(S.combat||VZN.combat).foes[0],P=S.player.pos;q.parked=false;q.off=false;q.root.setEnabled(true);q.sleep?.(false);
          for(let i=0;i<12;i++)S.render();const c=S.activeCamera,f=c.getForwardRay().direction;let r;
          for(let i=0;i<6;i++){const p=c.globalPosition.add(f.scale(d));q.root.setAbsolutePosition?.(p);q.ch.root.setAbsolutePosition(p);q.ch.root.computeWorldMatrix(true);S.render();}
          const am=S.getActiveMeshes(),L=[];for(let i=0;i<am.length;i++){const m=am.data[i];if(m.isDescendantOf(q.ch.root))L.push([m.name,m.getTotalIndices()/3|0])}
          return [Math.round(q.ch.root.getAbsolutePosition().subtract(c.globalPosition).length()),L.length,L.reduce((a,b)=>a+b[1],0),L.map(l=>l.join(':')).join(' ')]}''',d))
