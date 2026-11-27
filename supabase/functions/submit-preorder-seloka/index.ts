// submit-preorder-seloka: the Seloka customer site's one submission endpoint (BACKEND.md 5.1).
//
// The brand is fixed here in code and never read from the request (2.4). Everything else lives in
// the shared handler; this file is the Nifayyi one with 'seloka' (session 21, 27 Nov 2026).
// Plain Deno.serve (no withSupabase wrapper) because CORS is hand-written (S11), and
// verify_jwt = false in config.toml because customers have no account or key to send.
import { loadConfig } from '../_shared/submit-preorder/config.ts';
import { createDb } from '../_shared/submit-preorder/db.ts';
import type { SubmitDb } from '../_shared/submit-preorder/db.ts';
import { createHandler } from '../_shared/submit-preorder/handler.ts';
import { consoleLogger } from '../_shared/submit-preorder/log.ts';

const brand = 'seloka';
const config = loadConfig(brand, name => Deno.env.get(name));

// The pool is opened on first use and then reused by every request this isolate serves.
let db: SubmitDb | undefined;
const getDb = () => (db ??= createDb(config.ok ? config.config.databaseUrl : ''));

Deno.serve(createHandler({ brand, config, getDb, log: consoleLogger }));
