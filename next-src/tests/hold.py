# HOLD test (0.39): how he holds the pistol. Fixed 60 FPS clock (aim.py's harness), aim point 40 m straight ahead.
#   LOW (gun down): muzzle points down (>= 60 deg below level) and a little forward
#   READY (after a shot): muzzle on the aim point (< 4 deg), support hand on the gun (< 12 cm)
#   ADS: muzzle on the aim point (< 3 deg), sight placed where asked (< 2 cm), elbows soft (bend 8-40 deg), hands < 12 cm,
#        gun in front of the face (within 12 cm of the head's centre line, sideways)
import re, math
from playwright.sync_api import sync_playwright
src = open(__file__.replace('hold.py', 'aim.py')).read()
HARNESS = re.search(r'HARNESS = """(.*?)"""', src, re.S).group(1)
ok = True
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 320, 'height': 240}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(1000)
    pg.evaluate(HARNESS)
    pg.evaluate("VZN.scene.onBeforeRenderObservable.add(()=>{const P=VZN.scene.player,st=P.ch.style,V=P.pos.constructor;st.aimPt=P.pos.add(new V(Math.sin(P.bodyYaw)*40,1.6,Math.cos(P.bodyYaw)*40))})")
    M = """(()=>{const ch=VZN.scene.player.ch,st=ch.style,b=n=>ch.nodes[n+'_'+ch.tag].getAbsolutePosition(),V=b('Head').constructor,P=VZN.scene.player;
      const ang=(a,c)=>Math.acos(Math.max(-1,Math.min(1,V.Dot(a,c))))*57.3,S=b('upperarm_r'),E=b('lowerarm_r'),Hh=b('hand_r');
      const R=new V(Math.cos(P.bodyYaw),0,-Math.sin(P.bodyYaw));
      return {err:st.holdDbg?ang(st.holdDbg.want,st.holdDbg.got):null,sight:st.holdDbg?st.holdDbg.sightErr:null,low:st.holdLow?Math.asin(-st.holdLow.y)*57.3:null,
        bend:ang(E.subtract(S).normalize(),Hh.subtract(E).normalize()),hands:V.Distance(b('hand_l'),Hh),side:Math.abs(V.Dot(Hh.subtract(b('Head')),R)),ads:st.ads,Pads:P.ads,Paim:P.aiming,Iaim:VZN.scene.input.aim,SH:V.Distance(S,Hh),LS:V.Distance(b('upperarm_l'),Hh),L:V.Distance(S,E)+V.Distance(E,Hh)}})()"""
    pg.evaluate("H.home();H.step(150)"); low = pg.evaluate(M)
    print('LOW   muzzle %.0f deg below level (>= 60)' % low['low']); ok &= low['low'] >= 60
    pg.evaluate("H.home();H.step(30);H.inp.fire=true;H.step(3);H.inp.fire=false;H.step(30)"); r = pg.evaluate(M)
    print('READY muzzle error %.1f deg (< 4) | hands %.3f m (< .12)' % (r['err'], r['hands'])); ok &= r['err'] < 4 and r['hands'] < .12
    pg.evaluate("H.home();H.inp.aim=true;H.step(60)"); a = pg.evaluate(M)
    print('ADS   muzzle error %.1f deg (< 3) | sight %.3f m (< .02) | elbow bend %.0f deg (8-40) | hands %.3f m (< .12) | gun %.3f m off the face line (< .12)' % (a['err'], a['sight'], a['bend'], a['hands'], a['side']))
    print(' (ads %.2f, right shoulder->hand %.3f, left %.3f, arm %.3f)' % (a['ads'], a['SH'], a['LS'], a['L']))
    ok &= a['err'] < 3 and a['sight'] < .02 and 8 <= a['bend'] <= 40 and a['hands'] < .12 and a['side'] < .12
    print('errors', errs[:2]); ok &= not errs
    b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
