// WHAT THE WATCH'S MOVES LOOK LIKE (0.112): the closing ring, the straight bar, and the marks of the March. All hard edges and even spaces: a gate, where the Runner's are a
// river. The pictures are painted by the same machine as his Lance (world/lancefx.js takes these shaders with look: 'watch'); the timing is game/watch.js.
import { Effect } from '@babylonjs/core/Materials/effect';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
const S = Effect.ShadersStore, HEAD = 'precision highp float;varying vec2 q;uniform sampler2D brush;uniform vec3 tint;uniform float time,k;const vec3 INK=vec3(.008,.004,.003);float band(float d,float w){return 1.-smoothstep(w,w+.012,abs(d));}';
// SEAL. layer 0: the ring that is not closed yet: k closes it, with the word on it. layer 1: four bars that slide together from above and below. layer 2: twelve marks that light one by one
S.wSealFragmentShader = `${HEAD}uniform sampler2D word;uniform float t,gone,layer,spin;
void main(){float r=length(q);if(r>1.)discard;float an=abs(atan(q.x,-q.y));float a=0.,e=0.,hot=0.;
 if(layer<.5){float shut=mix(1.75,-.05,k),on=smoothstep(shut,shut+.03,an);a=max(band(r-.93,.034),band(r-.60,.012))*on;e=max(band(r-.93,.066),band(r-.60,.036))*smoothstep(shut-.03,shut,an);float w=texture2D(word,q*.5+.5).a*step(.66,r)*step(r,.88)*on;a=max(a,w);e=max(e,w);float tip=1.-smoothstep(.03,.07,abs(an-shut));hot=tip*step(.86,r);}
 else if(layer<1.5){float inside=step(r,.86);for(int i=0;i<4;i++){float x=-.60+.40*float(i),d=q.x-x,reach=mix(1.05,-.02,smoothstep(.15,1.,k)),on=smoothstep(reach,reach+.02,abs(q.y));a=max(a,band(d,.034)*on*inside);e=max(e,band(d,.074)*smoothstep(reach-.03,reach-.01,abs(q.y))*inside);}hot=smoothstep(.9,1.,k)*(1.-smoothstep(.0,.6,r))*.6;}
 else{float n=an/3.14159*6.,c=abs(fract(n)-.5),lit=step(1.-k,floor(n)/6.+.001);a=band(c,.14)*step(.84,r)*step(r,.97)*lit;e=band(c,.26)*step(.81,r)*step(r,1.);}
 vec3 n3=texture2D(brush,q*.5+.3).rgb;float dry=smoothstep(gone*1.15-.12,gone*1.15,n3.r+.06)*(.86+.14*smoothstep(.25,.6,n3.b))*step(.02,t);
 vec3 c3=mix(INK,mix(tint,vec3(1.,.95,.84),clamp(.05+.25*k*n3.g+hot,0.,1.)),smoothstep(.15,.7,a));float al=max(a,e*.9)*dry;if(al<.01)discard;gl_FragColor=vec4(c3,al);}`;
// GATHER: eight straight rails run into his fist, in steps
S.wDrawFragmentShader = `${HEAD}uniform float seed;void main(){float r=length(q);if(r>1.)discard;float an=atan(q.y,q.x),s=abs(fract(an/6.28318*8.+.5)-.5)*r*1.6,run=fract(r*2.2+floor(time*18.)/18.*2.6);float line=(1.-smoothstep(.030,.045,s))*step(.45,run)*(1.-smoothstep(.75,1.,r))*smoothstep(.10,.18,r),edge=(1.-smoothstep(.065,.085,s))*step(.40,run)*(1.-smoothstep(.75,1.,r))*smoothstep(.10,.18,r);
 float d=max(abs(q.x),abs(q.y)),core=1.-smoothstep(.05+.05*k,.07+.05*k,d);vec3 c=mix(INK,tint,line);c=mix(c,vec3(1.,.95,.84),core);float al=max(edge*k,core);if(al<.01)discard;gl_FragColor=vec4(c,al);}`;
