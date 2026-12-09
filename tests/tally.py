from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':780,'height':360});pg.goto('http://localhost:8765/v15.html');pg.wait_for_timeout(2500)
    print(pg.evaluate("""(()=>{const T=new Map(),add=World.prototype.add;let id=0;const ids=new Map();
     World.prototype.add=function(g,h,o){if(!ids.has(g))ids.set(g,(g.type||'')+'#'+(id++)+'/'+((g.index?g.index.count:g.attributes.position.count)/3));const k=ids.get(g)+' '+h.toString(16);
      const e=T.get(k)||{n:0,t:0};e.n++;e.t+=(g.index?g.index.count:g.attributes.position.count)/3;T.set(k,e);return add.call(this,g,h,o)};
     World.prototype.add=add;
     const a=[...T].sort((x,y)=>y[1].t-x[1].t).slice(0,22);let tot=0;for(const v of T.values())tot+=v.t;return{tot,top:a.map(([k,v])=>k+' n='+v.n+' tris='+v.t)}})()"""))
    b.close()
