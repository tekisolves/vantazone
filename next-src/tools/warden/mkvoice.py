h=open('sheet.html').read();css=h[:h.index('</style>')]
from PIL import Image
W,H=2400,6260
css=css.replace('height:2560px',f'height:{H}px').replace('.t{position:absolute;font-size:34px;line-height:1.32','.t{position:absolute;font-size:42px;line-height:1.3').replace('font-size:40px;color:#7d1620','font-size:50px;color:#24507c').replace('color:#7d1620}','color:#24507c}').replace('#000 5%,#000 93%','#000 2%,#000 98%').replace('#000 5%,#000 96%','#000 2%,#000 98%')
def I(s,l,t,w,hh=None,il=0,it=0,box=False,iw=None):
    i=Image.open(f'G_{s}.jpg');iw=iw or w;hh=hh or int(i.height*iw/i.width);return f'<div class="p{"" if box else " m"}" style="left:{l}px;top:{t}px;width:{w}px;height:{hh}px;{"border:3px solid #1c1a22" if box else ""}"><img src=G_{s}.jpg style="width:{iw}px;left:{il}px;top:{it}px"></div>'
T=lambda l,t,w,a,b:f'<div class=t style="left:{l}px;top:{t}px;width:{w}px"><b>{a}</b>{b}</div>'
b='<h1>The Voice</h1><div class=sub style="font-size:44px">VANTA ZONE. First draft, 2 January 2027. Kind, brilliant, frightened.</div>'
b+=I('vt',20,310,2360)
y=2190
b+=I('vf',90,y,1080,1040,box=True)+I('vbd',1210,y,560,1040,box=True,iw=760,il=-90,it=0)+I('vst',1810,y,500,1040,box=True,iw=700,il=-90,it=-20)
y=3270
b+=T(90,y,690,'The needle','He mends things, so it lives in his hair. He’s forgotten it’s there.')+T(850,y,690,'One key, 42 beads','The Warden wears nine keys. He wears one, for the door nobody asks about. He says the beads help him remember.')+T(1620,y,690,'The staff','A tuning fork. It broke once and he mended it in gold. The light is a note he’s holding.')
y=3600
b+=I('vk',70,y,760)+I('ve',860,y,1100,1430)
b+=T(1985,y+60,340,'The kitchen','Odd socks. A mended cup. A blanket, half sewn, for someone.')+T(1985,y+560,340,'The Edge','He has said too much. The words won’t stop.')+T(1985,y+960,340,'The hem','“hena ota”. All the lives.')
y=5090
b+=I('vp',60,y,1110,None)+T(1250,y+30,1050,'Him and the Warden','One closed, one open. Skree on one shoulder, Hena on the other. Stand them together and the gap between them is the size of one person.')+T(1250,y+400,1050,'The repairs','A patch on the coat, gold stitches at the hem. He fixes everything he owns.')
for k,c in enumerate(('#c9bda6','#2f3b54','#4c5742','#b08a4a','#39b8ff')):b+=f'<div class=sw style="top:{y+730}px;height:110px;width:190px;left:{1250+190*k}px;background:{c}"></div>'
b+=f'<div class=t style="left:1250px;top:{y+870}px;width:1050px;font-size:38px">Bone linen, indigo, moss, mending gold. Vanta blue only when he speaks.</div>'
open('sh_voice.html','w').write('<meta charset=utf8>'+css+'</style>'+b)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    B=p.chromium.launch();g=B.new_page(viewport={'width':W,'height':H});g.goto('file:///home/claude/w/sh_voice.html');g.wait_for_timeout(1500);g.screenshot(path='SH_voice.jpg',type='jpeg',quality=90)
i=Image.open('SH_voice.jpg');i.thumbnail((1000,2700));i.save('/tmp/sh.jpg')
