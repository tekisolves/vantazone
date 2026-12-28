from e import *
E='#F0451D';H='#FFB04A';B='#F2E6D2'
def watch(E=E,H=H,B=B,bg='#101015',v=2):
    s=[]
    # THE LID: one heavy beam, two wings of it, dropping to a point over the pupil. It's a brow, a gate's lintel and a bird's wings at once
    if v==0:top=[(22,238)]+bez((22,238),(150,322),(300,346),(420,330))+[(452,262),(500,196)]
    if v==1:top=[(22,300),(96,262)]+bez((96,262),(220,300),(330,306),(430,296))+[(500,214)]
    if v==2:top=[(30,196)]+bez((30,196),(120,300),(270,334),(424,322))+bez((424,322),(462,316),(482,246),(500,128))
    und={0:bez((500,470),(400,420),(200,440),(22,238)),1:bez((500,474),(410,404),(260,392),(22,300)),2:bez((500,486),(410,430),(170,452),(30,196))}[v]
    half=top+und;s.append((path(top+[(1000-x,y) for x,y in top[::-1]]+[(1000-x,y) for x,y in und[::-1]]+und),E))
    U=np.array(und)
    uy=lambda x:np.interp(x,U[::-1,0],U[::-1,1])
    # EIGHT BARS, four a side: the gate let down. Even widths, even gaps. Cut at the foot on one clean line
    c=(500,566)
    for k in range(4):
        x1=262-k*52+(0);x0=x1-34
        f=lambda x:770-(262-x)*1.32
        b=[(x0,uy(x0)+20),((x0+x1)/2,uy((x0+x1)/2)+20),(x1,uy(x1)+20),(x1,f(x1)),(x0,f(x0))]
        s+=[(path(b),E),(path(mir(b)),E)]
    n=60;ring=[p for p in arc(150,208,62-0,153,0,-7,c)]
    # tuck the ring up under the lid
    import shapely.geometry as g
    from shapely.ops import unary_union
    R_=g.Polygon(arc(150,208,20,153,0,-7,c));L_=g.Polygon(top+[(1000-x,y) for x,y in top[::-1]]+[(1000-x,y) for x,y in und[::-1]]+und).buffer(20,join_style=2);R_=R_.difference(L_)
    for q in (R_.geoms if hasattr(R_,'geoms') else [R_]):
        if q.area>2000:p=list(q.exterior.coords);s+=[(path(p),H),(path(mir(p)),H)]
    bl=[(500,506)]+bez((500,506),(520,534),(552,556),(552,594))+bez((552,594),(552,644),(519,690),(515,770))+[(500,980)]
    s.append((path(bl+[(1000-x,y) for x,y in bl[::-1]]),B))
    return svg(s,bg)
if __name__=='__main__':
    open('/home/claude/base/emblem/watch.svg','w').write(watch(bg=None))
    shoot([watch(),watch().replace('viewBox="0 0 1000 1000"','viewBox="-1900 -1900 4800 4800"'),watch('#8a8a92','#c9c9cf','#f0f0f0')],'/tmp/e.png')
    import json,re
    sh=[(m[1],[tuple(map(float,q.split())) for q in m[0][1:-1].split('L')]) for m in re.findall(r'<path d="([^"]+)" fill="([^"]+)"',watch(bg=None))]
    json.dump(sh,open('watch.json','w'));print(len(sh))
