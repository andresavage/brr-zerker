import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths, so the build works both at / locally and under /brr-zerker/ on GitHub Pages
  base: './',
});
