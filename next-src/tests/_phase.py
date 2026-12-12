# (dev tool) measures where each gait clip's feet pass each other, to sync walk/jog/sprint phases
from playwright.sync_api import sync_playwright
JS="""() => { const ch=VZN.scene.player.ch, tag=ch.tag; VZN.engine.stopRenderLoop();
 const out={}; const foot=n=>ch.nodes[n+'_'+tag]; const grp=VZN.scene.animationGroups;
 for (const name of ['Walk_Loop','Jog_Fwd_Loop','Sprint_Loop','Crouch_Fwd_Loop']) {
   const g=grp.find(a=>a.name===name+'_L_'+tag); if(!g){out[name]='missing';continue;}
   const N=40, ys=[]; for(let i=0;i<N;i++){ const f=g.from+(g.to-g.from)*i/N;
     for(const ta of g.targetedAnimations){ const v=ta.animation.evaluate(f), t=ta.target, p=ta.animation.targetProperty;
       if(p==='rotationQuaternion') t.rotationQuaternion.copyFrom(v); else if(p==='position') t.position.copyFrom(v); else if(p==='scaling') t.scaling.copyFrom(v); }
     const L=foot('foot_l'),R=foot('foot_r'); for(const n of [L,R]){let x=n,c=[];while(x){c.unshift(x);x=x.parent} for(const y of c) y.computeWorldMatrix(true)}
     const fw=ch.root.forward; const dz=L.absolutePosition.subtract(R.absolutePosition); ys.push(+(dz.x*fw.x+dz.z*fw.z).toFixed(3)); }
   out[name]={dur:(g.to-g.from)/g.targetedAnimations[0].animation.framePerSecond, ys}; }
 return out; }"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':640,'height':360});pg.goto('http://localhost:8765/next/index.html');pg.wait_for_function('window.VZN&&VZN.ready',timeout=120000)
    r=pg.evaluate(JS)
    for k,v in r.items():
        if isinstance(v,str): print(k,v);continue
        print(k,'dur',round(v['dur'],3),'L-R fwd',[round(a,2) for a in v['ys']])
    b.close()
