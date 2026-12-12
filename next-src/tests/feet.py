# FEET test (0.19): do planted feet stay planted?
# Runs the game frame by frame at a fixed 60 FPS clock (so the slow test machine doesn't matter) with scripted input:
# walk, jog, sprint, start-stop, and turning on the spot. For every foot that is ON THE GROUND it measures how fast it
# moves across the ground (m/s), measured at the toe joint (what's on the ground for most of a step). Real feet: ~0. Each case runs twice: feet system OFF (the old way) and ON.
# Also checks: no NaN bones, legs never longer than the leg, knees never bend backwards.
from playwright.sync_api import sync_playwright
import math,sys,json
port=sys.argv[1] if len(sys.argv)>1 else '8765'
SIM="""([plan,off])=>{const S=VZN.scene,P=S.player,ch=P.ch,E=VZN.engine,n=x=>ch.nodes[x+'_'+ch.tag];E.stopRenderLoop();
 if(ch.feet)ch.feet.off=off; E.getDeltaTime=()=>1000/60; S.useConstantAnimationDeltaTime=true;
 let cmd={x:0,y:0,sprint:false,walk:false,turn:0}; const I=S.input; I.poll=function(){I.move.x=cmd.x;I.move.y=cmd.y;I.sprint=cmd.sprint;I.walk=cmd.walk;I.mag=Math.hypot(cmd.x,cmd.y);I.jump=false;I.roll=false;I.crouchTap=false;I.fire=false;I.pulse=false;I.melee=false;I.reload=false;};
 const rows=[];
 for(const [frames,c] of plan){Object.assign(cmd,c);for(let i=0;i<frames;i++){P.yaw+=cmd.turn/60;S.render();const g=ch.root.position.y,fw={x:Math.sin(P.bodyYaw),z:Math.cos(P.bodyYaw)};const row=[Math.hypot(P.vx,P.vz),ch.feet?ch.feet.s:1];
  for(const s of ['l','r']){const a=n('foot_'+s).getAbsolutePosition(),b=n('ball_'+s).getAbsolutePosition(),h=n('thigh_'+s).getAbsolutePosition(),k=n('calf_'+s).getAbsolutePosition();
   const ah={x:a.x-h.x,y:a.y-h.y,z:a.z-h.z},L=Math.hypot(ah.x,ah.y,ah.z),kh={x:k.x-h.x,y:k.y-h.y,z:k.z-h.z},t=(kh.x*ah.x+kh.y*ah.y+kh.z*ah.z)/(L*L);
   const off={x:kh.x-ah.x*t,z:kh.z-ah.z*t};
   row.push([b.x,b.z,b.y-g+.03-.07,L,   // (0.20: -0.07 = SOLE lift)
   off.x*fw.x+off.z*fw.z,(ch.feet&&ch.feet.modes)?ch.feet.modes[s==='l'?0:1]:'-']);}
  rows.push(row);}}
 return rows;}"""
PLANS={
 'walk':[[60,{}],[240,{'y':1,'walk':True}]],
 'jog':[[60,{}],[240,{'y':1}]],
 'sprint':[[60,{}],[240,{'y':1,'sprint':True}]],
 'stopgo':[[60,{}],[50,{'y':1}],[40,{'y':0}],[50,{'y':1}],[60,{'y':0}]],
 'turn':[[60,{}],[200,{'turn':1.6}],[60,{'turn':0}]],
}
BY={}
def stats(rows):
    out=[];bad=stretch=kb=0;BY.clear()
    for i in range(1,len(rows)):
        for j in (2,3):
            a0,a1=rows[i-1][j],rows[i][j]
            if any(v!=v for v in a1[:5]): bad+=1
            if a1[3]>0.429+0.459+.005: stretch+=1
            if a1[4]<-.03: kb+=1
            if a0[2]<.03 and a1[2]<.03:
                v=math.hypot(a1[0]-a0[0],a1[1]-a0[1])*60; out.append(v)
                if v>.5: BY[a1[5]]=BY.get(a1[5],0)+1
    out.sort(); m=sum(out)/len(out) if out else 0
    return round(m,2),round(out[int(len(out)*.9)] if out else 0,2),len(out),bad,stretch,kb
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    errs=[];ok=True;res={}
    for case,plan in PLANS.items():
        for off in (True,False):
            pg=b.new_page(viewport={'width':160,'height':90});pg.on('pageerror',lambda e:errs.append(str(e)))
            pg.goto(f'http://localhost:{port}/next/index.html?q=low');pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000);pg.wait_for_timeout(500)
            rows=pg.evaluate(SIM,[plan,off]); rows=rows[60:]
            s=stats(rows); spd=sorted(r[0] for r in rows)
            print(f"{case:6} feet {'OFF' if off else 'ON '} speed~{spd[len(spd)//2]:.1f}  planted-foot slide: mean {s[0]} m/s, 90% {s[1]} (n={s[2]})  NaN {s[3]} over-stretched {s[4]} knee-backwards {s[5]}  stride x{rows[-1][1]:.2f}","" if off else BY,flush=True)
            res[(case,off)]=s
            if not off: ok&= s[3]==0 and s[4]==0 and s[5]<=2 and s[0]<.3   # (knee: allow a stray frame or two)
            pg.close()
    print('errors',errs[:3]); print('RESULT','PASS' if ok and not errs else 'FAIL'); b.close()
