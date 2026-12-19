// ONE WIND (0.50) for the whole island: grass, the silver plumes, the coat, the scarf and now his hair all lean the same way at the
// same moment. Ghost of Tsushima's rule (Sucker Punch, PlayStation Blog 2020): trees, grass, cloth and ropes "all move with the wind" and
// "were tuned together", each using "the same wind inputs". Before 0.50 the grass had its own gusts blowing one fixed way and the coat its own.
//
//   WIND.dir   which way it blows (a flat unit vector; turns slowly over minutes)
//   WIND.k     how hard right now, 0.42 (a breath) .. 1 (a gust); slow gusts made of two waves
//   WIND.t     the wind's own clock (s): every shader that sways uses this one, so the waves line up
//   wind       dir * k * GUST, in m/s2: what pushes cloth and hair (coat.js, cape.js)
// blow(dt) is called once a frame (explore.js / slice.js).
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const GUST = 3.4;                      // m/s2 at full gust (the coat's 0.44 value: it already looked right)
export const WIND = { dir: new Vector3(1, 0, 0), k: .5, t: 0 };
export const wind = new Vector3();
if (typeof window !== 'undefined') window.VZWIND = { WIND, wind };   // (for tests and debugging)
export function blow(dt) {
  const t = WIND.t += dt;
  WIND.k = .42 + .58 * Math.max(0, Math.sin(t * .43) * .6 + Math.sin(t * 1.07 + 1.3) * .4);
  WIND.dir.set(Math.cos(t * .07 + .6), 0, Math.sin(t * .07 + .6));
  wind.copyFrom(WIND.dir).scaleInPlace(GUST * WIND.k);
}

// HAIR SWAY (vertex shader, for the hair points of a worn outfit: lightN.w = 2). Spring bones (VRM SpringBone: stiffness, gravity,
// drag, a wind force and a collider round the head) done the cheap way, on the graphics card, for ~170 locks at no CPU cost:
//   - how free a point is: the hanging locs by their looseness (cloth.x, set when the hair was made), the standing locs only at their tips
//   - momentum: the head's own spring (wardrobe.js, worn.H): turn or stop and the locs carry on, then settle
//   - wind: pushed downwind, with a quick flutter whose timing differs from lock to lock (phase from where the point is)
//   - the head: a lock is never pushed INTO the skull, only along or away from it
// Uniforms: cWind (wind, m/s2), cTime (WIND.t), cHead (centre of the head, world), lagH (the head spring's lag, m)
export const HAIR_SWAY = `
 if(abs(lightN.w-2.)<.5){
  float hang=clamp(cloth.x*2.,0.,1.),top=clamp((position.y-1.74)/.12,0.,1.),free=hang+.6*top;
  float ph=dot(position,vec3(31.,17.,23.));
  vec3 hs=lagH*1.4+cWind*(.62+.38*sin(cTime*6.3+ph)+.25*sin(cTime*11.+ph*1.7))*(.010+.008*hang);
  hs+=(vec3(0.,1.,0.)*(.028+.02*sin(cTime*23.+ph))+cWind*.006)*cSurge*cSurge*(.4+hang);   // 0.57 THE SURGE: the power lifts and crackles through his locks (cSurge = his Signal: Rush, push, power-up)
  hs*=free; vec3 toC=worldPos.xyz-cHead; float tl=length(toC); toC/=max(tl,1e-4); hs-=toC*min(0.,dot(hs,toC));
  worldPos.xyz+=hs;}
`;
