import { defineConfig } from 'vite';

// Side panel + service worker. The content script is built separately
// (vite.content.config.ts) because content scripts cannot import shared chunks.
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        sidepanel: 'sidepanel.html',
        background: 'src/background.ts',
      },
      output: { entryFileNames: '[name].js', chunkFileNames: 'chunks/[name]-[hash].js' },
    },
  },
});
