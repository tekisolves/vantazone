from playwright.sync_api import sync_playwright
import json,sys
page_name=sys.argv[1] if len(sys.argv)>1 else 'v15.html'
QL=sys.argv[2] if len(sys.argv)>2 else '0'
out='/home/claude/test15/q'+QL+'_'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':780,'height':360})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    pg.goto('http://localhost:8765/'+page_name);pg.wait_for_timeout(2500)
    pg.evaluate("PRO.tut=1;lvl=1;lab();ql=int(QL);applyQ()".replace("int(QL)",QL))
    # 30 cities: connectivity + pads + timing
    r=pg.evaluate("""(()=>{let bad=0,ms=0,walls=0;for(let k=0;k<30;k++){const t=performance.now();genCity(Math.random);ms+=performance.now()-t;
      const seen=new Uint8Array(NN),q=[(PADS[0].y|0)*MW+(PADS[0].x|0)];seen[q[0]]=1;let n=0;
      while(q.length){const c=q.pop();n++;const cx=c%MW,cy=c/MW|0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const j=(cy+b)*MW+cx+a;if(!seen[j]&&!GRID[j]){seen[j]=1;q.push(j)}}}
      let fl=0;for(let i=0;i<NN;i++)if(!GRID[i])fl++;if(fl!==n||PADS.some(p=>cell(p.x,p.y)))bad++;walls+=NN-fl}
      return{bad,avgMs:ms/30,avgWalls:walls/30}})()""")
    print('cities',r)
    pg.click('#deploy');pg.wait_for_timeout(2500)
    print('match',pg.evaluate("({over,bots:bots.length,items:items.length,P:[P.x,P.y],city:CITY_VERTS,stat:STATIC_VERTS,arenaMeshes:arena.meshes.length})"))
    shots=[('spawn',None),('yard',[8.5,13.5,-1.2]),('town',[26.5,5.5,0.2]),('ruins',[6.5,26.5,0.8]),('depot',[27.5,27.5,-0.4]),('plaza',[20.5,24.2,-1.57]),('road',[20.5,33,-1.57])]
    stats={}
    for name,pos in shots:
        if pos:
            pg.evaluate(f"""(()=>{{let x={pos[0]},y={pos[1]};for(let k=0;k<200&&cell(x,y);k++){{x+=Math.random()-.5;y+=Math.random()-.5}}P.x=x;P.y=y;P.a={pos[2]};P.pit=0;snap();for(const b of bots)b.hp>0&&(b.cd=99)}})()""")
        pg.wait_for_timeout(700)
        stats[name]=pg.evaluate("[R.info.render.triangles,R.info.render.calls,district(P.x,P.y)]")
        pg.screenshot(path=out+name+'.png')
    print('views',stats)
    # shooting: put a bot in front and fire
    print('shoot',pg.evaluate("""(()=>{const b=bots.find(o=>o.hp>0);P.x=20.5;P.y=30.5;P.a=-Math.PI/2;P.pit=0;b.x=20.5;b.y=27.5;const h0=b.hp;for(let i=0;i<20;i++)update(1/60);
      cam.position.set(P.x,.6,P.y);cam.rotation.set(Math.atan2(.45*b.sc-.6,3),-P.a-Math.PI/2,0);P.pit=cam.rotation.x;P.cd=0;P.rel=0;fire();return[h0,b.hp,P.shots,P.hits]})()"""))
    print('errors',errs[:8])
    b.close()
