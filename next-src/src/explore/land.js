// EXPLORE LAND: the same 518 m world as the first build (same hills, river, city plateau, ridge, farm, beacons), ported
// from index.html section 5b. The layout below is in the old TILE units (1 tile = 2.7 m, y grows south); everything
// that leaves this file is in metres (x, z). Heights are computed once into a grid, then read with bilinear filtering.
export const T = 2.7;                                             // metres per old tile
export const EXW = 192;                                           // world size in tiles (518 m)
export const WATER = -.2 * T;                                     // river surface (m)
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const hsh = (x, y) => { let h = (x * 374761393 + y * 668265263) ^ 1274126177; h = (h ^ (h >>> 13)) * 1103515245; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function vnoise(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hsh(ix, iy), b = hsh(ix + 1, iy), c = hsh(ix, iy + 1), d = hsh(ix + 1, iy + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; }
const fbm = (x, y) => vnoise(x / 38, y / 38) * 2.4 + vnoise(x / 15 + 7, y / 15) * 1.1 + vnoise(x / 6, y / 6 + 3) * .35;

// ---- the layout (tiles)
export const CITY = { x0: 120, y0: 22, x1: 176, y1: 78, h: 1.2 };
export const RIVER = [[70, -6], [66, 30], [78, 60], [102, 86], [99, 118], [80, 146], [86, 176], [94, 198]];
export const ROADS = [[[120, 50], [96, 52], [74, 50], [52, 58], [30, 62]], [[148, 78], [146, 100], [140, 126], [150, 160]],
  [[74, 50], [64, 90], [52, 120], [40, 150]], [[30, 62], [34, 44], [40, 34]]];
export const BRIDGE = { x: 74, y: 50 };
export const RELAY = { x: 40, y: 30 }, GROVE = { x: 30, y: 86 }, SOLAR = { x0: 118, y0: 98, x1: 146, y1: 116 }, FARM = { x0: 18, y0: 112, x1: 66, y1: 172 };
export const TURBINES = [[150, 136], [160, 144], [170, 152], [156, 162], [166, 170], [142, 150]];
export const BEACONS = [{ x: 40.5, y: 27.5, n: 'RELAY HILL' }, { x: 29.5, y: 86.5, n: 'TWISTED GROVE' }, { x: 148.5, y: 50.5, n: 'CITY PLAZA' }, { x: 74.5, y: 47.5, n: 'RIVER BRIDGE' },
  { x: 132.5, y: 107.5, n: 'SOLAR FIELD' }, { x: 158.5, y: 150.5, n: 'TURBINE RIDGE' }, { x: 44.5, y: 150.5, n: 'FARMSTEAD' }, { x: 96.5, y: 128.5, n: 'RIVER BEND' }];
export const SPAWN = { x: 112.5, y: 52.5, a: Math.PI };            // on the main road, just outside the city's west gate

export function polyD(x, y, pl) { let best = 1e9; for (let i = 0; i < pl.length - 1; i++) { const [ax, ay] = pl[i], [bx, by] = pl[i + 1], dx = bx - ax, dy = by - ay,
  t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t)); } return best; }
export const inRect = (x, y, r, m = 0) => x >= r.x0 - m && x <= r.x1 + m && y >= r.y0 - m && y <= r.y1 + m;
export const rectD = (x, y, r) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.y0 - y, 0, y - r.y1));
export const roadD = (x, y) => Math.min(...ROADS.map(r => polyD(x, y, r)));

