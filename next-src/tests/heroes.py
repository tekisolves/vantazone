# HEROES (0.101): every kept version of the hero still loads and wears his own things, each part of the game picks the right one, a wrong name is
# harmless, and only the files of the one being worn are downloaded. usage: tests/run.sh heroes
import os
from playwright.sync_api import sync_playwright
URL = os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?nowarm&q=low&'; ok = True
OWN = {'v5': ('r4_crop', {'hero_r3.glb', 'runner4_kit.glb', 'runner5.glb'}), 'v4': ('r4_hoodie', {'hero_r3.glb', 'runner4_kit.glb'}), 'v3': ('r3_jacket', {'hero_r3.glb', 'runner3_kit.glb'}), 'v3a': ('r3a_jacket', {'hero_r.glb', 'runner2_kit.glb', 'runner3a_kit.glb'}), 'start': ('r2s_satchel', {'hero_r.glb', 'runner2_kit.glb', 'runner2_start.glb'}), 'v2': ('r2_jacket', {'hero_r.glb', 'runner2_kit.glb'}), 'coat': ('r_coat', {'runner_kit.glb'}), 'signal': ('suit', set())}   # his top piece, his own files
ALL = {'hero_r.glb', 'runner2_kit.glb', 'runner_kit.glb', 'runner2_start.glb', 'runner3_kit.glb', 'runner3a_kit.glb', 'hero_r3.glb', 'runner4_kit.glb', 'runner5.glb'}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for q, want in (('runner', 'v5'), ('runner&hero=v3', 'v3'), ('ring&hero=v4', 'v4'), ('ring&hero=v3a', 'v3a'), ('ring&hero=v3', 'v3'), ('campaign&hero=v3', 'v3'), ('campaign', 'v5'), ('campaign&hero=start', 'start'), ('campaign&hero=v2', 'v2'), ('explore', 'v5'), ('', 'v5'), ('ring', 'v5'), ('explore&hero=v2', 'v2'), ('explore&hero=signal', 'signal'), ('campaign&hero=coat', 'coat'), ('campaign&hero=signal', 'signal'), ('campaign&hero=nobody', 'v5')):
        pg = b.new_page(viewport={'width': 400, 'height': 200}); errs = []; got = set()
        pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('request', lambda r: got.add(r.url.split('/')[-1].split('?')[0]))
        pg.goto(URL + q); pg.wait_for_function('window.VZN&&VZN.ready', timeout=120000)
        w = pg.evaluate("Object.values(VZN.scene.player.ch.look.wears).map(w=>w.item)"); piece, files = OWN[want]
        good = piece in w and got & ALL == files and not errs; ok &= good
        print('ok  ' if good else 'FAIL', f"?{q or '(plain)'} -> {want}; own files {sorted(got & ALL)}", errs[:2]); pg.close()
    # the story's start (0.122, the v5 hero): what he hasn't earned is not on him, whatever the menu says, and there is never a gun in his hand
    for has, on in (('', set()), ('jacket', {'gear'}), ('scarf', {'scarf'}), ('holster', {'crest'}), ('jacket,scarf,holster', {'gear', 'scarf', 'crest'})):
        pg = b.new_page(viewport={'width': 400, 'height': 200}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.add_init_script("localStorage.setItem('vz_look',JSON.stringify({preset:'tide',dye:{jacket:'#d9772e'},off:[],shades:false}))")
        pg.goto(URL + 'campaign' + (f'&has={has}' if has else '')); pg.wait_for_function('window.VZN&&VZN.ready', timeout=120000); pg.wait_for_timeout(1500)
        got, hand, dyed = pg.evaluate("(()=>{const c=VZN.scene.player.ch,w=c.whole,o=[];if(w.scarf.isEnabled(false))o.push('scarf');if(w.crest.isEnabled(false))o.push('crest');if(w.outfit.getTotalIndices()/3>40000)o.push('gear');return [o,!c.holster||c.holster.inHand,w.outfit.getVerticesData('dye').some(v=>v>1)]})()")
        good = set(got) == on and not hand and dyed and not errs; ok &= good; print('ok  ' if good else 'FAIL', f"earned: {has or 'nothing'} -> {sorted(got)}, gun in his hand: {hand}, dyed: {dyed}", errs[:2]); pg.close()
    b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
