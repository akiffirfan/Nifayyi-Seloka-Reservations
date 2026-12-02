// Server repricing (BACKEND.md 5.1 steps 6-7, S2).
//
// Every price comes from the database snapshot (private.pricing_snapshot). The choice rules are
// the frontend's own evaluateChoices() from options.ts, imported through the deno.json map, so the
// browser and the server can never disagree about what a set or add-on costs. The browser's money
// fields are only compared with the result, never used.
import { evaluateChoices } from '@frontend/options.ts';
import type { OptionGroup } from '@frontend/options.ts';
import type { FieldError, ValidLine } from './validate.ts';

/** Technical cap from 5.2: a server total above RM 1,000,000 is refused (also the DB check). */
export const MAX_TOTAL_SEN = 100_000_000;
// DB backstops (preorder_items): at most 50 summary lines, choices JSON at most 4,000 bytes.
const MAX_SUMMARY_LINES = 50;
const MAX_CHOICES_BYTES = 4000;

/** An event room as private.pricing_snapshot returns it (step 3, BE-036; only the fields used here). */
export interface SnapshotRoom {
  slug: string;
  capacity: number | null;
  min_guests: number | null;
  included_hours: number | null;
  accepts_equipment: boolean;
  /** Cleanup gap; null means the room stays closed (S24, Q1). */
  turnaround_minutes: number | null;
}

export interface SnapshotExtra {
  slug: string;
  name: string;
  kind: 'equipment' | 'extra_hour';
  unit_price_sen: number;
  max_quantity: number | null;
}

/** What private.pricing_snapshot returns. */
export interface Snapshot {
  outlet: { slug: string; name: string; price_version: number; is_room_required: boolean };
  room: SnapshotRoom | null;
  extras: SnapshotExtra[];
  items: { slug: string; name: string; zeoniq_code: string | null; price_sen: number; option_groups: OptionGroup[] }[];
}

export interface PricedLine {
  menu_item_slug: string;
  quantity: number;
  unit_price_sen: number;
  /** Canonical choices from evaluateChoices: only real, chosen options (SEC-PLAN-09). */
  choices: Record<string, number>;
  /** Server-written summary lines; the browser's selectionSummary is never stored. */
  selection_summary: string[];
  note: string | null;
}

/** Extras as the database function reads them: slug and quantity only; it prices them again itself. */
export interface PricedExtra { extra_slug: string; quantity: number }

export interface Priced {
  lines: PricedLine[];
  extras: PricedExtra[];
  subtotalSen: number;
  extrasSen: number;
  sstSen: number;
  serviceChargeSen: number;
  totalSen: number;
}

/**
 * A charge in basis points, rounded once: floor((base * rate_bp + 5000) / 10000) (section 3).
 * For whole, non-negative sen this equals the frontend's Math.round(base * 0.06) at 600 bp.
 */
export function chargeSen(baseSen: number, rateBp: number): number {
  return Math.floor((baseSen * rateBp + 5000) / 10000);
}

/**
 * Prices a room booking's extras from the snapshot (step 3, BE-036; same rules as private.submit_preorder):
 * each an active extra of the outlet, each at most once, at most one equipment option (user, 23 Nov 2026), equipment
 * only in a room that accepts it, extra hours only in a room with fixed hours, quantity 1 to the extra's maximum.
 * The browser's names and totals were already ignored by validation.
 */
export function priceExtras(
  extras: { id: string; quantity: number }[],
  snapshot: Snapshot,
): { ok: true; value: { extras: PricedExtra[]; extrasSen: number } } | { ok: false; fields: FieldError[] } {
  const fields: FieldError[] = [];
  const bySlug = new Map(snapshot.extras.map(extra => [extra.slug, extra]));
  const seen = new Set<string>();
  let equipmentCount = 0;
  let extrasSen = 0;
  const priced: PricedExtra[] = [];
  extras.forEach((sent, index) => {
    const path = `extras[${index}]`;
    const extra = bySlug.get(sent.id);
    if (!extra || !snapshot.room) return fields.push({ path: `${path}.id`, code: 'extra_unavailable' });
    if (seen.has(extra.slug)) return fields.push({ path: `${path}.id`, code: 'duplicate' });
    seen.add(extra.slug);
    if (extra.kind === 'equipment') {
      if (!snapshot.room.accepts_equipment) return fields.push({ path: `${path}.id`, code: 'extra_unavailable' });
      if (++equipmentCount > 1) return fields.push({ path: 'extras', code: 'one_equipment_only' });
    }
    if (extra.kind === 'extra_hour' && snapshot.room.included_hours === null) {
      return fields.push({ path: `${path}.id`, code: 'extra_unavailable' });
    }
    if (sent.quantity > (extra.max_quantity ?? 0)) return fields.push({ path: `${path}.quantity`, code: 'out_of_range' });
    extrasSen += extra.unit_price_sen * sent.quantity;
    priced.push({ extra_slug: extra.slug, quantity: sent.quantity });
  });
  if (fields.length) return { ok: false, fields };
  return { ok: true, value: { extras: priced, extrasSen } };
}