// 0.44 THE WOODS: one ellipse (tiles). forestK = 1 deep inside, 0 outside, with a ragged edge
export const WOODS = { x: 36, y: 72, rx: 33, ry: 34 };
export const forestK = (x, y) => sstep(1.08, .62, Math.hypot((x - WOODS.x) / WOODS.rx, (y - WOODS.y) / WOODS.ry) + (vnoise(x / 7 + 40, y / 7) - .5) * .42);
// 0.44 THE MOUNTAINS: one cluster in the north-west corner (the old wall round the whole map is gone). Each peak is [x, y, height,
// foot radius] in tiles. The recipe, all well-known terrain methods:
//   - a steep curve from foot to tip (gentle foothill, then a horn), so it reads as a mountain from any side
//   - RIDGED noise (Musgrave) in polar form: sharp arms run down from each tip with gullies between them, the shape rain carves
//   - the noise bends itself first (domain warping, Quilez), so no two arms are alike
//   - SHELVES: part of the height is pulled to steps, which makes cliff, ledge, cliff: places to stand on the way up
export const PEAKS = [[16, 15, 47, 27], [33, 10, 29, 18], [10, 36, 34, 20], [26, 27, 17, 14], [47, 8, 15, 13]];
const ridge = v => 1 - Math.abs(v * 2 - 1);
export function mountAt(x, y) { let m = 0;
  if (x > 66 || y > 62) return 0;
  const wx = x + (vnoise(x / 9 + 3, y / 9) - .5) * 7 + (vnoise(x / 3.4, y / 3.4 + 9) - .5) * 2, wy = y + (vnoise(x / 9, y / 9 + 17) - .5) * 7 + (vnoise(x / 3.4 + 5, y / 3.4) - .5) * 2;
  for (const [px, py, h, r] of PEAKS) { const dx = wx - px, dy = wy - py, d = Math.hypot(dx, dy) / r; if (d >= 1) continue;
    const a = Math.atan2(dy, dx), u = Math.cos(a) * 2.1 + px, v = Math.sin(a) * 2.1 + py;                       // (round the peak without a seam)
    const arm = ridge(vnoise(u * 1.15, v * 1.15 + d * 1.3)) * .65 + ridge(vnoise(u * 2.9 + 8, v * 2.9 + d * 2.4)) * .35;   // the arms
    const t = 1 - d, body = Math.pow(t, 1.34) * (.66 + .34 * t) + .42 * t * sstep(0, .3, t) * sstep(1.02, .55, t) * (arm - .42);
    m = Math.max(m, body * h) + .08 * Math.min(m, body * h); }
  if (m <= .02) return 0;
  const st = 4.6, q = m / st + (vnoise(x / 6, y / 6 + 30) - .5) * .5, f = q - Math.floor(q), led = (Math.floor(q) + sstep(.30, .92, f)) * st - (q * st - m);   // shelves
  const k = sstep(2, 6, m) * .66 * sstep(44, 34, m); m += (led - m) * k;
  return m * sstep(5, 12, Math.hypot(x - RELAY.x, y - RELAY.y)) * sstep(1.2, 5, roadD(x, y)); }

// HEIGHT (tiles): rolling hills that run down to a beach and the sea at the edge of the map (0.44), the mountains, the relay hill,
// the turbine ridge, gentle farmland, the flat city plateau, the carved river valley, roads easing the ground.
function heightAt(x, y) { let h = fbm(x, y) * 1.25 - 1.1;
  const e = Math.min(x, y, EXW - x, EXW - y) + (vnoise(x / 8, y / 8 + 5) - .5) * 5;                              // 0.44: how far to the shore
  h += 6.5 * Math.exp(-((x - RELAY.x) ** 2 + (y - RELAY.y) ** 2) / 300);
  h += 4 * Math.exp(-((x - 158) ** 2 + (y - 152) ** 2) / 500);
  if (inRect(x, y, FARM, 8)) h = h * .45 + .1;
  const dc = rectD(x, y, CITY); h += (CITY.h - h) * (1 - sstep(0, 9, dc));
  const dr = polyD(x, y, RIVER); h += (-.55 - h) * (1 - sstep(2.2, 7, dr));
  h += (-.42 - h) * sstep(8.5, 3.6, e); if (e < 3.6) h -= (3.6 - e) * .5;                                       // beach, shallows, then the sea floor drops away
  h += mountAt(x, y);
  const rd = roadD(x, y); if (rd < 4) { const k = 1 - sstep(1.5, 4, rd); h += (Math.max(h, dr < 9 ? .25 : h) - h) * k * .6; }
  return h; }