// BAR: a flat blade of light with a point, a white middle, notches that run along it, and a thin rail on each side
S.wBeamFragmentShader = `${HEAD}uniform float len,live,seed;
void main(){float m=(q.y*.5+.5)*len,x=abs(q.x),tip=len-m,R=.24*min(1.,tip*1.1)*live,notch=step(.86,fract(m*.55-time*9.)),n=texture2D(brush,vec2(q.x*.2,m*.2)).r;
 float body=1.-smoothstep(R-.015,R,x),ink=1.-smoothstep(R+.045,R+.06,x),core=1.-smoothstep(R*.34,R*.34+.02,x),rail=band(x-.52,.020)*step(.6,m)*step(1.2,tip)*step(.22,fract(m*.55-time*9.)),railE=band(x-.52,.050)*step(.5,m)*step(1.1,tip)*step(.16,fract(m*.55-time*9.));
 vec3 c=mix(INK,tint*(.82+.3*n),body);c=mix(c,INK,notch*body*.85);c=mix(c,vec3(1.,.95,.84),core);c=mix(c,tint,rail*(1.-body));float al=max(ink*step(.01,R),max(rail,railE*.9)*live);al*=smoothstep(0.,.06,m);if(al<.01)discard;gl_FragColor=vec4(c,al);}`;

// THE MARCH on the ground and in the air: the line he will take (two rails and cross-ties, like a track), and a standing bar for every step
export function makeMarchMarks(scene, { tint = '#FF5A36', groundAt = () => 0 } = {}) {
  const mat = (n, c) => { const m = new StandardMaterial(n, scene); m.disableLighting = true; m.emissiveColor = c; m.fogEnabled = false; return m; }, hot = mat('marchHot', Color3.FromHexString(tint)), ink = mat('marchInk', new Color3(.02, .01, .01));
  const box = (n, m, w, h, d) => { const b = CreateBox('fx' + n, { width: w, height: h, depth: d }, scene); b.material = m; b.isPickable = false; b.setEnabled(false); return b; };
  const rails = [-1, 1].map(s => box('MarchRail' + s, hot, .05, .02, 1)), ties = Array.from({ length: 8 }, (_, i) => box('MarchTie' + i, hot, .62, .02, .07)), bars = Array.from({ length: 4 }, (_, i) => ({ a: box('MarchBar' + i, hot, .05, 1.9, .05), b: box('MarchBarInk' + i, ink, .13, 1.96, .02), t: 9 })); let L = null;
  return {
    line(p, yaw, len) { if (!p) { if (L) { L = null; for (const m of [...rails, ...ties]) m.setEnabled(false); } return; } L = { x: p.x, z: p.z, yaw, len, t: 0 }; },
    bar(p, yaw) { const B = bars.reduce((a, b) => (a.t > b.t ? a : b)); B.t = 0; const y = groundAt(p.x, p.z) + .97; for (const m of [B.a, B.b]) { m.position.set(p.x, y, p.z); m.rotation.y = yaw; m.setEnabled(true); } B.b.position.x -= Math.sin(yaw) * .04; B.b.position.z -= Math.cos(yaw) * .04; },
    update(dt) {
      if (L) { L.t += dt; const k = Math.min(1, L.t / .16), s = Math.sin(L.yaw), c = Math.cos(L.yaw), l = L.len * k; rails.forEach((m, i) => { const o = i ? .26 : -.26, x = L.x + s * l / 2 + c * o, z = L.z + c * l / 2 - s * o; m.position.set(x, groundAt(x, z) + .03, z); m.rotation.y = L.yaw; m.scaling.z = Math.max(.01, l); m.setEnabled(true); });
        ties.forEach((m, i) => { const d = (i + .5) / ties.length * L.len, on = d < l; m.setEnabled(on); if (on) { const x = L.x + s * d, z = L.z + c * d; m.position.set(x, groundAt(x, z) + .03, z); m.rotation.y = L.yaw; } }); }
      for (const B of bars) { if (B.t > 1) continue; B.t += dt / .42; const k = Math.max(0, 1 - B.t); if (k <= 0) { B.t = 9; B.a.setEnabled(false); B.b.setEnabled(false); continue; } B.a.scaling.set(k, 1, k); B.b.scaling.set(k, 1, 1); } },
  };
}
