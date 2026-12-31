# Black Vantic: sewn into cloth, let into iron. "vanta tave, rilu ota": the dark held still, all the signals.
def rmat(name,col,rough,spec,metal=0,bump=.6):
    m=mat(name,col,rough,spec,metal=metal);N=m.node_tree;b=N.nodes['Principled BSDF'];t=N.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load('/home/claude/w/band.png',check_existing=True);t.image.colorspace_settings.name='Non-Color';N.links.new(t.outputs[0],b.inputs['Alpha'])
    wv=N.nodes.new('ShaderNodeTexWave');wv.inputs['Scale'].default_value=170;g=N.nodes.new('ShaderNodeNewGeometry');N.links.new(g.outputs['Position'],wv.inputs[0]);u=N.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=.0015;N.links.new(wv.outputs[1],u.inputs['Height']);N.links.new(u.outputs[0],b.inputs['Normal']);return m
silk=rmat('runeSilk',(.030,.031,.040),.30,.95);inlay=rmat('runeInlay',(.0015,.0015,.002),.85,.05,bump=0)
def band(name,f,L,H,m,n=160,nh=8,start=0.):
    """f(s,h) -> point just above the surface; s along the writing 0..1, h across it 0..1. L, H in metres keep the letters in proportion"""
    vs=[f(i/(n-1),k/(nh-1)) for i in range(n) for k in range(nh)];uv=[(start+i/(n-1)*L/(H*8),k/(nh-1)) for i in range(n) for k in range(nh)];return mk(name,vs,[(i*nh+k,(i+1)*nh+k,(i+1)*nh+k+1,i*nh+k+1) for i in range(n-1) for k in range(nh-1)],[m],uv)
def sheet(G,out):
    """a sampler over a grid of cloth, lifted off it on the outside"""
    from scipy.ndimage import map_coordinates as mc
    d0=np.gradient(G,axis=0);d1=np.gradient(G,axis=1);n=np.cross(d0,d1);n/=np.linalg.norm(n,axis=2)[...,None]+1e-9;c=G.copy();c[...,2]=0
    if (n*c).sum(2).mean()<0:n=-n
    P=G+n*out;NU_,NV_=G.shape[:2];return lambda i,t:np.array([mc(P[...,c_],[[np.clip(i,0,1)*(NU_-1)],[np.clip(t,0,1)*(NV_-1)]],order=1)[0] for c_ in range(3)])
def on_plate(name,pt,u0,u1,v0,v1,m,vert=False,L=None,start=0.,o=.0012,n=60):
    """write on a plate: along it, or down it"""
    P=lambda u,v:pt(u,v,o)[0];L_=np.linalg.norm(P(u1,(v0+v1)/2)-P(u0,(v0+v1)/2));H_=np.linalg.norm(P((u0+u1)/2,v1)-P((u0+u1)/2,v0))
    if vert:return band(name,lambda s,h:P(u0+(u1-u0)*h,v0+(v1-v0)*s),H_,L_,m,n,start=start)
    return band(name,lambda s,h:P(u0+(u1-u0)*s,v1+(v0-v1)*h),L_,H_,m,n,start=start)
