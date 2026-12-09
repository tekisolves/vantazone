from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':780,'height':360});pg.goto('http://localhost:8765/v15.html');pg.wait_for_timeout(2500)
    pg.evaluate("PRO.tut=1;lvl=1");pg.click('#deploy');pg.wait_for_timeout(2500)
    print(pg.evaluate("""(()=>{const out=[];for(const[x,y,a]of[[P.x,P.y,P.a],[8.5,13.5,-1.2],[20.5,33,-1.57]]){P.x=x;P.y=y;P.a=a;snap();draw(0,1);
     const f=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
     let w=0,wc=0,sh=0,bt=0,bc=0,o=0;scene.traverseVisible(m=>{if(!m.isMesh)return;const g=m.geometry;if(!g.boundingSphere)g.computeBoundingSphere();const s=g.boundingSphere.clone().applyMatrix4(m.matrixWorld);
      if(m.frustumCulled&&!f.intersectsSphere(s))return;const t=(g.index?g.index.count:g.attributes.position.count)/3;
      if(m.material===WORLDM){w+=t;wc++}else if(m.material===SHADOWM)sh+=t;else if(bots.some(b=>{let p=m;while(p){if(p===b.G)return true;p=p.parent}return false})){bt+=t;bc++}else o+=t});
     out.push({world:Math.round(w),wc,shadow:Math.round(sh),bots:Math.round(bt),botMeshes:bc,other:Math.round(o),info:R.info.render.triangles})}return out})()"""))
    b.close()
