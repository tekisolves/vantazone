# HEROES (0.101): every kept version of the hero still loads and wears his own things, each part of the game picks the right one, a wrong name is
# harmless, and only the files of the one being worn are downloaded. usage: tests/run.sh heroes
import os
from playwright.sync_api import sync_playwright
URL = os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?nowarm&q=low&'; ok = True
OWN = {'v4': ('r4_hoodie', {'hero_r3.glb', 'runner4_kit.glb'}), 'v3': ('r3_jacket', {'hero_r3.glb', 'runner3_kit.glb'}), 'v3a': ('r3a_jacket', {'hero_r.glb', 'runner2_kit.glb', 'runner3a_kit.glb'}), 'start': ('r2s_satchel', {'hero_r.glb', 'runner2_kit.glb', 'runner2_start.glb'}), 'v2': ('r2_jacket', {'hero_r.glb', 'runner2_kit.glb'}), 'coat': ('r_coat', {'runner_kit.glb'}), 'signal': ('suit', set())}   # his top piece, his own files
ALL = {'hero_r.glb', 'runner2_kit.glb', 'runner_kit.glb', 'runner2_start.glb', 'runner3_kit.glb', 'runner3a_kit.glb', 'hero_r3.glb', 'runner4_kit.glb'}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for q, want in (('runner', 'v4'), ('runner&hero=v3', 'v3'), ('ring&hero=v4', 'v4'), ('ring&hero=v3a', 'v3a'), ('ring&hero=v3', 'v3'), ('campaign&hero=v3', 'v3'), ('campaign', 'start'), ('campaign&hero=v2', 'v2'), ('explore', 'coat'), ('', 'coat'), ('explore&hero=v2', 'v2'), ('explore&hero=signal', 'signal'), ('campaign&hero=coat', 'coat'), ('campaign&hero=signal', 'signal'), ('campaign&hero=nobody', 'start')):
        pg = b.new_page(viewport={'width': 400, 'height': 200}); errs = []; got = set()
        pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('request', lambda r: got.add(r.url.split('/')[-1].split('?')[0]))
        pg.goto(URL + q); pg.wait_for_function('window.VZN&&VZN.ready', timeout=120000)
        w = pg.evaluate("Object.values(VZN.scene.player.ch.look.wears).map(w=>w.item)"); piece, files = OWN[want]
        good = piece in w and got & ALL == files and not errs; ok &= good
        print('ok  ' if good else 'FAIL', f"?{q or '(plain)'} -> {want}; own files {sorted(got & ALL)}", errs[:2]); pg.close()
    # the story's start: nothing he hasn't earned is on him, and each earned piece puts on just itself, with never a gun in his hand
    for has, on in (('', set()), ('jacket', {'r2_jacket', 'r2_mane', 'r2_gear', 'r2_tee'}), ('scarf', {'r2_cowl', 'cape'}), ('holster', {'r2_holster'}), ('jacket,scarf,holster', {'r2_jacket', 'r2_mane', 'r2_gear', 'r2_tee', 'r2_cowl', 'cape', 'r2_holster'})):
        pg = b.new_page(viewport={'width': 400, 'height': 200}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.goto(URL + 'campaign' + (f'&has={has}' if has else '')); pg.wait_for_function('window.VZN&&VZN.ready', timeout=120000); pg.wait_for_timeout(1500)
        w, cape, hand = pg.evaluate("(()=>{const c=VZN.scene.player.ch;return [Object.values(c.look.wears).map(w=>w.item),(c.capes||[]).length,!c.holster||c.holster.inHand]})()")
        got = {i for i in w if i in {'r2_jacket', 'r2_mane', 'r2_gear', 'r2_tee', 'r2_cowl', 'r2_holster'}} | ({'cape'} if cape else set()); good = got == on and not hand and not errs; ok &= good
        print('ok  ' if good else 'FAIL', f"earned: {has or 'nothing'} -> {sorted(got)}, gun in his hand: {hand}", errs[:2]); pg.close()
    b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