/**
 * Reprices validated lines from the snapshot. Returns field errors (422) for a dish that is not
 * orderable, choices that break the dish's rules, or a value beyond the technical caps (never a
 * database overflow, 5.1 step 6).
 */
export function reprice(
  lines: ValidLine[],
  snapshot: Snapshot,
  rates: { sstRateBp: number; serviceChargeRateBp: number },
  pricedExtras: { extras: PricedExtra[]; extrasSen: number } = { extras: [], extrasSen: 0 },
): { ok: true; value: Priced } | { ok: false; fields: FieldError[] } {
  const fields: FieldError[] = [];
  const bySlug = new Map(snapshot.items.map(item => [item.slug, item]));
  const priced: PricedLine[] = [];
  let subtotalSen = 0;

  lines.forEach((line, index) => {
    const path = `items[${index}]`;
    const item = bySlug.get(line.itemSlug);
    if (!item) return fields.push({ path: `${path}.itemId`, code: 'item_unavailable' });

    const evaluated = evaluateChoices(item.option_groups, line.choices);
    // Strict allow-list: every key sent must be a real chosen option. evaluateChoices quietly
    // drops keys it does not know, so compare the key sets as well as its own errors.
    const sentKeys = Object.keys(line.choices);
    const isExact = sentKeys.length === Object.keys(evaluated.canonical).length &&
      sentKeys.every(key => evaluated.canonical[key] === line.choices[key]);
    if (evaluated.errors.length || !isExact ||
        evaluated.summary.length > MAX_SUMMARY_LINES ||
        evaluated.summary.some(summaryLine => summaryLine.length > 300) ||
        new TextEncoder().encode(JSON.stringify(evaluated.canonical)).length > MAX_CHOICES_BYTES) {
      return fields.push({ path: `${path}.choices`, code: 'choice_invalid' });
    }

    const unitPriceSen = item.price_sen + evaluated.priceSen;
    const lineTotalSen = unitPriceSen * line.quantity;
    if (!Number.isSafeInteger(unitPriceSen) || !Number.isSafeInteger(lineTotalSen) || lineTotalSen > MAX_TOTAL_SEN) {
      return fields.push({ path: `${path}.quantity`, code: 'out_of_range' });
    }
    subtotalSen += lineTotalSen;
    priced.push({
      menu_item_slug: item.slug,
      quantity: line.quantity,
      unit_price_sen: unitPriceSen,
      choices: evaluated.canonical,
      selection_summary: evaluated.summary,
      note: line.note,
    });
  });
  if (fields.length) return { ok: false, fields };

  // SST and service charge are both on menu subtotal + extras (Q4).
  const extrasSen = pricedExtras.extrasSen;
  const baseSen = subtotalSen + extrasSen;
  if (baseSen > MAX_TOTAL_SEN) return { ok: false, fields: [{ path: 'totalSen', code: 'out_of_range' }] };
  const sstSen = chargeSen(baseSen, rates.sstRateBp);
  const serviceChargeSen = chargeSen(baseSen, rates.serviceChargeRateBp);
  const totalSen = baseSen + sstSen + serviceChargeSen;
  if (totalSen > MAX_TOTAL_SEN) return { ok: false, fields: [{ path: 'totalSen', code: 'out_of_range' }] };

  return { ok: true, value: { lines: priced, extras: pricedExtras.extras, subtotalSen, extrasSen, sstSen, serviceChargeSen, totalSen } };
}
