// FE-311 (user, 25 Nov 2026): the site remembers a sent request on this device, so a refresh or a later visit still
// shows the reference. Only the reference, outlet, date and time are kept (no name, phone or dishes), and a request
// is forgotten once its visit date has passed.
export type RecentRequest = { reference: string; outletId: string; date: string; time: string };

const storageKey = 'nifayyi-recent-requests';
const maxKept = 5;

function readAll(): RecentRequest[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(value) ? value.filter((item): item is RecentRequest =>
      typeof item?.reference === 'string' && typeof item?.outletId === 'string'
      && /^\d{4}-\d{2}-\d{2}$/.test(item?.date) && /^\d{2}:\d{2}/.test(item?.time)) : [];
  } catch { return []; } // storage blocked (private mode) or damaged: behave as if nothing is saved
}

function writeAll(list: RecentRequest[]) {
  try { localStorage.setItem(storageKey, JSON.stringify(list)); } catch { /* storage blocked: nothing to do */ }
}

/** Keeps a sent request (newest first), dropping past visits and anything over the limit. */
export function rememberRequest(request: RecentRequest, today: string) {
  writeAll([request, ...readAll().filter(item => item.reference !== request.reference && item.date >= today)].slice(0, maxKept));
}

/** This outlet's requests whose visit date is today or later, soonest first. Past ones are removed from storage. */
export function recentRequests(outletId: string, today: string): RecentRequest[] {
  const all = readAll();
  const upcoming = all.filter(item => item.date >= today);
  if (upcoming.length !== all.length) writeAll(upcoming);
  return upcoming.filter(item => item.outletId === outletId)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
}
