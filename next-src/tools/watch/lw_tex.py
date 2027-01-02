import numpy as np,sys
from PIL import Image,ImageFilter
def make(W):
    for l in(0,1,2):
        z=np.load('lw/%s_paint%d.npz'%(W,l));c,em,nr,ao=z['col'],z['em'],z['nr'],z['ao']
        sh=(.45+.75*np.clip(nr[:,:,2:3]*.5+.5,0,1)**1.2)*(.28+.72*np.clip(ao,0,1)**.8)          # light from above, dark in the folds
        edge=np.clip(1-np.abs(nr[:,:,1:2]),0,1)
        mx=c.max(2,keepdims=True);sat=np.clip((mx-c.min(2,keepdims=True))/np.maximum(mx,1e-5)*2.2-.5,0,1);c=c*(np.array([1.95,2.2,2.75],"f4")*(1-sat)+2.1*sat)+.004;k=c.max(2,keepdims=True);c=np.where(k>.22,c*(.22+(k-.22)*.45)/np.maximum(k,1e-6),c);x=c*sh*1.35;x=x/(1+x*1.1)+np.clip(em,0,1)*.9;x=np.clip(x,0,1);s=np.where(x<.0031308,x*12.92,1.055*x**(1/2.4)-.055)
        im=Image.fromarray((s[::-1]*255).astype('u1'));im.save('lw/%s_%d.png'%(W,l));im.save('lw/%s_%d.webp'%(W,l),quality=86)
if __name__=='__main__':
    for w in sys.argv[1:]:make(w)
