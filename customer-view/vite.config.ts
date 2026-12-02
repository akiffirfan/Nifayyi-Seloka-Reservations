import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { assertNoSecretsInBrowserEnv } from './build-guard';

const project = fileURLToPath(new URL('.', import.meta.url));

// Security headers live in vercel.json (used by Vercel). `npm run preview` sends the
// same headers so the built site can be tested locally with the real policy.
// Only the site-wide rule (source "/(.*)") is copied; add path-specific rules here if vercel.json gains any.
type VercelHeader = { key: string; value: string };
type VercelRule = { source: string; headers: VercelHeader[] };
// Each customer site has its own vercel.json: Nifayyi at the project root, Seloka in seloka/ (its own Vercel project).
function readSecurityHeaders(file: string): Record<string, string> {
    let rules: VercelRule[];
    try { rules = (JSON.parse(readFileSync(file, 'utf8')) as { headers?: VercelRule[] }).headers ?? []; }
    catch (error) { throw new Error(`Cannot read security headers from ${file}: ${(error as Error).message}`); }
    const siteWide = rules.find((rule) => rule.source === '/(.*)');
    if (!siteWide) throw new Error(`${file} has no site-wide header rule with source "/(.*)".`);
    return Object.fromEntries(siteWide.headers.map((header) => [header.key, header.value]));
}

// One config, two customer websites: `--mode nifayyi` (default) or `--mode seloka`. Each has its own entry folder,
// its own public assets and its own output, so a build only contains that brand's menus and photos.
const sites = { nifayyi: 5173, seloka: 5175 } as const;
export default defineConfig(({ mode }) => {
    const site = mode === 'seloka' ? 'seloka' : 'nifayyi';
    assertNoSecretsInBrowserEnv(mode, resolve(project, site)); // no server secret may reach the browser
    return {
        root: resolve(project, site), publicDir: resolve(project, 'assets', site), plugins: [react()],
        server: { host: '127.0.0.1', port: sites[site], strictPort: true, fs: { allow: [project] } },
        preview: { headers: readSecurityHeaders(resolve(project, site === 'seloka' ? 'seloka/vercel.json' : 'vercel.json')), ...(site === 'seloka' ? { port: 4175 } : {}) },
        // Seloka builds into seloka/dist so its own Vercel project (Root Directory customer-view/seloka) can serve it, like staff/.
        build: { outDir: site === 'seloka' ? resolve(project, 'seloka', 'dist') : resolve(project, 'dist', site), emptyOutDir: true },
    };
});
