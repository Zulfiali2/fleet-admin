import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Serves the API from the Vite dev server, so `npm run dev` runs app and backend together.
// Loaded lazily so `vite build` doesn't start the store.
const api = (): Plugin => ({
  name: 'fleet-api',
  async configureServer(server) {
    const { handleApi } = await import('./server/api.ts');
    server.middlewares.use((req, res, next) => {
      handleApi(req, res).then((handled) => (handled ? undefined : next()), next);
    });
  },
});

export default defineConfig({
  plugins: [react(), api()],
  server: { host: true }, // reachable from a phone on the same network
});
