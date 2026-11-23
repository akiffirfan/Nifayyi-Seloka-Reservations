import type { ChoicePart } from './options';

// FE-197 (user, 18 Nov 2026; Odaring cart): one row per choice, then "Note : <bold text>". Long rows wrap in full (FE-243).
// FE-198: shared by the basket (step 2) and "Your preorder" on the review step (step 3).
// FE-246 (user, 23 Nov 2026; Grab): choices are plain names, no "x1" and no "-"; choices inside a set item are only
// indented; a count shows only when more than one per dish ("2 × NAME").
// FE-244 (user, 23 Nov 2026: crowded): no add-on price beside a choice; the line total and "each" price include it,
// and the price was shown when the choice was made.
export default function ChoiceLines({ parts, note }: { parts: ChoicePart[]; note: string }) {
  return <>
    {parts.length > 0 && <ul className="basket-options choice-list">{parts.map((part, index) => {
      const label = `${part.count > 1 ? `${part.count} × ` : ''}${part.name}`;
      return <li key={index} className={part.depth ? 'is-nested' : undefined} style={part.depth > 1 ? { paddingLeft: `${(part.depth - 1) * 10}px` } : undefined} title={label}>
        <span className="basket-option-name">{label}</span>
      </li>;
    })}</ul>}
    {note && <p className="line-note choice-note" title={note}>Note : <strong>{note}</strong></p>}
  </>;
}
