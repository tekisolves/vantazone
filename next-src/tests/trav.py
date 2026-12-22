# TRAVERSAL + EXPLORE HUD test (?explore, laptop): real key presses, checks the game state after each.
# (runs on ?q=low: this checks game logic, and the software renderer here is slow; the look has its own test, look.py)
#  1 CLIMB: walk into a town building wall holding W -> climbs (mode 'climb', stamina drains) -> mantles onto the roof
#  2 GLIDE: from 40 m up, press jump in the air -> the ink wings open, he sinks slowly (> -2.3 m/s) and flies forward, lands (tests/flight.py has the rest)
#  3 BEACON: walk onto a beacon -> found, counter + banner update, saved (still found after a reload)
#  4 MAP: M opens the map, M closes it; clicking the compass opens it too
from playwright.sync_api import sync_playwright
import json
S="VZN.scene"
def boot(pg):
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low');pg.wait_for_function('window.VZN&&VZN.ready',timeout=120000);pg.wait_for_timeout(1500)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':960,'height':540});pg=c.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    pg.goto('http://localhost:8765/next/index.html');pg.evaluate("localStorage.removeItem('vznNextEx')");boot(pg)
    res={}
    # ---- 1 CLIMB: a building wall at least 4 m tall, open ground in front of its west face
    w=pg.evaluate(f"""(()=>{{const cols={S}.worldCols,G={S}.worldGround;
      for(const c of cols){{const x=c.x0-1.2,z=(c.z0+c.z1)/2,gy=Math.max(G(x,z),...cols.filter(o=>x>o.x0-.1&&x<o.x1+.1&&z>o.z0-.1&&z<o.z1+.1).map(o=>o.top));
        if(c.top-gy<4||c.top-gy>16||c.x1-c.x0<3||c.z1-c.z0<3)continue;
        if(cols.some(o=>o!==c&&o.top>gy+.5&&x>o.x0-1&&x<o.x1+1&&z>o.z0-1&&z<o.z1+1))continue;return {{x,z,top:c.top,gy}}}}return null}})()""")
    print('climb wall',w)
    if w:
        pg.evaluate(f"const P={S}.player;P.pos.set({w['x']},{w['gy']}+.02,{w['z']});P.vx=P.vz=P.vy=0;P.yaw=Math.PI/2;P.pitch=0;P.stam=1;P.mode='walk'")
        pg.mouse.click(480,270);pg.keyboard.down('KeyW')
        try: pg.wait_for_function(f"{S}.player.mode==='climb'",timeout=20000);res['climb_start']=True
        except Exception: res['climb_start']=False
        pg.screenshot(path='/home/claude/shots/trav_climb.png')
        try: pg.wait_for_function(f"{S}.player.mode==='walk'&&{S}.player.ground&&{S}.player.pos.y>{w['top']}-.2",timeout=150000);res['climb_top']=True
        except Exception: res['climb_top']=False
        pg.keyboard.up('KeyW')
        res['climb_y']=pg.evaluate(f"+{S}.player.pos.y.toFixed(2)");res['climb_stam']=pg.evaluate(f"+{S}.player.stam.toFixed(2)")
        pg.screenshot(path='/home/claude/shots/trav_roof.png')
    # ---- 2 GLIDE
    pg.evaluate(f"const P={S}.player;P.pos.set(260,P.pos.y,160);P.pos.y={S}.worldGround(260,160)+40;P.vy=0;P.vx=P.vz=0;P.ground=false;P.air=.5;P.mode='walk';P.stam=1;P.yaw=0")
    pg.wait_for_timeout(300);pg.keyboard.press('Space')
    try: pg.wait_for_function(f"{S}.player.mode==='glide'",timeout=10000);res['glide']=True
    except Exception: res['glide']=False
    pg.wait_for_timeout(2500);g=pg.evaluate(f"({{vy:+{S}.player.vy.toFixed(2),v:+Math.hypot({S}.player.vx,{S}.player.vz).toFixed(1),mode:{S}.player.mode,wings:{S}.player.flightFx.mesh.isEnabled(),stam:{S}.player.stam}})")
    res['glide_state']=g;pg.screenshot(path='/home/claude/shots/trav_glide.png')
    pg.evaluate(f"{S}.player.pitch=.5")   # (0.85 no timer brings him down any more: look down to come down)
    try: pg.wait_for_function(f"{S}.player.ground&&{S}.player.mode==='walk'",timeout=90000);res['glide_land']=True
    except Exception: res['glide_land']=False
    # ---- 3 BEACON
    pg.evaluate(f"{S}.marks.beacons[0].held=false")   # (0.45: squads hold beacons; this test is about walking onto a free one)
    bc=pg.evaluate(f"(()=>{{const b={S}.marks.beacons[0];return {{x:b.x,y:b.y,z:b.z,n:b.n}}}})()")
    pg.evaluate(f"const P={S}.player;P.pos.set({bc['x']}+1,{bc['y']},{bc['z']});P.vy=0;P.vx=P.vz=0")
    try: pg.wait_for_function(f"{S}.marks.beacons[0].found",timeout=10000);res['beacon']=True
    except Exception: res['beacon']=False
    res['count']=pg.evaluate("document.getElementById('xcount').textContent");res['banner']=pg.evaluate("document.getElementById('xban').textContent")
    pg.screenshot(path='/home/claude/shots/trav_beacon.png')
    # ---- 4 MAP
    pg.keyboard.press('KeyM');pg.wait_for_timeout(300);m1=pg.evaluate("getComputedStyle(document.getElementById('xmap')).display")
    pg.screenshot(path='/home/claude/shots/trav_map.png')
    pg.keyboard.press('KeyM');pg.wait_for_timeout(300);m2=pg.evaluate("getComputedStyle(document.getElementById('xmap')).display")
    pg.click('#xcomp');pg.wait_for_timeout(300);m3=pg.evaluate("getComputedStyle(document.getElementById('xmap')).display")
    res['map']=[m1,m2,m3]
    # saved after reload
    boot(pg);res['saved']=pg.evaluate(f"{S}.marks.beacons[0].found")
    print(json.dumps(res));print('errors',errs[:5])
    ok=res.get('climb_start') and res.get('climb_top') and res['glide'] and res['glide_state']['vy']>-2.35 and res['glide_state']['v']>6 and res['glide_land'] and res['beacon'] and res['map']==['flex','none','flex'] and res['saved'] and not errs
    print('RESULT','PASS' if ok else 'FAIL');b.close()
