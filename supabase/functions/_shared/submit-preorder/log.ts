// Logging without personal data (S13).
//
// The only function the handler uses to log. Its type lists every field that may be logged:
// reference, brand, outlet slug, the plan's code word, SQLSTATE, constraint name, duration, a request count, plus
// the names of missing configuration variables (names, never values). There is deliberately no
// way to pass the body, a name, a phone, a note, an IP, a token or a database error message.

export interface LogEntry {
  code: string;
  brand: string;
  ms: number;
  outlet?: string;
  reference?: string;
  sqlstate?: string | null;
  constraint?: string | null;
  /** Driver error kind without a SQLSTATE (e.g. CONNECT_TIMEOUT); never a message. */
  driver?: string;
  config?: string[];
  /** How many requests a summary line covers (e.g. `client_ip_missing` since the last line). */
  count?: number;
}

export type Logger = (entry: LogEntry) => void;

/** One JSON line per request, readable in the Supabase function logs. */
export const consoleLogger: Logger = (entry) => {
  const line = JSON.stringify({ fn: 'submit-preorder', ...entry });
  if (entry.code === 'ok' || entry.code === 'replay') console.log(line);
  else console.warn(line);
};
