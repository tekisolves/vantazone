// Build settings. base './' = every path is relative, so the same build works at /vantazone/next/ on GitHub Pages
// and on any local server. The output goes to ../next, which is committed (no paid CI needed, Pages serves it as is).
import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: { outDir: '../next', emptyOutDir: true, target: 'es2020', chunkSizeWarningLimit: 2500 }
});
