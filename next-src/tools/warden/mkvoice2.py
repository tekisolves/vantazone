# the two sheets: how he looks, and who he is
from PIL import Image
css0=open('sheet.html').read();css0=css0[:css0.index('</style>')]
def page(W,H,body):return '<meta charset=utf8>'+css0.replace('height:2560px',f'height:{H}px').replace('width:2400px',f'width:{W}px').replace('.t{position:absolute;font-size:34px;line-height:1.32','.t{position:absolute;font-size:42px;line-height:1.28').replace('font-size:40px;color:#7d1620','font-size:50px;color:#24507c').replace('color:#7d1620}','color:#24507c}').replace('#000 5%,#000 93%','#000 2%,#000 98%').replace('#000 5%,#000 96%','#000 2%,#000 98%')+'</style>'+body
def I(s,l,t,w,hh=None,il=0,it=0,box=False,iw=None):
    i=Image.open(f'G_{s}.jpg');iw=iw or w;hh=hh or int(i.height*iw/i.width);return f'<div class="p{"" if box else " m"}" style="left:{l}px;top:{t}px;width:{w}px;height:{hh}px;{"border:3px solid #1c1a22" if box else ""}"><img src=G_{s}.jpg style="width:{iw}px;left:{il}px;top:{it}px"></div>'
T=lambda l,t,w,a,b:f'<div class=t style="left:{l}px;top:{t}px;width:{w}px"><b>{a}</b>{b}</div>'
C=lambda l,t,w,a:f'<div class=t style="left:{l}px;top:{t}px;width:{w}px;text-align:center"><b>{a}</b></div>'
head=lambda a,b:f'<h1>{a}</h1><div class=sub style="font-size:44px">{b}</div>'
# ---- sheet 1: how he looks
b=head('The Voice','VANTA ZONE. Version 2, 2 January 2027. Everything he wears is for somebody.')+I('vt',20,310,2360);y=2100
b+=I('vf',90,y,1080,1040,box=True)+I('vch',1210,y,1100,1040,box=True,iw=1100,it=-60);y+=1085
b+=T(90,y,690,'The needle','It lives in his hair. He’s forgotten it’s there. Gold rings on the loose locks and the beard.')+T(850,y,690,'Songs in glass','Worn where a soldier keeps bullets. One is always lit.')+T(1610,y,700,'Key and comb','The Warden has nine keys. He has one. The bone comb isn’t for him.');y+=350
b+=I('vhm',90,y,1080,1100,box=True,iw=1330,il=-130)+I('vbk',1210,y,1100,1100,box=True);y+=1145
b+=T(90,y,690,'Hena','He sewed her round the coat himself. She looks forward, so she can see where he’s going.')+T(850,y,690,'The open hand','His order’s crest, on his back, under his hair.')+T(1610,y,700,'The mends','Gold stitches everywhere. The torn sleeve is from the last night of the war.');y+=340
for k,c in enumerate(('#c9bda6','#2f3b54','#4c5742','#b08a4a','#39b8ff')):b+=f'<div class=sw style="top:{y}px;height:90px;width:190px;left:{90+190*k}px;background:{c}"></div>'
b+=f'<div class=t style="left:1100px;top:{y+16}px;width:1200px;font-size:40px">Bone linen, indigo, moss, mending gold, vanta blue.</div>';H1=y+170
open('sh_v1.html','w').write(page(2400,H1,b))
# ---- sheet 2: who he is
b=head('Who he is','He can mend anything except the one thing that is his fault.');y=320
for k,(n,a) in enumerate((('vx1','Listening'),('vx2','Humming'),('vx3','Lying, calmly'),('vx4','Found out'))):b+=I(n,90+560*k,y,540,594,box=True,iw=850,il=-175,it=-150)+C(90+560*k,y+610,540,a)
y+=740
b+=T(90,y,690,'Wants','Another way to hold the island up, before anybody finds the door.')+T(850,y,690,'Hides','Forty-two people, asleep under his house. He washes their hair.')+T(1610,y,700,'Gets wrong','He thinks being kind makes up for being silent.');y+=330
w=560
b+=I('vfo',60,y,680)+I('vwa',760,y,680);hh=int(Image.open('G_vfo.jpg').height*680/Image.open('G_vfo.jpg').width)
b+=I('vwf',1500,y+40,810,700,box=True,it=-60)+T(1500,y+775,810,'The war','Dark hair, and the staff still whole. The iron bracer is the Warden’s. They split a pair.')+T(1500,y+1090,810,'The council','White, clean, closed. No key, no beads. They would ask. He forgot the needle.');y+=hh+50
b+=I('vk',60,y,690)+I('ve',770,y,1010);h2=int(Image.open('G_vk.jpg').height*690/Image.open('G_vk.jpg').width)
b+=T(1810,y+80,510,'The kitchen','Odd socks. A blanket, half sewn. “I’ve nearly finished.”')+T(1810,y+520,510,'The Edge','He has said too much, and he can’t stop.');y+=h2+60
b+=I('vln',90,y,980,1172,box=True)+T(1130,y-4,1180,'Inside the coat','Forty-two names. The needle is still in the last one.')+T(1130,y+190,1180,'His voice is his health bar','He starts the fight in full sentences. Near the end he can only whisper.')
mv=(('Wrong Room','you’re somewhere lovely. Find what’s wrong.'),('Politely','your gun takes itself apart.'),('Wait','the rain stops. Then it lands.'),('Still Water','every step you take comes back at you.'),('The Held Note','hit the fork before it peaks.'),('Too Many Words','nobody is aiming any more.'))
b+=f'<div class=t style="left:1130px;top:{y+455}px;width:1180px;line-height:1.62">'+''.join(f'<span style="font-weight:800">{a}:</span> {c}<br>' for a,c in mv)+'</div>';y+=1240
b+=I('vp',60,y,1180);h3=int(Image.open('G_vp.jpg').height*1180/Image.open('G_vp.jpg').width)
b+=T(1310,y+150,1000,'Him and the Warden','They won every battle together and lost one argument. They can’t talk, so they play a board game by post.')+T(1310,y+560,1000,'The gap','Skree on one shoulder, Hena on the other. The space between them is the size of one person.');H2=y+h3+60
open('sh_v2.html','w').write(page(2400,H2,b))
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    B=p.chromium.launch()
    for n,h,o in(('v1',H1,'VANTA ZONE - The Voice - character sheet.jpg'),('v2',H2,'VANTA ZONE - The Voice - who he is.jpg')):
        g=B.new_page(viewport={'width':2400,'height':h});g.goto(f'file:///home/claude/w/sh_{n}.html');g.wait_for_timeout(1500);g.screenshot(path=o,type='jpeg',quality=90);i=Image.open(o);print(o,i.size);i.thumbnail((1000,2500));i.save(f'/tmp/sh_{n}.jpg')
