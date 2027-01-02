// THE WATCH ON THE ISLAND, THE PLAN (0.124): who stands where. Plain data in the map's own tiles, the same places as on the map page Khaya approved (2 Jan 2027).
// 1,200 serve in four watches of 300, one for each part of the day. 300 are on the island at any time; 900 are under it. The town is told there are 300.
import { T, ROADS, BEACONS, GROVE, RELAY, X0, EXW } from './land.js';
export const KEEP = [GROVE.x + 6 / T, GROVE.y + 6 / T], EMBER = [60, 38];                       // (the same middles as explore/strongholds.js PLACES)
export const POSTS = [[80, 51], [57, 57], [34, 46], [106, 51], [147, 86], [142, 118], [61, 98], [46, 134]];
export const MASTS = [[-20, 48], [10, 118], [62, 78], [104, 92], [100, 8], [172, 16], [120, 150], [16, 166], [150, 176]];
export const BEATS = [...ROADS, [[96, 52], [100, 90], [98, 122]], [[44, 150], [90, 158], [140, 166]]];     // six road patrols
export const RIM = [[-54, -54], [64, -57], [184, -52], [186, 60], [185, 182], [80, 186], [-52, 184], [-56, 70], [-54, -54]];   // eight pairs walk it
export const BOATS = [[[-71, 30], [-71, 130]], [[20, -71], [150, -71]], [[199, 20], [199, 150]], [[150, 199], [10, 199]]];      // and four boats go round outside it
export const GATE = [118.5, 50];
export const LOCKS = BEACONS.map(b => [b.x, b.y]);
export const LOW = { x: X0 * T, z: 92 * T };                     // the Low Keep hangs here, in under the west rim
export const EDGE = { min: X0 * T, max: EXW * T };
export const WATCHES = ['MORNING', 'DAY', 'SIGNAL HOUR', 'NIGHT'], OF = { morning: 0, day: 1, dusk: 2, night: 3 };
// how many, and where (the sum is 300)
export const COUNT = { locks: 81, city: 60, keep: 40, ember: 32, posts: 32, roads: 18, rim: 16, boats: 12, masts: 9 };
