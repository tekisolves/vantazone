// THE FRONT DOOR: builds front/ into the site's root (index.html and the folder /front). Run from next-src: npx vite build --config front/vite.config.js
import { defineConfig } from 'vite';
import { rmSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
const root = import.meta.dirname, out = resolve(root, '../..');
export default defineConfig({ root, base: './', publicDir: 'public', plugins: [{ name: 'old-files', buildStart() { const d = out + '/front'; if (existsSync(d)) for (const f of readdirSync(d)) if (/^menu-.*\.(js|css)$/.test(f)) rmSync(d + '/' + f); },
  generateBundle(_, b) { for (const f of Object.values(b)) if (f.fileName.endsWith('.css')) f.source = String(f.source).replace(/\.?\/?(?:\.\.\/)*vz\/front\//g, '').replace(/\.?\/?(?:\.\.\/)*vz\//g, '../'); } }],   // (in app.css, /vz/ stands for the site's root)
  build: { outDir: out, emptyOutDir: false, assetsInlineLimit: 0, target: 'es2020', rollupOptions: { output: { entryFileNames: 'front/menu-[hash].js', chunkFileNames: 'front/menu-[hash].js', assetFileNames: 'front/menu-[hash][extname]' } } } });
