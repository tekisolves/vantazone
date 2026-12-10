// ============================== 5b. EXPLORE (2.0): an open world ==============================
// A new mode: no enemies, no storm. About 500 m x 500 m to walk (192 x 192 tiles; a tile is ~2.7 m), with mountains beyond.
// Hills and a river valley, forest in the north-west, farmland in the south-west, a ridge with wind turbines and a solar farm in
// the south-east, and a small city in the north-east. Eight signal BEACONS are hidden around it (saved on the device).
// The look: a real place with quiet hints of future tech (thin light strips, solar glass, turbines, sleek street lights,
// faintly glowing plants in the twisted grove at night). Same world every visit, so you learn it.
// HOW IT STAYS LIGHT (the Motorola rule):
//  - terrain = chunked height-field meshes in the world shader (baked light, no textures), coarser on phones
//  - buildings = baked into chunk meshes like the match city; two full-detail landmark buildings from the Downtown City kit
//  - trees, rocks, lamps, props = INSTANCED (one draw per kind) from assets/world.glb; near trees full, far trees simple,
//    re-picked ~5x a second around you; only what's in front of you is drawn
//  - grass = tiny instanced tufts only near you; view distance, density and counts follow the quality setting (EXQ)
// Collision uses the same grid as matches (walls, buildings) + the terrain height + round tree trunks.
const EXW=192;                                                     // explore map size in tiles
const EXQ=[{fn:18,ff:78,tr:.32,near:12,nc:10,far:240,sm:11,smc:30,gr:900,step:2},{fn:26,ff:120,tr:.7,near:20,nc:22,far:800,sm:18,smc:80,gr:2000,step:2},{fn:40,ff:230,tr:1,near:28,nc:34,far:1300,sm:26,smc:140,gr:4200,step:1}];   // near/sm = radius (tiles), nc/far/smc = caps
const WATER=-.2;                                                   // river surface height
let EX=null,EXM=[];                                                // EX = the live explore world (null in matches); EXM = its materials (for fog)
let TH=null;                                                       // terrain height per grid corner ((EXW+1)^2)
let WKIT=null,WKITP=null;                                            // world.glb pieces (geometry by name), loading promise
const EXSAVE=()=>{try{return JSON.parse(localStorage.vzex||'{}')}catch(e){return{}}};
// ---- the grid can now change size: 40 for matches, 192 for Explore. Everything sized by it is reallocated here.
function setMapSize(n){if(MW===n)return;MW=n;NN=n*n;MC=n/2;GRID=new Uint8Array(NN);GROUP=new Int16Array(NN);BH=new Float32Array(NN);
 DG=new Int16Array(NN);BQ=new Int16Array(NN);CTOP=new Float32Array(NN);ND=new Int16Array(NN);CQ=new Int16Array(NN);CD=new Int8Array(NN);
 WC.width=WC.height=n*(n>60?3:5)}
// ---- seeded smooth noise (value noise with smoothstep blending), for the land shape
const hsh=(x,y)=>{let h=(x*374761393+y*668265263)^1274126177;h=(h^(h>>>13))*1103515245;return((h^(h>>>16))>>>0)/4294967296};
function vnoise(x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
 const a=hsh(ix,iy),b=hsh(ix+1,iy),c=hsh(ix,iy+1),d=hsh(ix+1,iy+1);return a+(b-a)*sx+(c-a)*sy+(a-b-c+d)*sx*sy}
const fbm=(x,y)=>vnoise(x/38,y/38)*2.4+vnoise(x/15+7,y/15)*1.1+vnoise(x/6,y/6+3)*.35;
// ---- the layout (tile coordinates; y grows to the south)
const EXCITY={x0:120,y0:22,x1:176,y1:78,h:1.2};                    // city plateau
const RIVER=[[70,-6],[66,30],[78,60],[102,86],[99,118],[80,146],[86,176],[94,198]];
const ROADS=[[[120,50],[96,52],[74,50],[52,58],[30,62]],            // main road: city west gate, over the river bridge, to the forest edge
 [[148,78],[146,100],[140,126],[150,160]],                         // south road: city to the turbine ridge
 [[74,50],[64,90],[52,120],[40,150]],                               // farm road
 [[30,62],[34,44],[40,34]]];                                        // track up to the relay hill
const BRIDGE={x:74,y:50};                                           // where the main road crosses the river
const RELAY={x:40,y:30},GROVE={x:30,y:86},SOLAR={x0:118,y0:98,x1:146,y1:116},FARM={x0:18,y0:112,x1:66,y1:172};
const BEACONS=[{x:40.5,y:27.5,n:'RELAY HILL'},{x:29.5,y:86.5,n:'TWISTED GROVE'},{x:148.5,y:50.5,n:'CITY PLAZA'},{x:74.5,y:47.5,n:'RIVER BRIDGE'},
 {x:132.5,y:107.5,n:'SOLAR FIELD'},{x:158.5,y:150.5,n:'TURBINE RIDGE'},{x:44.5,y:150.5,n:'FARMSTEAD'},{x:96.5,y:128.5,n:'RIVER BEND'}];
// distance from p to a polyline (and where along it)
function polyD(x,y,pl){let best=1e9;for(let i=0;i<pl.length-1;i++){const[ax,ay]=pl[i],[bx,by]=pl[i+1],dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));
 best=Math.min(best,Math.hypot(x-ax-dx*t,y-ay-dy*t))}return best}
const inRect=(x,y,r,m=0)=>x>=r.x0-m&&x<=r.x1+m&&y>=r.y0-m&&y<=r.y1+m;
const rectD=(x,y,r)=>Math.hypot(Math.max(r.x0-x,0,x-r.x1),Math.max(r.y0-y,0,y-r.y1));   // 0 inside
const roadD=(x,y)=>Math.min(...ROADS.map(r=>polyD(x,y,r)));
// HEIGHT at a grid corner: rolling hills, steep mountains at the edges (the natural border), flat city, carved river, roads eased in
function heightAt(x,y){let h=fbm(x,y)*1.25-1.1;
 const e=Math.min(x,y,EXW-x,EXW-y);h+=Math.pow(sstep(20,1,e),1.6)*16+sstep(20,1,e)*vnoise(x/5,y/5)*3;   // mountain wall round the edge
 h+=6.5*Math.exp(-((x-RELAY.x)**2+(y-RELAY.y)**2)/300);                                              // relay hill
 h+=4*Math.exp(-((x-158)**2+(y-152)**2)/500);                                                        // turbine ridge
 if(inRect(x,y,FARM,8))h=h*.45+.1;                                                                   // farmland is gentle
 const dc=rectD(x,y,EXCITY);h+=(EXCITY.h-h)*(1-sstep(0,9,dc));                                       // the city sits on a flat plateau
 const dr=polyD(x,y,RIVER);h+=(-.55-h)*(1-sstep(2.2,7,dr));                                          // the river valley
 const rd=roadD(x,y);if(rd<4){const k=1-sstep(1.5,4,rd);h+=(Math.max(h,dr<9?.25:h)-h)*k*.6}         // roads smooth the ground near them (and ramp up to the bridge)
 return h}
const thAt=(x,y)=>{if(!TH)return 0;x=Math.max(0,Math.min(EXW-.001,x));y=Math.max(0,Math.min(EXW-.001,y));const ix=x|0,iy=y|0,fx=x-ix,fy=y-iy,W=EXW+1,
 a=TH[iy*W+ix],b=TH[iy*W+ix+1],c=TH[(iy+1)*W+ix],d=TH[(iy+1)*W+ix+1];return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy};
