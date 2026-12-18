import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Firebase va en su propio archivo (~200 kB comprimido) y solo se carga en modo nube.
    chunkSizeWarningLimit: 700,
  },
});
