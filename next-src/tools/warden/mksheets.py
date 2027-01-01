import cv2,numpy as np
from PIL import Image
im=cv2.imread('G_r_formal.jpg');m=np.zeros(im.shape[:2],'u1');cv2.rectangle(m,(254,354),(278,380),255,-1);cv2.imwrite('G_r_formal2.jpg',cv2.inpaint(im,m,5,cv2.INPAINT_TELEA),[1,94])
h=open('sheet.html').read();css=h[:h.index('</style>')].replace('#000 5%,#000 93%','#000 1.2%,#000 98.8%').replace('#000 5%,#000 96%','#000 1.2%,#000 98.8%')
I=lambda s,l,t,w,hh,iw,il=0,it=0,b=0:f'<div class="p{"" if b else " m"}" style="left:{l}px;top:{t}px;width:{w}px;height:{hh}px{";border:3px solid #1c1a22" if b else ""}"><img src={s}.jpg style="width:{iw}px;left:{il}px;top:{it}px"></div>'
T=lambda l,tp,w,a,b:f'<div class=t style="left:{l}px;top:{tp}px;width:{w}px"><b>{a}</b>{b}</div>'
C=lambda x,y,s:f'<div class=t style="left:{x-300}px;top:{y}px;width:600px;text-align:center;font-weight:800;font-size:34px">{s}</div>'
def doc(W,H,b):return css.replace('height:2560px',f'height:{H}px').replace('width:2400px',f'width:{W}px')+'</style>'+b
# --- the two in the open
W=2400;px=1650/1903;hal=1734*px;mi=1435*px
b='<h1>Halla and Miro</h1><div class=sub>VANTA ZONE. The Warden\'s guards, in the open. Version 2</div>'
y0=300;b+=I('G_s_halla',20,y0,1650,int(hal),1650);
for x,s in((285,'Duty'),(825,'Formal'),(1378,'Casual')):b+=C(x+20,y0+int(hal)-8,s)
b+=I('G_f_halla',1740,330,570,620,570,0,0,1)+T(1740,985,570,'Halla, on his left','Spear. Heavy iron on her shield side. She would die for him.')+T(1740,1240,570,'The tin','Soup. It rides on the back of her belt, always.')+T(1740,1445,570,'Off duty','A crossed coat, her family word in the hem, and a cup that keeps itself warm.')
y1=y0+int(hal)+70;b+=I('G_s_miro',20,y1,1650,int(mi),1650)
for x,s in((285,'Duty'),(825,'Formal'),(1378,'Casual')):b+=C(x+20,y1+int(mi)-8,s)
b+=I('G_f_miro',1740,y1+20,570,620,570,0,0,1)+T(1740,y1+675,570,'Miro, on his right','Long rifle, and the book on a chain. Loyal. He has started to notice things.')+T(1740,y1+935,570,'The feather','One each, from Skree. The Warden gives them himself. Nobody else in the Watch wears one.')
H1=y1+int(mi)+110;open('sh_open.html','w').write(doc(W,H1,b))
# --- the two in the shadow
b='<h1>The En Dasu</h1><div class=sub>VANTA ZONE. The Warden\'s guards, in the shadow. Version 2</div>';b+=I('G_s_tall',20,300,1650,int(mi),1650)
for x,s in((285,'Duty'),(825,'Formal'),(1378,'Casual')):b+=C(x+20,300+int(mi)-8,s)
b+=I('G_f_tall',1740,330,570,620,570,0,0,1)+T(1740,985,570,'The tall one','Still. One long blade. The mask says “en”: not.')+T(1740,1195,570,'Off duty','He sweeps the square. The broom is as long as the blade.')+T(1740,1400,570,'Formal','They attend every state dinner. Nobody counts the statues.')
y2=300+int(mi)+70;b+=I('G_s_small',20,y2,1650,int(mi),1650)
for x,s in((285,'Duty'),(825,'Formal'),(1378,'Casual')):b+=C(x+20,y2+int(mi)-8,s)
b+=I('G_f_small',1740,y2+20,570,620,570,0,0,1)+T(1740,y2+675,570,'The small one','Quick. Two short blades, hooks on her gloves for walls. The mask says “dasu”: found.')+T(1740,y2+935,570,'Off duty','She does the washing. The mask is under it. Same hat as his, same red cord.')
H2=y2+int(mi)+230;b+=T(90,H2-160,2200,'Not found','Neither mask means much alone. You have to see both of them to read it: en dasu, not found. Nobody has seen both.')
open('sh_shadow.html','w').write(doc(W,H2,b))
# --- the ranks
W=3000;b='<h1>The Watch</h1><div class=sub>VANTA ZONE. The ranks, lowest to highest. Version 2</div>';dw=2880;dh=1347*dw/2932;b+=I('G_r_duty',30,300,dw,int(dh),dw)
k=dw/2932*624;cx=[30+dw/2+k*q for q in(-1.85,-.95,0,.95,1.88)];y=300+int(dh)
for x,a,c in zip(cx,('Courier','Watchman','Sergeant','Captain','Warden'),('No badge. The gap is sewn shut.','Runic on the hem. No lock.','Runic to the collar. One lock.','Runic down the front. Three locks.','Nine keys. Every edge sewn.')):b+=f'<div class=t style="left:{x-265}px;top:{y-6}px;width:530px;text-align:center"><b>{a}</b>{c}</div>'
y+=160;rw=2184*.99;rh=int(1157*.99);nx=2270
b+=I('G_r_formal2',20,y,int(rw),rh,int(rw))+T(nx,y+110,640,'Formal','The higher the rank, the longer the coat. Red goes from an armband, to a strap, to a sash.')+T(nx,y+430,640,'How to read them','Count the locks. Then look at how far the black thread has climbed.')+T(nx,y+700,640,'The Warden','His full dress is a job of its own, and comes next.')
y+=rh+30;b+=I('G_r_casual',20,y,int(rw),rh,int(rw))+T(nx,y+110,640,'Casual','Crossed coats, sashes, a family word in the hem, and one written spell in a small lit cell. The captain wears silk.')+T(nx,y+430,640,'Names','The sergeant is Dovi, in his new jacket. The captain is Zeku, from an old family.')+T(nx,y+700,640,'Outside the ladder','Halla, Miro and the En Dasu have no rank. They answer to one man.')
H3=y+rh+50;open('sh_ranks.html','w').write(doc(W,H3,b))
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    B=p.chromium.launch()
    for n,w,H in(('open',2400,H1),('shadow',2400,H2),('ranks',3000,H3)):
        g=B.new_page(viewport={'width':w,'height':H});g.goto(f'file:///home/claude/w/sh_{n}.html');g.wait_for_timeout(1500);g.screenshot(path=f'SH_{n}.jpg',type='jpeg',quality=92);print(n,w,H)
        i=Image.open(f'SH_{n}.jpg');i.thumbnail((1500,1750));i.save(f'/tmp/sh_{n}.jpg')
