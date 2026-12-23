// packs the viewer into ONE html file: the code and the model go inside it
import { defineConfig } from 'vite'; import fs from 'fs'; import path from 'path';
const here = import.meta.dirname, page = fs.readFileSync(path.join(here, 'page.html'), 'utf8');
export default defineConfig({ publicDir: false, build: { outDir: path.join(here, 'dist'), emptyOutDir: true, target: 'es2020', lib: { entry: path.join(here, 'main.js'), formats: ['iife'], name: 'V', fileName: () => 'v.js' }, rollupOptions: { output: { inlineDynamicImports: true } } },
  plugins: [{ name: 'one-file', closeBundle() { const js = fs.readFileSync(path.join(here, 'dist/v.js'), 'utf8').replaceAll('</script', '<\\/script'), glb = fs.readFileSync(path.join(here, '../../../public/skree.glb')).toString('base64'); fs.writeFileSync(path.join(here, 'dist/index.html'), page.replace('/*GLB*/', () => glb).replace('/*JS*/', () => js)); fs.rmSync(path.join(here, 'dist/v.js')); } }] });
