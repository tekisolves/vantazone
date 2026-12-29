// DAY CYCLE (The Island, step 1). One place that decides the light of the whole world, in the "Signal Coast" palette
// (MILESTONE_ISLAND.md). Four MOODS, each a full set of colours, blended smoothly as time passes:
//   MORNING      apricot horizon, mint mid-sky, long soft shadows
//   MIDDAY       clean haze-to-blue sky, high sun: the default (it's on screen most of the time; best for fighting)
//   SIGNAL HOUR  our own dusk: apricot horizon, ember-coral band, deep teal overhead (the Signal bleeds into the sky)
//   NIGHT        deep-sea blue, a bright cool moon, the Signal aurora drifting overhead. Dark in mood, never hard to see
// Rules held by every mood: shadows are COLOURED (teal-grey at day, never black), the sky light fills everything, the
// haze takes the horizon's colour so far hills melt into the sky.
// Everything the mood drives: sky dome colours + clouds + aurora + stars, sun/moon direction, colour and strength, sky
// fill light, haze colour and distance, the painted shadow tone, exposure and colour grade, PBR environment light.
// 0.32 dream mood: a slightly rosier morning horizon, creamier day clouds and a warmer sun glow (storybook skies).
// Time: one loop is ~17.5 min (morning 2.5, midday 7, Signal Hour 2, night 2.5, plus the blends between).
// URL: ?tod=morning|day|dusk|night locks a mood (tests, screenshots); ?cycle=60 makes a loop take 60 s.
import { QV, INKED } from './caps.js';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { SKY } from '../world/sky.js';
import { TONES } from './painterly.js';
import { WASH } from './inkwash.js';

const H = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
// sun position: elevation (degrees above the horizon) and azimuth (degrees, 0 = from the north edge, 90 = from the east)
const DIR = (el, az) => { const e = el * Math.PI / 180, a = az * Math.PI / 180; return [-Math.cos(e) * Math.sin(a), -Math.sin(e), Math.cos(e) * Math.cos(a)]; };

