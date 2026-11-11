import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const project = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig({
    root: resolve(project, 'nifayyi'), publicDir: resolve(project, 'assets', 'nifayyi'), plugins: [react()],
    server: { host: '127.0.0.1', port: 5173, strictPort: true, fs: { allow: [project] } },
    build: { outDir: resolve(project, 'dist', 'nifayyi'), emptyOutDir: true },
});
