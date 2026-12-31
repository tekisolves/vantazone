// HENA'S SKIN: every shader she wears. One light for all of them, the same soft painted ramp the Runner has (style/toon.js), so she belongs in his world.
// She has no texture pictures and no bones in a file. She is a CURVE (Serpent.js works it out each frame) and everything on her asks the curve where it is.
// That is why she can bend anywhere without a crease.
//   BODY     a tube round the curve: overlapping scales, broad belly plates, a gold seam
//   HEAD     the sculpted head (tools/beast/hena/sculpt.py): jaw, eyelids, brows and lips move in the shader
//   LIMB     legs, whiskers and paws, each round its own small curve
//   FEATHER  every feather is a ribbon that follows HER path, so the mane streams along her neck instead of through it
// INK draws the outline (style/ink.js: thin in the light, heavy in the shade). AURA is a faint skin of light a hand above her.
// MOOD: two sets of colours, `palA` (before) and `palB` (now), and `sweep`: the new one runs down her from nose to tail.
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PEN } from '../../style/ink.js';

export const GROW = 1.35;                                                 // her size. Everything on her is measured in this, so one number makes her bigger or smaller
export const LONG = 1.5;                                                  // how much LONGER she is for the same thickness, head and legs (1 = the first Hena, 62 m)
export const METRES = 46 * GROW * LONG;                                   // from the skull to the last feather
export const JOINTS = 44, CHAIN = 7, CHAINS = 6, PAW = [1.22 * GROW, 1.12 * GROW];                          // joints along her; joints in each leg or whisker; 4 legs and 2 whiskers
export const COLOURS = ['back', 'side', 'belly', 'gold', 'tip', 'aura'];  // the order of a mood's colours

