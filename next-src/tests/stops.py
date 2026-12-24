# STOPS (0.104): he stops from a walk, a jog and a sprint at 20 different points in his stride (one stop proves nothing: it was 13 deg or 34 by luck).
# The number: how much a joint's turning speed changes in one 60th of a second (deg). 0.103 was: walk 16 / 21, jog 30 / 72, sprint 51 / 72 (typical / worst).
from _studio import studio
LIM = {'walk': (13, 19), 'jog': (22, 45), 'sprint': (44, 62)}; ok = True
import numpy as np
B=['pelvis','thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r','spine_03','Head','upperarm_l','upperarm_r']
def rel(a,b):
    # rotation vec of b*a^-1
    ax,ay,az,aw=-a[...,0],-a[...,1],-a[...,2],a[...,3]; bx,by,bz,bw=[b[...,i] for i in range(4)]
    v=np.stack([bw*ax+bx*aw+by*az-bz*ay,bw*ay-bx*az+by*aw+bz*ax,bw*az+bx*ay-by*ax+bz*aw],-1); w=bw*aw-bx*ax-by*ay-bz*az; s=np.where(w<0,-1,1)[...,None]; v=v*s; w=np.abs(w); l=np.linalg.norm(v,axis=-1); return v*(np.where(l<1e-9,2,2*np.arctan2(l,w)/np.maximum(l,1e-9)))[...,None]*57.3
with studio(160,160,q='low') as (E,pg,errs):
    E("window.S1=()=>{const c=VZN.scene.player.ch;return %s.map(b=>{const q=c.nodes[b+'_'+c.tag].rotationQuaternion;return [q.x,q.y,q.z,q.w]})}"%B)
    for g,js in (('walk','H.inp.y=.35'),('jog','H.inp.y=1'),('sprint','H.inp.y=1;H.inp.sprint=true')):
        out=[]
        for ph in range(0,40,2):
            Q=np.array(E("(()=>{H.home();for(const k in H.inp)H.inp[k]=0;H.step(40);%s;H.step(%d);const o=[S1()];H.step(1);o.push(S1());H.inp.y=0;H.inp.sprint=false;for(let i=0;i<110;i++){H.step(1);o.push(S1())}return o})()"%(js,84+ph)))
            W=rel(Q[:-1],Q[1:]); D=np.linalg.norm(np.diff(W,axis=0),axis=-1); k=np.unravel_index(D.argmax(),D.shape); out.append((round(float(D.max()),1),ph,B[k[1]],int(k[0])))
        v=[o[0] for o in out]; m = float(np.median(v)); good = m < LIM[g][0] and max(v) < LIM[g][1]; ok &= good; print(('ok   ' if good else 'FAIL '), f"stop from a {g}: typical {m:.1f} deg, worst {max(v):.1f} {max(out)[1:]}", flush=True)
print('RESULT', 'PASS' if ok else 'FAIL')
