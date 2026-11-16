import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

// FE-113: separate build for the staff view PROTOTYPE (sample data, no backend).
// It has its own entry (staff/index.html) and output folder (dist/staff), so no staff code
// is ever bundled into the customer site (dist/nifayyi). vercel.json is not changed: the
// staff view is not deployed yet.
const project = fileURLToPath(new URL('.', import.meta.url));

// Same approach as vite.config.ts: copy the site-wide security headers from vercel.json,
// then add the extra protections a staff tool needs.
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
const headers = readSecurityHeaders();
const csp = headers['Content-Security-Policy'] ?? '';
// The staff view must never be framed (clickjacking) or listed by search engines.
const staffHeaders: Record<string, string> = {
    ...headers,
    'Content-Security-Policy': /frame-ancestors/.test(csp) ? csp : `${csp}; frame-ancestors 'none'`,
    'X-Robots-Tag': 'noindex, nofollow',
};

export default defineConfig({
    root: resolve(project, 'staff'), publicDir: false, plugins: [react()],
    server: { host: '127.0.0.1', port: 5174, strictPort: true, fs: { allow: [project] }, headers: staffHeaders },
    preview: { host: '127.0.0.1', port: 4174, strictPort: true, headers: staffHeaders },
    build: { outDir: resolve(project, 'dist', 'staff'), emptyOutDir: true },
});
