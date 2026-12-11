# 2.8 support hand: measure where the left hand ACTUALLY ends up, in the gun's own frame (cm / degrees)
from playwright.sync_api import sync_playwright
M="""(c)=>{const B=CH.body[c.bi],fem=c.bi%2==1,G=GRIPS[fem?1:0],L=gunFrame(fem).L,sk=c.sm.skeleton,bs=sk.bones,ir=B.bi.hand_r,il=B.bi.hand_l;c.G.updateMatrixWorld(true);
 const SR=new THREE.Matrix4().multiplyMatrices(bs[ir].matrixWorld,sk.boneInverses[ir]),SL=new THREE.Matrix4().multiplyMatrices(bs[il].matrixWorld,sk.boneInverses[il]);
 const P=(a,M)=>new THREE.Vector3(...a).applyMatrix4(M),O=P(L(0,0,0),SR),F=P(L(1,0,0),SR).sub(O),U=P(L(0,1,0),SR).sub(O),s=F.length();F.normalize();U.normalize();const R=new THREE.Vector3().crossVectors(F,U);
 const t=Math.tan(18*Math.PI/180),n=Math.hypot(1,t),Pc=P([-(G.xc+.014),G.yc-.014,G.z0],SL).sub(O);
 const d=v=>new THREE.Vector3(...v).transformDirection(SL),ang=(a,b)=>+(Math.acos(Math.max(-1,Math.min(1,a.dot(b))))*180/Math.PI).toFixed(2);
 const f=Pc.dot(F)/s,u=Pc.dot(U)/s,r=Pc.dot(R)/s,h=HG[c.w|0];
 return {w:c.w,reach:c.sup,hand_f_cm:+((c.hf||0)*100).toFixed(0),lw:+(c.lw||0).toFixed(2),f_cm:+(f*100).toFixed(2),palm_minus_underside_cm:+((u-.030-h[2])*100).toFixed(3),wrap_minus_rightface_cm:+((r+.038-h[3])*100).toFixed(3),
  axis_vs_bore_deg:ang(d([t/n,0,1/n]),F),palm_vs_up_deg:ang(d([0,-1,0]),U),fingers_vs_right_deg:ang(d([1/n,0,-t/n]),R)}}"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1280,'height':720});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_function('CH.ok&&!!PLY',timeout=30000);pg.wait_for_timeout(800)
    pg.keyboard.press('KeyL');pg.wait_for_timeout(600)
    for bodyi in [0,1]:
        pg.evaluate("loCat(0,1)");pg.evaluate(f"(()=>{{const i=LO.items.findIndex(t=>t.k=='body'&&t.v=={bodyi});LO.foc=i;loEquip()}})()");pg.wait_for_timeout(900)
        for w in [0,1,2]:
            pg.evaluate("loCat(1,1)");pg.evaluate(f"(()=>{{const i=LO.items.findIndex(t=>t.k=='gun'&&t.v=={w});LO.foc=i;loEquip()}})()");pg.wait_for_timeout(2600)
            print('stage',['male','female'][bodyi],pg.evaluate("("+M+")(PLY)"))
    pg.keyboard.press('Escape');pg.wait_for_timeout(400)
    pg.evaluate("PRO.tut=1;lvl=1;start()");pg.wait_for_timeout(4000);pg.evaluate("paused=0")
    pg.wait_for_timeout(2500)
    for k in range(3):
        r=pg.evaluate("(()=>{const o=[];for(const b of bots)if(b.ch&&b.ch.lw>.9&&o.length<3)o.push(b.ch);return o.length})()")
    print('bots (first 3 with the hand on):',pg.evaluate("(()=>bots.filter(b=>b.ch&&b.ch.lw>.9).slice(0,3).map(b=>("+M+")(b.ch)))()"))
    if pg.evaluate("!!FPV"):print('first person',pg.evaluate("("+M+")(FPV)"))
    print('errs',errs)
