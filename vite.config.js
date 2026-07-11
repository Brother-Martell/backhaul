import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        ship: 'ship.html',
        dispatch: 'dispatch.html',
        auth: 'auth.html',
      },
    },
  },
});