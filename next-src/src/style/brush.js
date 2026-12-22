// THE BRUSH (0.91): what every power is painted with. Until now they were drawn with rulers: grids on a dome, even spokes, straight sticks of
// lightning, blurred discs of dust. Now one small painted noise picture (made once, 128 px) gives them all the same hand: currents that curl, edges
// that tear like a dry brush, puffs with a lit top and a shaded belly. Reading a picture is far cheaper for a phone than working noise out per pixel.
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const cache = new WeakMap(), pick = (scene, k, f) => { let M = cache.get(scene); if (!M) cache.set(scene, M = {}); return M[k] ||= f(); };
const rnd = s => () => (s = s * 16807 % 2147483647) / 2147483647, sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function field(N, cells, seed) {   // smooth noise that repeats, so there is never a seam
  const R = rnd(seed), G = Array.from({ length: cells * cells }, R), out = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * cells, v = y / N * cells, i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * a * (a * (a * 6 - 15) + 10), t = b * b * b * (b * (b * 6 - 15) + 10), g = (p, q) => G[(q % cells) * cells + p % cells]; out[y * N + x] = (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t; }
  return out; }
// r = broad soft shapes, g = finer ones, b = the grain of a dry brush
export const brushTexture = scene => pick(scene, 'brush', () => { const N = 128, A = field(N, 5, 71), B = field(N, 11, 933), C = field(N, 23, 4177), D = field(N, 9, 51), E = field(N, 37, 777), px = new Uint8Array(N * N * 4), c = v => Math.max(0, Math.min(255, v * 255 | 0));
  for (let i = 0; i < N * N; i++) { px[i * 4] = c((A[i] * .62 + B[i] * .28 + C[i] * .10 - .5) * 1.35 + .5); px[i * 4 + 1] = c((D[i] * .6 + C[i] * .4 - .5) * 1.35 + .5); px[i * 4 + 2] = c((C[i] * .4 + E[i] * .6 - .5) * 1.5 + .5); px[i * 4 + 3] = 255; }
  const t = RawTexture.CreateRGBATexture(px, N, N, scene, true, false, 3); t.wrapU = t.wrapV = 1; t.name = 'brush'; return t; });

// the shader's side of it. SPH: a perfect ball however few corners its mesh has: each pixel's own line of sight is met with the real sphere.
// flow(): thin lines of force that curl round it (the contour lines of the noise, so they never cross and never make a grid)
export const BRUSH = `uniform sampler2D brush;
 vec3 ball(vec3 eye,vec3 w,vec3 c,float R,bool front,out float u){R=max(R,.001);vec3 d=normalize(w-eye),o=eye-c;float b=dot(o,d),h=dot(o,o)-b*b;u=sqrt(max(h,0.))/R;float s=sqrt(max(R*R-h,0.));return (o+d*(-b+(front?-s:s)))/R;}
 vec2 flow(vec3 p,float t,float w){float a=t*.35+p.y*1.7,c=cos(a),s=sin(a);p.xz=mat2(c,-s,s,c)*p.xz;vec2 m=abs(p.xz)+.001;m=pow(m,vec2(3.));m/=m.x+m.y;vec2 y=vec2(.0,-t*.11);
  vec3 n=texture2D(brush,p.zy*vec2(.22,.36)+y).rgb*m.x+texture2D(brush,p.xy*vec2(.22,.36)+y+.37).rgb*m.y;float e=abs(n.r-.5);float l=(1.-smoothstep(w*.35,w,e))*smoothstep(.36,.60,n.g);return vec2(l,n.r);}`;

// a puff of dust or smoke, painted: lumps piled on each other, light from above in three tones, an edge that breaks up. Four of them on one sheet? One
// is enough: it is turned, sized and tinted differently every time
export const puffTexture = (scene, seed = 5) => pick(scene, 'puff' + seed, () => { const N = 128, R = rnd(seed * 97 + 13), px = new Uint8Array(N * N * 4), nz = field(N, 9, seed * 31 + 7), L = [[.5, .52, .27]]; for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + R() * .5, d = .14 + R() * .12; L.push([.5 + Math.cos(a) * d * 1.1, .5 + Math.sin(a) * d * .85, .12 + R() * .09]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N + (nz[y * N + x] - .5) * .07, v = y / N + (nz[x * N + y] - .5) * .07; let h = 0, up = 0; for (const [a, b, r] of L) { const k = 1 - ((u - a) ** 2 + (v - b) ** 2) / (r * r); if (k > 0) { const z = Math.sqrt(k) * r; if (z > h) { h = z; up = (v - b) / r; } } }
    const light = .5 + .5 * up + (v - .5) * .9, tone = .70 + .16 * sm(.28, .40, light) + .14 * sm(.66, .78, light), al = sm(.015, .11, h) * (.80 + .20 * sm(.1, .22, h)), i = (y * N + x) * 4; px[i] = 255 * tone; px[i + 1] = 255 * (tone * .985 + .01); px[i + 2] = 255 * (tone * .95 + .04); px[i + 3] = 255 * al; }
  const t = RawTexture.CreateRGBATexture(px, N, N, scene, true, false, 3); t.hasAlpha = true; t.wrapU = t.wrapV = 0; t.name = 'puff'; return t; });

// LIGHTNING. The way it really grows: split the line in the middle, push the middle aside, and again with half the push. Big bends with small ones on
// them. n must be a power of two + 1
const path = Array.from({ length: 65 }, () => new Vector3()), side = new Vector3(), tan = new Vector3(), look = new Vector3();
export function jagged(a, b, n, amp) { path[0].copyFrom(a); path[n - 1].copyFrom(b); for (let s = n - 1; s > 1; s >>= 1) { for (let i = s >> 1; i < n - 1; i += s) { const p = path[i], l = path[i - (s >> 1)], r = path[i + (s >> 1)]; p.set((l.x + r.x) / 2 + (Math.random() - .5) * amp, (l.y + r.y) / 2 + (Math.random() - .5) * amp, (l.z + r.z) / 2 + (Math.random() - .5) * amp); } amp *= .54; } return path; }
// write it as a strip facing the camera; it turns with the line (never pinched at a bend), swells in the middle and runs out to a point
export function strip(P, at, n, w, eye, off = null) { for (let i = 0; i < n; i++) { const p = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)]; b.subtractToRef(a, tan); eye.subtractToRef(p, look); Vector3.CrossToRef(tan, look, side); const t = i / (n - 1), k = w * (.25 + .75 * Math.sin(Math.PI * Math.min(1, .12 + t * .88))) / (side.length() || 1); side.scaleInPlace(k);
  const j = (at + i) * 6, x = p.x - (off?.x ?? 0), y = p.y - (off?.y ?? 0), z = p.z - (off?.z ?? 0); P[j] = x + side.x; P[j + 1] = y + side.y; P[j + 2] = z + side.z; P[j + 3] = x - side.x; P[j + 4] = y - side.y; P[j + 5] = z - side.z; } }
// its light: a hair of white, then colour that falls away softly (the strip is much wider than the line you see)
export const ARC_LIGHT = 'float x=abs(q.y),core=exp(-x*x*90.),glow=exp(-x*x*9.);vec3 c=mix(vec3(.24,.92,.85),vec3(1.),core);gl_FragColor=vec4(c*(core*1.5+glow*.42)*q.x*(1.-smoothstep(.8,1.,x)),1.);';
