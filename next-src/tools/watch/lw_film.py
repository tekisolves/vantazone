import numpy as np,json,sys
from PIL import Image
from lw_view import draw
I=json.load(open('/home/claude/wi/next-src/public/watch/people.json'));rows=[]
for W,yaw in ((sys.argv[1],.5),(sys.argv[2],.5),(sys.argv[3],1.2)):
    z=np.load('/tmp/film_%s.npz'%W);t=np.array(Image.open('lw/%s_2.png'%W))[:,:,:3].astype('f4');r=[]
    for c,f in(('idle',0),('walk',0),('walk',10),('walk',20),('walk',30),('jog',4),('jog',18),('look',38),('stop',38),('write',10),('call',30),('point',30),('sit',0),('doze',0),('ease',0),('sleep',0)):
        V=z['X'][I['clips'][c][0]+f];V=np.stack([V[:,0],-V[:,2],V[:,1]],1);r.append(draw(V,z['F'],z['U'],t,300,yaw)[:, :170 if 0 else 180])
    rows.append(np.concatenate(r,1))
Image.fromarray(np.concatenate(rows)).save('/tmp/film.png')
