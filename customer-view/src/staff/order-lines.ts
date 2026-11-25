// FE-280 (user, 24 Nov 2026): staff see a line's choices exactly as the customer saw them on the website (the same
// rows the customer site builds with evaluateChoices: plain names, indented inside a set, "2 × NAME" only when more
// than one). No React here, so tests can import it.
import { getMenu } from '../nifayyi-menu.ts';
import { evaluateChoices } from '../options.ts';
import type { ChoicePart } from '../options.ts';
import type { PreorderItem } from './staff-logic.ts';

/** The choice rows for a stored line. Falls back to the stored summary text if the dish is no longer on the menu. */
export function lineParts(outletId: string, line: Pick<PreorderItem, 'itemId' | 'choices' | 'selectionSummary'>): ChoicePart[] {
  const item = getMenu(outletId).find(menuItem => menuItem.id === line.itemId);
  if (item) {
    const evaluated = evaluateChoices(item.groups, line.choices);
    if (!evaluated.errors.length) return evaluated.parts;
  }
  return line.selectionSummary.map(text => {
    const depth = text.length - text.trimStart().length ? 2 : 1;
    const match = /^(\d+) × (.*)$/.exec(text.trim());
    return { depth, count: match ? Number(match[1]) : 1, name: match ? match[2] : text.trim(), priceSen: 0 };
  });
}

/** "2 × NAME" only when more than one, as the customer site shows it. */
export const partLabel = (part: ChoicePart) => `${part.count > 1 ? `${part.count} × ` : ''}${part.name}`;
