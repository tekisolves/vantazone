// THE LANCE, how it looks (0.105). One fighter's whole signature strike: the turning seal, the vanta drawn in, the ground, the beam. What happens and
// when is game/art.js; this file is only told, every frame, where the hands are and how full he is.
//
// One main shape at a time, so it stays readable (Riot's VFX guide): gathering, the eye goes to the SEAL round his front hand; letting go, to the BEAM.
//   SEAL     three rings on one axis, turning against each other. It writes itself, spins up as he fills, opens wide as he lets go and closes round the beam
//   GATHER   vanta runs in a spiral into the blade of his back hand; short arcs jump from it to the ground
//   BEAM     a white thread in crimson, torn ink edges, two strands winding round it, arcs streaming off
//   GROUND   dust is drawn in along the floor, cracks open under his feet, stones lift and shake; the release throws it all outward
// Everything is painted with the game's own brush (style/brush.js) and inked, and drawn as solid paint, not added light, so it holds on a bright sky.
// Cost: at most 9 draws and no lights while it runs, nothing when it doesn't. Every picture is worked out on the graphics chip from one small texture.
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { brushTexture, puffTexture, jagged, strip } from '../style/brush.js';
import { wordTexture } from '../game/glyphs.js';
import './watchfx.js';

export const LANCE_LOOK = {
  hero: '#E8152F', foe: '#7A3CFF',           // his scarf's crimson; the dark path's violet
  seal: .50, open: 1.5, collar: .44,         // m: the seal's radius when he is full, at its widest, and closed round the beam
  beam: .50,                                 // m: half the width the beam is painted in, at full power (its white thread is a sixth of that)
  stones: [10, 20], arcs: [4, 7],            // [phone, everything else]
};
// (no // comments inside the shaders: Babylon cuts shader text at every ';', comments too)
const S = Effect.ShadersStore, FLAT = 'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 q;void main(){q=uv*2.-1.;gl_Position=worldViewProjection*vec4(position,1.);}';
const HEAD = 'precision highp float;varying vec2 q;uniform sampler2D brush;uniform vec3 tint;uniform float time,k;const vec3 INK=vec3(.006,.003,.007);float band(float d,float w){return 1.-smoothstep(w,w+.010,abs(d));}mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}';
S.wSealVertexShader = S.wDrawVertexShader = S.wBeamVertexShader = S.lSealVertexShader = S.lDrawVertexShader = S.lGroundVertexShader = S.lBeamVertexShader = FLAT;
// SEAL. layer 0: the word between two rings and a seven-pointed star. layer 1: broken arcs with teeth. layer 2: long thin arcs. t: how much is written, thin: how far gone
S.lSealFragmentShader = `${HEAD}uniform sampler2D word;uniform float t,gone,layer,spin;
float star(vec2 p,float R){float d=9.;for(int i=0;i<7;i++){float a=float(i)*.897598,b=a+2.692794;vec2 A=R*vec2(cos(a),sin(a)),B=R*vec2(cos(b),sin(b)),e=B-A,w=p-A;d=min(d,length(w-e*clamp(dot(w,e)/dot(e,e),0.,1.)));}return d;}
void main(){float r=length(q);if(r>1.)discard;float an=atan(q.x,q.y),wr=1.-smoothstep(t*1.06-.05,t*1.06,abs(an)/3.14159);float a=0.,e=0.,hot=0.;
 if(layer<.5){vec2 u=turn(spin)*q;a=max(band(r-.950,.017),band(r-.895,.007));e=band(r-.925,.062);float w=texture2D(word,u*.5+.5).a*step(.66,r);a=max(a,w);e=max(e,max(texture2D(word,u*.5+.5+vec2(.010,-.010)).a,texture2D(word,u*.5+.5-vec2(.010,-.010)).a)*step(.64,r));
  a=max(a,band(r-.625,.013));e=max(e,band(r-.625,.034));float s=star(turn(-spin*1.6)*q,.61);a=max(a,band(s,.010));e=max(e,band(s,.029)*step(r,.64));float s2=star(turn(spin*2.4)*q,.30);a=max(a,band(s2,.008)*step(r,.31));a=max(a,band(r-.31,.008));e=max(e,max(band(s2,.022),band(r-.31,.022))*step(r,.335));hot=k*(1.-smoothstep(0.,.35,r));}
 else if(layer<1.5){float b=atan((turn(spin)*q).x,(turn(spin)*q).y),c=smoothstep(.16,.20,abs(fract(b*.63662)-.5));a=band(r-.90,.030)*c;e=band(r-.90,.062)*smoothstep(.13,.17,abs(fract(b*.63662)-.5));float z=abs(fract(b*7.63944)-.5);float th=step(.30,z)*step(.70,r)*step(r,.80);a=max(a,th*c);a=max(a,band(r-.66,.007));e=max(e,band(r-.66,.024));}
 else{vec2 v=turn(spin)*q;float b=atan(v.x,v.y);a=band(r-.96,.009)*smoothstep(.10,.14,abs(fract(b*.31831)-.5))+band(r-.86,.012)*smoothstep(.27,.30,abs(fract(b*.47746+.2)-.5));e=band(r-.96,.018)*.7+band(r-.86,.030)*smoothstep(.25,.28,abs(fract(b*.47746+.2)-.5));}
 vec3 n=texture2D(brush,q*.5+.3).rgb;float dry=smoothstep(gone*1.15-.12,gone*1.15,n.r+.06)*(.78+.22*smoothstep(.25,.6,n.b));a*=wr;e*=wr;
 vec3 c=mix(INK,mix(tint,vec3(1.,.93,.88),clamp(.02+.20*k*k*n.g+hot*.7,0.,1.)),smoothstep(.15,.7,a));float al=max(a,e*.86)*dry;if(al<.01)discard;gl_FragColor=vec4(c,al);}`;
