import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev server on 5173; /api is proxied to the Express server on 8787.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
  preview: {
    port: 4173,
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
});
