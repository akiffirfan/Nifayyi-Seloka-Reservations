import { groupPath, optionPath, setOption } from './options';
import type { Choices, OptionGroup } from './options';
import { money } from './menu';

// Same line-drawn tick as the outlet cards on step 1 (selection-marker), so checks look the same everywhere.
function Tick({ size = 12 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>;
}

// Option rows follow Odaring (FE-091/096): plain rows, tap to select; choices apply to the whole quantity.
export default function OptionGroups({ groups, choices, onChange, prefix = '', showErrors = false }: {
  groups: OptionGroup[]; choices: Choices; onChange: (choices: Choices) => void; prefix?: string;
  // FE-135: after a blocked Add, groups still missing a choice are marked in place (red outline, red Required, a line saying what to pick)
  showErrors?: boolean;
}) {
  return <div className="option-groups">{groups.map((group, gi) => {
    const gp = groupPath(prefix, gi);
    const count = group.options.reduce((sum, _, oi) => sum + (choices[optionPath(gp, oi)] || 0), 0);
    const optionsOn = group.options.filter((_, oi) => (choices[optionPath(gp, oi)] || 0) > 0).length;
    const missing = showErrors && count < group.minimum;
    const need = group.minimum - count;
    return <fieldset className={`dish-option-group${missing ? ' is-missing' : ''}`} key={gp} aria-invalid={missing || undefined} aria-describedby={missing ? `${gp}-missing` : undefined}>
      <legend><span>{group.title}</span>{(() => { const done = count >= group.minimum && count > 0; return <span className={`option-requirement${done ? ' is-done' : ''}`}>{done && <Tick size={10} />}{group.minimum ? 'Required' : 'Optional'}{done && <span className="visually-hidden"> (done)</span>}</span>; })()}</legend>
      {missing && <p className="option-missing" id={`${gp}-missing`}>{group.minimum === 1 && group.maximum === 1 ? 'Choose one to continue.' : `Choose ${need} more to continue.`}</p>}
      {group.options.map((option, oi) => {
        const path = optionPath(gp, oi), quantity = choices[path] || 0;
        const single = group.maximum === 1;
        // FE-084: an option that can only be picked once (e.g. REMOVE BENDI) is a tick box, not a 0/1 counter
        const tick = !single && option.maximum === 1;
        const price = option.priceSen !== 0 ? `${option.priceSen > 0 ? '+' : '−'}${money(Math.abs(option.priceSen) * (option.units ?? 1))}` : '';
        // Add-ons that can be picked more than once are counted: tapping the row adds one, only − removes.
        const counted = !single && !tick;
        const value = quantity;
        const canAdd = option.available && !(option.maximum > 0 && quantity >= option.maximum) && !(group.maximum > 0 && count >= group.maximum);
        const set = (n: number) => onChange(setOption(groups, choices, prefix, gi, oi, n));
        const stepper = counted && value > 0
          ? <div className="round-stepper"><button type="button" aria-label={`One fewer ${option.name}`} onClick={event => { event.stopPropagation(); set(value - 1); }}>−</button><span aria-live="polite">{value}</span><button type="button" aria-label={`One more ${option.name}`} disabled={!canAdd}>+</button></div>
          : null;
        const rowContent = <>
          {option.image && <img src={option.image} alt="" width="56" height="56" loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }} />}
          <div className="dish-option-copy"><strong>{option.name}</strong>{(option.units ?? 1) > 1 && <small>× {option.units} included</small>}{!option.available && <small>Unavailable</small>}</div>
          {(price || stepper || (!counted && quantity > 0)) && <div className="opt-side">{price && <span className="opt-price">{price}</span>}{stepper}{!counted && quantity > 0 && <span className="opt-check" aria-hidden="true"><Tick /></span>}</div>}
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
      })}
    </fieldset>;
  })}</div>;
}
