import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, /api calls are proxied to the Express server, so the browser sees one origin
// and the auth cookie just works.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5180,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:4100',
    },
  },
  // Vitest + React Testing Library (npm test)
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
  },
});
