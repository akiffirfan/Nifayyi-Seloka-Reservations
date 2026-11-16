import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

const project = fileURLToPath(new URL('.', import.meta.url));

// Security headers live in vercel.json (used by Vercel). `npm run preview` sends the
// same headers so the built site can be tested locally with the real policy.
// Only the site-wide rule (source "/(.*)") is copied; add path-specific rules here if vercel.json gains any.
type VercelHeader = { key: string; value: string };
type VercelRule = { source: string; headers: VercelHeader[] };
function readSecurityHeaders(): Record<string, string> {
    const file = resolve(project, 'vercel.json');
    let rules: VercelRule[];
    try { rules = (JSON.parse(readFileSync(file, 'utf8')) as { headers?: VercelRule[] }).headers ?? []; }
    catch (error) { throw new Error(`Cannot read security headers from ${file}: ${(error as Error).message}`); }
    const siteWide = rules.find((rule) => rule.source === '/(.*)');
    if (!siteWide) throw new Error(`${file} has no site-wide header rule with source "/(.*)".`);
    return Object.fromEntries(siteWide.headers.map((header) => [header.key, header.value]));
}
const securityHeaders = readSecurityHeaders();

export default defineConfig({
    root: resolve(project, 'nifayyi'), publicDir: resolve(project, 'assets', 'nifayyi'), plugins: [react()],
    server: { host: '127.0.0.1', port: 5173, strictPort: true, fs: { allow: [project] } },
    preview: { headers: securityHeaders },
    build: { outDir: resolve(project, 'dist', 'nifayyi'), emptyOutDir: true },
});