// GROUND COLOUR (before light): grass that varies, rock on steep slopes, earth and sand at the river, roads, city paving, fields
const EXC={grass:0x6f8a4a,dry:0x9b9a5e,lush:0x587a3e,rock:0x8b867d,earth:0x7a6650,sand:0xb9a98a,road:0x54524e,pave:0x9d978c,wheat:0xc4a95c,crop:0x6c8a3c,plough:0x76593f,snow:0xeef1f6};
const _gc=new THREE.Color(),_gc2=new THREE.Color();
function groundCol(x,y,h,slope){const n=vnoise(x/9,y/9),n2=vnoise(x/3.2,y/3.2);
 _gc.setHex(EXC.grass).lerp(_gc2.setHex(n>.55?EXC.dry:EXC.lush),Math.abs(n-.5)*1.4);_gc.multiplyScalar(.92+n2*.16);
 if(inRect(x,y,FARM)){const fi=hsh(Math.floor((x-FARM.x0)/8),Math.floor((y-FARM.y0)/7))*3|0;_gc.setHex([EXC.wheat,EXC.crop,EXC.plough][fi]);  // field patchwork
  if((fi==2&&Math.floor(x*2)%2)||(fi!=2&&Math.floor(y*1.5)%2))_gc.multiplyScalar(.92)}                                                       // furrows
 const dr=polyD(x,y,RIVER);if(dr<6)_gc.lerp(_gc2.setHex(dr<3.6?EXC.sand:EXC.earth),1-sstep(2.6,6,dr));
 if(slope>.55)_gc.lerp(_gc2.setHex(EXC.rock),sstep(.55,1,slope));
 if(h>9)_gc.lerp(_gc2.setHex(EXC.snow),sstep(9,13,h)*.85);
 if(rectD(x,y,EXCITY)<.5)_gc.setHex(EXC.pave).multiplyScalar(.95+n2*.08);
 const rd=roadD(x,y);if(rd<1.25)_gc.setHex(EXC.road).multiplyScalar(.95+n2*.1);else if(rd<1.6)_gc.lerp(_gc2.setHex(EXC.earth),.6);
 return _gc}
// grass density 0..1 (none on roads, water, the city, rock, fields)
function grassAt(x,y){const h=thAt(x,y);if(h<WATER+.08||rectD(x,y,EXCITY)<1||roadD(x,y)<1.8||inRect(x,y,FARM)||inRect(x,y,SOLAR))return 0;
 const s=Math.abs(thAt(x+.5,y)-thAt(x-.5,y))+Math.abs(thAt(x,y+.5)-thAt(x,y-.5));return s>.9||h>8?0:.35+.65*vnoise(x/7,y/7)}

