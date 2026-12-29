import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/bosch-practice/',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/src/data/questions/chapter')) return 'concepts';
          if (id.includes('/src/data/questions/')) return 'scenarios';
          if (id.includes('/node_modules/react-dom/')) return 'react-dom';
        },
      },
    },
  },
  server: { host: '0.0.0.0', allowedHosts: true },
});
