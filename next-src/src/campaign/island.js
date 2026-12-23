// CAMPAIGN ISLAND: the real island of the story, first as grey boxes. Only the LAYOUT lives here: where the land is, how high it
// is, and every box you can stand on or run up. Want to move a roof or widen a gap? This is the only file to touch.
// Metres. x = east, z = north, y = up. Nothing here is shared with Explore (src/explore): that map stays as it is.

// ---- THE LAND. Two pieces, each an outline [x, z] seen from its middle (c). Past the outline there is no ground, only cloud.
// The gap between them (x 66 to 88, south of z 60) is the chasm he glides over to reach Oru.
export const LANDS = [
  { c: [0, 95], out: [[-110, 0], [-30, 0], [-14, -8], [10, -14], [40, -10], [64, -15], [66, 40], [84, 60], [125, 100], [128, 158], [90, 186], [40, 200], [-20, 204], [-75, 192], [-118, 162], [-142, 120], [-150, 75], [-140, 30]] },
  { c: [118, 55], out: [[88, -9], [112, -9], [130, 6], [150, 40], [158, 80], [150, 112], [112, 118], [80, 90], [89, 40]] },
];
export const VOID = -400;                        // what "no ground" returns
export const CLOUD = -58;                        // the top of the cloud under the island. He is caught just above it
export const CANAL = { x0: 6, x1: 11, z0: -13.4, z1: 118 };   // runs to the south edge and spills over
// where water pours off the rim: [x, z, width]
export const FALLS = [[8.5, -13.6, 5], [-126, 14, 3], [65.2, 22, 4], [152, 60, 6], [-146, 96, 7]];

// the hills in the north, a placeholder for the mountain range: [x, z, height, radius]
const HILLS = [[-46, 160, 30, 24], [14, 168, 46, 25], [66, 150, 24, 20]];
function inside(x, z, out) { let s = false; for (let i = 0, j = out.length - 1; i < out.length; j = i++) { const [ax, az] = out[i], [bx, bz] = out[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) s = !s; } return s; }
export function hillAt(x, z) { if (z < 95) return 0; let h = 0; for (const [a, b, t, r] of HILLS) { const d = ((x - a) ** 2 + (z - b) ** 2) / (r * r); if (d < 6) h += t * Math.exp(-d); } return h > .05 ? h : 0; }
export const onLand = (x, z) => LANDS.some(l => inside(x, z, l.out));
export const groundAt = (x, z) => onLand(x, z) ? hillAt(x, z) : VOID;

// ---- THE BOXES. x0, x1, z0, z1, top, and a tint so you can read the route: plain = scenery, path = the way, key = a story place
export const BOXES = [];
const box = (x0, x1, z0, z1, top, kind = 'plain') => { const b = { x0, x1, z0, z1, top, kind }; BOXES.push(b); return b; };

// 1 THE BROKEN WALL (brokenWall): waist high, a gap where he always sits
box(-108, -82, .3, .9, 1, 'key'); box(-78, -34, .3, .9, 1, 'key');

// 2 THE YARD (yard): 30 x 24 m, walls 6 m, a gate that was never open, an arch in shadow
box(-96, -66, 14, 15, 6, 'key'); box(-96, -66, 37, 38, 6, 'key'); box(-96, -95, 15, 37, 6, 'key'); box(-67, -66, 15, 37, 6, 'key');
export const YARD = { x0: -95, x1: -67, z0: 15, z1: 37 };
box(-95, -89, 29, 37, 7.5, 'key');               // the arch: Skree's place (the dark opening is drawn in campaign.js)
box(-71, -67, 31, 37, 9, 'key');                 // the room above
box(-74.2, -73.6, 16.4, 17, 1.1, 'path');        // the box for post

// 3 THE ROOFS, going east. Crates up, then gaps of 5, 6, 9 and 6 m
box(-57, -54.4, 20, 23, 1.2, 'path'); box(-54.4, -52, 20, 23, 2.4, 'path');
export const ROOFS = [box(-52, -38, 17, 32, 3.6, 'path'), box(-33, -18, 16, 31, 4.8, 'path'), box(-12, 3, 19, 35, 6, 'path'), box(12, 30, 17, 34, 7, 'path'), box(36, 62, 14, 34, 9, 'path')];
box(-24, -20, 27, 31, 7.4, 'plain'); box(-10, -7, 31, 35, 8.4, 'plain'); box(24, 30, 29, 34, 10, 'plain'); box(40, 46, 28, 34, 12.5, 'plain');
box(62, 65, 23, 25, 9, 'path');                  // a plank out over the chasm: where he jumps from

// 4 THE LAST HOUSE (oruHouse), against the outer wall. The gap in the wall is where the letters go
export const ORU = box(95, 105, 6, 14, 4.5, 'key'); box(99, 101, 4.8, 6, .3, 'key');
box(89, 98.4, -8.4, -7.8, 1, 'key'); box(101.6, 111.5, -8.4, -7.8, 1, 'key');

// 5 THE BELL TOWER: run up it, then the long glide home. 50 m: holding forward costs about 1 m of height for every 5 m, and the yard is 190 m away
box(103, 108, 33, 41, 6, 'path'); box(108, 113, 37, 43, 18, 'path'); export const TOWER = box(108, 117, 28, 37, 50, 'path');

// 6 the rest of the town, so the streets have sides
for (const [x0, x1, z0, z1, h] of [[-128, -112, 30, 48, 7], [-126, -110, 56, 72, 9], [-104, -86, 48, 64, 8], [-80, -62, 48, 66, 11], [-54, -38, 42, 58, 7], [-32, -14, 40, 56, 9], [-8, 2, 44, 60, 7], [15, 31, 44, 60, 12], [37, 55, 44, 62, 9],
  [-100, -84, 72, 90, 10], [-76, -58, 74, 92, 7], [-50, -32, 66, 84, 13], [-26, -12, 64, 82, 8], [14, 30, 68, 88, 8], [38, 56, 70, 90, 14], [62, 78, 74, 94, 9], [98, 112, 54, 70, 8], [122, 138, 50, 66, 10], [124, 140, 76, 92, 7], [102, 116, 80, 96, 11]]) box(x0, x1, z0, z1, h);

// ---- where things are
export const START = { x: -80, y: 0, z: 2.6, yaw: Math.PI };   // sat in the gap, looking out over nothing
export const LETTER = { x: 100, z: -7.6 }, DOOR = { x: 100, z: 3.4 };
