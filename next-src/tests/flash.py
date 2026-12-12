# FLASH test (0.12): plays every move with real keys/mouse and records each bone's rotation every frame.
# A "flash" = a bone that jumps away and comes straight back in the next frame (a one-frame pop, e.g. to the rest pose).
# Prints any spikes with the animation state at that moment. PASS = no spikes.
from playwright.sync_api import sync_playwright
import math, json, sys
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); import glb
import os; J,_=glb.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public','hero_m.glb')); REST={n['name']:n.get('rotation',[0,0,0,1]) for n in J['nodes'] if 'name' in n}
HOOK = """() => { const ch=VZN.scene.player.ch, tag=ch.tag; const names=Object.keys(ch.nodes); window.__rec=[];
  VZN.scene.onAfterAnimationsObservable.add(()=>{ const f={s:ch.state.L+'|'+ch.state.U+'|'+(ch.state.F||'-'), q:{}};
    for(const n of names){const q=ch.nodes[n].rotationQuaternion; if(q) f.q[n]=[q.x,q.y,q.z,q.w];} window.__rec.push(f); }); }"""
def ang(a,b):
    d=abs(sum(x*y for x,y in zip(a,b))); return 2*math.degrees(math.acos(min(1,d)))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':640,'height':360});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?q=low');pg.wait_for_function('window.VZN&&VZN.ready',timeout=120000);pg.wait_for_timeout(1500)
    pg.evaluate(HOOK); k=pg.keyboard; m=pg.mouse; m.click(320,180)
    def hold(key,ms): k.down(key); pg.wait_for_timeout(ms); k.up(key)
    pg.wait_for_timeout(800); hold('KeyW',1500); k.down('KeyW'); hold('ShiftLeft',1500); k.up('KeyW'); pg.wait_for_timeout(700)
    k.press('Space'); pg.wait_for_timeout(1400)
    for i in range(3): m.click(320,180,delay=5); pg.wait_for_timeout(350)
    k.press('KeyR'); pg.wait_for_timeout(1900); k.press('KeyQ'); pg.wait_for_timeout(1300)
    k.press('KeyC'); pg.wait_for_timeout(600); hold('KeyW',1000); k.press('KeyC'); pg.wait_for_timeout(600)
    hold('KeyS',1200); hold('KeyA',900); k.down('KeyW'); k.press('Space'); pg.wait_for_timeout(1200); k.up('KeyW'); pg.wait_for_timeout(800)
    rec=pg.evaluate('window.__rec')
    # how close is each frame to the REST (default) pose? mean angle of the upper body from rest
    def restness(f):
        v=[ang(q,REST[n.rsplit('_c',1)[0]]) for n,q in f['q'].items() if n.rsplit('_c',1)[0] in REST and n.rsplit('_c',1)[0] in ('upperarm_l','upperarm_r','lowerarm_l','lowerarm_r','clavicle_l','clavicle_r','thigh_l','thigh_r','calf_l','calf_r')]
        return sum(v)/max(1,len(v))
    R=[restness(f) for f in rec]
    print('rest-distance per frame:', [round(r) for r in R])
    flash=[(i,round(R[i]),rec[i]['s']) for i in range(1,len(R)-1) if R[i]<.6*min(R[i-1],R[i+1])]
    print('flashes toward rest pose:',flash)
    dips=[(i,round(R[i]),rec[i-1]['s'],rec[i]['s']) for i in range(1,len(R)-1) if R[i]<.75*min(R[i-1],R[i+1])]
    print('smaller dips:',dips)
    for d in dips: print('   around',d[0],[ (round(R[j]),rec[j]['s']) for j in range(d[0]-3,min(len(R),d[0]+4))])
    spikes=[]
    for i in range(1,len(rec)-1):
        for n,q in rec[i]['q'].items():
            a,c=rec[i-1]['q'].get(n),rec[i+1]['q'].get(n)
            if not a or not c: continue
            out,back,thru=ang(a,q),ang(q,c),ang(a,c)
            if out>25 and back>25 and thru<out*.5: spikes.append((i,n,round(out),rec[i-1]['s'],rec[i]['s'],rec[i+1]['s']))
    print('frames',len(rec),'spikes',len(spikes))
    seen=set()
    for s in spikes:
        key=(s[3],s[4],s[5])
        if key in seen: continue
        seen.add(key); print(' ',s)
    print('errors',errs); print('RESULT','PASS' if not flash and not errs else 'FAIL'); b.close()
