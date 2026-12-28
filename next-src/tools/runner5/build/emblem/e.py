import numpy as np,math,sys
from playwright.sync_api import sync_playwright
C=500
def rot(p,a,c=(500,500)):
    a=math.radians(a);return [(c[0]+(x-c[0])*math.cos(a)-(y-c[1])*math.sin(a),c[1]+(x-c[0])*math.sin(a)+(y-c[1])*math.cos(a)) for x,y in p]
def P(r,a,c=(500,500)):a=math.radians(a);return (c[0]+r*math.sin(a),c[1]-r*math.cos(a))
def path(p):return 'M'+'L'.join('%.1f %.1f'%q for q in p)+'Z'
def mir(p):return [(1000-x,y) for x,y in p][::-1]
def arc(r0,r1,a0,a1,s0=0,s1=0,c=(500,500),n=60):
    A=np.linspace(0,1,n);return [P(r1,a0+s0+(a1+s1-a0-s0)*t,c) for t in A]+[P(r0,a0-s0+(a1-s1-a0+s0)*t,c) for t in A[::-1]]
def bez(a,b,c,d,n=30):
    t=np.linspace(0,1,n)[:,None];a,b,c,d=map(np.array,(a,b,c,d));return [tuple(x) for x in a*(1-t)**3+3*b*t*(1-t)**2+3*c*t*t*(1-t)+d*t**3]
def A():      # the shut gate / the open eye. nine strokes: four bars a side, one blade
    m=[];g=[];b=[]
    # wall: two half rings, thick at the shoulder, thin at the foot, cut on a slant; never meet
    def half():
        n=70;t=np.linspace(0,1,n);a=16+(158-16)*t;w=58-34*t**1.4
        return [P(430,x-3*(1-u)) for x,u in zip(a,t)]+[P(430-ww,x+2-6*u) for x,u,ww in zip(a[::-1],t[::-1],w[::-1])]
    m+=[half(),mir(half())]
    # bars: like lashes / feathers / a portcullis on its side
    for k,(y,x0,x1,th) in enumerate(((330,585,800,40),(400,640,822,34),(462,668,806,28),(516,672,768,22))):
        sl=.36;f=lambda x,d=0:(x,y+d-(x-585)*sl+k*24)
        bar=[f(x0),f(x1-10),(f(x1)[0]+16,f(x1)[1]+th*.2),f(x1-14,th),f(x0+26,th)]
        m+=[bar,mir(bar)]
    # eye: heavy straight lid that drops to the middle, and the line under it
    lid=[(500,452),(318,372),(262,392),(352,430),(500,505)];
    b+=[]
    return m,g,b
def svg(shapes,bg='#101015'):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">'+(f'<rect width="1000" height="1000" fill="{bg}"/>' if bg else '')+''.join(f'<path d="{d}" fill="{f}"/>' for d,f in shapes)+'</svg>'
def shoot(svgs,out,w=500):
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome');pg=b.new_page(viewport={'width':w*len(svgs),'height':w});pg.set_content('<body style="margin:0;display:flex;background:#101015">'+''.join(s.replace('width="1000" height="1000"',f'width="{w}" height="{w}"',1) for s in svgs)+'</body>');pg.screenshot(path=out);b.close()
E='#F2491F';H='#FFB04A';B='#EFE3CF'
if __name__=='__main__':
    # ONE: winged eye in the broken wall
    def one():
        s=[];n=70;t=np.linspace(0,1,n);a=20+(152-20)*t;w=62-40*t**1.3
        h=[P(440,x) for x in a]+[P(440-ww,x+2.5-6*u) for x,u,ww in zip(a[::-1],t[::-1],w[::-1])]
        s+=[(path(h),E),(path(mir(h)),E)]
        for k,(r,x0,x1,th) in enumerate(((0,96,318,44),(1,128,322,36),(2,140,292,29),(3,140,244,22))):
            y=300+k*74;sl=.44;g=lambda x,d=0:(C+x,y+92+d-x*sl)
            bar=[g(x0),g(x1),g(x1+20,th*.55),g(x1-6,th),g(x0+th*.9,th)]
            s+=[(path(bar),E),(path(mir(bar)),E)]
        bl=bez((500,118),(520,190),(556,235),(556,300))+bez((556,300),(556,360),(524,420),(520,520))+[(517,760),(500,985)]
        s.append((path(bl+[(1000-x,y) for x,y in bl[::-1]]),B))
        s.append((path(bez((500,238),(516,262),(524,280),(524,302))+bez((524,302),(524,326),(512,344),(500,366))+[(1000-x,y) for x,y in (bez((500,238),(516,262),(524,280),(524,302))+bez((524,302),(524,326),(512,344),(500,366)))[::-1]]),'#101015'))
        return svg(s)
    # TWO: the lidded eye. iris = the ring that doesn't close; the lid is the lintel; eight bars hang from it like a portcullis; blade through the middle
    def two():
        s=[]
        lid=[(40,392)]+bez((40,392),(210,262),(360,246),(500,330))+bez((500,330),(640,246),(790,262),(960,392))+bez((960,392),(800,330),(650,330),(500,430))+bez((500,430),(350,330),(200,330),(40,392))
        s.append((path(lid),E))
        n=90;a=np.linspace(38,322,n)-180+180;c=(500,560)
        ring=arc(168,232,52,158,2,-7,c)+[];s+=[(path(ring),H),(path(mir(ring)),H)]
        for k,x in enumerate((92,176,262,352)):
            y0=[424,404,404,420][k];L=[760,690,560,470][k]
            if k<0:continue
        for k in range(4):
            x=300+k*72;top=300+k*22;bar=[(C+x*0+ [262,322,376,424][k],[404,392,392,402][k]),(C+[292,348,398,440][k],[396,390,396,410][k]),(C+[286,338,386,430][k],[700,620,540,476][k]),(C+[262,322,376,424][k],[748,662,574,500][k])];s+=[(path(bar),E),(path(mir(bar)),E)]
        bl=[(500,452),(528,500),(546,560),(522,640),(514,820),(500,970)];s.append((path(bl+[(1000-x,y) for x,y in bl[::-1]]),B))
        cr=[(500,120),(530,196),(500,286),(470,196)];s.append((path(cr),B))
        return svg(s)
    # THREE: griffin head-on: beak-blade, two eyes under one brow bar, wings are four bars a side, all standing inside the broken ring
    def three():
        s=[]
        for k in range(4):
            a0=24+k*31;w0=26.5;r0=318-k*0;r1=[470,452,428,398][k]
            f=[P(r0-10,a0),P(r1-26,a0-2),P(r1,a0+w0*.38),P(r1-52,a0+w0-3),P(r0-10,a0+w0-4)]
            s+=[(path(f),E),(path(mir(f)),E)]
        r=arc(262,292,0,150,0,-6);s+=[(path(r),H),(path(mir(r)),H)]
        br=[(500,392),(560,352),(712,322),(676,398),(566,430),(534,470),(518,560),(500,610)];s.append((path(br+[(1000-x,y) for x,y in br[::-1]]),B))
        ey=[(556,404),(656,376),(630,402),(572,416)];s+=[(path(ey),'#101015'),(path(mir(ey)),'#101015')]
        bl=[(500,636),(530,560),(545,600),(524,690),(516,850),(500,985)];s.append((path(bl+[(1000-x,y) for x,y in bl[::-1]]),B))
        return svg(s)
    shoot([one(),two(),three()],'/tmp/e.png')
