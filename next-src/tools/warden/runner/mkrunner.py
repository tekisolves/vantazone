# THE RUNNER, OFFICIAL v1: lays out the sheet (same page as the Warden's and the Voice's)
h=open('sheet.html').read();css=h[:h.index('</style>')]
from PIL import Image
import numpy as np,cv2
W,H=2400,8060
# him between the two of them: the pair from the Voice's sheet, opened up by one person
v=Image.open('pictures/voice_first_draft_sheet.jpg').convert('RGB').crop((75,5110,1155,6165));v=np.asarray(v).astype('f4');r=np.asarray(Image.open('G_rm.jpg').convert('RGB')).astype('f4')
hh,w0=v.shape[:2];cut=620;gap=430;WW=w0+gap;out=np.zeros((hh,WW,3),'f4');bg=cv2.resize(np.asarray(Image.open('G_rt.jpg').convert('RGB')).astype('f4')[:250,620:1000],(WW,hh));bg=cv2.GaussianBlur(bg,(0,0),9);rg=np.random.default_rng(1);bg=bg*(1+.02*cv2.resize(rg.normal(size=(70,14)).astype('f4'),(WW,hh),interpolation=cv2.INTER_CUBIC)[...,None])
ram=lambda n,a,b:np.clip((np.arange(n)-a)/(b-a),0,1).astype('f4')
out[:]=bg;m=(1-ram(cut,cut-95,cut-5))[None,:,None];out[:,:cut]=out[:,:cut]*(1-m)+v[:,:cut]*m
k=w0-cut;m=ram(k,0,70)[None,:,None];out[:,-k:]=out[:,-k:]*(1-m)+v[:,-k:]*m
FEET_V,FEET_R=int(__import__('os').environ.get('FV',1040)),859;x0=int(__import__('os').environ.get('X0',cut+gap//2-245-40));y0=FEET_V-FEET_R;mx=(ram(490,0,60)*(1-ram(490,430,490)))[None,:];my=(ram(874,0,60)*(1-ram(874,863,874)))[:,None];m=(mx*my)[...,None];y1=min(hh,y0+874);out[y0:y1,x0:x0+490]=out[y0:y1,x0:x0+490]*(1-m[:y1-y0])+r[:y1-y0]*m[:y1-y0]
Image.fromarray(out.clip(0,255).astype('u1')).save('G_three.jpg',quality=94)
css=css.replace('height:2560px',f'height:{H}px').replace('.t{position:absolute;font-size:34px;line-height:1.32','.t{position:absolute;font-size:42px;line-height:1.3').replace('font-size:40px;color:#7d1620','font-size:50px;color:#7d1620').replace('#000 5%,#000 93%','#000 2%,#000 98%').replace('#000 5%,#000 96%','#000 2%,#000 98%')
def I(s,l,t,w,hh=None,il=0,it=0,box=False,iw=None):
    i=Image.open(f'G_{s}.jpg');iw=iw or w;hh=hh or int(i.height*iw/i.width);return f'<div class="p{"" if box else " m"}" style="left:{l}px;top:{t}px;width:{w}px;height:{hh}px;{"border:3px solid #1c1a22" if box else ""}"><img src=G_{s}.jpg style="width:{iw}px;left:{il}px;top:{it}px"></div>'
T=lambda l,t,w,a,b:f'<div class=t style="left:{l}px;top:{t}px;width:{w}px"><b>{a}</b>{b}</div>'
b='<h1>The Runner</h1><div class=sub style="font-size:44px">VANTA ZONE. Official v1, 2 January 2027. Courier Twenty-One. Reserved, exact, funnier than he lets on.</div>'
b+=I('rt',20,320,2360)
y=1900
b+=T(90,y,500,'Wants','To be useful.')+T(640,y,560,'Hides','How much the night jobs cost him.')+T(1260,y,540,'Always','Checks the signature. He got one wrong once.')+T(1860,y,450,'Says','“I’m working.”')
y=2180
b+=I('rf',90,y,1080,1040,box=True,iw=1108,il=-14)+I('rw',1210,y,530,1040,box=True,iw=873,il=-172)+I('rv',1780,y,530,1040,box=True,iw=880,il=-176)
y=3260
b+=T(90,y,1060,'The face','Early thirties, strong jaw, locs over a fade. Calm, with half a smile he’d deny. Never angry.')+T(1210,y,530,'On his jacket','The Watch. Its ring never closes. On paper he isn’t in it.')+T(1780,y,540,'Over it','The Voice’s order. Its ring does. One mark hides the other.')
y=3620
for k,(s,a,c) in enumerate((('rf2','Night work','Issue glasses. They’re for the job, not the look.'),('rf3','Checking it','Every signature, every time.'),('rf4','The laugh','Short and rusty. The whole table turns round.'),('rf5','Worried','When it might be somebody he knows.'))):b+=I(s,90+k*560,y,540,540,box=True)+T(90+k*560,y+565,520,a,c)
y=4440
b+=I('rc',40,y,790)+I('ru',800,y,790)+I('rub',1560,y,790)
y=6150
b+=T(90,y,680,'1. The courier','Day one. A plain shirt, a satchel, a parcel that won’t quite fit. No scarf, no jacket, no pen.')+T(850,y,680,'2. The uniform','Lowest rank, made for him by the Warden. The name tape is blank. The gap in the badge is sewn shut.')+T(1610,y,700,'3. The mark','The Watch, big on his back. Then the scarf goes over it. Each piece is added when he has earned it.')
y=6490
b=b.replace('</h1>','</h1>')
b+=I('rp',60,y,1010)+I('rpo',1100,y+20,1240,322)
b+=T(1130,y+365,1180,'The Last Word','Mr Osk’s pen, one of twelve. Black steel, as long as a forearm. It doesn’t glow and it doesn’t hum. It writes: the ink hangs in the air, then the stroke closes, and whatever it was drawn through is cut. It can only be given.')
b+=I('three',1090,y+720,1000*0+1280,None)
open('sh_runner.html','w').write('')
L=y+720+int(1280*hh/WW)
globals().update(H2=L)
b+=T(90,y+1100,960,'Between them','One closed, one open. This is the gap. He has one’s mark on his jacket and the other’s on his scarf, and he carries the post for both.')
for k_,c in enumerate(('#1b1b1e','#7d1620','#c9bda6','#e6e2da','#39b8ff')):b+=f'<div class=sw style="top:{y+1385}px;height:100px;width:186px;left:{90+186*k_}px;background:{c}"></div>'
b+=f'<div class=t style="left:90px;top:{y+1500}px;width:930px;font-size:36px">Black, crimson, bone, white gloves, one thread of vanta blue.</div>'
H=y+720+int(1280*hh/WW)+60;css=css.replace('height:8060px',f'height:{H}px')
open('sh_runner.html','w').write('<meta charset=utf8>'+css+'</style>'+b)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    B=p.chromium.launch();g=B.new_page(viewport={'width':W,'height':H});g.goto('file:///home/claude/w/sh_runner.html');g.wait_for_timeout(1500);g.screenshot(path='SH_runner.jpg',type='jpeg',quality=90)
i=Image.open('SH_runner.jpg');print(i.size);i.crop((0,0,2400,4400)).resize((1090,2000)).save('/tmp/s1.jpg');i.crop((0,4300,2400,H)).resize((1090,int((H-4300)*1090/2400))).save('/tmp/s2.jpg')
