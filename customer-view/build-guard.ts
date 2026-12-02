// Build guard (user, 2 Dec 2026): stop a build that would put a server secret into the website.
// Every VITE_ value is copied into the JavaScript that every visitor downloads, so a secret placed there by mistake
// (for example the Supabase secret key in Vercel's Environment Variables) would be public within minutes. This check
// runs before Vite builds anything and fails the build with a plain message instead.
import { loadEnv } from 'vite';

const forbiddenNames = /SECRET|SERVICE_ROLE|PASSWORD|PASSWD|DB_URL|DATABASE|HMAC|PRIVATE/i;

/** The role inside a Supabase JWT-style key, if the value is one (legacy anon / service_role keys). */
function jwtRole(value: string): string | null {
  const parts = value.split('.');
  if (parts.length !== 3 || !value.startsWith('eyJ')) return null;
  try { return (JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as { role?: string }).role ?? null; }
  catch { return null; }
}

/** Problems with one browser variable; empty when it is safe to ship. */
export function browserEnvProblems(name: string, value: string): string[] {
  const problems: string[] = [];
  if (forbiddenNames.test(name)) problems.push(`${name}: the name says it is a secret; secrets never go in VITE_ variables`);
  if (/sb_secret_/.test(value)) problems.push(`${name}: holds a Supabase SECRET key (sb_secret_...); use the publishable key (sb_publishable_...)`);
  if (jwtRole(value) === 'service_role') problems.push(`${name}: holds the Supabase service_role key; it bypasses every database rule`);
  if (/^postgres(ql)?:\/\//i.test(value.trim())) problems.push(`${name}: holds a database connection string; it belongs only in Supabase function secrets`);
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(value)) problems.push(`${name}: holds a private key`);
  return problems;
}

/** Throws if any VITE_ variable (from Vercel/the shell or from a .env file in `envDir`) would leak a secret. */
export function assertNoSecretsInBrowserEnv(mode: string, envDir: string) {
  const values = { ...loadEnv(mode, envDir, 'VITE_') };
  for (const [name, value] of Object.entries(process.env)) if (name.startsWith('VITE_') && value) values[name] = value;
  const problems = Object.entries(values).flatMap(([name, value]) => browserEnvProblems(name, value));
  if (problems.length) {
    throw new Error(`Build stopped: a website setting would publish a secret to every visitor.\n- ${problems.join('\n- ')}\n` +
      'Remove it from Vercel > Settings > Environment Variables (and any .env file), keep server secrets in Supabase function secrets, then rebuild.');
  }
}
