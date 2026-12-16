"""look at raw drapes: python3 view.py trousers+tee+vest trousers+jacket  ->  shots/drape.png"""
import sys;import os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np,cv2;from rend import render;import drape as D
W='/home/claude/gunwork/';T=[]
for names in sys.argv[1:]:
    ms=[(D.BODY,D.BF)];cc=[(.5,.33,.24)]
    for n in names.split('+'): g=np.load(W+f'g_{n}.npz');ms.append((g['X'],g['F']));cc.append({'trousers':(.30,.31,.36),'tee':(.65,.2,.25),'jacket':(.4,.45,.52),'vest':(.6,.18,.2),'suit':(.2,.2,.23),'coat':(.62,.2,.22),'kama':(.45,.47,.52)}[n])
    for e in [(0,1.0,3.6),(-2.6,1.1,2.4),(2.4,1.2,-2.6)]: T.append(render(ms,cc,e,(0,.92,0),(0,1,0),31,(640,860)))
cv2.imwrite('/home/claude/shots/drape.png',np.vstack([np.hstack(T[i:i+3]) for i in range(0,len(T),3)]))
