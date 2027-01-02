exec(open('/home/claude/w/ex_kit.py').read())
h_=np.array(J['R Hand']);k_=np.array(J['R Finger1']);i_=np.array(J['R Finger4']);m1=np.array(J['R Finger2']);ax=(k_-i_)/np.linalg.norm(k_-i_);fo=(m1-h_)/np.linalg.norm(m1-h_)
# across the palm, out past the thumb side
pal=np.cross(ax,fo);tp=np.array(J['R Finger22']);pal=pal*np.sign(pal@(tp-m1));c_=(k_+i_)/2+fo*.006+pal*float(E('PALM') or .034);d=ax+fo*float(E('LEAN') or .5);d/=np.linalg.norm(d);yy=np.cross(pal,d);yy/=np.linalg.norm(yy);zz=np.cross(d,yy)
Mx=Matrix(((d[0],yy[0],zz[0],c_[0]),(d[1],yy[1],zz[1],c_[1]),(d[2],yy[2],zz[2],c_[2]),(0,0,0,1)))@Matrix.Translation((.058,0,0));pen(Mx)
TIP=np.array((Mx@Vector((.297,0,0)))[:]);json.dump(TIP.tolist(),open('/home/claude/w/crew/%s_tip.json'%out,'w'));print('TIP',TIP.round(2))

# what he has already written: a stroke of ink that hasn't closed yet. Bristles, not a beam
ik=smat('inkStroke',(.0035,.0032,.005),1.);rg=np.random.default_rng(4)
def stroke(fn,w,n,tag):
    k_=rg.normal(size=n)
    for b_ in range(n):
        o_=(b_/(n-1)-.5);t0=max(0,abs(o_)*.10+rg.uniform(0,.13)*(abs(o_)*1.6));t1=1-rg.uniform(0,.05);T=np.linspace(t0,t1,90);P=[];R_=[]
        for t in T:
            c,nn=fn(t);ww=w*(.35+.65*np.sin(np.pi*min(1,.12+t*.95))**.55);P.append(c+nn*o_*ww+np.array([0,o_*.01,0]));R_.append(ww/n*(.50+.16*k_[b_])*(1+.18*np.sin(t*23+b_*2.1))*float(ss(0,.05,(t-t0)))*float(.25+.75*ss(0,.10,(t1-t))))
        tub('ink%s%d'%(tag,b_),P,R_,ik)
C0=np.array([-.13,TIP[1],1.38]);R1=np.linalg.norm((TIP-C0)[[0,2]]);a1=np.arctan2(TIP[2]-C0[2],TIP[0]-C0[0])%(2*np.pi)
def arc(t):a=np.radians(62)+(a1-.03-np.radians(62))*t;r=R1*(1.-.10*np.sin(np.pi*t));return C0+np.array([np.cos(a)*r,-.0,np.sin(a)*r]),np.array([np.cos(a),0,np.sin(a)])
stroke(arc,.085,26,'a')
def low(t):q=np.array([-1.16+.92*t,TIP[1]+.02,.66+.34*t+.09*np.sin(np.pi*t)]);return q,np.array([-.35,0,.94])
stroke(low,.066,22,'b')