const W = EXW + 1; export const TH = new Float32Array(W * W);     // heights (tiles) at every grid corner, computed once
for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) TH[y * W + x] = heightAt(x, y);
function thTiles(x, y) { x = Math.max(0, Math.min(EXW - .001, x)); y = Math.max(0, Math.min(EXW - .001, y)); const ix = x | 0, iy = y | 0, fx = x - ix, fy = y - iy,
  a = TH[iy * W + ix], b = TH[iy * W + ix + 1], c = TH[(iy + 1) * W + ix], d = TH[(iy + 1) * W + ix + 1]; return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }
// metres in, metres out
export const heightM = (xm, zm) => thTiles(xm / T, zm / T) * T;
export const tileToM = v => v * T;

// GROUND COLOUR: grass that varies, rock on steep slopes, earth and sand by the river, roads, city paving, field patchwork, snow
// (0.8.1: greens pulled toward sage/olive and a touch darker: after the tone curve + grade they read lime and fought the kit's deep tree greens)
// 0.17 (The Island, step 2): Signal Coast palette. Albedos sit a little under the target colours: the painted light
// brightens and warms them (sage grass #8DBF6A, deep canopy #3F7F55, warm sand #F1D7A6, slate rock #8C8F99).
const C = { grass: [.33, .46, .32], dry: [.56, .52, .36], lush: [.23, .39, .33], rock: [.50, .52, .55], earth: [.53, .46, .37], sand: [.86, .77, .59],
  road: [.36, .37, .38], pave: [.64, .62, .58], wheat: [.80, .70, .42], crop: [.45, .58, .32], plough: [.50, .40, .31], snow: [.94, .96, .97],
  rockWarm: [.60, .56, .51], rockCool: [.45, .49, .54], moss: [.25, .42, .27], leafmould: [.36, .37, .26] };   // (painted rock: warm sandstone and cool slate in layers)
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function groundCol(x, y, h, slope) { const n = vnoise(x / 9, y / 9), n2 = vnoise(x / 3.2, y / 3.2);
  let c = mix(C.grass, n > .55 ? C.dry : C.lush, Math.abs(n - .5) * 1.4); c = c.map(v => v * (.92 + n2 * .16));
  if (inRect(x, y, FARM)) { const fi = hsh(Math.floor((x - FARM.x0) / 8), Math.floor((y - FARM.y0) / 7)) * 3 | 0; c = [C.wheat, C.crop, C.plough][fi];
    if ((fi == 2 && Math.floor(x * 2) % 2) || (fi != 2 && Math.floor(y * 1.5) % 2)) c = c.map(v => v * .92); }
  const dr = polyD(x, y, RIVER); if (dr < 6) c = mix(c, dr < 3.6 ? C.sand : C.earth, 1 - sstep(2.6, 6, dr));
  // 0.10 PAINTED MOUNTAINS (were flat grey slabs): rock in STRATA, warm sandstone and cool violet slate bands that follow the
  // height (wobbled by noise, like layered rock a background painter would block in); grass breaks into rock unevenly,
  // climbing higher on gentle slopes; snow sits in a clean cap, thicker on the flatter ledges
  const fk = forestK(x, y); if (fk > 0) c = mix(c, n2 > .34 ? C.moss : C.leafmould, fk * .85);                    // 0.44: a forest floor: moss and old leaves
  const e = Math.min(x, y, EXW - x, EXW - y); if (h < .5 && e < 14) c = mix(c, C.sand, sstep(.5, .12, h + (n - .5) * .25));   // the beach
  const mt = h > 6 || slope > .9, rk = mix(C.rockWarm, C.rockCool, .5 + .5 * Math.sin(h * (mt ? .85 : 1.6) + n * 4)).map(v => v * (.88 + n2 * .24));
  if (slope > .4) c = mix(c, rk, sstep(.45, .95, slope + (n - .5) * .35));
  if (h > 17) c = mix(c, C.snow, sstep(18, 25, h + (n - .5) * 9 - Math.max(0, slope - 1.5) * 4.5) * .96);            // snow lies on the ledges first, the walls stay rock
  if (rectD(x, y, CITY) < .5) c = C.pave.map(v => v * (.95 + n2 * .08));
  const rd = roadD(x, y); if (rd < 1.25) c = C.road.map(v => v * (.95 + n2 * .1)); else if (rd < 1.6) c = mix(c, C.earth, .6);
  return c; }
export const TILE_TH = (x, y) => TH[y * W + x];