// GATHER: strands of vanta run round and in, faster the nearer they get, to a white point. out_: the same thing blown outward
S.lDrawFragmentShader = `${HEAD}uniform float seed;void main(){float r=length(q);if(r>1.)discard;float an=atan(q.y,q.x),l=log(r+.02);vec2 u=vec2(an*.31831+l*.62-time*.9+seed,l*.42+time*1.25);vec3 n=texture2D(brush,u*vec2(1.,.6)).rgb;
 float room=(1.-smoothstep(.55,1.,r))*smoothstep(.03,.12,r),s=smoothstep(.66-.05*k,.70-.05*k,n.r+.08*(1.-r)),in_=smoothstep(.70-.05*k,.76-.05*k,n.r+.08*(1.-r));float hair=(1.-smoothstep(.008,.022,abs(n.g-.5)))*room;
 float core=exp(-r*r*(150.-70.*k)),halo=exp(-r*r*26.);vec3 c=mix(INK,tint,max(in_,hair));c=mix(c,vec3(1.,.93,.88),clamp(hair*.35*in_+halo*.75,0.,1.));float al=clamp(s*room*(.35+.65*k),0.,1.);al=max(al,hair*.85*k);al=max(al,halo*.8*k);c=mix(c,vec3(1.),core);al=max(al,core);if(al<.01)discard;gl_FragColor=vec4(c,al);}`;
// GROUND, lying flat. k: gathering (dust runs inward, the light of it on the floor), wave: 0..1 a ring thrown outward
S.lGroundFragmentShader = `${HEAD}uniform float wave,spin;void main(){float r=length(q);if(r>1.)discard;float an=atan(q.y,q.x),l=log(r+.05);vec3 n=texture2D(brush,vec2(an*.31831*2.+l*.5-time*.12,l*.55+time*.55)).rgb;
 float room=smoothstep(.10,.30,r)*(1.-smoothstep(.45,.95,r)),dust=smoothstep(.50,.72,n.r)*room*k;float pool=exp(-r*r*9.)*k*(.86+.14*sin(time*31.));
 vec2 v=turn(spin)*q;float b=atan(v.x,v.y),ring=(band(r-.52,.0035)*smoothstep(.10,.16,abs(fract(b*.47746)-.5))+band(r-.485,.007)*smoothstep(.30,.34,abs(fract(b*.79577)-.5)))*k;
 float R=.12+.86*wave,w=.16*(1.-wave)+.02,on=step(.001,wave)*(1.-smoothstep(.65,1.,wave)),d=(r-R)/w+(n.g-.5)*.6,burst=(1.-smoothstep(.2,1.,abs(d)))*on,lip=(1.-smoothstep(.05,.22,abs(d-.55)))*on;
 vec3 c=mix(vec3(.50,.41,.33),vec3(.27,.21,.17),n.b);float al=max(dust*.70,burst*.8);c=mix(c,tint,clamp(pool*1.2+ring,0.,1.));al=max(al,max(pool*.70,ring*.6));c=mix(c,INK,lip*.45);al=max(al,lip*.5);if(al<.01)discard;gl_FragColor=vec4(c,al);}`;
