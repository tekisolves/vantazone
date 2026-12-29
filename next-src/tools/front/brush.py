# The menu's ink, made in code: python3 brush.py. One long dry stroke (what is chosen), a wipe (between screens), a rough paper edge. White on transparent: used as CSS masks
import numpy as np
from PIL import Image, ImageFilter
rng=np.random.default_rng(11); OUT='../../front/public/front/img/'
def noise(w,h,sx,sy):
    a=rng.random((max(2,int(h/sy)+2),max(2,int(w/sx)+2))); return np.asarray(Image.fromarray((a*255).astype('uint8')).resize((w,h),Image.BICUBIC)).astype(float)/255
def stroke(w,h,dry=.5,body=.36):
    y=np.linspace(-1,1,h)[:,None]*np.ones((1,w)); x=np.linspace(0,1,w)[None,:]*np.ones((h,1))
    wob=(noise(w,1,w/5,1)-.5)*.16; edge=body+.42+(noise(w,h,60,7)-.5)*.34+(noise(w,h,240,3)-.5)*.30
    bristle=noise(w,h,340,2.2)*.62+noise(w,h,90,1.4)*.38
    a=np.clip((edge-np.abs(y+wob))*9,0,1); run=np.clip((x-.45)/.55,0,1)**1.5*dry+np.clip((.03-x)/.03,0,1)*.5+np.abs(y)**3*.25
    a*=np.clip((bristle-run*1.05+.10)*7,0,1); return a
def save(a,name,q=80):
    im=np.zeros((*a.shape,4),'uint8'); im[...,:3]=255; im[...,3]=(np.clip(a,0,1)*255).astype('uint8'); Image.fromarray(im).filter(ImageFilter.GaussianBlur(.5)).save(OUT+name,quality=q,method=6)
save(stroke(1100,150,.95),'stroke.webp'); save(stroke(420,90,.55),'dab.webp')
# the wipe: many strokes side by side, ragged at both ends
w,h=1400,800; a=np.zeros((h,w))
for i in range(11):
    s=stroke(w,150,.9,.5); y=int(i*(h-90)/10)-30; x=int(rng.integers(0,60))
    for k in range(150):
        if 0<=y+k<h: a[y+k,x:]=np.maximum(a[y+k,x:],s[k,:w-x])
save(a,'wipe.webp',60)
# paper: a bone sheet's grain, tiled
g=.5+(noise(512,512,2,2)-.5)*.5+(noise(512,512,90,3)-.5)*.3+(noise(512,512,120,120)-.5)*.5; Image.fromarray((np.clip(.88+(g-.5)*.16,0,1)[...,None]*np.array([237,231,220])).astype('uint8')).save(OUT+'paper.webp',quality=70)
