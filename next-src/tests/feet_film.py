# FEET filmstrip (0.19): side view of the hero's legs while jogging and sprinting, feet system OFF vs ON.
# Writes /home/claude/shots/feet_<case>.png: top row OFF, bottom row ON, 8 frames each, ~1/30 s apart.
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
import base64,io,sys
port=sys.argv[1] if len(sys.argv)>1 else '8765'
SIM="""async ([off,sprint])=>{const S=VZN.scene,P=S.player,ch=P.ch,E=VZN.engine;E.stopRenderLoop();
 if(ch.feet)ch.feet.off=off; E.getDeltaTime=()=>1000/60; S.useConstantAnimationDeltaTime=true;
 const I=S.input;let y=0;I.poll=function(){I.move.x=0;I.move.y=y;I.sprint=sprint;I.walk=false;I.mag=y;I.jump=false;I.roll=false;I.crouchTap=false;I.fire=false;};
 const cam=S.activeCamera; S.onBeforeRenderObservable.add(()=>{const r=ch.root.position,yw=P.bodyYaw;const rx=Math.cos(yw),rz=-Math.sin(yw);
   cam.position.set(r.x+rx*3.2,r.y+.7,r.z+rz*3.2); cam.setTarget(new BABYLON_V(r.x,r.y+.55,r.z));cam.computeWorldMatrix(true);});
 P.pos.set(250,S.worldGround(250,141.8),141.8);P.yaw=-1.2;P.bodyYaw=-1.2;const shots=[];for(let i=0;i<200;i++){y=i>20?1:0;S.render();if(i>=170&&i%4==2)shots.push(E.getRenderingCanvas().toDataURL('image/jpeg',.85));}return shots;}"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for case,sprint in (('jog',False),('sprint',True)):
        rows=[]
        for off in (True,False):
            pg=b.new_page(viewport={'width':240,'height':300});pg.goto(f'http://localhost:{port}/next/index.html?explore&gun=pistol&q=low&tod=day');pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000)
            pg.evaluate("()=>{window.BABYLON_V=VZN.scene.player.pos.constructor; VZN.scene.getEngine().getRenderingCanvas().getContext && 0}")
            sh=pg.evaluate(SIM.replace('BABYLON_V','window.BABYLON_V'),[off,sprint]); rows.append([Image.open(io.BytesIO(base64.b64decode(s.split(',')[1]))) for s in sh]); pg.close()
        w,h=rows[0][0].size; out=Image.new('RGB',(w*len(rows[0]),h*2))
        for r,imgs in enumerate(rows):
            for i,im in enumerate(imgs): out.paste(im,(i*w,r*h))
        d=ImageDraw.Draw(out); d.text((4,4),case+' OFF (old)',fill=(255,255,0)); d.text((4,h+4),case+' ON (feet.js)',fill=(255,255,0))
        out.save(f'/home/claude/shots/feet_{case}.png'); print('saved',case)
    b.close()
