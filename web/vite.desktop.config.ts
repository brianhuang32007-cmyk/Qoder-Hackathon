import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Builds only the onboarding flow as static files for the MicroFind Electron app.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: '../desktop/app/onboarding',
    emptyOutDir: true,
    rollupOptions: { input: 'desktop-onboarding.html' },
  },
});
