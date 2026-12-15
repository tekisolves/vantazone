// VANTA ZONE IDENTITY (0.9.0): the tokens. The why is in next-src/IDENTITY.md; this file is what the code uses.
// Rule: UI and world colours come from here, never typed in by hand, so the game reads as one thing.
// (0.43: the small foreign line under a title is VANTIC, the island's own old language: LANGUAGE.md. It is typed in plain letters,
//  'rilu dasu', and the font vantic.woff2 draws them. Font is made by tools/vantic/font.py.)

export const INK = {
  vanta:  '#0B0A10',   // the base: violet-black. Panels, the loading screen. "Light is earned": everything starts here
  panel:  'rgba(11,10,16,.62)',
  bone:   '#EDE7DC',   // text, lines. Warm off-white, never pure white
  ash:    '#8C8794',   // secondary text, inactive ticks
  line:   'rgba(237,231,220,.22)',
  signal: '#6FF2DE',   // SIGNAL: objectives, beacons, the thing to go to. The only cool accent
  ember:  '#FF5A36',   // EMBER: danger, HALCYON, enemies, low stamina, north on the compass
  halo:   '#FFD36A',   // HALO: the hero's own colour: you on the map, headshots, a rare reward
  heart:  '#B3243B',   // HEART: deep red, the heart at the centre of the dream glass circles (dream.js). Use sparingly
};
export const TYPE = {
  display: "'VZ Display','Saira Condensed',system-ui,sans-serif",   // tall, condensed, a little sharp: titles, zone names, big numbers
  vantic:  "'VZ Vantic'",                                              // the small Vantic line under a title
  mono:    "'VZ Mono','JetBrains Mono',ui-monospace,monospace",       // data: distances, counts, version
};
export const MOTION = {
  cut:  'cubic-bezier(.16,1,.3,1)',   // the slash: very fast in, long settle. Things ARRIVE
  fade: 'cubic-bezier(.4,0,.6,1)',    // things LEAVE quietly
  inMs: 220, holdMs: 2200, outMs: 700, // a quick cut, a real pause, a slow leave
};
// THE SHAPE: the slash panel. Parallelogram, 12 degrees, the cut always leans forward (left-bottom to right-top).
// k = the horizontal cut in px. (Teki / Solves uses a chamfered corner; this is ours, from a blade stroke.)
export const slash = (k = 10) => `polygon(${k}px 0,100% 0,calc(100% - ${k}px) 100%,0 100%)`;

// Zone names: English (display) + Vantic. Order = hud.js region().
export const ZONES = [
  ['THE CITY', 'tahen'], ['RELAY HILL', 'moru kelu'], ['TWISTED GROVE', 'sivani deri'], ['FARMLAND', 'nata'], ['SOLAR FIELD', 'nata sahe'],
  ['TURBINE RIDGE', 'moru vesu'], ['RIVER VALLEY', 'dovi neru'], ['THE FOREST', 'sivani'], ['HIGHLANDS', 'zoni kadi'], ['OPEN COUNTRY', 'zoni olo'],
];
// Vantic words the game uses (word list and grammar: LANGUAGE.md)
export const WORDS = {
  title: 'VANTA ZONE', titleV: 'vanta zoni',   // 'the dark that listens, its place': the English name is what later people heard
  signal: 'rilu', found: 'dasu', all: 'ota', loading: 'yenu',   // signal / is found / all / wakes
  life: 'hena', step: 'zeku', pulse: 'rilu', magic: 'mise', down: 'some',
};
// turns a word into what the font wants: a word that starts with a vowel sits on the bare stem (')
export const vantic = w => w.toLowerCase().replace(/(^|\s)([aeiou])/g, "$1'$2");
export const vt = (w, cls = '') => `<span class="vt ${cls}" aria-hidden="true">${vantic(w)}</span>`;

// CSS custom properties + the fonts, injected once (index.html and every HUD use var(--vz-...))
export function installIdentity() {
  if (document.getElementById('vz-identity')) return;
  const st = document.createElement('style'); st.id = 'vz-identity';
  const f = (fam, file, w) => `@font-face{font-family:'${fam}';src:url('./fonts/${file}.woff2') format('woff2');font-weight:${w};font-display:swap}`;
  st.textContent = f('VZ Display', 'display-600', 600) + f('VZ Display', 'display-700', 700) + f('VZ Display', 'display-800', 800) +
    f('VZ Vantic', 'vantic', 400) + f('VZ Mono', 'mono-500', 500) + f('VZ Mono', 'mono-700', 700) +
    `:root{${Object.entries(INK).map(([k, v]) => `--vz-${k}:${v}`).join(';')};--vz-display:${TYPE.display};--vz-vantic:${TYPE.vantic};--vz-mono:${TYPE.mono};--vz-cut:${MOTION.cut};--vz-fade:${MOTION.fade}}.vt{font-family:var(--vz-vantic);font-weight:400;letter-spacing:.08em;text-transform:none}`;
  document.head.appendChild(st);
}
