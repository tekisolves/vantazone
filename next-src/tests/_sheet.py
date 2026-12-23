# THE RUNNER'S SHEET (0.99): the same views as the approved pictures (front, his left side, back) plus face close-ups, on plain ground.
#   python3 next-src/tests/_sheet.py out.jpg [gun]      (with his hands empty unless `gun` is given)
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _studio import studio, shot, strip
out = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/shots/sheet.jpg'
with studio(520, 760, q=os.environ.get('Q', 'high')) as (E, pg, errs):
    if 'gun' not in sys.argv: E("VZN.scene.player.ch.holster?.put()")
    js = [a[3:] for a in sys.argv if a.startswith('js=')]
    # turn him to the sun, so the picture shows his colours and not his shadow
    E("(()=>{const L=VZN.scene.lights.find(l=>l.getClassName()==='DirectionalLight').direction,y=Math.atan2(-L.x,-L.z)-.45;H.home(y);VZN.scene.lights.forEach(l=>{if(l.getClassName()==='DirectionalLight')l.shadowEnabled=false})})()")
    for j in js: E(j)
    E("H.step(120)"); T = []
    for a in (0, -1.5708, 3.1416, .75, 2.4): E(f"Object.assign(H.view,{{a:{a},d:3.4,h:1.05,th:.98}});VZN.scene.activeCamera.fov=.62"); E("H.step(2)"); T.append(shot(E))
    for a in (0, -1.5708, 3.1416, .7, -.7): E(f"Object.assign(H.view,{{a:{a},d:1.35,h:1.62,th:1.5}})"); E("H.step(2)"); T.append(shot(E))
    strip(T, out, 5); c = E("(()=>{const c=VZN.scene.player.ch;return [c.outfit.getTotalIndices()/3,c.outfit.built.i.length/3,c.meshes.map(m=>[m.name,m.getTotalIndices()/3,m.isEnabled()])]})()"); print(c); print('errors', errs[:4])
