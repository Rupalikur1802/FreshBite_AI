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
  // Fixed port so it doesn't clash with other local projects on 5173.
  // strictPort: fail loudly instead of moving to another port (CORS only allows CLIENT_URL).
  server: { port: 5180, strictPort: true },
  preview: { port: 5180, strictPort: true },
  build: { outDir: 'dist', emptyOutDir: true },
});
