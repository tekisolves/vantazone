from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':780,'height':360});pg.goto('http://localhost:8765/'+sys.argv[1]);pg.wait_for_timeout(2500)
    pg.evaluate("PRO.tut=1;lvl=1;ql=0;applyQ()");pg.click('#deploy');pg.wait_for_timeout(2500)
    print(pg.evaluate("""(()=>{const out=[];for(const[x,y,a]of[[20.5,2.6,1.57],[20.5,33,-1.57],[8.5,13.5,-1.2]]){P.x=x;P.y=y;P.a=a;snap();for(let i=0;i<6;i++)update(1/60);draw(0,1);draw(0,1);draw(0,1);
     const f=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
     const c={world:0,wc:0,shadow:0,sc:0,bots:0,bc:0,other:0,oc:0,names:{}};scene.traverseVisible(m=>{if(!m.isMesh&&!m.isPoints)return;const g=m.geometry;if(!g.boundingSphere)g.computeBoundingSphere();const s=g.boundingSphere.clone().applyMatrix4(m.matrixWorld);
      if(m.frustumCulled&&!f.intersectsSphere(s))return;const t=Math.round((g.index?g.index.count:g.attributes.position.count)/3)*(m.count||1);
      if(m.material===WORLDM){c.world+=t;c.wc++}else if(m.material===SHADOWM){c.shadow+=t;c.sc++}else if(bots.some(b=>{let p=m;while(p){if(p===b.G)return true;p=p.parent}return false})){c.bots+=t;c.bc++}else{c.other+=t;c.oc++;const n=(m.material.type||'')+(m.isPoints?'P':'');c.names[n]=(c.names[n]||0)+1}});
     c.info=[R.info.render.triangles,R.info.render.calls];out.push(c)}return out})()"""))
    b.close()