// ---- the explore shader for instanced kit pieces (trees, rocks, lamps, buildings...) and its water
// Lighting is the same half-lambert as the baked world (sun + sky + ground bounce), done per vertex here because instances
// rotate. Leaves (colour alpha 0) take each tree's own green from instanceColor and are cut out with the leaf atlas.
// Colour alpha tags (see tools/build_world.mjs): .25 tech light, .5 lit window, .75 glass, 1 plain.
function exMat(o={}){const U=WORLDM.uniforms,a2c=!!AAON&&!!o.map;const m=new THREE.RawShaderMaterial({side:o.side||THREE.FrontSide,defines:a2c?{A2C:1}:{},
 uniforms:{map:{value:o.map||null},fc:U.fc,tint:U.tint,em:U.em,sk:U.sk,cp:U.cp,sd:U.sd,sfc:U.sfc,fn:{value:20},ff:{value:120},t:{value:0},wind:{value:.3},glow:{value:o.glow||0},
  fade:{value:new THREE.Vector4(-1,0,1e5,1e6)},L:{value:LD},skyC:{value:SKYC},gndC:{value:GNDC},sunC:{value:SUNC}},
 vertexShader:`precision highp float;uniform mat4 viewMatrix,projectionMatrix;uniform vec3 L,skyC,gndC,sunC,cp;uniform float t,wind;
attribute vec3 position,normal;attribute vec4 color;attribute vec2 uv;attribute mat4 instanceMatrix;attribute vec3 instanceColor;
varying vec3 vC,vR,vW;varying vec2 vU;varying float vA,vD,vH,vI;
void main(){vec4 wp=instanceMatrix*vec4(position,1.);vec3 n=normalize(mat3(instanceMatrix)*normal);float leaf=1.-step(.1,color.a);
 n=normalize(mix(n,vec3(0.,1.,0.),leaf*.5));
 float h=max(position.y,0.);wp.xz+=vec2(sin(t*1.6+wp.x*.4+wp.z*.23),cos(t*1.25+wp.z*.37))*wind*.03*h*(.25+leaf);   // wind sway, more higher up
 float w=dot(n,L)*.5+.5;vec3 li=mix(gndC,skyC,.5*n.y+.5)*.46+sunC*w*w;
 vR=mix(color.rgb,instanceColor,leaf);vC=vR*li;vA=color.a;vU=uv;vW=wp.xyz;vH=fract(sin(dot(floor(wp.xyz*1.5),vec3(12.9,78.2,37.7)))*43758.);
 vI=distance(instanceMatrix[3].xz,cp.xz);                          // this copy's distance from you (the same for every pixel of it)
 vec4 mv=viewMatrix*wp;vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
 fragmentShader:HI+TMGL+`uniform sampler2D map;uniform vec3 fc,tint,sk,cp,sd,sfc;uniform float fn,ff,em,glow;uniform vec4 fade;varying vec3 vC,vR,vW;varying vec2 vU;varying float vA,vD,vH,vI;
void main(){
 // DITHERED FADE between detail levels and at the edge of view: no popping, no blending cost (screen-door, like most engines' LOD cross-fade)
 float vis=smoothstep(fade.x,fade.y,vI)*(1.-smoothstep(fade.z,fade.w,vI));if(vis<.999&&vis<ign(gl_FragCoord.xy))discard;
 vec3 c=vC*tint;float alpha=1.;
 if(vA<.1){vec4 tx=texture2D(map,vU);float a=tx.a*(1.+clamp(vD/45.,0.,1.)*.8);   // far leaves keep their body (mip averaging thins the alpha)
#ifdef A2C
  alpha=clamp((a-.5)*2.6+.5,0.,1.);if(alpha<.02)discard;             // alpha-to-coverage: MSAA turns this into smooth, stable leaf edges
#else
  if(a<.5)discard;
#endif
  c*=tx.rgb;c+=vR*glow*em*1.1;}
 else if(vA<.35)c=vR*(tint*.4+em*.9+.3);
 else if(vA<.6)c=mix(mix(vec3(.12,.15,.19)*tint,sk*.5,.5),vR*1.15,em*step(.45,vH));
 else if(vA<.85)c=mix(vR*tint,sk*.55+vR*.3,.55);
 vec3 f=fc+sfc*pow(max(dot(normalize(vW-cp),sd),0.),6.);
 gl_FragColor=vec4(tmap(mix(c,f,smoothstep(fn,ff,vD))),alpha);}`});m.alphaToCoverage=a2c;EXM.push(m);return m}
// CONTACT SHADOWS: a soft dark disc under each nearby tree and prop. Grounds things for one instanced draw.
function blobMat(){const m=new THREE.RawShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,uniforms:{em:WORLDM.uniforms.em},
 vertexShader:'precision highp float;uniform mat4 viewMatrix,projectionMatrix;attribute vec3 position;attribute vec2 uv;attribute mat4 instanceMatrix;varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',
 fragmentShader:'precision mediump float;uniform float em;varying vec2 vU;void main(){float r=length(vU);gl_FragColor=vec4(0.,0.,0.,(1.-smoothstep(.15,1.,r))*.34*(1.-em*.6));}'});return m}
// LAMP GLOW at night: a soft camera-facing light sprite on each street light (additive, no lights, no extra pass)
function haloMat(){const m=new THREE.RawShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{em:WORLDM.uniforms.em,ff:{value:120}},
 vertexShader:'precision highp float;uniform mat4 viewMatrix,projectionMatrix;attribute vec3 position;attribute vec2 uv;attribute mat4 instanceMatrix;varying vec2 vU;varying float vD;void main(){vU=uv*2.-1.;vec4 c=viewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);vD=-c.z;c.xy+=position.xy*.9;gl_Position=projectionMatrix*c;}',
 fragmentShader:'precision mediump float;uniform float em,ff;varying vec2 vU;varying float vD;void main(){float r=length(vU);float a=pow(max(0.,1.-r),2.2)*em*(1.-smoothstep(ff*.5,ff,vD));gl_FragColor=vec4(vec3(.62,.9,1.)*a*.55,1.);}'});EXM.push(m);return m}
// WATER: the river. Dark teal, reflects more sky at shallow angles (fresnel), slow moving ripples, a little sparkle.
function waterMat(){const U=WORLDM.uniforms;const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,
 uniforms:{fc:U.fc,tint:U.tint,sk:U.sk,fn:{value:20},ff:{value:120},t:{value:0}},
 vertexShader:'varying vec3 vW;varying float vD;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mv=viewMatrix*w;vD=-mv.z;gl_Position=projectionMatrix*mv;}',
 fragmentShader:HI+TMGL+`uniform vec3 fc,tint,sk;uniform float fn,ff,t;varying vec3 vW;varying float vD;
void main(){vec3 v=normalize(cameraPosition-vW);float r=sin(vW.x*3.1+t*1.3)*sin(vW.z*2.7-t*.9)+sin(vW.x*7.3-vW.z*5.1+t*2.2)*.5;
 float fr=.18+.7*pow(1.-max(v.y,0.),3.)+r*.04;vec3 c=mix(vec3(.08,.2,.22)*tint,sk*1.05,fr)+pow(max(r,0.),6.)*.08*tint;
 gl_FragColor=vec4(tmap(mix(c,fc,smoothstep(fn,ff,vD))),.86);}`});EXM.push(m);return m}

// ---- load world.glb + the leaf atlas once (only when you first open Explore)
function loadKit(){if(WKITP)return WKITP;WKITP=new Promise(res=>{if(!THREE.GLTFLoader)return res(null);
 const tex=new THREE.TextureLoader().load('assets/leaves.png');tex.flipY=false;
 new THREE.GLTFLoader().load('assets/world.glb',g=>{WKIT={tex};g.scene.traverse(o=>{if(o.isMesh){WKIT[o.name]=o.geometry}});res(WKIT)},undefined,()=>res(null))});return WKITP}
// an instanced kind of thing: up to max copies, drawn in one call; its list is rewritten by exPick()
function kind(geo,max,mat){const m=new THREE.InstancedMesh(geo,mat,max);m.count=0;m.frustumCulled=false;
 if(!geo.attributes.normal)geo.computeVertexNormals();m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(max*3).fill(1),3);scene.add(m);EX.objs.push(m);return m}

// ---- BUILD THE WORLD (once per visit; the layout is fixed, so it's the same place every time)
async function buildExplore(){const q=EXQ[ql];setMapSize(EXW);cam.far=520;cam.updateProjectionMatrix();
 for(const me of STATIC.meshes)me.visible=false;if(arena){arena.dispose();arena=null}
 EX={objs:[],trees:[],tk:[],near:{},far:{},grass:null,gk:'',t:0,pickT:0,found:EXSAVE().b||[],rot:[],water:null};
 // TERRAIN HEIGHTS
 const W=EXW+1;TH=new Float32Array(W*W);for(let y=0;y<W;y++)for(let x=0;x<W;x++)TH[y*W+x]=heightAt(x,y);
 // GRID: a 2-tile border you can't cross (the mountains make it look natural); buildings fill their footprints below
 GRID.fill(0);for(let y=0;y<EXW;y++)for(let x=0;x<EXW;x++)if(x<2||y<2||x>=EXW-2||y>=EXW-2)GRID[y*EXW+x]=1;
 world=new World();const TRK=new Map();EX.trk=TRK;                // TRK = tree trunks by cell (round collision)
 const solid=(x0,y0,w,d,h)=>{for(let y=Math.floor(y0);y<Math.ceil(y0+d);y++)for(let x=Math.floor(x0);x<Math.ceil(x0+w);x++)if(inMap(x,y)){GRID[y*EXW+x]=4;BH[y*EXW+x]=h}};
 // ---- TERRAIN MESH: chunks of 32 tiles, one vertex per tile (two on LOW), light baked in like the rest of the world
 const CS=32,st=q.step,n=new V3(),sc=new THREE.Color();
 for(let cy=0;cy<EXW;cy+=CS)for(let cx=0;cx<EXW;cx+=CS){const nx=CS/st+1,pos=[],nor=[],col=[],gr=[],idx=[];
  for(let j=0;j<nx;j++)for(let i=0;i<nx;i++){const x=cx+i*st,y=cy+j*st,h=TH[y*W+x];
   const hl=TH[y*W+Math.max(0,x-1)],hr=TH[y*W+Math.min(EXW,x+1)],hu=TH[Math.max(0,y-1)*W+x],hd=TH[Math.min(EXW,y+1)*W+x];
   n.set(hl-hr,2,hu-hd).normalize();const slope=1-n.y,c=groundCol(x,y,h,slope*3.2);shade(n,sc);
   pos.push(x,h,y);nor.push(n.x,n.y,n.z);col.push(c.r*sc.r,c.g*sc.g,c.b*sc.b);gr.push(roadD(x,y)<1.3?1.3:1.1)}
  for(let j=0;j<nx-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i;idx.push(a,a+nx,a+1,a+1,a+nx,a+nx+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setAttribute('gr',new THREE.Float32BufferAttribute(gr,1));g.setIndex(idx);g.computeBoundingSphere();
  const me=new THREE.Mesh(g,WORLDM);me.userData.k='t';scene.add(me);EX.objs.push(me)}
 // ---- FAR MOUNTAINS: a ring beyond the border, snow on top, drawn with a longer haze so they read as distant
 {const FAR=new THREE.RawShaderMaterial({vertexShader:WORLDM.vertexShader,fragmentShader:WORLDM.fragmentShader,defines:ql==0?{LOWQ:1}:{},
   uniforms:Object.assign({},WORLDM.uniforms,{fn:{value:60},ff:{value:640}})});EX.farM=FAR;
  const R0=EXW*.62,R1=EXW*1.75,NA=72,NR=7,pos=[],nor=[],col=[],gr=[],idx=[];
  for(let r=0;r<NR;r++)for(let a=0;a<NA;a++){const t=a/NA*6.2832,rr2=R0+(R1-R0)*r/(NR-1),x=EXW/2+Math.cos(t)*rr2,y=EXW/2+Math.sin(t)*rr2;
   const ridge=vnoise(Math.cos(t)*4+9,Math.sin(t)*4+r*.7),h=r==0?6:(10+ridge*34+vnoise(t*9,r)*8)*Math.min(1,r/2)*(r==NR-1?.6:1);
   pos.push(x,h,y);nor.push(0,1,0);const c=_gc.setHex(h>26?EXC.snow:h>17?0x8c8f99:0x6d7a5c);if(h>17&&h<=26)c.lerp(_gc2.setHex(EXC.snow),(h-17)/9*.3);
   const k=.8+ridge*.25;col.push(c.r*k,c.g*k,c.b*k*1.04);gr.push(.6)}
  for(let r=0;r<NR-1;r++)for(let a=0;a<NA;a++){const i=r*NA+a,j=r*NA+(a+1)%NA;idx.push(i,j,i+NA,j,j+NA,i+NA)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const N2=g.attributes.normal,C2=new Float32Array(col);for(let i=0;i<N2.count;i++){shade(n.set(N2.getX(i),N2.getY(i),N2.getZ(i)),sc);C2[i*3]*=sc.r;C2[i*3+1]*=sc.g;C2[i*3+2]*=sc.b}
  g.setAttribute('color',new THREE.BufferAttribute(C2,3));g.setAttribute('gr',new THREE.Float32BufferAttribute(gr,1));g.computeBoundingSphere();
  const me=new THREE.Mesh(g,FAR);me.frustumCulled=false;scene.add(me);EX.objs.push(me)}
 // ---- RIVER: one strip that follows the river line, a little wider than the carved bed
 {const pts=[],L2=[];for(let i=0;i<RIVER.length-1;i++){const[ax,ay]=RIVER[i],[bx,by]=RIVER[i+1],nseg=Math.ceil(Math.hypot(bx-ax,by-ay)/3);for(let k=0;k<nseg;k++)pts.push([ax+(bx-ax)*k/nseg,ay+(by-ay)*k/nseg])}pts.push(RIVER[RIVER.length-1]);
  const pos=[],idx=[];for(let i=0;i<pts.length;i++){const p0=pts[Math.max(0,i-1)],p1=pts[Math.min(pts.length-1,i+1)],dx=p1[0]-p0[0],dy=p1[1]-p0[1],l=Math.hypot(dx,dy)||1,w=5.6;
   pos.push(pts[i][0]-dy/l*w,WATER,pts[i][1]+dx/l*w,pts[i][0]+dy/l*w,WATER,pts[i][1]-dx/l*w);if(i)idx.push(i*2-2,i*2,i*2-1,i*2-1,i*2,i*2+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeBoundingSphere();
  EX.water=new THREE.Mesh(g,waterMat());EX.water.renderOrder=1;scene.add(EX.water);EX.objs.push(EX.water)}
 // ---- THE CITY: a street grid on the plateau; blocks hold procedural buildings (brick walk-ups, glass towers, concrete
 // mid-rises) and two landmark buildings from the kit at the plaza. Street lights, bollards, planters along the streets.
 const CH=EXCITY.h,lamps=[],roofs=[],props=[],hero=[];
 const SX=[120,134,148,162,176],SY=[22,36,50,64,78];                // street lines
 for(let bi=0;bi<4;bi++)for(let bj=0;bj<4;bj++){const x0=SX[bi]+2.2,y0=SY[bj]+2.2,x1=SX[bi+1]-2.2,y1=SY[bj+1]-2.2;
  if(bi==2&&bj==1){                                                // THE PLAZA: open square with the landmark buildings and a fountain
   hero.push(['bld_m',x0+3.2,y0+5.4,0],['bld_s',x1-3.2,y1-5.2,Math.PI]);solid(x0+.4,y0+.7,5.6,4.9,9.4);solid(x1-5.15,y1-6.06,4.65,5.46,6.4);   // footprints match the kit models (origin at the front, scale .375)
   world.add(cyl(1.6,1.8,.35,16),0x9a958c,{p:[(x0+x1)/2,CH+.17,(y0+y1)/2],shadow:true,gr:1.1});world.add(cyl(1.35,1.35,.05,16),0x2c5a66,{p:[(x0+x1)/2,CH+.33,(y0+y1)/2],gr:-3});
   world.add(cyl(.12,.16,1.4,8),0xd9dde2,{p:[(x0+x1)/2,CH+1,(y0+y1)/2],gr:.4});world.add(cyl(.02,.02,1.42,6),0x7ff0e0,{p:[(x0+x1)/2+.13,CH+1,(y0+y1)/2],gr:-1});   // a slim light column
   for(let k=0;k<6;k++)props.push(['planter',(x0+x1)/2+Math.cos(k)*3.6,(y0+y1)/2+Math.sin(k)*3.6,k]);continue}
  // split the block into 1-3 lots along x, each a building
  let x=x0;while(x<x1-2.5){const w=Math.min(x1-x,3.5+hsh(x|0,y0|0)*4.5),r=hsh(bi*7+bj,x|0),style=r<.4?0:r<.7?2:1;
   const floors=style==1?7+(hsh(x|0,bj)*9|0):style==0?3+(hsh(bj,x|0)*3|0):4+(hsh(x|0,bi)*4|0);exBuilding(x,y0,w,y1-y0,floors,style,CH,roofs);solid(x,y0,w,y1-y0,floors*1.25);x+=w+.6}}
 // streets: lamps every 7 tiles, alternating sides, a dashed centre line
 for(const sx of SX)for(let y=SY[0];y<=SY[4];y+=7)lamps.push([sx+(y%14?1.6:-1.6),y,y%14?Math.PI:0]);
 for(const sy of SY)for(let x=SX[0]+3.5;x<=SX[4];x+=7)lamps.push([x,sy+(x%14<7?1.6:-1.6),x%14<7?Math.PI/2:-Math.PI/2]);
 for(const sx of SX)for(let y=SY[0];y<SY[4];y+=1.6)world.add(FULL,0xd8d2b8,{p:[sx,CH+.012,y+.4],s:[.07,.5,1],r:FR,gr:1.3});
 for(const sy of SY)for(let x=SX[0];x<SX[4];x+=1.6)world.add(FULL,0xd8d2b8,{p:[x+.4,CH+.012,sy],s:[.5,.07,1],r:FR,gr:1.3});
 // kerbs along the blocks
 for(let bi=0;bi<4;bi++)for(let bj=0;bj<4;bj++){const x0=SX[bi]+1.9,y0=SY[bj]+1.9,x1=SX[bi+1]-1.9,y1=SY[bj+1]-1.9,c=0xa59f94;
  world.add(new THREE.BoxGeometry(x1-x0,.08,y1-y0),0xa8a296,{p:[(x0+x1)/2,CH+.04,(y0+y1)/2],gr:1.2});
  for(const[px,py,w2,d2]of[[(x0+x1)/2,y0,x1-x0,.1],[(x0+x1)/2,y1,x1-x0,.1],[x0,(y0+y1)/2,.1,y1-y0],[x1,(y0+y1)/2,.1,y1-y0]])world.add(new THREE.BoxGeometry(w2,.1,d2),c,{p:[px,CH+.05,py],gr:1.1})}
 // main road + south road: lamps along them; a bridge over the river
 for(const r of ROADS.slice(0,2))for(let i=0;i<r.length-1;i++){const[ax,ay]=r[i],[bx,by]=r[i+1],L3=Math.hypot(bx-ax,by-ay),dx=(bx-ax)/L3,dy=(by-ay)/L3;
  for(let s2=4;s2<L3;s2+=9){const x=ax+dx*s2-dy*1.7,y=ay+dy*s2+dx*1.7;if(rectD(x,y,EXCITY)<2||polyD(x,y,RIVER)<6)continue;lamps.push([x,y,Math.atan2(dx,dy)+Math.PI/2])}}
 {const{x,y}=BRIDGE,h=.3,L4=14,ry=Math.atan2(-2,-22);                // deck, rails, and slim tech light strips on the rails
  world.add(cbox(L4,.22,2.6,.04),0x8d8a84,{p:[x,h,y],r:[0,ry,0],shadow:true,gr:1.2});
  for(const s3 of[-1,1]){world.add(cbox(L4,.08,.06,.01),0x5d6168,{p:[x+Math.sin(ry)*1.25*s3,h+.55,y+Math.cos(ry)*1.25*s3],r:[0,ry,0],gr:.6});
   world.add(cbox(L4,.025,.03,.005),0x7ff0e0,{p:[x+Math.sin(ry)*1.25*s3,h+.5,y+Math.cos(ry)*1.25*s3],r:[0,ry,0],gr:-1});
   for(let k=-3;k<=3;k++)world.add(cyl(.03,.03,.5,6),0x5d6168,{p:[x+Math.cos(ry)*k*2+Math.sin(ry)*1.25*s3,h+.3,y-Math.sin(ry)*k*2+Math.cos(ry)*1.25*s3],gr:.6})}
  for(const k of[-2,2])world.add(cbox(.5,1.2,2.2,.04),0x8a857c,{p:[x+Math.cos(ry)*k*2.2,h-.6,y-Math.sin(ry)*k*2.2],r:[0,ry,0],gr:1.3});EX.deck={x,y,ry,L:L4,h:h+.11}}
 // ---- RELAY HILL: a lattice mast with a blinking light, a small white dome station, sci-fi pylons
 {const{x,y}=RELAY,h=thAt(x,y);for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]])world.seg([x+a*.6,h,y+b*.6],[x+a*.12,h+9,y+b*.12],.05,0x9aa0a8,{r2:.03,n:5,gr:.4});
  for(let k=1;k<9;k++){const w=.6-k*.055;world.add(new THREE.BoxGeometry(w*2,.03,.03),0x9aa0a8,{p:[x,h+k,y-w],gr:.4});world.add(new THREE.BoxGeometry(.03,.03,w*2),0x9aa0a8,{p:[x-w,h+k,y],gr:.4})}
  world.add(ico(.09,1),0xff4d4d,{p:[x,h+9.1,y],gr:-1,smooth:true});EX.mast={x,y:h+9.1,z:y};
  world.add(new THREE.SphereGeometry(1.5,16,8,0,6.283,0,1.6),0xe8eaee,{p:[x+3.2,h,y+2.4],smooth:true,shadow:true,gr:.4});world.add(cyl(1.55,1.55,.6,16),0xd2d5da,{p:[x+3.2,h+.3,y+2.4],gr:.6});
  world.add(cbox(.7,.04,.02,.005),0x7ff0e0,{p:[x+3.2,h+.45,y+.84],gr:-1});solid(x+1.8,y+1,2.8,2.8,3);solid(x-.7,y-.7,1.4,1.4,9)}
 // ---- SOLAR FIELD: rows of tilted panels (dark glass, a thin teal edge)
 for(let y=SOLAR.y0;y<SOLAR.y1;y+=3.4)for(let x=SOLAR.x0;x<SOLAR.x1;x+=2.6){const h=thAt(x+1,y+.6);
  world.add(new THREE.BoxGeometry(2.3,.04,1.3),0x1d2a3a,{p:[x+1.15,h+.55,y+.6],r:[-.5,0,0],gr:-3});
  world.add(new THREE.BoxGeometry(2.3,.015,.02),0x7ff0e0,{p:[x+1.15,h+.86,y+.04],r:[-.5,0,0],gr:-1});
  world.add(cyl(.03,.03,.5,5),0x8a8f96,{p:[x+.3,h+.25,y+.6],gr:.6});world.add(cyl(.03,.03,.5,5),0x8a8f96,{p:[x+2,h+.25,y+.6],gr:.6})}
 // ---- WIND TURBINES on the ridge: tall white towers, rotors turn (instanced, moved each frame)
 EX.turb=[];for(const[x,y]of[[150,136],[160,144],[170,152],[156,162],[166,170],[142,150]]){const h=thAt(x,y);
  world.add(cyl(.12,.24,9,10),0xeef0f2,{p:[x,h+4.5,y],smooth:true,shadow:true,gr:.25});world.add(cbox(.9,.36,.36,.06),0xe4e7ea,{p:[x,h+9.1,y],r:[0,-.6,0],gr:.25});
  world.add(cbox(.06,.03,.3,.005),0xff4d4d,{p:[x,h+9.3,y],gr:-1});EX.turb.push([x+Math.sin(-.6)*.55,h+9.1,y+Math.cos(-.6)*.55,-.6+Math.PI/2,hsh(x,y)*6])}
 // ---- FARMSTEAD: a house, a barn, fences round the fields
 {const x=44,y=148,h=thAt(x,y);world.add(cbox(3.4,1.6,2.4,.04),0xd9cdb5,{p:[x,h+.8,y],shadow:true,ao:AO_BASE,gr:1});world.add(prism([[-1.9,0],[1.9,0],[0,1.1]],2.7,.03),0x6b4c3a,{p:[x,h+1.6,y],shadow:true,gr:1});
  for(const k of[-1,0,1])world.add(FULL,0x2a3440,{p:[x+k*1.05,h+1.05,y-1.21],s:[.5,.55,1],r:[0,Math.PI,0],gr:-2});
  world.add(cbox(3.6,2.2,3,.04),0x8a3f32,{p:[x+6,h+1.1,y+1],shadow:true,gr:1.2});world.add(prism([[-2,0],[2,0],[0,1.2]],3.2,.03),0x4c4c4f,{p:[x+6,h+2.2,y+1],r:[0,Math.PI/2,0],gr:1});
  solid(x-1.7,y-1.2,3.4,2.4,3);solid(x+4.2,y-.5,3.6,3,3.4);
  world.add(cbox(.5,.06,.04,.01),0x7ff0e0,{p:[x,h+1.62,y-1.23],gr:-1})}   // a small light over the door
 for(let x=FARM.x0;x<FARM.x1;x+=1.6)for(const y of[FARM.y0,FARM.y1])if(roadD(x,y)>2)props.push(['fence',x,y,0]);
 for(let y=FARM.y0;y<FARM.y1;y+=1.6)for(const x of[FARM.x0,FARM.x1])if(roadD(x,y)>2)props.push(['fence',x,y,Math.PI/2]);
 // ---- BEACON terminals (kit) with a faint light beam you can see from far away
 EX.beams=[];for(const b of BEACONS){const h=thAt(b.x,b.y);props.push(['terminal',b.x,b.y,hsh(b.x|0,b.y|0)*6],['column',b.x,b.y,hsh(b.x|0,b.y|0)*6]);
  const bm=new THREE.Mesh(new THREE.CylinderGeometry(.06,.18,40,8,1,true),new THREE.MeshBasicMaterial({color:0x7ff0e0,transparent:true,opacity:.22,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
  bm.position.set(b.x,h+20,b.y);scene.add(bm);EX.objs.push(bm);EX.beams.push(bm)}
 // ---- NATURE: trees by zone (forest NW dense, scattered elsewhere, none on roads, water or buildings), rocks, bushes, ferns, flowers
 const R=seeded(9001),T=[];
 const ok=(x,y,m)=>x>3&&y>3&&x<EXW-3&&y<EXW-3&&!GRID[(y|0)*EXW+(x|0)]&&roadD(x,y)>m&&polyD(x,y,RIVER)>5&&rectD(x,y,EXCITY)>3&&!inRect(x,y,SOLAR,2)&&!inRect(x,y,FARM,-1)&&Math.hypot(x-RELAY.x,y-RELAY.y)>5;
 const forest=(x,y)=>Math.max(0,1-Math.hypot((x-36)/34,(y-56)/46))*1.4+vnoise(x/20,y/20)*.45-.25;
 for(let i=0;i<9000&&T.length<2600*q.tr;i++){const x=3+R()*(EXW-6),y=3+R()*(EXW-6);if(!ok(x,y,2.2))continue;const h=thAt(x,y);if(h>9)continue;
  const f=forest(x,y),edge=sstep(20,4,Math.min(x,y,EXW-x,EXW-y));if(R()>Math.max(f,.06+edge*.3))continue;
  const pine=h>3.5||R()<.35+f*.2,k=pine?['pine1','pine3','pine5'][R()*3|0]:['tree1','tree3','tree5'][R()*3|0];T.push([k,x,y,h,R()*6.28,.36*(.8+R()*.45)])}
 for(let i=0;i<14;i++){const a=R()*6.28,r=2+R()*7,x=GROVE.x+Math.cos(a)*r,y=GROVE.y+Math.sin(a)*r;if(ok(x,y,1))T.push(['twisted',x,y,thAt(x,y),R()*6.28,.2*(.8+R()*.4)])}   // the twisted grove (smaller scale: these trees are huge)
 for(let i=0;i<12;i++){const x=150+R()*26,y=132+R()*44;if(ok(x,y,2))T.push(['dead',x,y,thAt(x,y),R()*6.28,.3*(.8+R()*.4)])}     // a few dead trees on the windy ridge
 // city street trees
 for(const sx of SX)for(let y=SY[0]+3.5;y<SY[4];y+=7)if(R()<.7)T.push(['tree3',sx+(y%14<7?-1.7:1.7),y,CH,R()*6.28,.26]);
 const LEAFG=[[.34,.47,.2],[.29,.42,.17],[.4,.5,.22],[.45,.48,.2]],PINEG=[[.2,.33,.18],[.17,.29,.16],[.23,.36,.2]];
 for(const t of T){const[k,x,y,h,ry,s]=t,lg=k.startsWith('pine')?PINEG[(x*7|0)%3]:k==='twisted'?[.42,.62,.6]:LEAFG[(y*5|0)%4];
  EX.trees.push({k,x,y,z:h-.05,ry,s,c:lg});if(k!=='dead'||s>.2){const ci=(y|0)*EXW+(x|0);if(!TRK.has(ci))TRK.set(ci,[]);TRK.get(ci).push([x,y,k==='twisted'?.5:.16])}}
 const small=[];for(let i=0;i<5200*q.tr;i++){const x=3+R()*(EXW-6),y=3+R()*(EXW-6);if(!ok(x,y,1.5))continue;const h=thAt(x,y);if(h>10)continue;const f=forest(x,y),r=R();
  if(r<.12)small.push([['rock1','rock2','rock3'][R()*3|0],x,y,h-.05,R()*6.28,.18+R()*.25]);else if(r<.3&&f>.2)small.push(['fern',x,y,h,R()*6.28,.3+R()*.15]);
  else if(r<.42)small.push([R()<.5?'bush':'bushf',x,y,h,R()*6.28,.3+R()*.15]);else if(r<.5&&f<.4)small.push(['flowers',x,y,h,R()*6.28,.25+R()*.1])}
 for(let i=0;i<46;i++){const a=R()*6.28,r=1+R()*9;small.push(['flowers',GROVE.x+Math.cos(a)*r,GROVE.y+Math.sin(a)*r,0,R()*6.28,.42+R()*.18,1])}   // glowing flowers in the grove (last flag = glows at night)
 for(const sm of small)if(!sm[3])sm[3]=thAt(sm[1],sm[2]);EX.small=small;
 // ---- bake everything into chunk meshes, then load the kit and make the instanced kinds
 arena=world.finish();world=null;CITY_VERTS=arena.verts();drawWC();navTops();
 const kit=await loadKit();EX.kit=!!kit;if(!EX)return;
 if(kit){const M=exMat({map:kit.tex,side:THREE.DoubleSide}),MF=exMat({map:kit.tex,side:THREE.DoubleSide}),MSm=exMat({map:kit.tex,side:THREE.DoubleSide}),MS=exMat(),MG=exMat({map:kit.tex,side:THREE.DoubleSide,glow:1});EX.M=M;EX.MF=MF;EX.MSm=MSm;EX.MG=MG;
  const K=(name,max,mat=MS)=>kit[name]?kind(kit[name],max,mat):null;
  for(const k of['tree1','tree3','tree5','pine1','pine3','pine5','twisted']){EX.near[k]=K(k,q.nc+6,M);EX.far[k]=K(k+'_lo',Math.ceil(q.far/6),MF)}EX.near.dead=K('dead',[0,4,8][ql],MS);
  // small things and props: placed once (they're light), only drawn near you (see exPick)
  EX.smallK={};for(const k of['rock1','rock2','rock3','fern','bush','bushf','flowers'])EX.smallK[k]=K(k,q.smc,MSm);EX.glowK=K('flowers',60,MG);
  {const g=new THREE.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);EX.blob=kind(g,q.nc*7+60,blobMat());EX.blob.renderOrder=1;
   EX.halo=kind(new THREE.PlaneGeometry(1,1),120,haloMat());EX.halo.renderOrder=2}
  // PROPS (lamps, fences, roof units, beacon pylons, the two landmark buildings): listed once, drawn only within a range that
  // suits their size (see exPick). R = how far away each kind still shows (tiles).
  EX.props=[];EX.propK={};const PR={lamp:2.6,fence:1.6,antenna:2.2,acstack:2,planter:1.6,terminal:3,column:4,bld_m:99,bld_s:99};
  const fixed=(name,list)=>{if(!kit[name]||!list.length)return;EX.propK[name]=K(name,Math.min(list.length,name.startsWith('bld')?2:200),MS);EX.propK[name].R=PR[name];
   for(const[x,y,ry,sc,h]of list)EX.props.push([name,x,y,ry,sc,h])};
  // turbine rotors: three blades, turned every frame
  {const mg=new Merger();for(let b=0;b<3;b++){const a=b*2.094;mg.add(cbox(.06,2.6,.12,.01),0xf2f4f6,{p:[Math.sin(a)*1.3,Math.cos(a)*1.3,0],r:[0,0,-a],gr:.2})}mg.add(cyl(.12,.1,.3,8),0xe4e7ea,{r:[Math.PI/2,0,0]});
   const g=mg.geometry(false),c=g.attributes.color,c4=new Float32Array(c.count*4);for(let i=0;i<c.count;i++){c4.set([c.getX(i),c.getY(i),c.getZ(i),1],i*4)}g.setAttribute('color',new THREE.BufferAttribute(c4,4));
   EX.rotor=kind(g,EX.turb.length,MS);EX.rotor.count=EX.turb.length}}
 // ---- grass tufts (instanced, re-scattered around you as you move)
 {const pos=[],nor=[],col=[];for(let b=0;b<5;b++){const a=b*1.257+.3,r=.04+b%2*.03,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.2+(b*37%11)/11*.16,lean=.06,w=.022;
   pos.push(x-Math.sin(a)*w,0,z+Math.cos(a)*w,x+Math.sin(a)*w,0,z-Math.cos(a)*w,x+Math.cos(a)*lean,h,z+Math.sin(a)*lean);
   for(let v=0;v<3;v++){nor.push(0,1,0);const k=v==2?1.12:.68;col.push(.44*k,.56*k,.28*k,1)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,4));
  EX.grass=kind(g,q.gr,exMat({side:THREE.DoubleSide}))}
 EX.pickT=0;exPick(true)}

// a procedural building: walls + window grid + roof details. style 0 brick walk-up, 1 glass tower, 2 concrete mid-rise.
// Windows are marked so they show the sky by day and some glow warm at night; towers get a thin light strip at the crown.
const WLIT=(a,b)=>{const r=hsh(Math.round(a*7),Math.round(b*7));return r<.42?0xe8a868:r<.5?0xa9c8e8:0x2b2724};   // a window: warm lit, cool lit (screens), or dark
function exBuilding(x0,y0,w,d,floors,style,base,roofs){const FH=1.25,H=floors*FH,cx=x0+w/2,cz=y0+d/2;
 const wall=[0xa05a46,0x8a8f96,0xb8b1a4][style],trim=[0xd9cfb6,0x5c6470,0xd8d4cc][style],k=.92+hsh(x0|0,y0|0)*.14;
 world.add(cbox(w,H,d,.03),wall,{p:[cx,base+H/2,cz],k,shadow:true,ao:AO_BASE,gr:style==1?.45:style==2?.6:.9});
 world.add(cbox(w+.12,.18,d+.12,.03),trim,{p:[cx,base+H+.09,cz],gr:.9});                                  // parapet / cornice
 if(style==1){world.add(cbox(w-.4,.05,.02,.005),0x7ff0e0,{p:[cx,base+H-.25,y0-.01],gr:-1});world.add(cbox(w-.4,.05,.02,.005),0x7ff0e0,{p:[cx,base+H-.25,y0+d+.01],gr:-1});   // crown light strips
  for(const[a,b]of[[x0-.01,y0-.01],[x0+w+.01,y0+d+.01]])world.add(cbox(.03,H-.4,.03,.005),0x7ff0e0,{p:[a,base+H/2,b],gr:-1})}   // two lit corner edges
 // windows on all four faces
 const faces=[[0,-1,w],[0,1,w],[-1,0,d],[1,0,d]];
 for(const[fx,fz,len]of faces){const n=Math.max(1,Math.floor(len/(style==1?.85:1.15))),sp=len/n,ry=fx?(fx>0?Math.PI/2:-Math.PI/2):(fz>0?0:Math.PI);
  for(let f=0;f<floors;f++){const y=base+f*FH+(f==0?.62:.7);
   if(style==2){world.add(new THREE.PlaneGeometry(len-.3,.48),WLIT(cx+f,cz+fx+fz*3),{p:[cx+fx*(w/2+.012),y,cz+fz*(d/2+.012)],r:[0,ry,0],gr:-2});continue}   // ribbon window
   for(let i=0;i<n;i++){const o=-len/2+sp*(i+.5),px=cx+(fx?fx*(w/2+.012):o),pz=cz+(fz?fz*(d/2+.012):o);
    if(f==0&&style==0&&i%3==1){world.add(new THREE.PlaneGeometry(sp*.7,.9),0x3a2a22,{p:[px,base+.45,pz],r:[0,ry,0],gr:.3});continue}   // street doors
    world.add(new THREE.PlaneGeometry(style==1?sp*.86:sp*.5,style==1?FH*.8:.62),WLIT(px*3+f,pz*3+f*7),{p:[px,y,pz],r:[0,ry,0],gr:-2});
    if(style==0&&ql>0)world.add(new THREE.BoxGeometry(sp*.6,.05,.08),trim,{p:[px+fx*.03,y-.34,pz+fz*.03],r:[0,ry,0],gr:.8})}}}   // sills
 if(style==1)for(let f=1;f<floors;f++)world.add(cbox(w+.04,.04,d+.04,.005),0x4a525c,{p:[cx,base+f*FH,cz],gr:.4});   // floor bands on towers
 // roof: units and antennas (kit, instanced) on the bigger roofs
 if(w*d>14){roofs.push([cx-w*.2,cz,base+H+.18,1]);if(floors>5)roofs.push([cx+w*.25,cz-d*.2,base+H+.18,0])}}

// ---- every ~0.2 s: choose which trees and small things to draw (near = full, far = simple), only in front of you,
// and keep the grass patch around you. In a frame the GPU only draws what's listed.
const _fwd=new V3();
function exPick(force){if(!EX||!EX.kit)return;const q=EXQ[ql],near=q.near,far=Math.min(q.ff*ENV.fogK+10,q.ff),px=P.x,py=P.y;
 cam.getWorldDirection(_fwd);const fx=_fwd.x,fz=_fwd.z,fl=Math.hypot(fx,fz)||1;
 const cnt={},fc={};for(const k in EX.near)cnt[k]=0;for(const k in EX.far)fc[k]=0;
 const cand=EX.cand||(EX.cand=[]);cand.length=0;
 for(const t of EX.trees){const dx=t.x-px,dy=t.y-py,d=Math.hypot(dx,dy);if(d>far)continue;
  if(d>8&&(dx*fx+dy*fz)/fl<-d*.42)continue;                        // behind you (with a wide margin, so turning doesn't pop)
  t.d=d;cand.push(t)}
 cand.sort((a,b)=>a.d-b.d);                                         // nearest first: when a cap is reached, it's the far ones that go
 const B=3,put=(m,arr,t)=>{if(!m||arr[t.k]>=m.instanceMatrix.count)return;m.setMatrixAt(arr[t.k],_mx);m.setColorAt(arr[t.k],_gc.setRGB(...t.c));arr[t.k]++};let nb=0;
 for(const t of cand){if(t.k==='dead'&&t.d>near*1.5)continue;_mx.compose(_p.set(t.x,t.z,t.y),_q.setFromEuler(_eu.set(0,t.ry,0)),_s.set(t.s,t.s,t.s));
  if(t.d<near+B||t.k==='dead')put(EX.near[t.k],cnt,t);                // inside the band a tree is in BOTH lists: the dithered fade swaps them smoothly
  if(t.d>near-B&&t.k!=='dead')put(EX.far[t.k],fc,t);
  if(t.d<near&&EX.blob&&nb<EX.blob.instanceMatrix.count){const r=t.s*(t.k==='twisted'?14:t.k.startsWith('pine')?7:9);_mx.compose(_p.set(t.x,t.z+.06,t.y),_q.identity(),_s.set(r,1,r));EX.blob.setMatrixAt(nb++,_mx)}}
 EX.M.uniforms.fade.value.set(-1,0,near,near+B);EX.MF.uniforms.fade.value.set(near-B,near,far-10,far);EX.MSm.uniforms.fade.value.set(-1,0,q.sm-3,q.sm);EX.MG.uniforms.fade.value.set(-1,0,q.sm-3,q.sm);
 for(const k in EX.near)if(EX.near[k]){EX.near[k].count=cnt[k];EX.near[k].instanceMatrix.needsUpdate=true;if(EX.near[k].instanceColor)EX.near[k].instanceColor.needsUpdate=true}
 for(const k in EX.far)if(EX.far[k]){EX.far[k].count=fc[k];EX.far[k].instanceMatrix.needsUpdate=true;if(EX.far[k].instanceColor)EX.far[k].instanceColor.needsUpdate=true}
 // small things: only within the near radius x 1.4
 const sc2={};let gl=0;for(const k in EX.smallK)sc2[k]=0;const sr=q.sm;
 for(const s of EX.small){const dx=s[1]-px,dy=s[2]-py;if(Math.abs(dx)>sr||Math.abs(dy)>sr||((dx*fx+dy*fz)/fl<-Math.hypot(dx,dy)*.42&&Math.abs(dx)+Math.abs(dy)>5))continue;const glow=s[6]&&EX.glowK,m=glow?EX.glowK:EX.smallK[s[0]];if(!m)continue;const i=glow?gl:sc2[s[0]];if(i>=m.instanceMatrix.count)continue;
  _mx.compose(_p.set(s[1],s[3],s[2]),_q.setFromEuler(_eu.set(0,s[4],0)),_s.set(s[5],s[5],s[5]));m.setMatrixAt(i,_mx);
  m.setColorAt(i,glow?_gc.setRGB(.45,.95,.85):s[0]==='fern'?_gc.setRGB(.28,.42,.18):s[0].startsWith('bush')?_gc.setRGB(.3,.44,.2):_gc.setRGB(.5,.55,.3));if(glow)gl++;else sc2[s[0]]++}
 for(const k in EX.smallK){const m=EX.smallK[k];if(m){m.count=sc2[k];m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}}if(EX.glowK){EX.glowK.count=gl;EX.glowK.instanceMatrix.needsUpdate=true;EX.glowK.instanceColor.needsUpdate=true}
 // props: each kind within its own range (x the small-things radius), nearest first is not needed: caps are generous
 if(EX.props){const pc={};for(const k in EX.propK)pc[k]=0;
  for(const pp of EX.props){const m=EX.propK[pp[0]];if(!m)continue;const dx=pp[1]-px,dy=pp[2]-py,d=Math.hypot(dx,dy),R=m.R>50?far+12:m.R*q.sm;if(d>R)continue;
   if(d>10&&(dx*fx+dy*fz)/fl<-d*.42)continue;const i=pc[pp[0]];if(i>=m.instanceMatrix.count)continue;
   _mx.compose(_p.set(pp[1],pp[5],pp[2]),_q.setFromEuler(_eu.set(0,pp[3],0)),_s.set(pp[4],pp[4],pp[4]));m.setMatrixAt(i,_mx);pc[pp[0]]++}
  for(const k in EX.propK){EX.propK[k].count=pc[k];EX.propK[k].instanceMatrix.needsUpdate=true}
  // lamp glows (night) and props' contact shadows
  let nh=0;const glow=WORLDM.uniforms.em.value>.05;for(const pp of EX.props){if(pp[0]!=='lamp'||!glow||nh>=EX.halo.instanceMatrix.count)continue;const d=Math.hypot(pp[1]-px,pp[2]-py);if(d>far)continue;
   _mx.compose(_p.set(pp[1]+Math.sin(pp[3])*.21,pp[5]+1.05,pp[2]+Math.cos(pp[3])*.21),_q.identity(),_s.set(1,1,1));EX.halo.setMatrixAt(nh++,_mx)}EX.halo.count=nh;EX.halo.instanceMatrix.needsUpdate=true}
 if(EX.blob){EX.blob.count=nb;EX.blob.instanceMatrix.needsUpdate=true}
 // GRASS: re-scatter only when you've moved a few tiles (positions come from a hash of the cell, so it's stable)
 const gk=(px/4|0)+','+(py/4|0);if(EX.grass&&(force||gk!==EX.gk)){EX.gk=gk;const g=EX.grass,max=g.instanceMatrix.count,R2=Math.sqrt(max/7)*1.1;let i=0;
  for(let y=Math.floor(py-R2);y<=py+R2&&i<max;y++)for(let x=Math.floor(px-R2);x<=px+R2&&i<max;x++){const dens=grassAt(x+.5,y+.5);if(!dens)continue;const n=Math.round(dens*7*hsh(x,y)+.3);
   for(let j=0;j<n&&i<max;j++){const gx=x+hsh(x*3+j,y),gy=y+hsh(x,y*3+j),s=.8+hsh(y+j,x)*.7;if((gx-px)**2+(gy-py)**2>R2*R2)continue;
    _mx.compose(_p.set(gx,thAt(gx,gy)-.02,gy),_q.setFromEuler(_eu.set(0,hsh(j,x+y)*6,0)),_s.set(s,s*(.8+hsh(x+j,y)*.6),s));g.setMatrixAt(i++,_mx)}}
  g.count=i;g.instanceMatrix.needsUpdate=true}}

// ---- per frame in Explore: wind, rotors, water, beacons, blinking light, river slow-down
function exStep(dt){if(!EX)return;EX.t+=dt;for(const m of EXM){if(m.uniforms.t)m.uniforms.t.value=EX.t;if(m.uniforms.wind)m.uniforms.wind.value=ENV.wind}
 if((EX.pickT-=dt)<=0){EX.pickT=.2;exPick()}
 if(EX.rotor)EX.turb.forEach((t,i)=>{_mx.compose(_p.set(t[0],t[1],t[2]),_q.setFromEuler(_eu.set(0,t[3],EX.t*(.6+ENV.wind*1.2)+t[4],'YXZ')),_s.set(1,1,1));EX.rotor.setMatrixAt(i,_mx)}),EX.rotor.instanceMatrix.needsUpdate=true;
 for(let i=0;i<BEACONS.length;i++){const b=BEACONS[i],got=EX.found.includes(i),bm=EX.beams[i];if(bm){bm.material.opacity=got?.06:.16+.08*Math.sin(EX.t*2+i);bm.material.color.setHex(got?0x9fb4c8:0x7ff0e0)}
  if(!got&&Math.hypot(P.x-b.x,P.y-b.y)<2.2){EX.found.push(i);try{const s=EXSAVE();s.b=EX.found;localStorage.vzex=JSON.stringify(s)}catch(e){}
   banner('BEACON '+EX.found.length+'/'+BEACONS.length);feed('Signal found: '+b.n);snd('pick');vib(30);if(EX.found.length==BEACONS.length)setTimeout(()=>banner('ALL SIGNALS FOUND'),1600)}}
 const inW=thAt(P.x,P.y)<WATER-.04;if(inW&&!P.mt){P.vx*=1-dt*4;P.vy*=1-dt*4}EX.wet=inW}   // wading through the river slows you down
// explore collision height: buildings and the border block (99), round tree trunks block, the bridge deck, else the terrain
function exTop(x,y){const ix=Math.floor(x),iy=Math.floor(y);if(ix<0||iy<0||ix>=EXW||iy>=EXW)return 99;if(GRID[iy*EXW+ix])return 99;
 const tr=EX&&EX.trk.get(iy*EXW+ix);if(tr)for(const t of tr)if((x-t[0])**2+(y-t[1])**2<t[2]*t[2])return 99;
 let h=thAt(x,y);const dk=EX&&EX.deck;if(dk){const dx=x-dk.x,dy=y-dk.y,a=dx*Math.cos(dk.ry)-dy*Math.sin(dk.ry),b=dx*Math.sin(dk.ry)+dy*Math.cos(dk.ry);if(Math.abs(a)<dk.L/2&&Math.abs(b)<1.3)h=Math.max(h,dk.h)}
 return h}
// leave Explore: free everything and go back to a normal 40 x 40 city (for the menu backdrop and the next match)
function leaveExplore(){if(!EX)return;for(const o of EX.objs){scene.remove(o);if(o.userData.k==='t'||o.isLine)o.geometry.dispose();if(o.isInstancedMesh)o.dispose&&o.dispose()}
 EX=null;EXM.length=0;TH=null;if(arena){arena.dispose();arena=null}cam.far=200;cam.updateProjectionMatrix();setMapSize(40);for(const me of STATIC.meshes)me.visible=true;VD=QS[ql].vd;
 seed=4242;lvl=lvl==4?4:lvl;genCity(seeded(4242));buildArena();drawWC();navTops()}

