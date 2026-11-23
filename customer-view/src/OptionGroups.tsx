import { useState } from 'react';
import { ChevronDown, CircleAlert } from 'lucide-react';
import { groupPath, isQuantityOnly, optionPath, setOption } from './options';
import type { Choices, OptionGroup } from './options';
import { money } from './menu';

// FE-200 (user, 18 Nov 2026; Grab reference): a large, thin, sharp-cornered tick that fills its box, centred on
// the box (the svg covers the whole box, border included; see .opt-control > svg).
function Tick() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="butt" strokeLinejoin="miter" aria-hidden="true"><path d="M5.5 12.25l4.25 4.5L18.5 7" /></svg>;
}

// Option rows follow Odaring (FE-091/096): plain rows, tap to select; choices apply to the whole quantity.
export default function OptionGroups({ groups, choices, onChange, prefix = '', showErrors = false, priceIsChoice = false }: {
  groups: OptionGroup[]; choices: Choices; onChange: (choices: Choices) => void; prefix?: string;
  // FE-259 (user, 23 Nov 2026): the dish's own price is RM 0, so its required pick-one choices carry the real price
  priceIsChoice?: boolean;
  // FE-135: after a blocked Add, groups still missing a choice are marked in place (red outline, red Required, a line saying what to pick)
  showErrors?: boolean;
}) {
  // FE-240 (user, 23 Nov 2026): optional groups (remove a side, add-ons) are folded behind their title with a chevron so
  // an open dish stays short; required groups always show. A folded group that already has choices (editing a basket
  // line) starts open.
  const chosenIn = (gp: string, group: OptionGroup) => group.options.filter((_, oi) => (choices[optionPath(gp, oi)] || 0) > 0);
  const [unfolded, setUnfolded] = useState(() => new Set(groups.map((_, gi) => groupPath(prefix, gi)).filter((gp, gi) => chosenIn(gp, groups[gi]).length > 0)));
  const toggle = (gp: string) => setUnfolded(current => { const next = new Set(current); if (next.has(gp)) next.delete(gp); else next.add(gp); return next; });
  return <div className="option-groups">{groups.map((group, gi) => {
    const gp = groupPath(prefix, gi);
    const count = group.options.reduce((sum, _, oi) => sum + (choices[optionPath(gp, oi)] || 0), 0);
    const optionsOn = group.options.filter((_, oi) => (choices[optionPath(gp, oi)] || 0) > 0).length;
    const missing = showErrors && count < group.minimum;
    const need = group.minimum - count;
    const foldable = group.minimum === 0;
    const open = !foldable || unfolded.has(gp);
    // FE-184 (user, 18 Nov 2026; Grab / foodpanda pattern): the badge says what to do ("Pick 1", "Optional, max 4")
    // and turns into "Completed" once a required group has enough choices
    const done = group.minimum > 0 && count >= group.minimum;
    const rule = group.minimum > 0
      ? (group.maximum > group.minimum ? `Pick ${group.minimum}–${group.maximum}` : `Pick ${group.minimum}`)
      : group.maximum > 0 ? `Optional, max ${group.maximum}` : 'Optional';
    const legendContent = <><span className="option-title">{group.title}</span>
      <span className={`option-requirement${done ? ' is-done' : group.minimum > 0 ? ' is-required' : ''}`}>{done ? 'Completed' : rule}</span></>;
    const chosen = group.options.flatMap((option, oi) => { const n = choices[optionPath(gp, oi)] || 0; return n ? [`${n > 1 ? `${n} × ` : ''}${option.name}`] : []; });
    return <fieldset className={`dish-option-group${missing ? ' is-missing' : ''}${foldable ? ' is-foldable' : ''}${open ? '' : ' is-folded'}`} key={gp} data-group={gp} aria-invalid={missing || undefined} aria-describedby={missing ? `${gp}-missing` : undefined}>
      <legend>{foldable
        ? <button type="button" className="option-fold" aria-expanded={open} aria-controls={`${gp}-list`} onClick={() => toggle(gp)}>{legendContent}<ChevronDown className="option-chevron" size={20} strokeWidth={1.8} aria-hidden="true" /></button>
        : legendContent}</legend>
      {missing && <p className="option-missing" id={`${gp}-missing`}><CircleAlert size={15} strokeWidth={2.2} aria-hidden="true" />{isQuantityOnly(group) ? `Add at least ${group.minimum} to continue.` : group.minimum === 1 && group.maximum === 1 ? 'Choose 1 to continue.' : `Choose ${need} more to continue.`}</p>}
      {!open && chosen.length > 0 && <p className="option-fold-summary">{chosen.join(', ')}</p>}
      {open && <div className="option-list" id={`${gp}-list`}>{group.options.map((option, oi) => {
        const path = optionPath(gp, oi), quantity = choices[path] || 0;
        const single = group.maximum === 1;
        // FE-084: an option that can only be picked once (e.g. REMOVE BENDI) is a tick box, not a 0/1 counter
        // FE-191 (user, 18 Nov 2026): every add-on is a tick box (one each); no − 1 + counter in the pop-up
        // FE-193 (user, 18 Nov 2026): the exception is a group that is just one thing counted, such as "Quantity of
        // sharing glass" (jugs, Set Empat Sekawan) or the Evian glass groups: the number matters, so it keeps − 1 +.
        const tick = !single && !isQuantityOnly(group);
        // FE-259: a set priced by its main choice (dish RM 0, top-level pick-one group) shows that choice's price as
        // "RM 19.90", not "+RM 19.90" (which read as extra on top); real add-ons keep the "+"
        const isSetPrice = priceIsChoice && !prefix && single && group.minimum > 0 && option.priceSen > 0;
        const price = option.priceSen !== 0 ? `${isSetPrice ? '' : option.priceSen > 0 ? '+' : '−'}${money(Math.abs(option.priceSen) * (option.units ?? 1))}` : '';
        // Add-ons that can be picked more than once are counted: tapping the row adds one, only − removes.
        const counted = !single && !tick;
        const value = quantity;
        const canAdd = option.available && !(option.maximum > 0 && quantity >= option.maximum) && !(group.maximum > 0 && count >= group.maximum);
        const set = (n: number) => onChange(setOption(groups, choices, prefix, gi, oi, n));
        // FE-254: a counted-only group (sharing glasses) shows − 0 + from the start, − off at 0
        const stepper = counted && (value > 0 || isQuantityOnly(group))
          ? <div className="round-stepper"><button type="button" aria-label={`One fewer ${option.name}`} disabled={value === 0} onClick={event => { event.stopPropagation(); set(value - 1); }}>−</button><span aria-live="polite">{value}</span><button type="button" aria-label={`One more ${option.name}`} disabled={!canAdd}>+</button></div>
          : null;
        const rowContent = <>
          {/* FE-184: a visible round (pick one) or square (tick) box on the left, filled when chosen */}
          {!counted && <span className={`opt-control ${single ? 'is-radio' : 'is-box'}${quantity > 0 ? ' is-on' : ''}`} aria-hidden="true">{!single && quantity > 0 && <Tick />}</span>}
          {/* FE-213 (user, 19 Nov 2026): no option thumbnails in either version; too small to tell options apart,
              they crowded the list and cost extra image loads. Rows are box, name, price (as Grab / foodpanda). */}
          <div className="dish-option-copy"><strong>{option.name}</strong>{(option.units ?? 1) > 1 && <small>× {option.units} included</small>}{!option.available && <small>Unavailable</small>}</div>
          {(price || stepper) && <div className="opt-side">{price && <span className="opt-price">{price}</span>}{stepper}</div>}
        </>;
        return <div className={`dish-option${quantity ? ' selected' : ''}${option.available ? '' : ' unavailable'}`} key={path}>
          {counted
            ? <div className="dish-option-row" role={value ? undefined : 'button'} tabIndex={value || !canAdd ? undefined : 0} aria-label={value ? undefined : `Add ${option.name}${price ? ` ${price}` : ''}`} aria-disabled={!value && !canAdd ? true : undefined}
                onClick={() => { if (canAdd) set(value + 1); }} onKeyDown={event => { if (event.target === event.currentTarget && !value && canAdd && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); set(1); } }}>{rowContent}</div>
            : <label className="dish-option-row">
                {single
                  ? <input className="visually-hidden-input" type="radio" name={gp} aria-label={option.name} checked={quantity > 0} disabled={!option.available} onClick={() => { if (quantity > 0 && !group.minimum) onChange(setOption(groups, choices, prefix, gi, oi, 0)); }} onChange={() => onChange(setOption(groups, choices, prefix, gi, oi, 1))} />
                  : <input className="visually-hidden-input" type="checkbox" aria-label={option.name} checked={quantity > 0} disabled={!option.available || (!quantity && group.maximum > 0 && optionsOn >= group.maximum)} onChange={event => onChange(setOption(groups, choices, prefix, gi, oi, event.target.checked ? 1 : 0))} />}
                {rowContent}
              </label>}
          {quantity > 0 && option.groups.length > 0 && <div className="nested-options"><p>Customise {option.name}</p><OptionGroups groups={option.groups} choices={choices} onChange={onChange} prefix={`${path}/`} showErrors={showErrors} /></div>}
        </div>;
      })}</div>}
    </fieldset>;
  })}</div>;
}
