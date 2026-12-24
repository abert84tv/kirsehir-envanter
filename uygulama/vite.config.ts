import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// Ön yüz /yeni altında yayınlanır ve ana adres buraya yönlenir; eski program /eski adresinde yedek olarak durur.
export default defineConfig({
  base: '/yeni/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@kok': fileURLToPath(new URL('..', import.meta.url))
    }
  },
  server: { fs: { allow: ['..'] }, port: 5174 },
  build: {
    outDir: '../yeni',
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          veri: ['@tanstack/react-query', '@supabase/supabase-js', 'idb-keyval'],
          harita: ['leaflet']
        }
      }
    }
  },
  test: { environment: 'jsdom', globals: true, setupFiles: ['./src/test/kurulum.ts'] }
});