export const MOODS = {
  morning: { horizon: H('#FFDDB0'), mid: H('#A6DEE2'), top: H('#4FA3D8'), glow: H('#FFD08A'), ground: H('#B9B48E'),
    cloudLit: H('#FFF4E2'), cloudShade: H('#C9D6E4'), aurora: 0, stars: 0, disc: 1,
    sunDir: DIR(16, 105), sunCol: H('#FFE2B4'), sunI: 2.3, fillTop: H('#CFE6F2'), fillBottom: H('#C7B58C'), fillI: 1.25,
    shadow: H('#9FB2BE'), light: [1.2, 1.05, .86], amb: .95, exposure: 1.02, sat: 12, shadowHue: 190, hiHue: 40, hiDen: 12, fog: [90, 330] },
  day: { horizon: H('#EEF6EE'), mid: H('#7FCDF2'), top: H('#2C86D2'), glow: H('#FFE9C6'), ground: H('#A9B98C'),
    cloudLit: H('#FFFDF6'), cloudShade: H('#C8D4E6'), aurora: 0, stars: 0, disc: 1,
    sunDir: DIR(58, 150), sunCol: H('#FFF6E6'), sunI: 2.6, fillTop: H('#C2E4F4'), fillBottom: H('#B4BC92'), fillI: 1.35,
    shadow: H('#A4BAC4'), light: [1.14, 1.05, .92], amb: 1, exposure: .98, sat: 14, shadowHue: 190, hiHue: 45, hiDen: 6, fog: [110, 380] },
  dusk: { horizon: H('#FFC27A'), mid: H('#FF7A59'), top: H('#14505C'), glow: H('#FF9A5A'), ground: H('#8E6E62'),
    cloudLit: H('#FFC59A'), cloudShade: H('#5E6F86'), aurora: .25, stars: .15, disc: 1.2,
    sunDir: DIR(7, 255), sunCol: H('#FFB27A'), sunI: 2.1, fillTop: H('#6FA2B0'), fillBottom: H('#B98068'), fillI: 1.15,
    shadow: H('#7E8FAA'), light: [1.38, 1.04, .80], amb: .6, exposure: 1.12, sat: 10, shadowHue: 200, hiHue: 25, hiDen: 22, fog: [85, 320] },
  night: { horizon: H('#1C4A5A'), mid: H('#12384A'), top: H('#0B1E2C'), glow: H('#CFEFFF'), ground: H('#1A3340'),
    cloudLit: H('#5B7C92'), cloudShade: H('#1E3445'), aurora: 1, stars: 1, disc: .6,
    sunDir: DIR(42, 210), sunCol: H('#BFE4FF'), sunI: .8, fillTop: H('#3E6E8A'), fillBottom: H('#1E3540'), fillI: .85,
    shadow: H('#4E6680'), light: [.90, 1.04, 1.22], amb: .42, exposure: 1.18, sat: 0, shadowHue: 205, hiHue: 190, hiDen: 10, fog: [70, 280] },
};
// 0.123 the same four, in PAINTED INK: quiet skies, one warm low sun, cool grey-blue shade you can always see into. Same fields as above; only these are changed
const INK_MOODS = {
  morning: { horizon: H('#E9D2B0'), mid: H('#B3BDC2'), top: H('#5F7890'), glow: H('#F4C990'), ground: H('#8C8570'), cloudLit: H('#F4E3CA'), cloudShade: H('#94A0AC'),
    sunDir: DIR(15, 105), sunCol: H('#FFD9A6'), sunI: 2.5, fillTop: H('#AEC0D0'), fillBottom: H('#93866E'), fillI: 1.1, shadow: [.70, .77, .88], light: [1.42, 1.14, .84], amb: .85, exposure: 1.02, sat: 0, fog: [55, 330] },
  day: { horizon: H('#DDD6C6'), mid: H('#A5B4BF'), top: H('#546E8A'), glow: H('#F6DDB4'), ground: H('#8F8A76'), cloudLit: H('#F6EEE0'), cloudShade: H('#9DA8B4'),
    sunDir: DIR(36, 150), sunCol: H('#FFE4BC'), sunI: 2.7, fillTop: H('#B4C6D6'), fillBottom: H('#958B74'), fillI: 1.2, shadow: [.68, .76, .88], light: [1.38, 1.18, .93], amb: .95, exposure: 1, sat: 0, fog: [70, 390] },
  dusk: { horizon: H('#EBB47C'), mid: H('#A58F90'), top: H('#3B4C62'), glow: H('#FFAA66'), ground: H('#6E5F56'), cloudLit: H('#F2BA8C'), cloudShade: H('#5E6778'),
    sunDir: DIR(11, 255), sunCol: H('#FFB276'), sunI: 2.4, fillTop: H('#8296AC'), fillBottom: H('#8E6E5C'), fillI: 1.1, shadow: [.74, .77, .92], light: [1.66, 1.04, .70], amb: .7, exposure: 1.1, sat: 0, fog: [45, 310] },
  night: { horizon: H('#33485A'), mid: H('#213445'), top: H('#111C29'), glow: H('#CFE4F4'), ground: H('#1E2C38'), cloudLit: H('#5C7488'), cloudShade: H('#223240'),
    sunCol: H('#BFD8F0'), sunI: .9, fillTop: H('#46627C'), fillBottom: H('#26323E'), fillI: .9, shadow: [.62, .76, .96], light: [.98, 1.14, 1.36], amb: .48, exposure: 1.2, sat: 0, fog: [45, 270] },
};
if (INKED) for (const k in INK_MOODS) Object.assign(MOODS[k], INK_MOODS[k]);
// the loop: [mood, seconds held, seconds blending into the next]
const LOOP = [['morning', 150, 60], ['day', 420, 60], ['dusk', 120, 45], ['night', 150, 45]];
const TOTAL = LOOP.reduce((a, [, h, b]) => a + h + b, 0);

const mixA = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function blend(A, B, t) {
  const o = {};
  for (const k in A) o[k] = Array.isArray(A[k]) ? mixA(A[k], B[k], t) : A[k] + (B[k] - A[k]) * t;
  const d = o.sunDir, l = Math.hypot(...d); o.sunDir = d.map(v => v / l);
  return o;
}
// mood at a point in the loop (seconds)
export function moodAt(s) {
  s = ((s % TOTAL) + TOTAL) % TOTAL;
  for (let i = 0; i < LOOP.length; i++) {
    const [name, hold, bl] = LOOP[i], next = LOOP[(i + 1) % LOOP.length][0];
    if (s < hold) return { ...MOODS[name], name };
    s -= hold;
    if (s < bl) { const t = s / bl, e = t * t * (3 - 2 * t); return { ...blend(MOODS[name], MOODS[next], e), name: e < .5 ? name : next }; }
    s -= bl;
  }
  return { ...MOODS.day, name: 'day' };
}
export const START = { morning: 0, day: 210 + 60, dusk: 210 + 480 + 10, night: 210 + 480 + 165 + 10 };   // where each mood sits in the loop (s)

