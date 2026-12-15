"""CLOTHES, step 0b: his glasses out of the running game (so the dreads can keep clear of them) -> shades.npz. Needs the local server on :8765"""
# the glasses, in the head bone's own space -> bind space
import numpy as np
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':320,'height':240});pg.goto('http://localhost:8765/next/index.html?explore&q=low&tod=day');pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000);pg.wait_for_timeout(2500)
    d=pg.evaluate("""(()=>{const S=VZN.scene,ch=S.player.ch,V=S.player.pos.constructor,h=ch.nodes['Head_'+ch.tag];S.render();h.computeWorldMatrix(true);const I=h.getWorldMatrix().clone().invert();return S.hero.shades.parts.map(m=>{m.computeWorldMatrix(true);const W=m.getWorldMatrix().multiply(I),p=m.getVerticesData('position'),o=[];for(let i=0;i<p.length;i+=3)o.push(V.TransformCoordinates(new V(p[i],p[i+1],p[i+2]),W).asArray());return {v:o,f:Array.from(m.getIndices())}})})()""");b.close()
H=np.load('/home/claude/gunwork/hero.npz');B=np.linalg.inv(H['IB'][list(H['names']).index('Head')]);V=[];F=[];o=0
for m in d: v=np.array(m['v']);V.append((np.c_[v,np.ones(len(v))]@B.T)[:,:3]);F.append(np.array(m['f']).reshape(-1,3)+o);o+=len(v)
V=np.vstack(V);F=np.vstack(F);np.savez('/home/claude/gunwork/shades.npz',V=V,F=F);print(len(V),V.min(0).round(3),V.max(0).round(3))
