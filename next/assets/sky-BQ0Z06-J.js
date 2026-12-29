import{a as e}from"./abstractEngine.pure-BPYSh2P9.js";import{L as t,rt as n,tt as r}from"./character-BzZIOh2c.js";import{o as i}from"./math.vector.pure-BsNuQr7F.js";import"./math.vector-BQOPw4YM.js";var a={horizon:[.93,.84,.74],mid:[.58,.71,.88],top:[.22,.38,.68],glow:[1,.82,.55],ground:[.4,.38,.3],cloudCover:.22},o=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},s=(e,t,n)=>[e[0]+(t[0]-e[0])*n,e[1]+(t[1]-e[1])*n,e[2]+(t[2]-e[2])*n];function c(e,t,n,r){let i=Math.max(0,t),c=s(a.horizon,a.mid,o(0,.22,i));c=s(c,a.top,o(.22,.95,i)),t>.02&&(c=s(c,[.9,.89,.9],a.cloudCover*.88*o(.02,.16,t)));let l=Math.max(0,-(e*r.x+t*r.y+n*r.z))**8*.32;return c=[c[0]+a.glow[0]*l,c[1]+a.glow[1]*l,c[2]+a.glow[2]*l],t<0&&(c=s(a.horizon,a.ground,o(0,-.2,t))),c}function l(e){let t=[0,0,0];for(let n=0;n<32;n++){let r=n/32*6.2832,i=c(Math.cos(r),.015,Math.sin(r),e);t[0]+=i[0]/32,t[1]+=i[1]/32,t[2]+=i[2]/32}return t}e.ShadersStore.skyVertexShader=`precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 vDir;
void main(){vDir=position;vec4 p=worldViewProjection*vec4(position,1.);gl_Position=p.xyww;}`,e.ShadersStore.skyFragmentShader=`precision highp float;varying vec3 vDir;uniform vec3 sunDir;uniform vec3 haze;uniform float time;
uniform vec3 cHorizon,cMid,cTop,cGlow,cGround,cCloudLit,cCloudShade;uniform float uAurora,uStars,uDisc;uniform sampler2D uN;
// 0.43: the noise is ONE texture read now (a 64 x 64 random picture, smoothly sampled): same clouds, a fraction of the work
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){return texture2D(uN,(p+.5)/64.).r;}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<OCT;i++){v+=a*n2(p);p=p*2.03+vec2(17.,9.);a*=.5;}return v;}
float cloud(vec2 uv){float b=n2(uv*.55)*.65+n2(uv*1.1+3.1)*.35;return b+(fbm(uv*2.6)-.5)*.22;}   // big puffs + a little edge detail
void main(){vec3 d=normalize(vDir);float h=clamp(d.y,0.,1.);
 vec3 c=mix(cHorizon,cMid,smoothstep(0.,.22,h));c=mix(c,cTop,smoothstep(.22,.95,h));
 float s=max(dot(d,-sunDir),0.);
 // stars (night): a fixed field, twinkling slowly, fading toward the horizon
 if(uStars>0.&&d.y>0.){vec2 g=d.xz/(d.y+.35)*60.;vec2 id=floor(g);float r=h2(id);float st=step(.985,r)*smoothstep(.5,0.,length(fract(g)-.5))*(.6+.4*sin(time*1.7+r*40.));c+=vec3(.85,.95,1.)*st*uStars*smoothstep(.05,.3,d.y);}
 // the Signal aurora: two soft ribbons, slowly bending
 if(uAurora>0.&&d.y>.05){float a=0.;for(int k=0;k<2;k++){float fk=float(k);
   float y=.42+fk*.16+.07*sin(d.x*2.3+time*.05+fk*2.)+.04*sin(d.z*4.1-time*.08);
   float band=exp(-pow((d.y-y)*(13.-fk*3.),2.));a+=band*(.25+.75*n2(vec2(d.x*7.+time*.1,fk*7.+d.z*3.)))*(.6+.4*n2(vec2(d.x*38.-time*.2,d.z*38.)));}   // (0.43: hangs in folds, was a solid band)
  c+=mix(vec3(.37,.95,.85),vec3(.55,1.,.75),.5+.5*sin(d.x*3.+time*.03))*a*.40*uAurora;}
 // ---- 0.43 WHAT IS OUT THERE. Three quiet things, all behind the clouds, none of them explained:
 //  THE NEIGHBOUR: a ringed world, enormous and pale, like a moon left up in daylight. By night you can see its weather
 //  THE THREAD:    one hair of light standing on the horizon and going up until you lose it. Now and then something climbs it
 //  THE SLOW STAR: at dusk and at night, one star that isn't fixed
 float veil=0.;const vec3 PD=vec3(-.772,.452,-.447);float pz=dot(d,PD);
 if(pz>.8){vec3 PU=normalize(cross(vec3(0.,1.,0.),PD)),PV=cross(PD,PU);vec2 q=vec2(dot(d,PU),dot(d,PV))/.205;float tl=.38;q=mat2(cos(tl),-sin(tl),sin(tl),cos(tl))*q;
  float r=length(q),aa=.012;vec3 L=-sunDir,l=vec3(dot(L,PU),dot(L,PV),-dot(L,PD)*.35+.25);l.xy=mat2(cos(tl),-sin(tl),sin(tl),cos(tl))*l.xy;l=normalize(l);
  float disc=1.-smoothstep(1.-aa,1.+aa,r);vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));float lit=smoothstep(-.15,.75,dot(n,l));
  float lat=q.y+.05*sin(q.x*3.+2.);float band=n2(vec2(lat*9.+3.,q.x*.7+time*.004))*.6+n2(vec2(lat*23.,q.x*1.3+7.))*.4;
  vec2 e=vec2(q.x,q.y/.24);float rr=length(e),ring=smoothstep(1.32,1.36,rr)*(1.-smoothstep(2.12,2.2,rr))*(.45+.55*n2(vec2(rr*26.,1.)))*(1.-.75*smoothstep(.03,.0,abs(rr-1.78)));
  float front=step(q.y,0.);ring*=max(1.-disc,front);float shadeR=1.-.55*disc*front;
  vec3 pc=mix(vec3(.80,.90,.98),vec3(.98,.90,.80),band),day=mix(c,vec3(1.,.985,.95),.72),pl=mix(day,pc*.75,uStars*.8);
  float air=smoothstep(.05,.40,d.y);                                              // low down, the haze takes it
  float k=mix(.62,.85,uStars)*air;c=mix(c,mix(c*(.90-.47*uStars),pl*(.80+.20*band),lit),disc*k);
  c=mix(c,mix(day,vec3(.75,.86,.92)*.8,uStars*.8)*shadeR,ring*k*.9);
  veil=max(disc,ring)*air*.55;
  c+=vec3(.5,.8,.85)*exp(-abs(r-1.)*26.)*smoothstep(.0,.8,dot(normalize(vec3(q,.2)),l))*.10*k;}   // its thin air, on the sunlit edge
 {const vec3 TA=vec3(-.551,0.,.834);float side=dot(d,vec3(-TA.z,0.,TA.x));
  if(abs(side)<.02&&dot(d,TA)>0.){float up=smoothstep(.0,.06,d.y)*(1.-smoothstep(.45,.98,d.y));c+=mix(vec3(.9,1.,1.),vec3(.45,.95,.88),uStars)*(1.-smoothstep(.0005,.0021,abs(side)))*up*mix(.42,.6,uStars);
   float at=fract(time/95.)*1.05;c+=vec3(1.,.93,.75)*exp(-pow(length(vec2(side,d.y-at))/.0036,2.))*up*1.2;}}
 if(uStars>.05){float a=time*.012+1.;vec3 w=normalize(vec3(cos(a)*.8,.62+.1*sin(a*1.7),sin(a)*.8));c+=vec3(.95,1.,1.)*smoothstep(.99998,.999995,dot(d,w))*uStars*1.4;
  vec2 mv=vec2(dot(d,vec3(.36,.48,.80)),dot(d,vec3(-.80,.60,0.)));float mw=exp(-mv.x*mv.x*16.)*(.35+.9*n2(mv*vec2(9.,5.)+3.)*n2(mv*21.));c+=mix(vec3(.20,.42,.52),vec3(.55,.42,.50),n2(mv*4.))*mw*uStars*.34*smoothstep(.02,.35,d.y);}   // the band of a galaxy, faint
 // high, thin streaks, like one pull of a dry brush
 if(d.y>.08){vec2 hv=d.xz/(d.y+.25);float st=n2(vec2(hv.x*.9+hv.y*.35+time*.002,hv.y*5.5-hv.x*1.1)*1.6)*n2(hv*1.3+9.);c=mix(c,mix(c,cCloudLit,.75),(1.-veil)*smoothstep(.34,.66,st)*.34*smoothstep(.08,.4,d.y)*(1.-.6*uStars));}
 // clouds: a flat layer above you, drifting
 if(d.y>.02){vec2 uv=d.xz/(d.y+.12)*.9+vec2(time*.004,time*.0015);
  float far=1.-smoothstep(.04,.35,d.y);                                         // near the horizon = far away
  float sh=cloud(uv)-.06-veil*.10;float edge=mix(.11,.035,far);float cl=smoothstep(.55-edge,.55+edge,sh);
  float lit=clamp((sh-cloud(uv-sunDir.xz*.18))*4.+.55,0.,1.);                   // brighter on the side the sun is on
  vec3 cc=mix(cCloudShade,cCloudLit,lit)+cGlow*pow(s,4.)*.25;
  cc+=cCloudLit*smoothstep(.55+edge,.55-edge*.2,sh)*cl*.25;                     // light through the thin edges
  c=mix(c,cc,cl*smoothstep(.02,.12,d.y)*.92*(1.-veil*.5));}
 c+=cGlow*(pow(s,8.)*.32*uDisc+pow(s,500.)*1.6*uDisc);                          // glow + disc (sun, or a softer moon)
 c=mix(c,haze,(1.-smoothstep(0.,.05,d.y))*.85);                                // the horizon melts into the haze
 if(d.y<0.)c=mix(haze,cGround,smoothstep(0.,-.2,d.y));
 gl_FragColor=vec4(c,1.);}`;function u(e,o,s){let c=t(`sky`,{diameter:400,segments:16,sideOrientation:1},e),u=new r(`sky`,e,{vertex:`sky`,fragment:`sky`},{attributes:[`position`],uniforms:[`worldViewProjection`,`sunDir`,`haze`,`time`,`uAurora`,`uStars`,`uDisc`,`cHorizon`,`cMid`,`cTop`,`cGlow`,`cGround`,`cCloudLit`,`cCloudShade`],samplers:[`uN`],defines:[`#define OCT `+(s&&s.phone?2:4)]});{let t=new Uint8Array(16384),r=5;for(let e=0;e<t.length;e++)r=r*16807%0x7fffffff,t[e]=r&255;let i=n.CreateRGBATexture(t,64,64,e,!1,!1,2);i.wrapU=i.wrapV=1,u.setTexture(`uN`,i)}u.backFaceCulling=!1,u.disableDepthWrite=!0,u.fogEnabled=!1;let d=e=>new i(e[0],e[1],e[2]),f=o.direction.normalizeToNew(),p=e=>{f=o.direction.normalizeToNew(),u.setVector3(`sunDir`,f),u.setVector3(`cHorizon`,d(e.horizon)),u.setVector3(`cMid`,d(e.mid)),u.setVector3(`cTop`,d(e.top)),u.setVector3(`cGlow`,d(e.glow)),u.setVector3(`cGround`,d(e.ground)),u.setVector3(`cCloudLit`,d(e.cloudLit||[1,.97,.92])),u.setVector3(`cCloudShade`,d(e.cloudShade||[.72,.76,.85])),u.setFloat(`uAurora`,e.aurora||0),u.setFloat(`uStars`,e.stars||0),u.setFloat(`uDisc`,e.disc??1);let t=l(f);u.setVector3(`haze`,d(t))};p(a);let m=0;return e.onBeforeRenderObservable.add(()=>{m+=e.getEngine().getDeltaTime()/1e3,u.setFloat(`time`,m)}),c.material=u,c.isPickable=!1,c.infiniteDistance=!0,c.renderingGroupId=0,c.applyFog=!1,c.set=p,c.haze=()=>l(f),c}new i(.86,.78,.7);export{c as i,l as n,u as r,a as t};