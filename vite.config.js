import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

// The React app lives in client/; packages and .env live at the project root.
export default defineConfig({
  root: 'client',
  envDir: projectRoot,
  plugins: [react(), tailwindcss()],
  server: { port: 5173 },
  build: { outDir: 'dist', emptyOutDir: true },
});
