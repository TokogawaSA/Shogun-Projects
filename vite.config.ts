import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    open: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        secure: false,
      },
      '/socket.io': {
        target: 'http://127.0.0.1:5000',
        ws: true,
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (
            /[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run)[\\/]/.test(
              id
            )
          ) {
            return 'vendor-react';
          }
          if (/[\\/]node_modules[\\/](@xyflow|d3-[^\\/]+)[\\/]/.test(id)) {
            return 'vendor-flow';
          }
          if (
            /[\\/]node_modules[\\/](socket\.io-client|engine\.io-client|@socket\.io)[\\/]/.test(id)
          ) {
            return 'vendor-realtime';
          }
          if (/[\\/]node_modules[\\/](@tanstack|idb-keyval|axios)[\\/]/.test(id)) {
            return 'vendor-data';
          }
          if (/[\\/]node_modules[\\/]lucide-react[\\/]/.test(id)) {
            return 'vendor-icons';
          }
          return undefined;
        },
      },
    },
  },
});