// BEAM, a strip along +y from his hand. len in metres, live: 1 whole .. 0 gone (it thins to a thread, it does not fade)
S.lBeamFragmentShader = `${HEAD}uniform float len,live,seed;
void main(){float m=(q.y*.5+.5)*len,x=q.x,tip=len-m;vec3 n=texture2D(brush,vec2(x*.16+.31+seed,m*.085-time*2.7)).rgb,f=texture2D(brush,vec2(x*.55+.7,m*.13-time*3.9+seed)).rgb;
 float grow=1.-exp(-m*2.2),throat=exp(-m*5.),R=(.05+.25*grow+.03*sin(m*2.1-time*34.)*grow+.20*exp(-tip*2.2))*live,E=R+((n.r-.5)*.34+(f.b-.5)*.10)*grow*live,X=x+(n.g-.5)*.10*grow,ax=abs(X);
 float body=1.-smoothstep(E-.02,E+.004,ax),ink=(1.-smoothstep(E+.02,E+.04+.13*n.b*n.r,ax))*step(.02,live);float streak=smoothstep(.50,.58,f.r),dark=smoothstep(.60,.66,1.-f.g);
 float cw=R*(.20+.16*(n.r-.5))+.012,core=1.-smoothstep(cw,cw+.03,abs(X+(f.g-.5)*.06)),halo=exp(-ax*ax/(R*R*.32+.0005));
 vec3 c=mix(INK,mix(tint*.42,tint,streak),body);c=mix(c,INK,body*dark*.75*(1.-halo));c=mix(c,tint*1.5+vec3(.25,.04,.03),body*halo*.8);c=mix(c,vec3(1.,.95,.92),max(core,throat*body));float al=max(body,ink*.95);
 float amp=.66*smoothstep(.10,1.2,m)*live,w=m*4.4-time*26.;for(int i=0;i<2;i++){float a=w+float(i)*3.14159+(n.g-.5)*1.2,sx=sin(a)*amp*(.86+.28*n.r),z=cos(a),th=.016+.012*z,sl=cos(a)*amp*4.4*.46,d=abs(x-sx)/sqrt(1.+sl*sl);float line=1.-smoothstep(th,th+.010,d),edge=1.-smoothstep(th+.018,th+.030,d),show=max(step(0.,z),1.-body)*smoothstep(.12,.30,texture2D(brush,vec2(m*.31-time*2.,.37*float(i))).r);
  c=mix(c,INK,edge*show);c=mix(c,mix(tint,vec3(1.,.70,.62),.24*max(0.,z)),line*show);al=max(al,max(line,edge*.95)*show*live);}
 vec2 g=vec2(x*.5+floor(time*24.)*.37,m*.32-time*3.);float bolt=(1.-smoothstep(.006,.018,abs(texture2D(brush,g).g-.5)))*smoothstep(.50,.62,texture2D(brush,g*.5+.2).r)*(1.-smoothstep(.55,.98,abs(x)))*grow*live;c=mix(c,mix(tint*1.3,vec3(1.),.35),bolt*(1.-body));al=max(al,bolt*.9);
 al*=smoothstep(0.,.05,m)*(1.-smoothstep(.96,1.,abs(x)));if(al<.01)discard;gl_FragColor=vec4(c,al);}`;
