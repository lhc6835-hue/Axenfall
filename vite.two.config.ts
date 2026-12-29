import { defineConfig } from 'vite';

// Parry Cube II, the try-out: a page of its own at /2/, built after and next to the first game, whose files it leaves alone.
// Fonts and sounds are the first game's (../fonts, ../audio).
export default defineConfig({
  root: '2',
  base: './',
  publicDir: false,
  build: { outDir: '../dist/2', emptyOutDir: false },
});
