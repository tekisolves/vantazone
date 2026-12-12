# (dev tool, 0.19) measures each gait clip's FEET: per foot, its forward offset and height (relative to the character's
# root, in character space) over one cycle. Used to bake contact windows and stride lengths into world/feet.js.
from playwright.sync_api import sync_playwright
import json
JS="""() => { const ch=VZN.scene.player.ch, tag=ch.tag; VZN.engine.stopRenderLoop();
 const out={}; const nd=n=>ch.nodes[n+'_'+tag]; const grp=VZN.scene.animationGroups;
 const chain=n=>{let x=n,c=[];while(x){c.unshift(x);x=x.parent} for(const y of c) y.computeWorldMatrix(true)};
 ch.root.position.set(0,0,0); ch.root.rotation.set(0,0,0); ch.root.computeWorldMatrix(true);
 const fw=ch.root.forward.clone(); fw.y=0; fw.normalize();
 out.fw=[fw.x,fw.z];
 for (const name of ['Idle_Loop','Walk_Loop','Jog_Fwd_Loop','Sprint_Loop','Crouch_Fwd_Loop','Crouch_Idle_Loop']) {
   const g=grp.find(a=>a.name===name+'_L_'+tag); if(!g){out[name]='missing';continue;}
   const N=60, S={foot_l:[],foot_r:[],ball_l:[],ball_r:[],pelvis:[],thigh_l:[]}; for(let i=0;i<N;i++){ const f=g.from+(g.to-g.from)*i/N;
     for(const ta of g.targetedAnimations){ const v=ta.animation.evaluate(f), t=ta.target, p=ta.animation.targetProperty;
       if(p==='rotationQuaternion') t.rotationQuaternion.copyFrom(v); else if(p==='position') t.position.copyFrom(v); else if(p==='scaling') t.scaling.copyFrom(v); }
     for(const k in S){ const n=nd(k); chain(n); const a=n.absolutePosition; S[k].push([+(a.x*fw.x+a.z*fw.z).toFixed(4), +a.y.toFixed(4)]); } }
   const lens=['thigh_l','calf_l','foot_l'].map(nd); for (const n of lens) chain(n);
   out[name]={dur:(g.to-g.from)/g.targetedAnimations[0].animation.framePerSecond, S,
     thigh:lens[0].absolutePosition.subtract(lens[1].absolutePosition).length(), calf:lens[1].absolutePosition.subtract(lens[2].absolutePosition).length()}; }
 return out; }"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':640,'height':360});pg.goto('http://localhost:8765/next/index.html');pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000)
    r=pg.evaluate(JS); json.dump(r,open('/home/claude/feet.json','w'))
    for k,v in r.items():
        if not isinstance(v,dict): print(k,v);continue
        fl=v['S']['foot_l']; bl=v['S']['ball_l']
        print(k,'dur',round(v['dur'],3),'thigh',round(v['thigh'],3),'calf',round(v['calf'],3))
        print('  footL fwd',[a[0] for a in fl][::4]); print('  footL y  ',[a[1] for a in fl][::4]); print('  ballL y  ',[a[1] for a in bl][::4])
    b.close()
