import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, '');
  return {
    envDir: root,
    build: {
      rollupOptions: {
        input: {
          game: fileURLToPath(new URL('./index.html', import.meta.url)),
          usage: fileURLToPath(new URL('./usage.html', import.meta.url))
        }
      }
    },
    server: {
      host: '127.0.0.1',
      proxy: { '/api': { target: env.BACKEND_URL || 'http://127.0.0.1:8000' } }
    }
  };
});