const S = Effect.ShadersStore;
export const COMMON = `precision highp float;precision highp int;
uniform mat4 viewProjection;uniform vec3 eye;uniform float t;uniform vec2 charge,guard;uniform float slam;
// GUARD: her scales stand up and lock, in a wave from head to tail. guard = (how far the wave has got, how strong). fury keeps them half raised
float flare(float s){float e=(s-guard.x)*8.;return min(1.15,guard.y*(exp(-e*e)*.75+.50*smoothstep(guard.x+.02,guard.x-.10,s))+smoothstep(charge.x-.03,charge.x+.05,s)*charge.y*.80*(1.-slam));}
float lit_(float s){return smoothstep(charge.x-.03,charge.x+.05,s)*charge.y;}   // has the charge climbed past here yet?
#define NJ ${JOINTS}
uniform vec4 sp[NJ];uniform vec3 su[NJ];                                    // the curve: where, how thick (w), and which way is up
vec3 cr(vec3 a,vec3 b,vec3 c,vec3 d,float f){return .5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f*f+(3.*b-a-3.*c+d)*f*f*f);}
vec3 crd(vec3 a,vec3 b,vec3 c,vec3 d,float f){return .5*((c-a)+2.*(2.*a-5.*b+4.*c-d)*f+3.*(3.*b-a-3.*c+d)*f*f);}
void spine(float s,out vec3 P,out vec3 T,out vec3 U,out float r){float x=clamp(s,0.,1.)*float(NJ-1);int i=int(min(floor(x),float(NJ-2)));float f=x-float(i);
 vec3 a=sp[max(i-1,0)].xyz,b=sp[i].xyz,c=sp[i+1].xyz,d=sp[min(i+2,NJ-1)].xyz;if(i==0)a=2.*b-c;if(i==NJ-2)d=2.*c-b;
 P=cr(a,b,c,d,f);T=normalize(crd(a,b,c,d,f)+1e-6);r=mix(sp[i].w,sp[i+1].w,f);vec3 u=mix(su[i],su[i+1],f);U=normalize(u-T*dot(u,T));if(s>1.)P+=T*(s-1.)*float(NJ-1)*length(c-b);}
`;
// the light, the mood's colours, gold, scales: what every part is painted with
import { INKED as PAINTED } from '../../style/caps.js';
const OLD_PAINT = `precision highp float;
uniform vec3 eye,sunDir,sunCol,skyCol,groundCol,fogCol,orbAt,orbCol;uniform vec4 fogR;uniform float t,sweep,glow,wet;uniform vec3 palA[6],palB[6];uniform vec2 charge,guard;
varying vec3 vP,vN;varying vec4 vA;varying vec3 vL;
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float moodK,moodEdge;vec2 flowAt;                                       // flowAt: where on her this is, so the gold can run along her body and not through the air
void mood(float s){flowAt=vec2(s*${METRES.toFixed(1)},vA.y);float w=.20,j=s+.03*sin(vP.x*3.+vP.y*2.);moodK=1.-smoothstep(sweep-w,sweep,j);moodEdge=4.*moodK*(1.-moodK);}
vec3 pal(int i){return mix(palA[i],palB[i],moodK);}
// THE CHARGE: before the Great Cleanse her power climbs from the tail to the head, plate by plate. charge = (how far it has got, how strong)
vec3 surge(float s){float on=smoothstep(charge.x-.02,charge.x+.03,s),e=(s-charge.x)*17.;float g=(s-guard.x)*13.;return mix(pal(5),vec3(.75,.95,1.),.25)*(charge.y*(on*(.55+.25*sin(s*40.+t*9.))+1.5*exp(-e*e))+guard.y*.75*exp(-g*g));}
// three soft tones: cool shade, middle, warm light. ao = baked shade
vec3 lit(vec3 alb,vec3 N,float ao,vec3 V){float h=dot(N,sunDir)*.5+.5-(1.-ao)*.34;vec3 key=smoothstep(vec3(.36,.40,.43),vec3(.80,.78,.76),vec3(h))*mix(.72,1.06,smoothstep(.6,1.,h));
 float up=N.y*.5+.5;vec3 amb=mix(groundCol,skyCol,up*up*(3.-2.*up))*mix(vec3(.42,.46,.56),vec3(1.),ao);vec3 c=alb*(amb+sunCol*key);
 vec3 d=orbAt-vP;float l=length(d);c+=alb*orbCol*(max(0.,dot(N,d/l))*.75+.25)*1.5/(1.+l*l*.22);                    // the orb's own light falls on her
 return c;}
// pearl: a soft shine that turns from cool to warm as she moves. Wide and quiet, never a hot white dot
vec3 pearl(vec3 N,vec3 V,float ao){/*PEARL*/vec3 H=normalize(sunDir+V);float f=1.-max(dot(N,V),0.),s=pow(max(dot(N,H),0.),mix(18.,46.,wet))*mix(.16,.34,wet);vec3 tint=mix(vec3(1.,.95,.88),vec3(.80,.92,1.10),clamp(f*1.7,0.,1.));return tint*(s+.10*f*f*f*(N.y*.5+.6))*ao+pal(5)*pow(f,5.)*(.05+.34*max(0.,glow-.3));}         // (and with her power up, her own light along every edge)
// GOLD: real metal. It has almost no colour of its own, only what it mirrors: a dark ground, a hard bright horizon, a paler sky. On top of that it is still liquid:
// slow bright folds run down her from the head, and in each fold there is a thread of vanta. She is never not connected to it
vec3 gold(vec3 N,vec3 V,float ao,float pw){vec3 g=pal(3),R=reflect(-V,N);float y=R.y,hor=smoothstep(-.22,.04,y)*(1.-smoothstep(.06,.50,y)),spec=pow(max(dot(R,sunDir),0.),36.),fr=pow(1.-max(dot(N,V),0.),4.);
 float b=.09+.20*smoothstep(-1.,-.15,y)+.80*hor+.40*smoothstep(.40,1.,y);vec3 L=sunCol*.80+skyCol*.62;vec3 c=g*b*L*mix(.5,1.,ao)+mix(g,vec3(1.,.96,.86),.55)*(spec*1.5+fr*.35)*L;
 float q=flowAt.x-t*1.35,w=noise(vec2(q*.55,flowAt.y*1.7+3.)),f=noise(vec2(q*1.15+w*2.6,flowAt.y*2.6+w*1.8)),fold=smoothstep(.56,.80,f),thread=1.-smoothstep(.0,.045,abs(f-.60));
 return c*(.80+.9*fold)+g*fold*(.10+.55*glow)*L+g*pw*(.22+glow*.8)+pal(5)*thread*(.10+.85*glow)+surge(flowAt.x/${METRES.toFixed(1)})*.8;}
// TATTOOS: gold vanta under the skin, a running scroll of vines, curls and dots. p = metres along her, metres round her. Out: x the line, y its soft glow
vec2 curl_(vec2 q,float r,float w){float l=length(q),a=atan(q.y,q.x),n=log(max(l,.001)/r)*1.15,f=abs(fract(a/6.28318-n)-.5),d=(.5-f)*l*3.6;float in_=smoothstep(r*1.02,r*.94,l)*smoothstep(r*.06,r*.16,l);return vec2(d-w*(.35+.65*l/r),in_);}
vec2 tattoo(vec2 p,float size){float L=5.2*size,c=floor(p.x/L),x=(fract(p.x/L)-.5)*L,sg=mod(c,2.)<.5?1.:-1.,aa=fwidth(p.x)+fwidth(p.y)+.003;p.y*=1.;vec2 o=vec2(1.,0.);
 float y=p.y-sg*.34*size*cos(3.14159*x/L)*1.;float d=abs(y)-.062*size*(.45+.55*cos(6.28318*x/L*.5));                       // the vine: thick in the middle of each bend, thin where it crosses over
 vec2 a=curl_(vec2(x-.55*size,(p.y+sg*.22*size)*sg),.70*size,.115*size),b=curl_(vec2(-(x+1.05*size),(p.y+sg*.02*size)*sg),.48*size,.085*size);
 float line=1.-smoothstep(0.,aa,d),soft=exp(-max(d,0.)*9./size);line=max(line,(1.-smoothstep(0.,aa,a.x))*a.y);line=max(line,(1.-smoothstep(0.,aa,b.x))*b.y);soft=max(soft,max(exp(-max(a.x,0.)*9./size)*a.y,exp(-max(b.x,0.)*9./size)*b.y));
 for(int i=0;i<3;i++){float f=float(i),e=length(vec2(x-(1.35+.34*f)*size,p.y-sg*(.10-.10*f)*size))-(.085-.02*f)*size;line=max(line,1.-smoothstep(0.,aa,e));soft=max(soft,exp(-max(e,0.)*10./size));}
 return vec2(line*(1.-smoothstep(.05,.30,aa)*.6),soft);}
// how bright they burn: a slow heartbeat (two beats and a rest) that starts at her head and runs to the tail. Never quite out
float beat(float s){float x=fract(t*.30-s*1.7);return .30+1.25*exp(-pow((x-.12)*13.,2.))+.80*exp(-pow((x-.30)*13.,2.));}
vec3 inked(vec3 col,vec2 k,float s,vec3 N,vec3 V,float ao){vec3 g=mix(pal(3),vec3(1.,.62,.10),.55);float b=beat(s)*(.75+.6*glow);col=mix(col,gold(N,V,ao,.0)*1.05,k.x*.92);return col+g*(k.x*b*1.15+k.y*b*.20)+surge(s)*k.x;}
// overlapping scales. p = (round her, along her), one unit = one scale. Out: x how near its edge, y the shadow it lies in, z which one, w its slope
vec4 scales(vec2 p,out vec2 slope){float r=floor(p.y);vec4 o=vec4(1.,1.,0.,0.);slope=vec2(0.);for(int k=0;k<2;k++){float row=r-1.+float(k),off=mod(row,2.)*.5,cx=floor(p.x-off)+.5+off;vec2 e=vec2((p.x-cx)/.60,(p.y-row)/1.42);float l=length(e);
  if(l<1.){slope=vec2(e.x*.55,-.55+e.y*.9);return vec4(l,o.y,hash(vec2(cx,row)),e.y);}o.y=min(o.y,smoothstep(1.,1.32,l));}return vec4(1.,.35,0.,1.);}
vec3 haze(vec3 c){float d=distance(vP,eye);c=mix(c,fogCol,smoothstep(fogR.x,fogR.y,d)*fogR.z);return c;}
vec4 show(vec3 c,float a){return vec4(pow(max(haze(c),0.),vec3(.4545)),a);}
`;
// PAINTED INK. The same skin, scales, gold and markings, in the light of the painted street: a warm low sun, a cool shade, and a brushed edge between them that glows a little.
// The brush lies along her (flowAt), so it moves with her and never swims. Gold is old gold: it gives back the sun, it doesn't shine by itself. What still glows is the thread of vanta in it
const repaint = s => { const go = (a, b) => { const was = s; s = s.replace(a, b); if (s === was) throw new Error('skin.js: could not repaint ' + String(a).slice(0, 60)); };
  go(/vec3 lit\(vec3 alb,vec3 N,float ao,vec3 V\)\{[\s\S]*?vec3 c=alb\*\(amb\+sunCol\*key\);/, `float brush_(){vec2 q=vec2(flowAt.x*.55,flowAt.y*3.2);return noise(q*vec2(.9,5.))*.6+noise(q*vec2(2.1,13.)+7.)*.4;}
float pool_(){return noise(flowAt*vec2(.31,1.1)+3.)*.6+noise(flowAt*vec2(.9,2.7)+11.)*.4;}
vec3 lit(vec3 alb,vec3 N,float ao,vec3 V){float br=brush_(),h=dot(N,sunDir)*.5+.5-(1.-ao)*.30+(br-.5)*.15;float a=smoothstep(.47,.60,h),b=smoothstep(.70,.98,h);alb*=1.+(pool_()-.5)*.44+(br-.5)*.26;
 vec3 amb=mix(groundCol,skyCol,N.y*.5+.5)*mix(.36,1.,ao);vec3 c=alb*(amb+sunCol*a*(.64+.36*b)*mix(.55,1.,ao));c+=alb*sunCol*vec3(1.,.42,.22)*.14*exp(-pow((a-.5)*3.4,2.));`);
  go('/*PEARL*/', 'ao*=.38;'); go('return tint*(s+.10*f*f*f*(N.y*.5+.6))*ao+pal(5)*pow(f,5.)*(.05+', 'return tint*sunCol*.6*(s+.10*f*f*f*(N.y*.5+.6))*ao+pal(5)*pow(f,5.)*(.015+');
  go('vec3 L=sunCol*.80+skyCol*.62;', 'vec3 L=(sunCol*.46*smoothstep(-.25,.55,dot(N,sunDir))+skyCol*.62)*(.80+.40*brush_());');
  go('c*(.80+.9*fold)+g*fold*(.10+.55*glow)*L+g*pw*(.22+glow*.8)', 'c*(.80+.5*fold)+g*fold*(.05+.45*glow)*L+g*pw*(.04+glow*.45)');
  go('return col+g*(k.x*b*1.15+k.y*b*.20)', 'return col+g*(k.x*b*.30+k.y*b*.045)*(.5+1.6*glow)');
  go('c=mix(c,fogCol,smoothstep(fogR.x,fogR.y,d)*fogR.z)', 'vec3 hz=mix(fogCol,vec3(.773,.530,.297)*max(.15,dot(fogCol,vec3(2.6))),.75*pow(max(dot(normalize(vP-eye),sunDir),0.),2.2));c=mix(c,hz,smoothstep(fogR.x,fogR.y,d)*fogR.z)');
  return s; };
export const PAINT = PAINTED ? repaint(OLD_PAINT) : OLD_PAINT;
const INKED = PAINTED ? '{gl_FragColor=show(vec3(.0060,.0062,.0100),1.);return;}' : `{vec3 N0=normalize(vN);gl_FragColor=show(mix(pal(0),pal(1)*.5,.4)*.22,1.);return;}`;
const PENV = PEN + `vec3 pen(vec3 P,vec3 N,vec3 o){float d=(viewProjection*vec4(P,1.)).w;return P+N*inkPen(N,d,o)*INKW;}`;
const AURAV = `P+=N*(.10+.10*sin(P.x*1.3+t*1.4)*sin(P.y*1.7-t*1.1)+.05);`;
const AURAF = `{vec3 V=normalize(eye-vP);float f=1.-abs(dot(normalize(vN),V)),k=smoothstep(.25,.75,f)*(1.-smoothstep(.80,1.,f)),n=noise(vec2(vP.x+vP.z,vP.y)*1.1+vec2(0.,-t*.9)),m=noise(vec2(vP.x-vP.z,vP.y)*2.6+vec2(t*.4,-t*1.7));float a=k*(.25+.95*n*m*1.6)*aura;vec3 c=pal(5)*a*(1.+moodEdge*2.);gl_FragColor=vec4(c*(1.-smoothstep(fogR.x,fogR.y,distance(vP,eye))),0.);return;}`;

// ---- BODY. ring = (where along her 0..1, angle round her: 0 = the top of her back, how wide, how far along in scales)
S.henaBodyVertexShader = COMMON + PENV + `attribute vec3 position;attribute vec4 ring;varying vec3 vP,vN;varying vec4 vA;varying vec3 vL;uniform vec2 breath;
void main(){vec3 P,T,U;float r;spine(ring.x,P,T,U,r);vec3 R=cross(U,T);float c=cos(ring.y),s=sin(ring.y);
 float belly=smoothstep(-.35,-1.,c),ridge=pow(max(c,0.),10.);r*=1.+breath.x*exp(-pow((ring.x-breath.y)*9.,2.))-.10*belly+.10*ridge;        // she breathes, a slow swell in the chest
 vec3 N=normalize(U*c*(1.+.15*belly)+R*s-T*ring.z);P+=(U*c+R*s*.94)*r;vA=vec4(ring.x,ring.y,ring.w,r);vL=T;
#ifdef INK
 P=pen(P,N,vec3(ring.xyw));
#endif
#ifdef AURA
 ${AURAV}
#endif
 vP=P;vN=N;gl_Position=viewProjection*vec4(P,1.);}`;
S.henaBodyFragmentShader = PAINT + `uniform float round_,aura,chest;
void main(){mood(vA.x);
#ifdef INK
 ${INKED}
#endif
#ifdef AURA
 ${AURAF}
#endif
 vec3 N=normalize(vN),V=normalize(eye-vP),T=normalize(vL),R=normalize(cross(N,T));float a=abs(vA.y),c=cos(a);
 float belly=smoothstep(-.50,-.56,c),top=smoothstep(.15,1.,c);
 vec2 uv=vec2(vA.y/6.28318*round_,vA.z),sl;vec4 k=scales(uv,sl);vec2 fw=fwidth(uv);float seen=1.-smoothstep(.22,.62,max(fw.x,fw.y));
 // belly: broad plates that overlap towards the tail
 float pv=vA.z*.36,pf=fract(pv),pw=fwidth(pv),plate=smoothstep(0.,.16,pf)*(1.-.0*pf),pseen=1.-smoothstep(.15,.5,pw);
 vec3 n=normalize(N+(R*sl.x+T*sl.y*-1.)*.52*seen*(1.-belly)-T*(pf-.5)*.55*belly*pseen);
 vec3 back=pal(0),side=pal(1),bel=pal(2);float grad=smoothstep(-.42,.92,c+.16*(k.z-.5)*seen+.12*sin(vA.x*46.));
 vec3 alb=mix(side,back,grad*grad*(3.-2.*grad));alb=mix(alb,pal(4),.35*smoothstep(.72,1.,vA.x)*(1.-belly));alb*=1.+(k.z-.5)*.13*seen;
 float ed=smoothstep(.78,.97,k.x)*seen;alb=mix(alb,alb*mix(1.24,.80,top),ed*.5);                                         // each scale is a little paler at its rim
 float ao=mix(1.,.52+.48*k.y,seen*(1.-belly))*mix(1.,.62+.38*c,.0);ao*=mix(1.,.55+.45*plate,belly*pseen);ao*=.80+.20*smoothstep(-1.,.1,N.y);
 alb=mix(alb,bel*(.93+.07*sin(pf*6.28)),belly);
 vec3 col=lit(alb,n,ao,V)+pearl(n,V,ao)*(1.-.4*belly)*mix(vec3(1.),pal(1)+.35,.5);
 // GOLD: the rims of the scales along her back, a fine seam where back meets belly, and a light that travels down both
 float run=pow(.5+.5*sin(vA.x*30.-t*1.7),8.),rim=smoothstep(.80,.90,k.x)*seen*smoothstep(.55,.86,c+.10*k.z),seam=(1.-smoothstep(.018,.034+fwidth(c),abs(c+.53)))*(.55+.45*smoothstep(.5,.2,abs(fract(vA.z*.5)-.5)));
 float g=max(rim*(.55+.45*k.z),seam);float far=1.-seen;g=max(g,far*.16*smoothstep(.7,1.,c));col=mix(col,gold(n,V,ao,run*.9+.15+moodEdge*1.5),g);
 float flank=smoothstep(-.44,-.30,c)*smoothstep(.56,.40,c)*smoothstep(.015,.05,vA.x)*smoothstep(.93,.84,vA.x);if(flank>0.)col=inked(col,tattoo(vec2(vA.x*${METRES.toFixed(1)},(a-1.42)*vA.w),clamp(vA.w*.92,.25,1.1))*flank,vA.x,n,V,ao);
 col+=pal(3)*moodEdge*.22*(ed+.15);{float hot=exp(-pow((vA.x-.17)*11.,2.))*chest*chest*smoothstep(.45,-.55,c);col+=pal(5)*hot*(.16+1.2*(1.-smoothstep(.0,.13,min(pf,1.-pf)))*belly+.5*ed);}                    // the fire is already in there: it shows between the plates of her chest
 col+=surge(vA.x)*(.10+.75*ed*smoothstep(-.1,.7,c)+.9*seam);                      // light comes up between the scales
 gl_FragColor=show(col,1.);}`;

// ---- HEAD. face (snarl, brow inside, brow outside, mouth corner) and part (jaw, upper lid, lower lid) say how much each corner joins in
S.henaHeadVertexShader = COMMON + PENV + `attribute vec3 position,normal,part;attribute vec4 a,face;varying vec3 vP,vN;varying vec4 vA;varying vec3 vL;uniform mat4 head;uniform vec4 mv;uniform vec4 lids;uniform float jawA;uniform vec3 eyeAt,eyeOut;
vec3 spin(vec3 p,vec3 ax,float g){return p*cos(g)+cross(ax,p)*sin(g)+ax*dot(ax,p)*(1.-cos(g));}
void main(){vec3 p=position,n=normal;float sd=p.x<0.?-1.:1.;
 float j=jawA*part.x;if(part.x>.001){vec3 h=vec3(0.,-.08,.28);p=h+spin(p-h,vec3(1.,0.,0.),j);n=spin(n,vec3(1.,0.,0.),j);}
 if(part.y+part.z>.5){vec3 c=vec3(eyeAt.x*sd,eyeAt.y,eyeAt.z),o=normalize(vec3(eyeOut.x*sd,eyeOut.y,eyeOut.z)),ax=normalize(cross(vec3(0.,1.,0.),o));float open=sd>0.?lids.x:lids.y,low=lids.z,g=part.y>.5?.62-open*1.45:.80-low*1.15;p=c+spin(p-c,ax,g);n=spin(n,ax,g);
   float tl=lids.w*sd*(part.y);p=c+spin(p-c,o,tl);}                       // (the upper lid can also tilt: that alone reads as gentle or stern)
 float wr=face.x*mv.x;p+=vec3(sd*.018,.082,-.05)*wr+vec3(0.,.018*sin(p.z*42.),0.)*wr;                     // a lifted lip, and the wrinkles that come with it
 p+=vec3(-sd*.03,-.075,.02)*face.y*mv.y+vec3(sd*.01,.075,-.03)*face.z*mv.z;p+=vec3(sd*.02,.055,-.09)*face.w*mv.w;
 vec3 P=(head*vec4(p,1.)).xyz,N=normalize(mat3(head)*n);vA=a;vL=p;
#ifdef INK
 P=pen(P,N,position);
#endif
#ifdef AURA
 ${AURAV}
#endif
 vP=P;vN=N;gl_Position=viewProjection*vec4(P,1.);}`;
S.henaHeadFragmentShader = PAINT + `uniform float aura,fury;uniform vec4 mv;uniform vec3 eyeAt;
void main(){mood(-.12-vL.z*.04);flowAt=vec2(-vL.z*3.4-vL.y*1.2,abs(vL.x)*3.+vL.y*1.5);
#ifdef INK
 if(vA.y>2.5&&vA.y<3.5||vA.y<.5&&vA.w>.3)discard;
 ${INKED}
#endif
#ifdef AURA
 ${AURAF}
#endif
 vec3 N=normalize(vN),V=normalize(eye-vP);if(dot(N,V)<-.2)N=-N;float ao=vA.x,kind=floor(vA.y+.5);vec3 L=vL;float ax=abs(L.x);vec3 col;
 if(kind<.5||kind>3.5){float lipK=kind<.5?vA.z:0.,inK=kind<.5?vA.w:0.;
  // where the blue lies: over the crown and the cheeks, running out along the bridge of the nose to a point. Muzzle and throat are pearl
  float crown=smoothstep(1.95,-.1,L.z+ax*1.1-(L.y-.3)*.9),under=smoothstep(-.02,.20,L.y+.10*L.z*step(L.z,.6)),line=smoothstep(.20,.09,ax+.03*L.z)*smoothstep(2.35,1.1,L.z)*smoothstep(.2,.3,L.y);
  vec3 alb=mix(pal(2),pal(1),smoothstep(.0,.42,L.y)*.75);alb=mix(alb,pal(0),clamp(crown*crown*crown*under*1.15+line*.62,0.,1.)*.94);
  // the dark line round her eyes, swept back to a point: it is what makes her look awake, old and beautiful
  vec2 q=vec2((L.z-eyeAt.z)/.30,(L.y-eyeAt.y+.10*(L.z-eyeAt.z))/.17);float el=length(q),wing=smoothstep(.055,.0,abs(L.y-eyeAt.y-.02-.28*(eyeAt.z-L.z)))*0.+smoothstep(.030+.05*(L.z-.25),.0,abs(L.y-eyeAt.y-.04-.22*(.72-L.z)))*smoothstep(.22,.40,L.z)*smoothstep(.80,.68,L.z);
  float kohl=max(smoothstep(1.02,.86,el),wing)*step(.2,ax)*(kind<.5?1.:0.);
  vec2 uv=vec2(atan(L.x,L.y+.12)*7.6,-L.z*7.5+ax*2.4),sl;vec4 k=scales(uv,sl);vec2 fw=fwidth(uv);float bridge=smoothstep(.21,.13,ax+.03*L.z)*smoothstep(.22,.32,L.y)*smoothstep(.75,1.05,L.z)*(1.-lipK);if(bridge>.01){float pv=L.z*4.6-ax*ax*16.;uv=vec2(.5,-pv);float q0=fract(-pv);k=vec4(1.-q0*.0-smoothstep(.0,.22,q0)*.45,smoothstep(0.,.35,q0),hash(vec2(floor(-pv),3.)),0.);sl=vec2(0.,.5-q0);fw=fwidth(uv);}float seen=(1.-smoothstep(.2,.55,max(fw.x,fw.y)))*step(kind,.5)*max(smoothstep(1.75,.7,L.z),bridge)*(1.-kohl)*(1.-lipK);
  vec3 T=normalize(cross(N,vec3(1.,.01,0.)));vec3 n=normalize(N+(cross(N,T)*sl.x-T*sl.y)*.26*seen);
  alb*=1.+(k.z-.5)*.10*seen;ao*=mix(1.,.72+.28*k.y,seen);
  float nose=smoothstep(2.28,2.52,L.z+.35*(L.y-.2))*smoothstep(.12,.24,L.y)*(kind<.5?1.:0.);alb=mix(alb,pal(0)*.62+pal(1)*.10,max(.62*lipK,nose*.80));lipK=max(lipK,nose);           // nose and lips: dark leather, no scales
  if(kind>4.5&&kind<5.5){alb=mix(pal(0)*.55,pal(1),.35);alb=mix(alb,pal(0)*.12,smoothstep(.12,.0,vA.z));}      // eyelids, with a dark lash line at the edge
  alb=mix(alb,pal(0)*.16+vec3(.004,.004,.008),kohl*.93);
  col=lit(alb,n,ao,V)+pearl(n,V,ao)*(1.-kohl);
  // gold on the face: the ridge of each brow, three gold scales running down between them, each smaller than the last, and the rims of the crown's scales
  
  vec2 mp=vec2(ax,L.z*.62);float mk=max(1.-smoothstep(.034,.044,length(mp-vec2(0.,.620))),1.-smoothstep(.024,.033,length(mp-vec2(0.,.718)))),dot_=1.-smoothstep(.014,.022,length(mp-vec2(0.,.792))),rimg=smoothstep(.80,.90,k.x)*seen*max(smoothstep(.55,.95,crown*under),bridge*.9);
  // HER MARKINGS, the same on both sides. Three dark stripes sweep back from the eye like a big cat's, each with a line of gold laid along its edge; a curl of gold on the cheek; and the folds of the muzzle picked out
  float back=.80-L.z,arm=L.y-.30+back*.10;float str=0.,edg=0.;for(int i=0;i<3;i++){float fi=float(i),c0=.10-fi*.155-back*(.02+.12*fi)+.05*sin(back*4.2+fi*1.3),wd=.046*smoothstep(-.10+.10*fi,.22+.10*fi,back)*smoothstep(1.15-.12*fi,.55,back),d=abs(arm-c0)-wd;float aa=fwidth(arm)+.004;str=max(str,(1.-smoothstep(0.,aa*1.5,d))*step(.001,wd));edg=max(edg,(1.-smoothstep(.009,.009+aa*1.4,abs(d+.002)))*smoothstep(.006,.02,wd));}
  float side=smoothstep(.20,.34,ax);str*=side;edg*=side;vec2 cq=vec2(L.z-1.02,L.y-.055);float cr=length(cq),ca=atan(cq.y,cq.x),sp_=abs(fract(ca/6.28318+log(cr*16.+.4)*.62)-.5)*2.,curlg=smoothstep(.86,.96,sp_)*smoothstep(.155,.135,cr)*smoothstep(.012,.03,cr)*smoothstep(.16,.24,ax);
  float fold=0.;for(int i=0;i<4;i++){float z0=1.44+float(i)*.165,ln=L.z-z0+(.36-L.y)*.62-.02;fold=max(fold,(1.-smoothstep(.007,.007+fwidth(ln)*1.3,abs(ln)))*smoothstep(.10,.18,L.y)*smoothstep(.40,.31,L.y)*smoothstep(.12,.17,ax));}
  col=mix(col,lit(pal(0)*.42,n,ao,V)+pearl(n,V,ao)*.6,str*.88*(1.-kohl)*step(kind,.5)*(1.-lipK));
  float g=clamp(max(max((mk+dot_)*step(.3,L.y),rimg*.75),max(edg*.95,max(curlg,fold*.8))*(1.-inK)),0.,1.)*(1.-kohl)*step(kind,.5);
  col=mix(col,gold(n,V,ao,.35+.5*pow(.5+.5*sin(t*1.7+L.z*2.),6.)),g);
  if(kind>5.5){float u=vA.z;col=mix(col,lit(mix(pal(1),pal(4),u),N,ao,V),.8);}              // ears take the feathers' colour towards the tip
 if(inK>.01){vec3 m=lit(mix(vec3(.13,.022,.036),pal(5)*.10,.18),N,ao*.6,V)+pal(5)*max(0.,mv.x-1.)*2.2*smoothstep(1.9,.5,L.z);col=mix(col,m,inK);}
 }else if(kind<1.5){col=gold(N,V,ao,.10);col=mix(col,vec3(1.,.93,.78)*col,.3);}
 else if(kind<2.5){                                                        // HORNS: scaled at the foot, smooth and pale further up, gold at the points
  float u=vA.z;vec2 uv=vec2(vA.w*9.,u*26.),sl;vec4 k=scales(uv,sl);vec2 fw=fwidth(uv);float seen=(1.-smoothstep(.2,.6,max(min(fw.x,1.-fw.x),fw.y)))*smoothstep(.95,.5,u);ao*=mix(1.,.6+.4*k.y,seen);
  vec3 alb=mix(pal(0)*.55+pal(3)*.12,mix(pal(2),pal(3),.22),smoothstep(.0,.55,u));alb*=1.+(k.z-.5)*.2*seen;col=lit(alb,N,ao,V)+pearl(N,V,ao)*.7;float g=max(smoothstep(.62,.92,u),smoothstep(.82,.9,k.x)*seen*.8);col=mix(col,gold(N,V,ao,.15+.5*smoothstep(.6,1.,u)),g);
  // FURY: they turn to solid polished gold from the skull upwards, with black cut into it: the rims of the scales, thin rings, and the foot of the horn
  if(fury>.01){float cutk=max(smoothstep(.80,.88,k.x)*seen*smoothstep(.62,.40,u),max((1.-smoothstep(.0,.012+fwidth(u),abs(fract(u*7.+.10*sin(vA.w*6.28318))-.5)*.143-.006))*smoothstep(.30,.42,u)*smoothstep(.93,.86,u),smoothstep(.07,.03,u)));vec3 blk=lit(vec3(.012,.010,.012),N,ao,V)+pearl(N,V,1.)*.35;col=mix(col,mix(gold(N,V,mix(1.,ao,.6),.12)*1.18,blk,cutk),smoothstep(0.,.35,fury*1.35-u*.35));}
 }else{vec3 alb=mix(vec3(.10,.018,.03),vec3(.36,.10,.13),vA.z);alb=mix(alb,alb*pal(5)*1.4+.0,.25);col=lit(alb,N,ao*.7,V);col+=pal(5)*max(0.,mv.x-1.)*2.2*smoothstep(1.9,.5,L.z);}   // (mv.x above 1: fire is coming up her throat)
 col+=pal(3)*moodEdge*.18+surge(-.12)*(.12+(kind>1.5&&kind<2.5?.5*vA.z:0.));gl_FragColor=show(col,1.);}`;

// ---- EYES. gaze = where she looks, per eye. Calm: gold iris, dark slit. Furious: the whole eye goes black and only the slit is gold
S.henaEyeVertexShader = COMMON + `attribute vec3 position;attribute float side;uniform mat4 head;uniform vec3 eyeAt;uniform float eyeR;varying vec3 vP,vN,vD;varying float vS;void main(){vec3 c=vec3(eyeAt.x*side,eyeAt.yz);vD=position;vS=side;vec3 P=(head*vec4(c+position*eyeR,1.)).xyz;vP=P;vN=normalize(mat3(head)*position);gl_Position=viewProjection*vec4(P,1.);}`;
S.henaEyeFragmentShader = `precision highp float;varying vec3 vP,vN,vD;varying float vS;uniform vec3 eye,sunDir,irisA,irisB,gazeL,gazeR,fogCol,orbAt,orbCol;uniform vec4 fogR;uniform float t,pupil,fury,shine;
void main(){vec3 g=normalize(vS>0.?gazeR:gazeL),d=normalize(vD),X=normalize(cross(vec3(0.,1.,0.),g)),Y=cross(g,X);vec2 q=vec2(dot(d,X),dot(d,Y))/.93;float front=step(0.,dot(d,g)),r=length(q),a=atan(q.y,q.x);
 float w=mix(mix(.05,.40,pupil),.17,fury),slit=length(vec2(q.x/w,q.y/.70)),aw=max(fwidth(slit),.02),pu=1.-smoothstep(1.-aw,1.+aw,slit);
 float ray=.5+.5*sin(a*34.+sin(a*11.)*2.);vec3 ir=mix(irisB,irisA,smoothstep(.88,.18,r)*(.72+.28*ray));ir*=1.-.75*smoothstep(.66,.86,r);ir+=irisA*.35*smoothstep(1.7,1.0,slit);
 vec3 white=vec3(.10,.085,.07);vec3 calm=mix(ir,white,smoothstep(.84,.90,r));calm=mix(calm,vec3(.004,.004,.008),pu*front);calm=mix(calm,white*.5,1.-front);
 float halo=exp(-max(slit-1.,0.)*2.2);vec3 mad=vec3(.004,.004,.006)+irisA*.10*halo;mad=mix(mad,irisA*(1.15+.25*sin(t*3.)),pu*front);
 vec3 c=mix(calm,mad,fury);vec3 N=normalize(vN),V=normalize(eye-vP);float sh=.45+.55*smoothstep(-.2,.6,N.y*-1.+.75);c*=mix(sh,1.,fury*.6);
 vec3 H=normalize(normalize(sunDir+vec3(0.,.6,0.))+V);c+=vec3(1.,.98,.94)*(smoothstep(.9925,.996,dot(N,H))*.95+smoothstep(.93,.99,dot(N,normalize(H+vec3(0.,-.9,0.))))*.10)*shine;c+=orbCol*pow(max(0.,dot(reflect(-V,N),normalize(orbAt-vP))),60.)*.8*shine;   // two small lights in the eye, the second one is the orb
 c=mix(c,fogCol,smoothstep(fogR.x,fogR.y,distance(vP,eye))*fogR.z);gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}`;

// ---- LIMBS. limb = (which curve, how far along it, angle, kind: 0 skin, 1 claw, 2 whisker, 3 paw). Paws are solid: they turn with their wrist and their toes curl
const CHAINV = `uniform vec4 ch[${CHAIN * CHAINS}];uniform vec3 cref[${CHAINS}];uniform vec4 pq[4];uniform vec4 curl[4];uniform float limbS[${CHAINS}];
vec3 qrot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void chain(int c,float u,out vec3 P,out vec3 T,out float r){float x=clamp(u,0.,1.)*${CHAIN - 1}.;int i=int(min(floor(x),${CHAIN - 2}.)),o=c*${CHAIN};float f=x-float(i);vec4 b=ch[o+i],e=ch[o+i+1];vec3 a=i==0?2.*b.xyz-e.xyz:ch[o+i-1].xyz,d=i==${CHAIN - 2}?2.*e.xyz-b.xyz:ch[o+i+2].xyz;P=cr(a,b.xyz,e.xyz,d,f);T=normalize(crd(a,b.xyz,e.xyz,d,f)+1e-6);r=mix(b.w,e.w,f);}
`;
S.henaLimbVertexShader = COMMON + PENV + CHAINV + `attribute vec3 position,normal,part;attribute vec4 limb,a;varying vec3 vP,vN;varying vec4 vA;varying vec3 vL;
void main(){int c=int(limb.x+.5);vec3 P,T,N;float r;vA=vec4(limbS[c],limb.y,limb.z,limb.w);vL=vec3(a.x,0.,0.);
 if(limb.w<.5||(limb.w>1.5&&limb.w<2.5)){chain(c,limb.y,P,T,r);vec3 R=normalize(cross(cref[c],T)),U=cross(T,R);N=U*cos(limb.z)+R*sin(limb.z);P+=N*r;vL.x=limb.w<.5?.82+.18*limb.y:1.;}
 else{chain(c,1.,P,T,r);vec3 p=position,n=normal;                       // PAW: roll each toe up, further the nearer the tip
  if(part.y>0.){vec4 k=curl[c];float g=(part.x<.5?k.x:part.x<1.5?k.y:part.x<2.5?k.z:k.w);float gr=c==0?1.:0.,sp=part.x<.5?-.42:part.x<1.5?-.10:part.x<2.5?.14:.85,z0=part.x<.5?.02:part.x<2.5?.10:-.04,x0=part.x<.5?-.15:part.x<1.5?-.055:part.x<2.5?.06:.145;
   vec3 f=vec3(sin(sp),0.,cos(sp)),s=vec3(f.z,0.,-f.x),o=vec3(x0,0.,z0);vec3 q=p-o;float l=dot(q,f),h=q.y,w=dot(q,s),L=part.x>2.5?.40:.52,m=clamp(l/L,0.,1.+.85*gr),A=g*m,tl=max(l-L*(1.+.85*gr),0.);                 // gr: this paw holds the orb. The curl goes on into the claw itself, and the thumb comes round to meet the others from behind
   float s2=part.x>2.5?mix(sp,2.75,gr):sp*mix(1.,1.25,gr);vec3 f2=vec3(sin(s2),0.,cos(s2)),w2=vec3(f2.z,0.,-f2.x),o2=part.x>2.5?mix(o,vec3(.01,-.01,-.07),gr):o;
   float ka=max(abs(g),.001)*sign(g+1e-5)/L,fx=sin(ka*m*L)/ka,fy=-(1.-cos(ka*m*L))/ka;vec2 dir=vec2(cos(A),-sin(A)),up=vec2(sin(A),cos(A));vec2 e=vec2(fx,fy)+dir*(tl+min(l,0.))+up*h;p=o2+f2*e.x+vec3(0.,1.,0.)*e.y+w2*w;
   float nl=dot(n,f),ny=n.y,nw=dot(n,s);vec2 ne=dir*nl+up*ny;n=f2*ne.x+vec3(0.,1.,0.)*ne.y+w2*nw;}
  float big=c<2?${(PAW[0]).toFixed(3)}:${(PAW[1]).toFixed(3)};P+=qrot(pq[c],p*vec3(mod(float(c),2.)<.5?1.:-1.,1.,1.))*big;N=qrot(pq[c],n*vec3(mod(float(c),2.)<.5?1.:-1.,1.,1.));vA.w=a.y>.5?1.:3.;vL.y=a.z;vA.y=part.y;}
#ifdef INK
 P=pen(P,N,position+limb.xyz);if(limb.w>1.5&&limb.w<2.5)P-=N*.004;
#endif
 vP=P;vN=N;gl_Position=viewProjection*vec4(P,1.);}`;
S.henaLimbFragmentShader = PAINT + `void main(){mood(vA.x);
#ifdef INK
 ${INKED}
#endif
 vec3 N=normalize(vN),V=normalize(eye-vP);float ao=vL.x;vec3 col;
 if(vA.w>.5&&vA.w<1.5){col=gold(N,V,ao,.12+.5*smoothstep(.4,1.,vL.y));}
 else if(vA.w>1.5&&vA.w<2.5){float u=vA.y;vec3 alb=mix(pal(2),pal(4),smoothstep(.1,.8,u));col=lit(alb,N,1.,V)+pal(3)*(.10+.9*glow*pow(.5+.5*sin(u*9.-t*2.6),6.))*smoothstep(.2,1.,u);}
 else{vec2 uv=vA.w<.5?vec2(vA.z/6.28318*12.,vA.y*24.):vec2(vP.x+vP.z,vP.y)*0.,sl;vec4 k=scales(uv,sl);vec2 fw=fwidth(uv);float seen=vA.w<.5?1.-smoothstep(.2,.6,max(min(fw.x,abs(12.-fw.x)),fw.y)):0.;
  float up=vA.w<.5?cos(vA.z):N.y;vec3 alb=mix(pal(1),pal(0),smoothstep(-.3,.9,up)*.75);alb=mix(alb,pal(2),smoothstep(-.35,-.8,up));alb*=1.+(k.z-.5)*.13*seen;ao*=mix(1.,.55+.45*k.y,seen);col=lit(alb,N,ao,V)+pearl(N,V,ao);
  float g=smoothstep(.80,.90,k.x)*seen*smoothstep(.45,.9,up);col=mix(col,gold(N,V,ao,.3),g*.8);
  if(vA.w<.5){float y=vA.y,w=fwidth(y)+.002,fl=.030*abs(sin(vA.z*2.5))+.012*sin(vA.z*5.);vec2 tk=vec2(0.);for(int i=0;i<3;i++){float d=abs(y-(i==0?.34:i==1?.66:.76)-fl*(i==1?-1.:1.))-(i==1?.007:.012);tk=max(tk,vec2(1.-smoothstep(0.,w*1.3,d),exp(-max(d,0.)*60.)));}col=inked(col,tk,vA.x+.03*y,N,V,ao);}}
 col+=pal(3)*moodEdge*.18+surge(vA.x)*.18;gl_FragColor=show(col,1.);}`;

// ---- FEATHERS. fa = (where along her, angle round her, length in metres, seed)   fb = (across -1..1, along 0..1, width, kind)   fc = root in the head's own space
// kind: 0 crest along her back, 1 mane (rooted in the skull), 2 tail, 3 beard, 4 a tuft at an elbow
S.henaFeatherVertexShader = COMMON + CHAINV + `attribute vec3 position,fc;attribute vec4 fa,fb;varying vec3 vP,vN;varying vec4 vA;varying vec3 vL;uniform mat4 head;uniform vec3 drag;uniform vec4 puff;uniform float len_;
vec3 follow(float s0,float th,float L,float u,float lift,float seed,float kind){                       // a point u of the way along a feather that streams down her own path
 vec3 P,T,U;float r;float s=s0+u*L*.93/len_;vec3 P2,T2,U2;float r2;spine(s-.035*u,P,T,U,r);spine(s+.035*u,P2,T2,U2,r2);P=(P+P2)*.5;T=normalize(T+T2);U=normalize(U+U2);                       // (silk cuts the corner: it never bends as sharply as she does)
 vec3 R=normalize(cross(U,T));float a=th+min(abs(th),1.)*sign(th)*.22*u;vec3 d=U*cos(a)+R*sin(a);
 float up_=lit_(s0);lift+=up_*.42;                                      // (the charge stands them on end)
 float ph=t*(.95+.25*fract(seed*7.))-u*(2.6+1.3*fract(seed*3.))-s0*26.+seed*1.6,am=L*(.018+.135*u*u)*(1.+puff.z*.6),cu=smoothstep(.30,1.,u)*(fract(seed*11.)-.5)*2.;
 return P+d*(r*.93+L*lift*(1.-exp(-u*3.2))*(1.-.42*u))+(R*(sin(ph)+cu*.5)+U*cos(ph*.83+1.)*.55)*am+(U*(1.-cos(cu*1.5))+R*sin(cu*1.5))*L*.045*u+drag*u*u*L*.5;}
vec3 at(float u){float k=fb.w,L=fa.z;
 if(k<.5)return follow(fa.x,fa.y,L,u,.26*puff.x+.10*fract(fa.w*3.),fa.w,k);
 if(k<1.5||k>2.5&&k<3.5){vec3 W=(head*vec4(fc,1.)).xyz,dir;vec3 n=normalize(fc-vec3(0.,.15,.45));dir=normalize(mat3(head)*(n*vec3(1.,1.,.35)+vec3(0.,.12,-.85+puff.y*.5)));
  if(k>2.5){vec3 dn=normalize(mat3(head)*vec3(n.x*.35,-.75,-.62)+vec3(0.,-.55,0.));float ph=t*1.7-u*3.+fa.w*2.;return W+dn*u*L*(1.-.12*u)+(mat3(head)*vec3(1.,0.,0.))*sin(ph)*L*.09*u+drag*u*u*L*.7+(mat3(head)*vec3(0.,0.,1.))*cos(ph*.8)*L*.06*u;}
  vec3 a=W+dir*u*L*(.62)+drag*u*u*L*.35,b=follow(-.0,fa.y,L,max(0.,u-.05),.20*puff.x+.09*fract(fa.w*5.)+.05*puff.y,fa.w,k);return mix(a,b,smoothstep(.12,.72,u));}
 if(k<2.5){return follow(fa.x,fa.y,L,u,.17+.12*fract(fa.w*3.),fa.w,k);}
 int c=int(fc.x+.5);vec3 P,T;float r;chain(c,.52,P,T,r);vec3 B,BT,BU;float br;spine(limbS[c],B,BT,BU,br);vec3 o=normalize(BT*.9+normalize(P-B)*.35+BU*.25*sin(fa.w*9.));float ph=t*2.1-u*3.+fa.w*3.;return P+o*(r*.6+u*L)+(BU*sin(ph)+cross(BU,BT)*cos(ph*.9)*(fa.y))*L*.10*u+drag*u*u*L*.6+cross(BU,BT)*fa.y*L*.18*u;}
void main(){float u=fb.y;vec3 P=at(u),Q=at(u+.07),D=normalize(Q-P+1e-6);vec3 S,ST,SU;float r;float k=fb.w;vec3 out_;
 if(k>2.5&&k<3.5)out_=normalize(mat3(head)*vec3(0.,.1,1.));else if(k>3.5){spine(limbS[int(fc.x+.5)],S,ST,SU,r);out_=SU;}else{float s=(k>.5&&k<1.5?0.:fa.x)+u*fa.z*.93/len_;spine(s,S,ST,SU,r);out_=normalize(P-S+SU*.2);}
 vec3 X=normalize(cross(D,out_)),O=cross(X,D);float w=fb.z*pow(sin(3.14159*pow(clamp(u*.985+.012,0.,1.),.62)),.85)*(1.+.25*puff.x*0.);
 float tw=.5*sin(t*1.3+fa.w*6.+u*3.);X=normalize(X+O*tw*.5);O=cross(X,D);P+=X*fb.x*w-O*fb.x*fb.x*w*.34;                                // a shallow V, turning a little in the air
 vN=normalize(O+X*fb.x*.75);vP=P;float s=(k<.5||k>1.5&&k<2.5)?fa.x+u*.02:k>3.5?limbS[int(fc.x+.5)]:-.05+u*.08;vA=vec4(s,u,fb.x,fa.w);vL=vec3(k,w,0.);
 gl_Position=viewProjection*vec4(P,1.);}`;
S.henaFeatherFragmentShader = PAINT + `void main(){mood(vA.x);float u=vA.y,x=vA.z,e=abs(x),sd=vA.w;
 float ew=fwidth(x),near=1.-smoothstep(.10,.45,ew);float barb=fract(u*24.-e*3.2+sd*9.);                                            // barbs, and a few splits where they part
 float split=smoothstep(.90,.97,fract(u*5.-e*.9+sd*3.))*smoothstep(.45,.9,e)*near;if(split>.55)discard;
 vec3 N=normalize(vN),V=normalize(eye-vP);if(dot(N,V)<0.)N=-N;
 float k=u+.10*(hash(vec2(sd*91.,3.))-.5)-.08*e;vec3 a=mix(pal(1),pal(2),.55),alb=mix(a,pal(1),smoothstep(.05,.40,k));alb=mix(alb,pal(0),smoothstep(.50,.84,k)*.85);alb=mix(alb,pal(4),smoothstep(.80,1.,k));alb*=.94+.12*hash(vec2(sd*17.,1.));
 float line=smoothstep(.5,.1,abs(barb-.5)*2.)*near*smoothstep(.12,.3,e);alb*=1.-.16*line;float ao=mix(.50,1.,smoothstep(0.,.30,u))*(.86+.14*e);
 vec3 col=lit(alb,N,ao,V);col+=alb*sunCol*.30*pow(max(0.,dot(-V,sunDir)),3.);col+=pearl(N,V,ao)*.55;                                // sunlight comes through a feather
 float aw=max(ew,.01),quill=1.-smoothstep(.045,.045+aw*1.6,e),rim=smoothstep(.86-aw,.95,e)*smoothstep(.55,.95,u);quill*=1.-smoothstep(.3,.8,aw);
 float run=pow(.5+.5*sin(u*5.-t*2.1+vA.x*26.),6.);col=mix(col,gold(N,V,ao,.15+run*(.4+glow)),clamp(quill*(1.-.5*u)*.75+rim*.5,0.,1.)*.85);
 float silk=pow(max(0.,1.-abs(dot(N,normalize(sunDir+V))-.55)*2.4),3.);col+=alb*silk*sunCol*.38;                                       // the long sheen of silk
 col+=pal(5)*glow*.20*smoothstep(.6,1.,u)*(1.+run);col+=pal(3)*moodEdge*.25;col+=surge(vA.x-u*.02)*(.07+.9*quill+.55*u*u);gl_FragColor=show(col,1.);}`;

// (painted ink: her mane is more blue than white, or the warm sun turns all of it to cream)
if (PAINTED) S.henaFeatherFragmentShader = S.henaFeatherFragmentShader.replace('a=mix(pal(1),pal(2),.55)', 'a=mix(pal(1),pal(2),.18)').replace('smoothstep(.50,.84,k)*.85', 'smoothstep(.34,.78,k)*.92').replace('col+=alb*sunCol*.30', 'col*=vec3(.90,.98,1.10);col+=alb*sunCol*.16').replace('alb*silk*sunCol*.38', 'alb*silk*sunCol*.14');
for (const k in S) if (k.startsWith('hena')) S[k] = S[k].replace(/\}\s*(attribute|varying|uniform) /g, '}\n$1 ');        // (Babylon wants these words at the start of a line)

