// Small helpers every moving thing here shares.
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, near = (dt, k) => 1 - Math.exp(-dt * k);
// move o[k] to `to` like a well damped spring: starts softly, never overshoots, and gives the same result at any frame rate. v remembers its speed
export function glide(o, v, k, to, w, dt) { const x = o[k] - to, s = v[k] || 0, e = Math.exp(-w * dt), q = (s + w * x) * dt; o[k] = to + (x + q) * e; v[k] = (s - w * q) * e; }
// a slow wander between -1 and 1 that never repeats: what keeps two legs, or two strides, from being copies. seed = which one
export const wander = (t, seed) => (Math.sin(t * .73 + seed * 5.1) + Math.sin(t * 1.31 + seed * 2.7) * .7 + Math.sin(t * 2.17 + seed * 8.3) * .4) / 2.1;
const D = Math.PI / 180; export const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
export const rot = (axis, deg) => Quaternion.RotationAxis(axis, deg * D), mul = (...q) => q.reduce((a, b) => a.multiply(b));   // mul(a, b): do b first, then a
