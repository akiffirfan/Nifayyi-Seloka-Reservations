import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { assertNoSecretsInBrowserEnv } from './build-guard';

// FE-113/FE-114: separate build for the staff view (prototype: sample data, no backend).
// It has its own entry (staff/index.html), its own output folder (staff/dist) and its own
// Vercel project config (staff/vercel.json, BACKEND.md S25), so no staff code is ever bundled
// into the customer site (dist/nifayyi) and the two sites never share an address.
const project = fileURLToPath(new URL('.', import.meta.url));
const staffRoot = resolve(project, 'staff');

// Security headers live in staff/vercel.json (used by the staff Vercel project).
// Preview sends all of them, so the built site is tested with the real policy (`npm run preview:staff`).
type VercelHeader = { key: string; value: string };
type VercelRule = { source: string; headers: VercelHeader[] };
function readSecurityHeaders(): Record<string, string> {
    const file = resolve(staffRoot, 'vercel.json');
    let rules: VercelRule[];
    try { rules = (JSON.parse(readFileSync(file, 'utf8')) as { headers?: VercelRule[] }).headers ?? []; }
    catch (error) { throw new Error(`Cannot read security headers from ${file}: ${(error as Error).message}`); }
    const siteWide = rules.find((rule) => rule.source === '/(.*)');
    if (!siteWide) throw new Error(`${file} has no site-wide header rule with source "/(.*)".`);
    return Object.fromEntries(siteWide.headers.map((header) => [header.key, header.value]));
}
const staffHeaders = readSecurityHeaders();
// FE-233: the dev server cannot run under that Content Security Policy: Vite's React refresh needs an inline script
// and dev styles are inline, so the page stayed blank. Dev (127.0.0.1 only) gets every header except the CSP.
const devHeaders = Object.fromEntries(Object.entries(staffHeaders).filter(([key]) => key.toLowerCase() !== 'content-security-policy'));

export default defineConfig(({ mode }) => {
  assertNoSecretsInBrowserEnv(mode, staffRoot); // no server secret may reach the browser
  return {
    root: staffRoot, publicDir: false, plugins: [react()],
    server: { host: '127.0.0.1', port: 5174, strictPort: true, fs: { allow: [project] }, headers: devHeaders },
    preview: { host: '127.0.0.1', port: 4174, strictPort: true, headers: staffHeaders },
    build: { outDir: resolve(staffRoot, 'dist'), emptyOutDir: true },
  };
});
