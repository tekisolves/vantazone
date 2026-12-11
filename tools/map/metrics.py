import numpy as np,design,collections,math
G=design.build()
def put(x,y,c):
    if 0<x<39 and 0<y<39:G[y,x]=c
PADS=[(19.5,37.5),(20.5,2.5),(2.5,20.5),(37.5,19.5)]
for px,py in PADS:
    for y in range(int(py)-2,int(py)+3):
        for x in range(int(px)-2,int(px)+3):put(x,y,'.')
for x,y in [(16,16),(23,16),(16,23),(23,23)]:put(x,y,'w')
for x in range(18,22):put(x,14,'w');put(x,25,'w')
for y in range(18,22):put(14,y,'w');put(25,y,'w')
for x,y in [(19,14),(20,25),(14,20),(25,19)]:put(x,y,'.')
for x in (19,20):
    for y in (19,20):put(x,y,'M')
for x,y in [(4,9),(13,9),(8,30)]:put(x,y,'L')
for x in (31,32):
    for y in (26,27):put(x,y,'L')
F=(G=='.')
# connectivity
seen=np.zeros_like(F);q=[(20,2)];seen[2,20]=1
while q:
    x,y=q.pop()
    for a,b in((1,0),(-1,0),(0,1),(0,-1)):
        if F[y+b,x+a] and not seen[y+b,x+a]:seen[y+b,x+a]=1;q.append((x+a,y+b))
print('floor',F.sum(),'unreached',(F&~seen).sum())
# longest straight runs
runs=[]
for y in range(40):
    r=0
    for x in range(40):
        r=r+1 if F[y,x] else 0;runs.append((r,'row',y,x))
for x in range(40):
    r=0
    for y in range(40):
        r=r+1 if F[y,x] else 0;runs.append((r,'col',x,y))
runs.sort(reverse=True);print('longest straight runs',runs[:8])
# line of sight from spawns (eye in cell centre, ray-march, any wall cell blocks)
def los(a,b):
    n=int(math.hypot(b[0]-a[0],b[1]-a[1])*4)+1
    for i in range(1,n):
        t=i/n;x=a[0]+(b[0]-a[0])*t;y=a[1]+(b[1]-a[1])*t
        if not F[int(y),int(x)]:return False
    return True
for i,p in enumerate(PADS):
    vis=[math.hypot(x+.5-p[0],y+.5-p[1]) for y in range(40) for x in range(40) if F[y,x] and los(p,(x+.5,y+.5))]
    others=[j for j,o in enumerate(PADS) if j!=i and los(p,o)]
    print('pad',i,'sees',len(vis),'cells, max dist %.1f'%max(vis),'sees pads',others)
# travel time spawn -> monument ring
def bfs(s):
    D=np.full((40,40),-1);D[int(s[1]),int(s[0])]=0;q=collections.deque([(int(s[0]),int(s[1]))])
    while q:
        x,y=q.popleft()
        for a,b in((1,0),(-1,0),(0,1),(0,-1)):
            if F[y+b,x+a] and D[y+b,x+a]<0:D[y+b,x+a]=D[y,x]+1;q.append((x+a,y+b))
    return D
D=bfs(PADS[1]);print('N spawn to monument side',D[18,19],D[18,20],'to plaza gate (19,14)',D[14,19])
np.save('G.npy',G)
from PIL import Image,ImageDraw
S=18;im=Image.new('RGB',(720,720));d=ImageDraw.Draw(im)
col={'.':(150,146,132),'#':(50,52,58),'B':(40,42,48),'w':(110,112,118),'x':(160,110,50),'M':(170,90,60),'L':(200,60,60)}
dist=[(70,66,50),(80,56,46),(62,62,60),(52,60,72)]
for y in range(40):
    for x in range(40):
        c=G[y,x];cc=col[c]
        if c=='.':
            if abs(x-20+.5)<6.5 and abs(y-20+.5)<6.5:cc=(150,146,132)
            elif 17<=x<=22 or 17<=y<=22:cc=(95,95,98)
            else:cc=dist[(0 if y<20 else 2)+(0 if x<20 else 1)]
        d.rectangle([x*S,y*S,x*S+S-1,y*S+S-1],fill=cc)
for p in PADS:d.ellipse([p[0]*S-8,p[1]*S-8,p[0]*S+8,p[1]*S+8],fill=(80,255,200))
im.save('map_blockout.png')
