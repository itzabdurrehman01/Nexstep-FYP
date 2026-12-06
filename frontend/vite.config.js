import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function backendTarget() {
  if (process.env.VITE_API_URL) return process.env.VITE_API_URL;
  try {
    const port = fs.readFileSync(path.join(workspaceRoot, '.nexstep-port'), 'utf8').trim();
    if (/^\d+$/.test(port)) return `http://127.0.0.1:${port}`;
  } catch { /* backend has not written a port yet */ }
  return 'http://127.0.0.1:3001';
}

/**
 * One Vite configuration for development, production builds, and Vitest.
 * Keep this JavaScript file so one configuration consistently serves Vite,
 * production builds, and Vitest.
 */
export default defineConfig(() => {
  const backendUrl = process.env.VITE_API_URL || 'http://localhost:3001';
  const frontendPort = Number(process.env.VITE_PORT || process.env.PORT) || 5173;

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: frontendPort,
      strictPort: false,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: {
        '/api': {
          target: backendUrl,
          changeOrigin: true,
          secure: false,
          // Vite's proxy ignores a `router` option, so pick the backend's current port
          // (from .nexstep-port) on every request instead of only at startup.
          configure: (proxy) => {
            const web = proxy.web.bind(proxy);
            proxy.web = (req, res, opts = {}, ...rest) => web(req, res, { ...opts, target: backendTarget() }, ...rest);
          },
        },
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      chunkSizeWarningLimit: 1600,
      rollupOptions: {
        output: {
          manualChunks: {
            'react-vendor': ['react', 'react-dom'],
            'clerk-vendor': ['@clerk/react'],
            'ui-vendor': ['motion', 'lucide-react'],
            'chart-vendor': ['recharts'],
            'router-vendor': ['react-router-dom'],
            'i18n-vendor': ['i18next', 'react-i18next', 'i18next-browser-languagedetector'],
          },
        },
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.js',
      exclude: [
        '**/node_modules/**',
        '**/dist/**',
        'src/auth/accountRole.test.js',
        'src/auth/accountRules.test.js',
      ],
      pool: 'forks',
      isolate: false,
      fileParallelism: false,
      maxWorkers: 1,
      testTimeout: 30000,
    },
    optimizeDeps: {
      include: ['@clerk/react', 'react', 'react-dom', 'react-router-dom', 'motion', 'lucide-react'],
    },
  };
});
