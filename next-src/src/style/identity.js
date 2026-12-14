// VANTA ZONE IDENTITY (0.9.0): the tokens. The why is in next-src/IDENTITY.md; this file is what the code uses.
// Rule: UI and world colours come from here, never typed in by hand, so the game reads as one thing.
// (Japanese text: every character used here must be in the subset font. After changing JP strings run:
//  python3 tools/subset_fonts.py   which reads this file and rebuilds public/fonts/.)

export const INK = {
  vanta:  '#0B0A10',   // the base: violet-black. Panels, the loading screen. "Light is earned": everything starts here
  panel:  'rgba(11,10,16,.62)',
  bone:   '#EDE7DC',   // text, lines. Warm off-white, never pure white
  ash:    '#8C8794',   // secondary text, inactive ticks
  line:   'rgba(237,231,220,.22)',
  signal: '#6FF2DE',   // SIGNAL: objectives, beacons, the thing to go to. The only cool accent
  ember:  '#FF5A36',   // EMBER: danger, HALCYON, enemies, low stamina, north on the compass
  halo:   '#FFD36A',   // HALO: the hero's own colour: you on the map, headshots, a rare reward
  heart:  '#B3243B',   // HEART (0.31): deep card red. The King of Hearts undertone: cards, the Signal Hour vignette. Use sparingly
};
export const TYPE = {
  display: "'VZ Display','Saira Condensed',system-ui,sans-serif",   // tall, condensed, a little sharp: titles, zone names, big numbers
  jp:      "'VZ JP','Zen Kaku Gothic New','Hiragino Sans','Noto Sans JP',sans-serif",   // the small Japanese line under a title
  mono:    "'VZ Mono','JetBrains Mono',ui-monospace,monospace",       // data: distances, counts, version
};
export const MOTION = {
  cut:  'cubic-bezier(.16,1,.3,1)',   // the slash: very fast in, long settle. Things ARRIVE
  fade: 'cubic-bezier(.4,0,.6,1)',    // things LEAVE quietly
  inMs: 220, holdMs: 2200, outMs: 700, // ma (間): a quick cut, a real pause, a slow leave
};
// THE SHAPE: the slash panel. Parallelogram, 12 degrees, the cut always leans forward (left-bottom to right-top).
// k = the horizontal cut in px. (Teki / Solves uses a chamfered corner; this is ours, from a blade stroke.)
export const slash = (k = 10) => `polygon(${k}px 0,100% 0,calc(100% - ${k}px) 100%,0 100%)`;

// Zone names: English (display) + Japanese (the anime line). Order = hud.js region().
export const ZONES = [
  ['THE CITY', '都市'], ['RELAY HILL', '中継の丘'], ['TWISTED GROVE', 'ねじれの森'], ['FARMLAND', '農地'], ['SOLAR FIELD', '陽の原'],
  ['TURBINE RIDGE', '風車の尾根'], ['RIVER VALLEY', '渓谷'], ['THE FOREST', '森'], ['HIGHLANDS', '高地'], ['OPEN COUNTRY', '原野'],
];
export const WORDS = {
  title: 'VANTA ZONE', titleJp: 'ヴァンタ・ゾーン',
  signal: '信号',          // shingō: signal
  found: '発見',           // hakken: found / discovered
  all: '全信号',           // zen shingō: all signals
  loading: '起動中',       // kidōchū: starting up
  game: 'ゲーム開始',      // gēmu kaishi: game start
  king: 'ハートのキング',  // hāto no kingu: King of Hearts
};

// CSS custom properties + the fonts, injected once (index.html and every HUD use var(--vz-...))
export function installIdentity() {
  if (document.getElementById('vz-identity')) return;
  const st = document.createElement('style'); st.id = 'vz-identity';
  const f = (fam, file, w) => `@font-face{font-family:'${fam}';src:url('./fonts/${file}.woff2') format('woff2');font-weight:${w};font-display:swap}`;
  st.textContent = f('VZ Display', 'display-600', 600) + f('VZ Display', 'display-700', 700) + f('VZ Display', 'display-800', 800) +
    f('VZ JP', 'jp-500', 500) + f('VZ JP', 'jp-700', 700) + f('VZ Mono', 'mono-500', 500) + f('VZ Mono', 'mono-700', 700) +
    `:root{${Object.entries(INK).map(([k, v]) => `--vz-${k}:${v}`).join(';')};--vz-display:${TYPE.display};--vz-jp:${TYPE.jp};--vz-mono:${TYPE.mono};--vz-cut:${MOTION.cut};--vz-fade:${MOTION.fade}}`;
  document.head.appendChild(st);
}