// scene parts: sun (DirectionalLight), fill (HemisphericLight), sky (from makeSky), env (from makeWorldLight), ip (image processing)
// the ink wash (style/inkwash.js) counts in light, not in screen values. [sun, shade from above, shade from below, how many metres of air]
const WASHES = { morning: [[1.95, 1.46, 1.0], [.36, .43, .54], [.28, .25, .23], 230], day: [[1.86, 1.52, 1.14], [.42, .49, .58], [.31, .28, .25], 270], dusk: [[2.05, 1.42, .90], [.34, .40, .53], [.27, .235, .22], 215], night: [[.34, .44, .60], [.105, .145, .215], [.075, .085, .105], 190] };
export function makeDayCycle(scene, { sun, fill, sky, env, tier, wash = false }) {
  const q = new URLSearchParams(location.search), lock = q.get('tod'), speed = TOTAL / (+q.get('cycle') || TOTAL);
  let t = lock && START[lock] !== undefined ? START[lock] + 1 : START.day + 30;   // a session starts at midday
  const ip = scene.imageProcessingConfiguration;
  let envT = 99, last = null, first = true;
  function apply(m) {
    // sky dome + the JS copy of the sky (light.js reads it for the PBR environment and the haze)
    for (const k of ['horizon', 'mid', 'top', 'glow', 'ground']) SKY[k] = m[k];
    sky.set(m);
    // sun / moon
    sun.direction.set(...m.sunDir); sun.diffuse.set(...m.sunCol); sun.intensity = m.sunI;
    fill.diffuse.set(...m.fillTop); fill.groundColor.set(...m.fillBottom); fill.intensity = m.fillI;
    // haze: the horizon's colour, closer in at night and dusk
    const hz = sky.haze(); scene.fogColor.set(...hz); scene.clearColor.set(hz[0], hz[1], hz[2], 1);
    const far = (tier && tier.name === 'LOW' ? .6 : 1) * QV.haze;   // (0.80 QV.haze: the quality director, quality.js)
    // 0.46 the haze thins as you climb: from the high range you see the island below instead of a white-out (the haze is
    // distance-based, so at 200 m up everything would sit inside it). A phone opens it less, to keep what it draws in check.
    const camY = scene.activeCamera?.globalPosition?.y ?? 0, up = 1 + Math.min(tier && tier.name === 'LOW' ? 1.2 : 3, Math.max(0, camY - 35) / 55);
    scene.fogStart = m.fog[0] * far * up; scene.fogEnd = m.fog[1] * far * up;
    // painted shadow tone (every painted material reads TONES by reference)
    TONES.shadow.set(...m.shadow); TONES.light.set(...m.light); TONES.amb.r = m.amb; TONES.sun.set(...m.sunDir); { const g = m.glow, h = m.horizon; TONES.haze.set(h[0] * .45 + g[0] * .55, h[1] * .45 + g[1] * .55, h[2] * .45 + g[2] * .55); }   // (lit side: warm sun by day, cool moonlight at night)
    if (wash) { const w = WASHES[m.name] || WASHES.day, k = first ? 1 : .02, to = (c, a) => c.set(c.r + (a[0] - c.r) * k, c.g + (a[1] - c.g) * k, c.b + (a[2] - c.b) * k), L = v => Math.pow(v, 2.2); first = false; WASH.sun.set(...m.sunDir); to(WASH.warm, w[0]); to(WASH.cool, w[1]); to(WASH.under, w[2]); WASH.air.x += (w[3] * (tier?.name === 'LOW' ? .72 : 1) * QV.haze * up - WASH.air.x) * k;
      WASH.hazeCool.set(...m.horizon.map((v, i) => L(v * .5 + m.mid[i] * .5) * .92)); WASH.hazeWarm.set(...m.glow.map((v, i) => L(v * .5 + m.horizon[i] * .5) * .95)); }
    // exposure and grade
    ip.exposure = m.exposure;
    if (ip.colorCurvesEnabled && ip.colorCurves) { const cc = ip.colorCurves; cc.globalSaturation = m.sat; cc.shadowsHue = m.shadowHue; cc.highlightsHue = m.hiHue; cc.highlightsDensity = m.hiDen; }
  }
  const self = {
    get time() { return t; }, set time(v) { t = v; },
    get mood() { return last; },
    update(dt) {
      if (!lock) t += dt * speed;
      const m = moodAt(t); last = m; apply(m);
      // the PBR environment picture is re-painted from the sky every few seconds (cheap: 6 x 16x16 pixels)
      if ((envT += dt) > (lock ? 1e9 : 2.5) && env && env.update) { envT = 0; env.update(sun); }
    },
  };
  self.update(0); if (env && env.update) env.update(sun);
  return self;
}
