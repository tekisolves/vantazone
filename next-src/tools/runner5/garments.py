# WHICH PIECE IS WHICH: his uniform is one mesh made of 137 loose pieces. This names each one (jacket, trousers, boots...) by its colour, place and size, and writes the runs of
# indices to public/runner5/garments.json, with each garment's usual colour, so world/custom.js can dye it or take it off. Run again after pack.py: python3 garments.py
import json,struct,numpy as np,collections
from PIL import Image
D='../../public/runner5/'; b=open(D+'runner5.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]
T={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32}
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; t=T[a['componentType']]; c={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride') or np.dtype(t).itemsize*c
    return np.stack([np.frombuffer(B,t,c,o+k*st) for k in range(a['count'])]).astype(float)
img=np.asarray(Image.open(D+'o_color.webp').convert('RGB')).astype(float)
nd=next(x for x in j['nodes'] if x.get('name')=='outfit' and 'mesh' in x); p=j['meshes'][nd['mesh']]['primitives'][0]
P=acc(p['attributes']['POSITION']); I=acc(p['indices']).astype(int).reshape(-1,3); U=acc(p['attributes']['TEXCOORD_0'])
key={}; w=np.array([key.setdefault(tuple(np.round(x,5)),len(key)) for x in P]); par=list(range(len(key)))
def f(a):
    while par[a]!=a: par[a]=par[par[a]]; a=par[a]
    return a
for t in I:
    a,q,c=(f(w[k]) for k in t); par[q]=a; par[f(c)]=a
root=np.array([f(w[t[0]]) for t in I])
def name(c,lo,hi,rgb):
    r,g,bl=rgb; mid=(lo+hi)/2; crim=r>2.2*g and r>40; side=abs(mid[0])
    if c>4000: return 'jacket' if mid[1]>1.1 else 'trousers'
    if r-bl>30 and not crim: return 'skin'
    if hi[1]<.27 and c>1000: return 'boots'
    if hi[1]<.20: return 'boots'
    if crim: return 'wraps' if hi[1]<.45 else 'lining' if side>.3 else 'warmer'
    if side>.5 and c>1000: return 'gloves'
    if lo[1]>1.45 and side<.05 and hi[1]>1.58: return 'jacket'                       # collar
    if c in(559,) or (side>.4 and lo[1]>1.1 and hi[1]<1.35): return 'jacket'         # hem, cuffs
    if c==359 and hi[0]-lo[0]<.05: return 'jacket'                                    # the front edge
    if c==300: return 'jacket'
    return 'gear'
out=collections.OrderedDict(); col=collections.defaultdict(lambda:[np.zeros(3),0]); runs=[]; s=0
for k in range(1,len(I)+1):
    if k==len(I) or root[k]!=root[s]: runs.append((s,k)); s=k
for r in set(root):
    m=root==r; S=I[m]; q=P[S].reshape(-1,3); u=U[S].reshape(-1,2)%1; c=img[(u[:,1]*(img.shape[0]-1)).astype(int),(u[:,0]*(img.shape[1]-1)).astype(int)]; g=name(int(m.sum()),q.min(0),q.max(0),c.mean(0)); col[g][0]+=c.sum(0); col[g][1]+=len(c)
    for a,b_ in runs:
        if root[a]==r: out.setdefault(g,[]).append([a*3,(b_-a)*3])
res={g:{'runs':sorted(v),'color':[round(float(x)) for x in col[g][0]/col[g][1]]} for g,v in out.items()}
json.dump(res,open(D+'garments.json','w'),separators=(',',':')); print({g:(sum(r[1] for r in v['runs'])//3,len(v['runs']),v['color']) for g,v in res.items()})