S.lArcVertexShader = 'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 viewProjection;varying vec2 q;void main(){q=uv;gl_Position=viewProjection*vec4(position,1.);}';
S.lArcFragmentShader = 'precision highp float;varying vec2 q;uniform vec3 tint;void main(){float x=abs(q.y),core=1.-smoothstep(.10,.20,x),mid=1.-smoothstep(.34,.46,x),ink=1.-smoothstep(.60,.80,x);vec3 c=mix(mix(vec3(.006,.003,.007),tint*1.25,mid),vec3(1.,.95,.93),core);if(ink<.02)discard;gl_FragColor=vec4(c,ink*.95);}';

const PTS = 17, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export function makeLanceFx(scene, { tint = LANCE_LOOK.hero, word = 'vanta', tier = {}, cracks = null, groundAt = () => 0, look = 'lance' } = {}) {   // look: 'lance' or 'watch' (0.112 the Watch's hard-edged one, world/watchfx.js)
  const W = look === 'watch', by = W ? 'w' : 'l';
  const colour = Color3.FromHexString(tint).toLinearSpace(), brush = brushTexture(scene), few = tier.phone ? 0 : 1; let T = Math.random() * 20;
  const mat = (n, extra = []) => { const m = new ShaderMaterial(n, scene, { vertex: n, fragment: n }, { attributes: ['position', 'uv'], uniforms: ['worldViewProjection', 'viewProjection', 'tint', 'time', 'k', ...extra], samplers: ['brush', 'word'], needAlphaBlending: true }); m.alphaMode = 2; m.backFaceCulling = false; m.disableDepthWrite = true; m.setTexture('brush', brush); m.setColor3('tint', colour); m.setFloat('k', 0); m.setFloat('time', 0); return m; };
  const quad = (n, m, order) => { const q = CreatePlane('fx' + n, { size: 1 }, scene); q.material = m; q.isPickable = false; q.alwaysSelectAsActiveMesh = true; q.alphaIndex = order; q.setEnabled(false); return q; };
  const seals = [0, 1, 2].map(i => { const m = mat(by + 'Seal', ['t', 'gone', 'layer', 'spin']); m.setTexture('word', wordTexture(scene, word)); m.setFloat('layer', i); return quad('LanceSeal' + i, m, 44 + i); });
  const draw = quad('LanceDraw', mat(by + 'Draw', ['seed']), 43), floor = quad('LanceFloor', mat('lGround', ['wave', 'spin']), 27), beam = quad('LanceBeam', mat(by + 'Beam', ['len', 'live', 'seed']), 47);
  draw.material.setFloat('seed', Math.random()); floor.rotation.x = Math.PI / 2; floor.material.zOffset = -3; beam.rotationQuaternion = new Quaternion();
  // the arcs that jump from his hand: one mesh, written again 20 times a second
  const NA = LANCE_LOOK.arcs[few], AP = new Float32Array(NA * PTS * 6), arcs = new Mesh('fxLanceArcs', scene);
  { const U = [], I = []; for (let a = 0; a < NA; a++) for (let i = 0; i < PTS; i++) { U.push(1, -1, 1, 1); if (i < PTS - 1) { const o = (a * PTS + i) * 2; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } const v = new VertexData(); v.positions = AP; v.uvs = U; v.indices = I; v.applyToMesh(arcs, true); arcs.material = mat('lArc'); arcs.isPickable = false; arcs.alwaysSelectAsActiveMesh = true; arcs.alphaIndex = 48; arcs.setEnabled(false); }
  // the stones
  const NS = LANCE_LOOK.stones[few], stone = CreateIcoSphere('fxLanceStones', { radius: 1, subdivisions: 1, flat: true }, scene); { const m = new StandardMaterial('lanceStone', scene); m.diffuseColor = new Color3(.44, .38, .34); m.specularColor = Color3.Black(); m.emissiveColor = colour.scale(.10); stone.material = m; } stone.isPickable = false; stone.alwaysSelectAsActiveMesh = true; stone.setEnabled(false);
  const SM = new Float32Array(NS * 16), stones = Array.from({ length: NS }, () => ({ p: new Vector3(), v: new Vector3(), a: 0, r: 0, s: 0, w: 0, h: 0 })), Q = new Quaternion(), V = new Vector3(), M4 = new Matrix(); stone.thinInstanceSetBuffer('matrix', SM, 16, false); let stoneK = 0, thrown = 0;
  // dust that rises off the floor
  const puffs = Array.from({ length: tier.phone ? 6 : 10 }, (_, i) => { const m = CreatePlane('fxLancePuff' + i, { size: 1 }, scene), mt = new StandardMaterial('lancePuff' + i, scene); mt.disableLighting = true; mt.emissiveColor = new Color3(.44, .37, .31); mt.opacityTexture = puffTexture(scene, 3 + i % 3); mt.disableDepthWrite = true; mt.backFaceCulling = false; m.material = mt; m.billboardMode = Mesh.BILLBOARDMODE_ALL; m.isPickable = false; m.alphaIndex = 30; m.setEnabled(false); return { m, t: 9, life: 1, v: new Vector3(), s: 1 }; });
  const X = new Vector3(), Y = new Vector3(), Z = new Vector3(), eye = () => scene.activeCamera.globalPosition;
  let k = 0, openT = -1, wave = 0, live = 0, arcT = 0, crackT = 0, spin = 0, written = 0, sealLive = 0, tail = 0; const lead = new Vector3(), rear = new Vector3(), dir = new Vector3(0, 0, 1), foot = new Vector3(), from = new Vector3(), to = new Vector3(), at = new Vector3();
  const face = (q, p, d) => { q.position.copyFrom(p); q.lookAt(p.subtract(d)); };
  function puff(p, v, s, life = .7) { const f = puffs.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b)); f.t = 0; f.life = life; f.s = s; f.v.copyFrom(v); f.m.position.copyFrom(p); f.m.rotation.z = Math.random() * 6; f.m.setEnabled(true); }
  function writeArcs(p, n, reach) { for (let a = 0; a < NA; a++) { if (a >= n) { AP.fill(0, a * PTS * 6, (a + 1) * PTS * 6); continue; } const an = Math.random() * 6.283, down = a % 2 === 0; V.set(p.x + Math.cos(an) * reach * (.4 + Math.random() * .6), down ? foot.y + .03 : p.y + (Math.random() - .3) * reach, p.z + Math.sin(an) * reach * (.4 + Math.random() * .6)); jagged(p, V, PTS, reach * .42); strip(AP, a * PTS * 2, PTS, .030 + .018 * k, eye()); } arcs.updateVerticesData(VertexBuffer.PositionKind, AP); }
  const api = {
    puff, get live() { return live; }, get k() { return k; }, get openT() { return openT; }, meshes: { seals, draw, floor, beam, arcs, stone },
    // gathering, every frame: his two hands, where he aims, where he stands, how full (0..1)
    gather(L, R, D, F, fill) { lead.copyFrom(L); rear.copyFrom(R); dir.copyFrom(D); foot.copyFrom(F); if (k <= 0) { written = 0; crackT = .25; openT = -1; sealLive = 1; } k = Math.max(.02, fill); },
    // a foot sliding over the ground
    slide(p, d, s = .5) { puff(V.set(p.x, p.y + .10, p.z), d, s, .55); },
    // he lets go: everything that was drawn in is thrown out
    release(fill) { openT = 0; wave = .001; thrown = 1; for (const q of stones) { const a = q.a + .3 * Math.random(); q.v.set(Math.cos(a) * (3 + 4 * fill), 1.5 + 2.5 * Math.random(), Math.sin(a) * (3 + 4 * fill)); } for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + Math.random(); puff(V.set(foot.x + Math.cos(a) * .5, foot.y + .15, foot.z + Math.sin(a) * .5), Z.set(Math.cos(a) * 3.2, .5, Math.sin(a) * 3.2), .7 + .6 * fill, .75); } cracks?.add(foot, .35 + .5 * fill, Math.atan2(dir.x, dir.z)); },
    // the beam, every frame it runs: from his hand to where it ends
    beamTo(A, B, power) { from.copyFrom(A); to.copyFrom(B); live = Math.min(1, live + .34); tail = power; B.subtractToRef(A, dir); dir.normalize(); },
    stop() { k = 0; if (openT < 0) sealLive = Math.min(sealLive, .999); },
    // F: where he stands now
    update(dt, F, on, stay = false) {   // on: 'load' | 'beam' | null. stay: between two bars: the beam goes, the seal stands
      T += dt; if (F) foot.copyFrom(F); const kk = on === 'load' ? k : on === 'beam' ? .75 + .25 * tail : k * Math.exp(-dt / .12); k = on || stay ? k : kk < .02 ? 0 : kk;
      if (on !== 'beam') live *= Math.exp(-dt / .055); if (live < .03) live = 0;
      if (on || stay) sealLive = 1; else sealLive = Math.max(0, sealLive - dt / .20);
      // ---- the seal
      written = Math.min(1, written + dt / .22); spin += dt * (.7 + 5.5 * k * k + (on === 'beam' ? 7 : 0)); if (openT >= 0) openT += dt;
      const show = sealLive > 0 && (on || openT >= 0 || k > 0), O = openT < 0 ? 0 : openT < .09 ? smooth(openT / .09) : 1 - smooth((openT - .09) / .20), closed = openT < 0 ? 0 : smooth((openT - .06) / .16);
      for (let i = 0; i < 3; i++) { const q = seals[i], w = W ? 1 : i === 2 ? smooth((k - .30) / .2) : i === 1 ? smooth((k - .10) / .2) : 1, vis = show && (openT >= 0 || w > .02) && (tier.phone ? i < 3 : true); if (q.isEnabled() !== vis) q.setEnabled(vis); if (!vis) continue;
        const base = LANCE_LOOK.seal * (.62 + .38 * k) * [1, .66, 1.42][i], end = LANCE_LOOK.collar * [1, .62, 1.55][i], wide = LANCE_LOOK.open * [1, .7, 1.3][i], r = W ? [.62, .56, .72][i] * (1 + .12 * O) : base + (end - base) * closed + (wide - end) * O * (openT < 0 ? 0 : 1);
        if (W) { at.copyFrom(foot); at.y += 1.22; } else Vector3.LerpToRef(lead, from, openT < 0 ? 0 : closed, at); at.addInPlace(dir.scale(W ? .30 + i * .04 : [.10, .26, -.06][i] + closed * [.12, .55, 1.0][i] * (live > 0 ? 1 : .3) + (i === 2 ? .04 * Math.sin(T * 3) : 0)));
        face(q, at, dir); q.scaling.setAll(Math.max(.02, r * 2 * (openT < 0 ? .7 + .3 * w : 1) * (1 + (1 - sealLive) * .5))); const m = q.material; m.setFloat('t', openT < 0 ? written * w : 1); m.setFloat('gone', 1 - sealLive); m.setFloat('spin', spin * [1, -1.7, .8][i] + i * 2); m.setFloat('k', W ? (openT >= 0 ? 1 : k) : clamp(k + O * .5)); m.setFloat('time', T % 600); }
      // ---- the spiral into his hand, and the arcs off it
      { const vis = on === 'load' && k > .03; if (draw.isEnabled() !== vis) draw.setEnabled(vis); if (vis) { draw.position.copyFrom(rear).addInPlace(eye().subtract(rear).normalize().scaleInPlace(.08)); draw.lookAt(draw.position.scale(2).subtractInPlace(eye())); draw.scaling.setAll((.62 + .50 * k) * (1 + .03 * Math.sin(T * 40) * k)); draw.material.setFloat('k', k); draw.material.setFloat('time', T % 600); } }
      { const n = on === 'load' ? Math.round((k - .15) * NA * 1.15) : on === 'beam' ? Math.ceil(NA * .5) : 0, vis = n > 0; if (arcs.isEnabled() !== vis) arcs.setEnabled(vis); if (vis && (arcT -= dt) <= 0) { arcT = .05; writeArcs(on === 'beam' ? from : rear, n, .55 + .55 * k); } }
      // ---- the ground
      if (wave > 0) { wave += dt / .42; if (wave >= 1) wave = 0; } { const vis = k > .03 || wave > 0; if (floor.isEnabled() !== vis) floor.setEnabled(vis); if (vis) { floor.position.set(foot.x, groundAt(foot.x, foot.z) + .03, foot.z); floor.scaling.setAll(wave > 0 ? 9 : 5.2); const m = floor.material; m.setFloat('k', wave > 0 ? 0 : on === 'load' ? smooth(k * 1.3) : k); m.setFloat('wave', wave); m.setFloat('spin', spin * .35); m.setFloat('time', T % 600); } }
      if (on === 'load' && k > crackT) { cracks?.add(foot, .14 + .32 * crackT); crackT += .37; }
      // stones: they come up one by one, shaking, and hang there; then they are thrown
      const lift = on === 'load' ? k : 0; if (lift > .12 && stoneK <= 0) { stoneK = 1; thrown = 0; stones.forEach((q, i) => { q.a = i / NS * 6.283 + Math.random() * .4; q.r = .75 + Math.random() * 1.15; q.s = .022 + .045 * Math.random() ** 2; q.h = 0; q.w = Math.random() * 6; q.v.setAll(0); q.p.set(foot.x + Math.cos(q.a) * q.r, 0, foot.z + Math.sin(q.a) * q.r); q.p.y = groundAt(q.p.x, q.p.z) - .02; }); }
      if (stoneK > 0) { if (on !== 'load' && !thrown) { thrown = 1; } let up = 0; stones.forEach((q, i) => { if (!thrown) { const want = Math.max(0, lift - .12 - .4 * i / NS) * (.7 + .5 * ((i * 7) % 5) / 5), g = groundAt(q.p.x, q.p.z) - .02; q.h += (want - q.h) * (1 - Math.exp(-dt / .16)); q.p.y = g + q.h + .012 * k * Math.sin(T * 37 + i * 2); q.w += dt * (1 + 3 * k); up = 1; }
          else { q.v.y -= 11 * dt; q.p.addInPlace(q.v.scale(dt)); const g = groundAt(q.p.x, q.p.z) + q.s * .5; if (q.p.y < g) { q.p.y = g; q.v.y *= -.3; q.v.x *= .6; q.v.z *= .6; } q.w += dt * 9; }
          const s = thrown ? q.s * Math.max(0, stoneK) : q.s; Quaternion.RotationYawPitchRollToRef(q.w, q.w * .7 + i, i, Q); Matrix.ComposeToRef(V.set(s, s * .72, s * 1.2), Q, q.p, M4); M4.copyToArray(SM, i * 16); });
        if (thrown) stoneK -= dt / 1.1; stone.thinInstanceBufferUpdated('matrix'); if (!stone.isEnabled()) stone.setEnabled(true); } if (stoneK <= 0 && stone.isEnabled()) stone.setEnabled(false);
      for (const f of puffs) { if (f.t >= f.life) { if (f.m.isEnabled()) f.m.setEnabled(false); continue; } f.t += dt; const u = Math.min(1, f.t / f.life); f.v.scaleInPlace(Math.exp(-dt / .22)); f.m.position.addInPlace(f.v.scale(dt)); const sz = f.s * (.35 + .75 * (1 - (1 - u) ** 2)); f.m.scaling.setAll(sz); f.m.position.y = Math.max(f.m.position.y, groundAt(f.m.position.x, f.m.position.z) + sz * .40); f.m.visibility = .60 * (1 - u) ** .8; }
      // ---- the beam: one strip that always turns its flat side to the camera
      { const L = Vector3.Distance(from, to), vis = live > 0 && L > .1; if (beam.isEnabled() !== vis) beam.setEnabled(vis); if (vis) { to.subtractToRef(from, Y); Y.normalize(); Vector3.LerpToRef(from, to, .5, at); eye().subtractToRef(at, Z); Vector3.CrossToRef(Y, Z, X); X.normalize(); Vector3.CrossToRef(X, Y, Z); Matrix.FromXYZAxesToRef(X, Y, Z, M4); Quaternion.FromRotationMatrixToRef(M4, beam.rotationQuaternion);
        beam.position.copyFrom(at); beam.scaling.set(LANCE_LOOK.beam * 2 * (.62 + .38 * tail), L, 1); const m = beam.material; m.setFloat('len', L); m.setFloat('live', on === 'beam' ? live : live * live); m.setFloat('time', T % 600); m.setFloat('k', tail); m.setFloat('seed', .13); } }
    },
  };
  return api;
}
