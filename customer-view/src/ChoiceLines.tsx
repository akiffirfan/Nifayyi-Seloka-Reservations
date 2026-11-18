import { money } from './menu';
import type { ChoicePart } from './options';

// FE-197 (user, 18 Nov 2026; Odaring cart): "x1 NAME +RM3.00" for direct choices, "- NAME" / "- 4x NAME" inside a set
// item, then "Note : <bold text>". Each is one line, cut with "…" when long (the full text is in the tooltip).
// FE-198: shared by the basket (step 2) and "Your preorder" on the review step (step 3).
export default function ChoiceLines({ parts, note }: { parts: ChoicePart[]; note: string }) {
  return <>
    {parts.length > 0 && <ul className="basket-options choice-list">{parts.map((part, index) => {
      const label = part.depth === 0 ? `x${part.count} ${part.name}` : `- ${part.count > 1 ? `${part.count}x ` : ''}${part.name}`;
      return <li key={index} className={part.depth ? 'is-nested' : undefined} style={part.depth > 1 ? { paddingLeft: `${(part.depth - 1) * 10}px` } : undefined} title={label}>
        <span className="basket-option-name">{label}</span>{part.priceSen > 0 && <em className="basket-option-price">+{money(part.priceSen)}</em>}
      </li>;
    })}</ul>}
    {note && <p className="line-note choice-note" title={note}>Note : <strong>{note}</strong></p>}
  </>;
}
