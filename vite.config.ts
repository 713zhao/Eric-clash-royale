import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  server: {
    port: 3000,
    proxy: {
      '/ws': {
        target: 'ws://localhost:8080',
        ws: true,
        rewrite: (path) => path.replace(/^\/ws/, '')
      }
    }
  },
  build: {
    outDir: 'dist-web',
    rollupOptions: {
      input: 'index.html'
    }
  },
  resolve: {
    alias: {
      // strip .js extensions for vite's module resolution
    }
  }
});
