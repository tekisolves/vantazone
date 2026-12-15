"""THE PISTOL, step 0: save the hero's two hand meshes, each in its own hand bone's space (metres), from the running game.
Needs the local server on :8765. Only needed again if the hero's body changes. -> /home/claude/gunwork/hand_r.npz, hand_l.npz"""
import numpy as np, os
from playwright.sync_api import sync_playwright
os.makedirs('/home/claude/gunwork', exist_ok=True)
JS = """(()=>{const ch=VZN.scene.player.ch,V=VZN.scene.player.pos.constructor,m=ch.meshes[0],P=m.getPositionData(true,true),W=m.getWorldMatrix(),o={i:Array.from(m.getIndices()),bi:Array.from(m.getVerticesData('matricesIndices')),bw:Array.from(m.getVerticesData('matricesWeights')),b:m.skeleton.bones.map(b=>b.name)};
 for(const s of 'rl'){const M=W.multiply(ch.nodes['hand_'+s+'_'+ch.tag].getWorldMatrix().clone().invert()),a=[];for(let i=0;i<P.length;i+=3)a.push(V.TransformCoordinates(new V(P[i],P[i+1],P[i+2]),M).asArray());o[s]=a}return o})()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 320, 'height': 240}); pg.goto('http://localhost:8765/next/index.html?explore&q=low&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(1500); d = pg.evaluate(JS); b.close()
F = np.array(d['i']).reshape(-1, 3); I = np.array(d['bi']).reshape(-1, 4).astype(int); W = np.array(d['bw']).reshape(-1, 4)
for s in 'rl':
    w = (W * np.isin(I, [i for i, n in enumerate(d['b']) if n.startswith('hand_' + s)])).sum(1); np.savez(f'/home/claude/gunwork/hand_{s}.npz', V=np.array(d[s]), F=F[(w[F] > .5).all(1)]); print('hand', s, 'saved')
