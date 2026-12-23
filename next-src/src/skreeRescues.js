// THE FIVE RESCUES, each one told second by second. Only data: how it's played is in world/mount/Rescue.js, where the format is explained.
//   ledge   he calls, runs, and jumps off the island before he can see whether anyone is coming
//   land    Skree comes in low over the grass from behind; the Runner runs beside him and vaults on. Skree never stops
//   water   the canal is carrying him to the falls. Skree picks him out of the water like a fish eagle, tosses him up and flies underneath him
//   fall    he is falling through the open sky, tumbling. Skree shuts his wings, falls faster, and comes in under him
//   flight  he is flying by himself when his light runs out. Skree is already below him
// Skree's saddle is 3.35 m above his middle, and the points below are where his MIDDLE goes. The Runner's points are his FEET.
import { groundAt } from './campaign/island.js';
import { clamp, smooth } from './world/mount/spring.js';
const EAST = Math.PI / 2, SOUTH = Math.PI, WATER = -1.02, run = (t, from, speed) => Math.max(0, t - from - .18) * speed;

export const RESCUES = {
  ledge: { holds: [[2.90, 'seat', .70]], end: 'Got you.',
    free(t, r) { const u = clamp((t - 1.15) / 1.4), a = Math.max(0, t - 2.55); r.face(SOUTH); r.clip(a > 0 ? 'Jump_Loop' : t > 1.15 ? 'Sprint_Loop' : 'Idle_Loop', 1.05, t < 1.15 && t > .5 ? 'Spell_Simple_Enter' : undefined); return [-80, 5.4 * a - 4.9 * a * a, 9 * (1 - Math.pow(u, 1.25)) - 7.6 * a]; },
    fly: { from: [-232, 70, -84, 40, -10, 14], path: [[-138, 6, -34, 46, -22, 16, 55, 'dive', 2.16], [-80, -5.3, -11.4, 27, 2, 0, 27, 'catch', 1.44], [-34, -4, -34, .8, .35, -.45, 27, 'fly'], [14, 22, -62, .9, .42, -.1, 27, 'climb'], [84, 48, -60, .9, .2, .3, 25, 'fly']] },
    beats: [[.5, r => { r.say('“Skree!”'); r.play('roar', .5, 1.12); }]],
    cam: r => { const k = smooth((r.t - .7) / 2), h = r.pos; return [h.x - 2.5 * k, h.y + 1.2 + .6 * k, h.z - 3 * k, .50 - .72 * k, 1.42 - .10 * k, 6.5 + 8 * k]; } },

  land: { holds: [[2.95, 'seat', .80, 1.1, 1.3]], end: 'Don’t stop!',
    free(t, r) { const x = -46 + run(t, .95, 7.8), a = clamp(t - 2.95, 0, .5); r.face(EAST); r.clip(a > 0 ? 'Jump_Loop' : t > .95 ? 'Sprint_Loop' : 'Idle_Loop', 1.05, t < .95 && t > .35 ? 'Spell_Simple_Enter' : undefined); return [x, groundAt(x, 111.4) + 4.6 * a - 4.9 * a * a, 111.4]; },
    fly: { from: [-150, 46, 100, 40, -14, 4], path: [[-64, 9.5, 107.6, 1, -.22, .02, 30, 'dive', 1.7], [-27, 5.3, 108, 1, 0, 0, 12.5, 'low', 1.75], [-13, 5.6, 108, 1, .06, 0, 14, 'low', 1.0], [13, 17, 108, .85, .5, -.1, 21, 'climb'], [50, 42, 92, .8, .35, -.4, 25, 'fly'], [92, 56, 40, .3, .1, -1, 25, 'fly']] },
    beats: [[.35, r => { r.say('“Skree! Here!”'); r.play('roar', .4, 1.12); }], [2.2, r => r.play('land', .35, .7)]],
    cam: r => { const k = smooth((r.t - .9) / 1.8), h = r.pos; return [h.x + 1.5 * k, h.y + 1.3 + 1.4 * k, h.z - 2 * k, .95 + .35 * k, 1.45 + .02 * k, 6.5 + 9 * k]; } },

  water: { holds: [[3.0, 'claws', .24], [4.05, 'seat', 1.40, 5.2, 0, 4.6]], end: 'Good catch.',
    // (he bobs, and the water turns him while it carries him along)
    free(t, r) { r.face(.6 + Math.sin(t * 1.3) * .5, .10 + Math.sin(t * 2.1) * .08, Math.sin(t * 1.7) * .10); r.clip('Jump_Loop', .9, t > .6 && t < 1.5 ? 'Spell_Simple_Enter' : 'Jump_Loop'); return [8.5 + Math.sin(t * .9) * .5, WATER + Math.sin(t * 3) * .10, 5 - 3.6 * t]; },
    fly: { from: [-96, 40, -20, 38, -14, 2], path: [[-34, 8.5, -8, 1, -.20, .04, 32, 'dive', 1.75], [3.6, 4.3, -5.8, 1, .02, 0, 23, 'snatch', 1.25], [24, 11, -6.4, .85, .52, -.05, 19, 'snatch', 1.0], [44, 21, -9, .92, .30, -.1, 20, 'catch', 1.15], [84, 37, -24, .9, .3, -.2, 25, 'climb'], [130, 50, -40, .9, .1, .2, 25, 'fly']] },
    beats: [[.6, r => { r.say('“Skree!”'); r.play('roar', .45, 1.12); }], [.05, r => r.splash(r.pos, .5)], [1.6, r => r.splash(r.pos, .4)], [2.98, r => { r.splash(r.pos, 1.6); r.shake(.8); }], [4.1, r => r.say('Up you go!')]].sort((a, b) => a[0] - b[0]),
    cam: r => { const k = smooth((r.t - .8) / 1.9), up = smooth((r.t - 3) / 1), h = r.pos; return [h.x, h.y + 1.6 + 1.6 * k + up * 1.2, h.z, -1.05 + .10 * k - .45 * up, 1.36 - .06 * up, 7 + 10 * k + 4 * up]; } },

  fall: { holds: [[3.5, 'seat', .95]], end: 'Got you.',
    // (he tumbles; when he sees who is coming he spreads out flat and holds still)
    free(t, r) { const calm = smooth((t - 1.5) / 1.1), turn = 1.25 + Math.PI * 2, tip = turn * (1 - Math.pow(1 - clamp(t / 2.6), 1.7)); r.face(EAST + (1 - calm) * Math.sin(t * 1.9) * .8, tip, (1 - calm) * Math.sin(t * 2.3) * .7); r.clip('Jump_Loop', .8, 'Jump_Loop'); return r.about(-30 + 7 * t, 142 - 33 * t, -70); },
    fly: { from: [-44, 212, -70, 5, -30, 0], path: [[-26, 92, -70, 10, -66, 0, 62, 'bullet', 2.25], [-4.6, -4, -70, 9, -32, 0, 34, 'dive', 1.85], [5, -20, -70, .60, -.80, 0, 32, 'dive'], [42, -40, -68, 1, .06, .05, 36, 'speed'], [90, -14, -52, .8, .55, .2, 30, 'climb'], [130, 22, 0, .3, .3, .9, 25, 'fly']] },
    beats: [[.1, r => r.play('roar', .25, 1.2)], [1.4, r => { r.say('“Skree!”'); r.play('roar', .5, 1.12); }]],
    cam: r => { const k = smooth((r.t - 1.0) / 1.6), h = r.pos; return [h.x + 1.2 * k, h.y + .4 + 3 * k * (1 - smooth((r.t - 2.8) / .8)), h.z, -1.35 + .70 * k, 1.40 - .12 * k, 7.5 + 9 * k]; } },

  flight: { holds: [[2.95, 'seat', 1.0]], end: 'Thanks.',
    // (his own light carries him; it flickers, then it's gone, and he starts to drop)
    free(t, r) { const a = Math.max(0, t - 1.55); r.face(EAST, a > 0 ? .25 * smooth(a) : 0, Math.sin(t * 2) * .06 + (a > 0 ? Math.sin(t * 6) * .10 : 0)); r.clip(a > 0 ? 'Jump_Loop' : 'Fly_Cruise', 1); return [-96 + 25 * t, 47 + Math.sin(t * 1.6) * .3 - 2.9 * a * a, -60]; },
    fly: { from: [-168, 8, -72, 36, 14, 4], path: [[-62, 32, -61, 1, .10, .06, 32, 'fly', 2.35], [2.8, 32.8, -60, 1, -.10, 0, 25.5, 'catch', 1.60], [40, 36, -60, 1, .22, 0, 25, 'fly'], [96, 54, -40, .8, .2, .55, 25, 'fly']] },
    beats: [[1.5, r => { r.say('The light goes out'); r.play('cellout', .8, .8); }], [2.0, r => r.play('roar', .4, 1.12)]],
    cam: r => { const k = smooth((r.t - 1.2) / 1.5), h = r.pos; return [h.x - 1 * k, h.y + 1 - .8 * k, h.z, -.95 - .25 * k, 1.42 - .32 * k, 6.5 + 10 * k]; } },
};
