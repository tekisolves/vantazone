# THE SPELL BOOK (0.67): opening a spell in the game and changing its code. Pictures: /home/claude/work/shots/book_*.jpg
#   OPEN  the key opens it, the fight stands still     SLIDER moves the number in the code, the price, and the spell itself      ADD / DEL  always leaves code that reads
#   TYPE  written by hand; a mistake is named and the old spell stays; keys typed don't reach the game      TRY  three figures, damage counted, nothing spent, troopers untouched
#   IDEAS every ready-made spell reads and does damage     SAVED  still there after a reload; RESET brings the first one back     FIT  phone: buttons big enough, nothing off the page
#   PAD   the arrows and Enter reach every button (a controller uses the same focus)      ERRORS
import sys
from _studio import studio
ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(8), t, flush=True)
SHOT = '/home/claude/work/shots/'
for q, w, h in [s for s in (('low', 800, 360), ('mid', 1280, 640)) if len(sys.argv) < 2 or s[0] in sys.argv]:
    with studio(w, h, q=q) as (E, pg, errs):
        print('--', q, w, h); E("window.S=VZN.scene;window.P=S.player;window.M=S.magic;window.B=S.book;H.home();H.step(10);0"); tap = lambda a: pg.locator(f'#book [data-a="{a}"]').click(timeout=4000)
        code = lambda: E("M.spell.code"); say = lambda k: pg.keyboard.press(k)
        say('b'); E("H.step(2)"); z = E("[P.pos.x,S.combat.foes.length]"); E("H.inp.y=1;H.step(20);H.inp.y=0;0"); check('OPEN', E("B.open") and abs(E("P.pos.x") - z[0]) < .01, 'he stands still while you read')
        pg.screenshot(path=SHOT + f'book_{q}.jpg', type='jpeg', quality=85)
        r = pg.evaluate("[...document.querySelectorAll('#book .pg [data-a]')].filter(b=>b.offsetParent&&!b.dataset.a.startsWith('line')).map(b=>{const r=b.getBoundingClientRect();return [b.dataset.a,r.left,r.top,r.right,r.bottom]})"); small = [x[0] for x in r if x[4] - x[2] < 34 or x[3] - x[1] < 34]; off = [x[0] for x in r if (x[3] > w + 1 or x[4] > h + 1 or x[1] < 0) and not x[0].startswith(('less', 'more'))]; check('FIT', not small and not off and E("document.querySelector('#book .code').clientHeight") >= 60, f'{len(r)} buttons, too small {small}, off the page {off}')
        p0 = E("M.spell.price.now"); E("(()=>{const i=document.querySelector('#book input[type=range]');i.value=2.5;i.dispatchEvent(new Event('input',{bubbles:true}))})()"); check('SLIDER', 'size=2.5' in code() and E("M.spell.price.now") > p0 + 10 and E("M.spell.steps[0].args.size.v") == 2.5, f'{code().splitlines()[0]}  price {p0} > {E("M.spell.price.now")}')
        for a in ('add:repeat', 'add:on hit', 'add:tave', 'add:if', 'add:wait', 'add:situ', 'add:en'): tap(a)
        c = code(); good = E("!M.spell.error"); n = len(c.splitlines())
        if not good: print(E("B.lines.join('\\n')"), E("M.spell.error"))
        for _ in range(14): tap('del')
        check('ADD/DEL', good and n > 9 and E("!M.spell.error&&B.lines.length") == 1, f'{n} lines and it reads; deleted down to an empty page, still no mistake')
        tap('add:yari'); tap('type'); ta = pg.locator('#book textarea'); ta.fill('yari(size=1)\non hit:\n  en(power=1)'); good = code().endswith('en(power=1)'); ta.press_sequentially(' b o e'); E("H.step(3)"); still = E("B.open&&!S.gameHud.open&&M.spell.error.line===2") and code().endswith('en(power=1)'); pg.screenshot(path=SHOT + f'book_type_{q}.jpg', type='jpeg', quality=85); check('TYPE', good and still, f'{E("M.spell.error.message")} ... the old one is kept')
        ta.fill('yari(size=1)\non hit:\n  yari(size=.5)'); tap('type')
        E("P.rushE=.4;window.F0=S.combat.foes.map(f=>[f,f.hp]);0"); tap('try'); E("H.step(50)"); mid = E("[S.combat.foes.length,S.combat.foes[0].echo,B.trying]"); pg.wait_for_timeout(300); pg.screenshot(path=SHOT + f'book_try_{q}.jpg', type='jpeg', quality=85); E("for(let i=0;i<60&&B.trying;i++)H.step(10)"); L = E("B.last")
        check('TRY', mid == [3, True, True] and L['damage'] > 60 and L['hits'] >= 2 and 15 < L['paid'] < 60 and E("Math.abs(P.rushE-.4)<.01&&S.combat.foes.length===F0.length&&F0.every(([f,h],i)=>S.combat.foes[i]===f&&f.hp===h)"), f"{L}, his own Signal and the troopers as they were"); pg.screenshot(path=SHOT + f'book_did_{q}.jpg', type='jpeg', quality=85)
        out = []
        for i in range(5):
            tap('ideas'); tap(f'idea:{i}'); tap('try'); E("for(let i=0;i<80&&(B.trying||!i);i++)H.step(10)"); L = E("B.last"); out.append((E("M.spell.error"), L['damage'], L['hits'], L['paid']))
        check('IDEAS', all(not e and d > 0 for e, d, _, _ in out), 'damage, hit, Signal: ' + ' | '.join(f'{d} {n} {p}' for _, d, n, p in out))
        tap('ideas'); say('ArrowDown'); say('ArrowDown'); tap('ideas'); seen = set()
        for k in ['ArrowDown'] * 12 + ['ArrowRight'] * 9 + ['ArrowUp'] * 12 + ['ArrowLeft'] * 3 + ['ArrowDown'] * 12: say(k); seen.add(E("document.querySelector('#book .f')?.dataset.a"))
        check('PAD', {'try'} & seen and any(s and s.startswith('add') for s in seen) and any(s and s.startswith('spell') for s in seen) and any(s and s.startswith(('less', 'more')) for s in seen), f'{len(seen)} places reached with the arrows')
        mine = code(); pg.reload(); pg.wait_for_function('window.VZN&&VZN.ready', timeout=120000); pg.wait_for_timeout(300); kept = pg.evaluate("VZN.scene.magic.spell.code"); pg.evaluate("VZN.scene.book.show();document.querySelector('#book [data-a=reset]').click()"); check('SAVED', kept == mine and 'size=1.2' in pg.evaluate("VZN.scene.magic.spell.code") and pg.evaluate("localStorage.vz_spells") == '{}', 'kept after a reload, RESET gives the first one back')
        pg.evaluate("dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}))"); check('CLOSE', not pg.evaluate("VZN.scene.book.open"), 'Escape'); check('ERRORS', not errs, errs[:4])
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
