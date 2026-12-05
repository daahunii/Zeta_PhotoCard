import { defineConfig } from 'vite';

// Content script as one self-contained classic script (no imports).
export default defineConfig({
  build: {
    emptyOutDir: false,
    lib: {
      entry: 'src/content.ts',
      formats: ['iife'],
      name: 'zetaPhotocardContent',
      fileName: () => 'content.js',
    },
  },
});
