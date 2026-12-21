from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':640,'height':640})
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=mid&tod=day');pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000);pg.wait_for_timeout(2500)
    pg.add_style_tag(content='#hud,#hud2,#xhud,#help{display:none!important}')
    pg.evaluate("""(()=>{const s=VZN.scene,h=s.hero;s.combat.update=()=>{};s.player.update=()=>{};
      const g=h.shades.node, M=h.shades.parts[0].material.constructor; const B=s.meshes.find(m=>m.name==='bar');
      // markers: rows of small balls on the right side of the head (x=+temple+1cm), y in cm from the lens centre, z back
      const cols=[[1,0,0],[1,.5,0],[1,1,0],[0,1,0],[0,1,1],[0,0,1],[1,0,1],[1,1,1],[0,0,0]];
      for(let i=0;i<9;i++){const y=.03-i*.01;for(let k=0;k<5;k++){const z=-.07-k*.015;const sp=B.clone('mk');sp.parent=g;sp.rotationQuaternion=null;sp.rotation.set(0,0,0);sp.scaling.set(1,.006/1,1);
        sp.scaling.y=.006;sp.position.set(-.09,y,z);const m=new M('mk'+i,s);m.emissiveColor.set(...cols[i]);m.disableLighting=true;sp.material=m;}}
      const head=h.nodes['Head_'+h.tag],c=s.player.cam,V=c.position.constructor;const mm=h.root.getWorldMatrix();
      const F=V.TransformNormal(V.Forward(),mm).normalize(),R=V.TransformNormal(V.Right(),mm).normalize();
      const hp=head.getAbsolutePosition().add(new V(0,.08,0)).add(F.scale(.02));
      c.position.copyFrom(hp.add(R.scale(-.5)));c.setTarget(hp);c.fov=.62;})()""")
    pg.wait_for_timeout(3000);pg.screenshot(path='/home/claude/shots/ear.png');b.close()
