src=open('/home/claude/w/paint.py').read().split("if __name__")[0]
src=src.replace("'silver','grey') if n in ids])","'silver','grey') if n in ids])\n    emb=np.isin(mi,[v for n,v in ids.items() if n.startswith('ember')])",1)
src=src.replace("    c=np.clip(c,0,1.2)**(1/2.2)","    E_=np.clip(rgb[...,0]/3.,0,1)[...,None];c=np.where(emb[...,None],np.array([.62,.012,.020],'f4')*(1-E_)+np.array([1.0,.12,.08],'f4')*E_,c)\n    c=np.clip(c,0,1.2)**(1/2.2)",1)
# night: moon blue, and the lamp does the talking
src=src.replace("bg=sky(h,w,h*hor)","bg=sky(h,w,h*hor);bl=(bg@np.array([.3,.59,.11],'f4'))[...,None];YY=(np.mgrid[0:h,0:w][0]/h).astype('f4')[...,None];bg=bg*.35+bl*.65;bg=bg*np.array([.36,.46,.64],'f4')*(.62+.55*YY)")
src=src.replace("g=pal('#d9b88f')*.5+pal('#8d9aa6')*.5","g=np.array([.24,.31,.42],'f4')").replace("np.array([.030,.036,.052],'f4')","np.array([.046,.058,.086],'f4')").replace("gl=ss(.62,.95,","gl=ss(.60,.90,")
src=src.replace("    p=np.clip(p,0,1);Image","    gm=(emb*np.clip(rgb[...,0]/3.,.1,1)).astype('f4')\n    for s_,a_ in((3,.6),(12,.5),(34,.3)):p=p+gaussian_filter(gm,s_*k)[...,None]*a_*np.array([.85,.055,.075],'f4')\n    p=np.clip(p,0,1);Image",1)
exec(src)
if __name__=='__main__':run(sys.argv[1],sys.argv[2],'hero',float(sys.argv[3]))
