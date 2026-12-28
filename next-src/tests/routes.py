# ROUTES (next/?street): every rope, beam, line, plank, wall and ledge can really be reached. He is played in fast simulation (no drawing), by the same controls a player has.
#   1 the demo run (streetShow.js LEGS), start to end      2 every other way through, both directions
from playwright.sync_api import sync_playwright
RUN = r"""(()=>{VZN.engine.stopRenderLoop();const S=VZN.scene.street,P=S.P,t=S.town,out=[],o=()=>[P.pos.x-t.CX,P.pos.y-t.H,P.pos.z-t.CZ].map(v=>+v.toFixed(1)).join(',');S.run(true);let last=-1,tl=0;
for(let i=0;i<60*70;i++){try{P.update(1/60)}catch(e){out.push('ERR '+e.message+e.stack.slice(0,300));break}const r=S.S.run;if(!r)break;if(r.k!==last){out.push('LEG '+r.k+' '+S.LEGS[r.k].say+' t='+(i/60).toFixed(1)+' '+o());last=r.k;tl=i}if((i-tl)%30==0&&i-tl<60*9)out.push('   '+P.mode+(P.ground?' g ':' a ')+o()+(P.mode=='swing'?' th'+P.swing.th.toFixed(2)+' w'+P.swing.w.toFixed(1):''));if(i-tl>60*12){out.push('STUCK');break}}
out.push('ran '+JSON.stringify(S.S.ran));return out.join('\n')})()"""
WAYS = r"""(()=>{VZN.engine.stopRenderLoop();const S=VZN.scene.street,P=S.P,t=S.town,out=[],A=()=>[P.pos.x-t.CX,P.pos.y-t.H,P.pos.z-t.CZ],o=()=>A().map(v=>+v.toFixed(1)).join(',');
const real=S.input.poll;S.look(true);S.S.walk=true;
function go(name,start,yaw,ctl,done,max=14){P.swing.on=null;P.mode='walk';P.ww.s=null;P.pos.set(t.CX+start[0],t.H+start[1],t.CZ+start[2]);P.vx=P.vy=P.vz=0;P.yaw=P.bodyYaw=yaw;P.ground=true;let j=0,ok=false,i=0,tr=[];
 S.input.poll=function(dt){const n=S.input;for(const k of ['jump','roll','rollHeld','sprint','fire','aim','melee','crouch','crouchTap'])n[k]=false;n.move.x=0;n.move.y=1;ctl(n,A(),i/60);if(n.jump){j++;if(j%16>12)n.jump=false}else j=0;n.mag=Math.abs(n.move.y)};
 for(;i<60*max;i++){P.update(1/60);if(i%45==0)tr.push(P.mode[0]+o());if(done(A())){ok=true;break}}out.push((ok?'OK   ':'FAIL ')+name+' '+(i/60).toFixed(1)+'s '+(ok?o():tr.join(' | ')));}
const sw=(n,w=.5)=>{const s=P.swing;n.move.y=Math.abs(s.w)<.1?1:Math.sign(s.w);n.jump=s.t>.4&&s.th>w&&s.w>.4};
go('three ropes',[-20.4,4.2,-8],Math.PI/2,(n,[x])=>{P.yaw=Math.PI/2;if(P.mode=='swing')sw(n);else n.jump=P.ground&&x>-18.6&&x<-15;if(P.ground&&x>0&&x>3.6)n.move.y=0},a=>a[0]>2.4&&P.ground&&a[1]>4);
go('ropes back',[7.2,4.2,-8],-Math.PI/2,(n,[x])=>{P.yaw=-Math.PI/2;if(P.mode=='swing')sw(n);else n.jump=P.ground&&x<5.4},a=>a[0]<-17.9&&P.ground&&a[1]>4,20);
go('up to the ropes from the street',[-26,0,-8],Math.PI/2,(n,[x,y])=>{P.yaw=Math.PI/2;n.jump=P.ground&&x>-25.6},a=>a[1]>4.1&&P.ground);
go('high line',[-48,28.2,-13],0,(n,[x,y,z])=>{P.yaw=Math.atan2(-46.4-x,12-z)},a=>a[2]>11&&a[1]>27&&P.ground);
go('high line up from the street',[-48,0,-9],Math.PI,(n)=>{P.yaw=Math.PI;n.sprint=P.mode=='wall'},a=>a[1]>27&&P.ground);
go('gate ceiling',[47,0,-4.8],Math.PI,(n,[x,y,z])=>{if(P.mode!='wall'||P.ww.s.ax!='y')P.yaw=Math.PI;},a=>S.sparks[2].got||(P.mode=='wall'&&P.ww.s.ax=='y'&&Math.abs(a[2]+3.5)<.5),16);
go('hidden ledge',[25,0,-19],Math.PI/2,(n,[x,y])=>{P.yaw=Math.PI/2;if(y>11&&P.ground)n.move.y=0},a=>a[1]>10.9&&a[1]<11.4&&P.ground);
go('north line to gate',[36,25.5,13],Math.PI/2,(n,[x,y,z])=>{P.yaw=Math.atan2((z>11.7?39.4:46.6)-x,(z>11.7?11.5:3.2)-z)},a=>a[0]>46&&a[1]<18.6&&a[1]>16.4&&P.ground);
go('south line to gate',[36,25.5,-13],Math.PI/2,(n,[x,y,z])=>{P.yaw=Math.atan2((z<-11.7?39.4:46.6)-x,-(z<-11.7?11.5:3.2)-z)},a=>a[0]>46&&a[1]<18.6&&a[1]>16.4&&P.ground);
go('lantern line back',[-41,4.2,11.3],Math.PI,(n,[x,y,z])=>{P.yaw=Math.atan2(-45-x,-12-z)},a=>a[2]<-10.3&&a[1]>3&&P.ground);
S.input.poll=real;return out.join('\n')})()"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    bad=[]
    for name,js in (('run',RUN),('ways',WAYS)):
        pg=b.new_page(viewport={'width':320,'height':180}); pg.on('pageerror',lambda e:bad.append(str(e)[:200])); pg.goto('http://localhost:8765/next/index.html?street=ink&q=low&phone'); pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000)
        t=pg.evaluate(js); L=[l for l in t.split('\n') if l[:4] in ('LEG ','OK  ','FAIL','STUC','ERR ','ran ')]; print('\n'.join(l[:160] for l in L))
        if name=='run' and 'Down the line to the gatehouse"]' not in t: bad.append('the run was not finished')
        bad+= [l[:80] for l in L if l.startswith(('FAIL','STUC','ERR'))]; pg.close()
    print('PASS' if not bad else 'FAIL '+str(bad)); b.close()
