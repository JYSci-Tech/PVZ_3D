import { defineConfig } from 'vite';
import { lanMultiplayerPlugin } from './server/lanRelay.js';

export default defineConfig({
  plugins: [lanMultiplayerPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    strictPort: true,
  },
  build: {
    target: 'esnext',
  },
});