export const ATTR = { Body: ['position', 'ring'], Head: ['position', 'normal', 'a', 'face', 'part'], Eye: ['position', 'side'], Limb: ['position', 'normal', 'part', 'limb', 'a'], Feather: ['position', 'fa', 'fb', 'fc'], Plate: ['position', 'pl', 'pq2'], Tackle: ['position', 'normal', 'a', 'hs'] };
const UNI = ['viewProjection', 'eye', 't', 'sp', 'su', 'breath', 'head', 'mv', 'lids', 'jawA', 'eyeAt', 'eyeOut', 'eyeR', 'ch', 'cref', 'pq', 'curl', 'limbS', 'drag', 'puff', 'len_', 'round_', 'aura', 'sunDir', 'sunCol', 'skyCol', 'groundCol', 'fogCol', 'fogR', 'orbAt', 'orbCol', 'sweep', 'glow', 'wet', 'palA', 'palB', 'irisA', 'irisB', 'gazeL', 'gazeR', 'pupil', 'fury', 'shine', 'charge', 'guard', 'slam', 'chest'];
// wear(scene, 'Body', 'INK')  -> one material. `pass`: nothing, 'INK' or 'AURA'
export function wear(scene, part, pass = '', ink = 1.7) {
  const m = new ShaderMaterial('hena' + part + pass, scene, { vertex: 'hena' + part, fragment: 'hena' + part }, { attributes: ATTR[part], uniforms: UNI, needAlphaBlending: pass === 'AURA', defines: pass ? [`#define ${pass}`, `#define INKW ${ink.toFixed(2)}`] : ['#define INKW 1.0'] });
  m.backFaceCulling = pass !== '' ; if (pass === 'INK') m.sideOrientation = Constants.MATERIAL_ClockWiseSideOrientation; if (pass === 'AURA') { m.alphaMode = Constants.ALPHA_ADD; m.disableDepthWrite = true; m.sideOrientation = Constants.MATERIAL_CounterClockWiseSideOrientation; }
  return m;
}
export const v3 = (x, y, z) => new Vector3(x, y, z);
// On a laptop the last step of the picture (style/post.js) turns light into screen values, on a phone the shaders do it themselves. Call before anything is made
export function finish(later) { for (const k in S) if (k.startsWith('hena')) S[k] = S[k].replace(/vec3\((\.4545|1\.0001)\)/g, later ? 'vec3(1.0001)' : 'vec3(.4545)'); }
