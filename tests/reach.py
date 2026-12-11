from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':800,'height':500})
    pg.goto('http://localhost:8765/index.html');pg.wait_for_function('CH.ok&&!!PLY',timeout=30000);pg.wait_for_timeout(1500)
    for clip in ['Pistol_Idle_Loop','Pistol_Aim_Neutral']:
        print(clip,pg.evaluate("""(clip)=>{const c=PLY;pose(c,clip,'Idle_Loop',0);c.lw=0;modRestore(c);c.mixer.update(.5);c.G.updateMatrixWorld(true);
         const B=CH.body[c.bi],sk=c.sm.skeleton,bs=sk.bones,ir=B.bi.hand_r,L=gunFrame(false).L,SR=new THREE.Matrix4().multiplyMatrices(bs[ir].matrixWorld,sk.boneInverses[ir]);
         const w=n=>c.bones[n].getWorldPosition(new THREE.Vector3()),sh=w('upperarm_l'),el=w('lowerarm_l'),wr=w('hand_l'),shr=w('upperarm_r'),s=CSCALE;
         const g=f=>new THREE.Vector3(...L(f,.006,0)).applyMatrix4(SR);
         return {arm_len_m:+((sh.distanceTo(el)+el.distanceTo(wr))/s).toFixed(3),Lsh_to_grip_m:+(sh.distanceTo(g(0))/s).toFixed(3),Lsh_to_hg_back:+(sh.distanceTo(g(.25))/s).toFixed(3),Lsh_to_hg_front:+(sh.distanceTo(g(.37))/s).toFixed(3),
           Rsh_to_grip:+(shr.distanceTo(g(0))/s).toFixed(3),Rarm:+((shr.distanceTo(w('lowerarm_r'))+w('lowerarm_r').distanceTo(w('hand_r')))/s).toFixed(3),
           grip_local:g(0).sub(c.G.position).divideScalar(s).toArray().map(x=>+x.toFixed(3)),Lsh:sh.clone().sub(c.G.position).divideScalar(s).toArray().map(x=>+x.toFixed(3)),
           Rsh:shr.sub(c.G.position).divideScalar(s).toArray().map(x=>+x.toFixed(3)),bore:g(1).sub(g(0)).normalize().toArray().map(x=>+x.toFixed(2))}}""",clip))
