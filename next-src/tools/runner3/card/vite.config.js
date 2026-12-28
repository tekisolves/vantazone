// packs his page into MANY SMALL files. index.html is only a few KB, so it opens at once on a slow line; it then fetches the rest in pieces, with a progress bar.
//   index.html   the loading screen and the loader (loader.js, below 5 KB)
//   p/N.js       the pieces: code, models and pictures first; the sounds come last, when he is already on screen
import { defineConfig } from 'vite'; import fs from 'fs'; import path from 'path'; import zlib from 'zlib';
const here = import.meta.dirname, pub = path.join(here, '../../../public'), out = path.join(here, 'dist'), read = f => fs.readFileSync(f), walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const P = f => path.join(pub, f);
const FILES = { 'anims.glb': P('../../assets/anims.glb'), 'rifle.webp': path.join(here, 'rifle.webp') };                      // (the rifle's picture at 640 px: it is on his back)
for (const f of ['wardrobe.glb', 'runner3_kit.glb', 'hero_tee.glb', 'hero_r3.glb', 'anims_x.glb', 'anims_x3.glb', 'anims_m.glb', 'anims_low.glb', 'anims_fly.glb', 'pistol.glb', 'rifle.glb', 'pistol.webp', 'cloth_pattern.webp', 'cloth_paint_s.webp', 'cloth_normal_s.webp', 'face3_paint.webp', 'fonts/display-600.woff2', 'fonts/display-800.woff2', 'fonts/mono-500.woff2', 'fonts/vantic.woff2']) FILES[path.basename(f)] = P(f);
const LATER = Object.fromEntries(walk(P('sfx')).filter(f => f.endsWith('.mp3')).map(f => [path.basename(f), f])), PIECE = 420000;      // letters in one piece
// the rest of the game (island, campaign, old scenes) stays out of this page
const NOT_HERE = /\/src\/(explore\/explore|slice|testScene|lookScene|campaign\/campaign|ring\/ring)\.js$/;
export default defineConfig({ publicDir: false, build: { outDir: out, emptyOutDir: true, target: 'es2022', assetsInlineLimit: 1e8, minify: true, modulePreload: false, rollupOptions: { input: path.join(here, 'main.js'), output: { format: 'es', entryFileNames: 'v.js', inlineDynamicImports: true } } },
  plugins: [{ name: 'only-him', enforce: 'pre', load(id) { if (NOT_HERE.test(id)) return 'const no = () => { throw new Error("not in this page"); }; export const explore = no, slice = no, testScene = no, lookScene = no, campaign = no, ring = no;'; } },
  { name: 'pieces', closeBundle() {
    const js = read(path.join(out, 'v.js')).toString().replaceAll('</script', '<\\/script').replace(/url\('\.\/fonts\/\$\{([\w$]+)\}\.woff2'\)/g, (_, v) => 'url(data:font/woff2;base64,${window.PACK[' + v + '+".woff2"]})'); if (!js.includes('window.PACK[')) throw new Error('the fonts were not found in the code');
    fs.rmSync(path.join(out, 'v.js')); fs.mkdirSync(path.join(out, 'p')); let n = 0; const zip = d => '~' + zlib.gzipSync(d, { level: 9 }).toString('base64');
    // one long text per group: {name: [from, to]} says who is where. Cut into pieces of equal size
    const group = o => { let all = ''; const where = {}; for (const [k, d] of Object.entries(o)) { where[k] = [all.length, all.length + d.length]; all += d; } const first = n; for (let i = 0; i < all.length; i += PIECE) fs.writeFileSync(path.join(out, 'p', n + '.js'), `VZP(${n++},"${all.slice(i, i + PIECE)}")`); return { where, first, last: n - 1, size: all.length }; };
    const pack = o => Object.fromEntries(Object.entries(o).map(([k, f]) => [k, /glb$/.test(f) ? zip(read(f)) : read(f).toString('base64')])), need = group({ code: zip(js), ...pack(FILES) }), later = group(pack(LATER));
    let page = read(path.join(here, '../../../index.html')).toString().replace(/<link[^>]*rel="(?:manifest|icon|apple-touch-icon)"[^>]*>/g, '').replace(/<title>[^<]*<\/title>/, '<title>The Runner v3</title>\n<meta name="claude:search" content="A 3D character showcase of the Runner, the hero of the game VANTA ZONE: short blue jacket, black hood, pale fur collar, white gloves, a sharp fade and black trainers that glow blue underneath. Buttons play his real moves (walk, dash, fight, Lance, fly), take his clothes on and off, or let you play as him.">');
    const tag = /<script[^>]*src="[^"]*main\.js"[^>]*><\/script>/; if (!tag.test(page)) throw new Error('index.html has changed: where does main.js go?');
    page = page.replace(tag, () => '<script>const NEED=' + JSON.stringify(need) + ',LATER=' + JSON.stringify(later) + ';\n' + read(path.join(here, 'loader.js')) + '</script>'); fs.writeFileSync(path.join(out, 'index.html'), page);
    console.log(`index ${page.length >> 10} KB, before he shows ${need.size >> 10} KB in ${need.last - need.first + 1} pieces, sounds after ${later.size >> 10} KB`); } }] });
