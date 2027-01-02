# ages the Voice's face (wrinkles borrowed from Business_Male_07) and tints his hands. Run once, before crew.py voice
import numpy as np,cv2
from PIL import Image
R='/home/claude/rb/Assets/Avatars/';L=lambda p:np.array(Image.open(R+p).convert('RGB')).astype('f4')
a=L('Professions/Military_Male_04/Textures/sm005_head_color.tga');o=L('Professions/Business_Male_07/Textures/m018_head_color.tga');n=a.shape[0]
hp=((o+8)/(cv2.GaussianBlur(o,(0,0),n/60)+8)).mean(2,keepdims=True);Y,X=np.mgrid[0:n,0:n]/n;ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
m=ss(.27,.35,X)*ss(.73,.65,X)*ss(.10,.15,Y)*ss(.62,.54,Y);eye=sum(np.exp(-(((X-x)/.032)**2+((Y-.283)/.016)**2)**2) for x in(.43,.565));m=(m*(1-eye))[...,None]   # face only, not the eyes
b=np.clip(a*(1+(np.clip(hp,.55,1.35)**1.9-1)*m)*np.array([1.06,1.05,1.05]),0,255);g=b.mean(2,keepdims=True);Image.fromarray(np.clip(g+(b-g)*.80,0,255).astype('u1')).save('v_head.png')
a=L('Professions/Military_Male_04/Textures/sm005_head_normal.tga');o=L('Professions/Business_Male_07/Textures/m018_head_normal.tga');d=o-cv2.GaussianBlur(o,(0,0),n/25);a[...,:2]+=1.7*d[...,:2]*m;Image.fromarray(np.clip(a,0,255).astype('u1')).save('v_headn.png')
Image.fromarray((L('Adults/Male_Adult_02/Textures/m003_body_color.tga')*np.array([.66,.55,.48])).astype('u1')).save('v_body.png')
