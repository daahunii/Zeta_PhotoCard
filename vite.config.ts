import { defineConfig } from 'vite';
export default defineConfig({build:{rollupOptions:{input:{sidepanel:'sidepanel.html',background:'src/background.ts',content:'src/content.ts'},output:{entryFileNames:'[name].js',chunkFileNames:'chunks/[name]-[hash].js'}}}});
