# THE FRONT DOOR, end to end (python3 tests/front.py, with the site served on :8765 from the repo's root). Nothing 3D is checked here except that the dressing room answers.
from playwright.sync_api import sync_playwright
import json
bad=[]
def ok(n,c,x=''):
    print(('ok   ' if c else 'BAD  ')+n,x if not c else ''); 
    if not c: bad.append(n)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':1280,'height':720}); pg=c.new_page(); err=[]; pg.on('pageerror',lambda e:err.append(str(e)[:200])); pg.on('response',lambda r:err.append(f'{r.status} {r.url}') if r.status>=400 else None)
    ls=lambda k: pg.evaluate("k=>localStorage.getItem(k)",k); js=lambda k: json.loads(ls(k) or 'null'); go=lambda s: (pg.evaluate(s),pg.wait_for_timeout(850)); view=lambda: pg.evaluate('VZF.S.view'); click=lambda s: (pg.click(s),pg.wait_for_timeout(850))
    pg.goto('http://localhost:8765/'); pg.evaluate("localStorage.setItem('vznNextEx',JSON.stringify({b:[1,2]}))"); pg.reload(); pg.wait_for_timeout(700)
    ok('opens on the title',view()=='title'); pg.keyboard.press('Enter'); pg.wait_for_timeout(1000); ok('any key goes to signing in',view()=='sign')
    pg.click('.go'); ok('a name is needed','name' in pg.inner_text('.err').lower()); pg.fill('[name=name]','<b>Kha"ya'); pg.fill('[name=mail]','nonsense'); pg.click('.go'); ok('a broken email is caught','email' in pg.inner_text('.err').lower()); pg.fill('[name=mail]','')
    r=pg.locator('.slip canvas').bounding_box(); pg.mouse.move(r['x']+30,r['y']+60); pg.mouse.down(); [pg.mouse.move(r['x']+30+i*9,r['y']+60+(i%5)*9) for i in range(20)]; pg.mouse.up(); click('.go')
    me=pg.evaluate('VZF.St.me()'); ok('signed in',view()=='setup' and len(me['sign'])==1,me); ok('a name cannot carry code','<' not in me['name'] and pg.evaluate("!document.querySelector('#app b b')")); ok('old progress is kept',js('vznNextEx')['b']==[1,2])
    click('[data-a=next]'); ok('controls match the device','W A S D' in pg.inner_text('.keys')); go("document.querySelector('[data-r=sens]').value=2;document.querySelector('[data-r=sens]').dispatchEvent(new Event('input',{bubbles:true}))"); ok('turning speed is saved for the game',float(ls('vz_sens'))==2.0)
    click('[data-a=done]'); ok('home',view()=='home'); ok('progress on the dial','2/9' in pg.text_content('.dial .b'))
    pg.keyboard.press('ArrowDown'); pg.wait_for_timeout(100); ok('arrows move',pg.evaluate("document.activeElement.dataset.a")=='go:runner',pg.evaluate("document.activeElement.dataset.a")); pg.keyboard.press('Enter'); pg.wait_for_timeout(900); ok('Enter opens',view()=='runner')
    go("VZF.DO.look('tide')"); go("VZF.DO.part('scarf');VZF.DO.dye('#d9772e')"); go("VZF.DO.part('gear');VZF.DO.wear()"); L=js('vz_look'); ok('his look is saved',L['preset']=='tide' and L['dye'].get('scarf')=='#d9772e' and 'gear' in L['off'],L)
    ok('the dressing room answers',pg.evaluate("async()=>{for(let i=0;i<150&&!VZF.ready;i++)await new Promise(r=>setTimeout(r,1000));return VZF.ready}"))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(900); ok('Escape goes back',view()=='home')
    go("VZF.S.tab='guns';VZF.DO.go('loadout')"); go("VZF.DO.fit('cell','long');VZF.DO.gun('pistol');VZF.DO.fit('sight','holo')"); A=js('vz_loadout'); ok('parts are saved',A['rifle']['cell']=='long' and A['pistol']['sight']=='holo',A); ok('the cell shows its real size',pg.inner_text('#left').strip()=='15',pg.inner_text('#left'))
    go("VZF.DO.tab('hands');VZF.DO.form(2)"); ok('stance is saved',ls('vz_form')=='2')
    go("VZF.DO.mod('ember');VZF.DO.idea(0)"); go("VZF.DO.keep()"); ok('a changed spell is saved','count=4' in js('vz_spells')['ember']); pg.fill('.bench textarea','yari(size=1'); ok('a broken spell says where','Line 1' in pg.inner_text('.verdict'),pg.inner_text('.verdict')); go("VZF.DO.keep()"); ok('and is not kept','count=4' in js('vz_spells')['ember'])
    go("VZF.S.draft=undefined;VZF.DO.kit(1)"); go("VZF.DO.kit(1);VZF.DO.tab('hands');VZF.DO.form(0)"); go("VZF.DO.kit(1)"); ok('a kit brings everything back',ls('vz_form')=='2')
    go("VZF.S.set='sound';VZF.DO.go('settings')"); go("VZF.DO.mute();VZF.DO.set('picture');VZF.DO.quality('mid');VZF.DO.pace('30');VZF.DO.h('map')"); ok('settings reach the game',ls('vznMute')=='1' and js('vz_set')['quality']=='mid' and js('vz_pace')['mode']==30 and js('vz_hud')['map'] is False)
    code=pg.evaluate('VZF.St.carry()'); go("VZF.DO.set('me');VZF.DO.signout()"); ok('signed out',view()=='sign' and pg.evaluate('VZF.St.me()') is None)
    go("VZF.DO.fresh();VZF.DO.guest()"); ok('somebody else starts clean',ls('vz_look') is None and ls('vznNextEx') is None); go("VZF.DO.done()"); go("VZF.DO.signout()"); go(f"VZF.DO.enter('{me['id']}')"); ok('and the first one finds their things again',js('vz_look')['preset']=='tide' and js('vznNextEx')['b']==[1,2])
    c2=b.new_context(); q=c2.new_page(); q.goto('http://localhost:8765/'); r=q.evaluate("c=>{const m=VZF.St.arrive(c);return [m.name,localStorage.vz_form,JSON.parse(localStorage.vz_look).preset]}",code); ok('the carry code works on another device',r[1:]==['2','tide'],r)
    ok('a bad code is refused',q.evaluate("()=>{let n=0;for(const c of ['','VZ1.','VZ1.abc','hello','VZ1.'+btoa('{\"me\":null,\"d\":{\"evil\":\"1\"}}')])try{VZF.St.arrive(c)}catch(e){n++}return n+(localStorage.evil?100:0)}")==4)
    for u in ['?explore','?campaign','?ring','?ring=duel','?street&walk','?runner','?skree','?hena','classic']: 
        to='classic/' if u=='classic' else 'next/'+u; s=q.request.get('http://localhost:8765/'+to).status; ok('there is a page at '+to,s==200,s)
    ok('no errors',not err,err); b.close()
print('PASS' if not bad else 'FAIL '+str(bad))
