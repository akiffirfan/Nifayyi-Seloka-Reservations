import { groupPath, optionPath, setOption } from './options';
import type { Choices, OptionGroup } from './options';
import { money } from './menu';

export default function OptionGroups({ groups, choices, onChange, prefix = '' }: {
  groups: OptionGroup[]; choices: Choices; onChange: (choices: Choices) => void; prefix?: string;
}) {
  return <div className="option-groups">{groups.map((group, gi) => {
    const gp = groupPath(prefix, gi);
    const count = group.options.reduce((sum, _, oi) => sum + (choices[optionPath(gp, oi)] || 0), 0);
    return <fieldset className="dish-option-group" key={gp}>
      <legend><span>{group.title} <small>{group.maximum === group.minimum && group.maximum > 0 ? `(Pick ${group.minimum})` : group.maximum ? `(Pick ${group.minimum}–${group.maximum})` : '(Choose options)'}</small></span><span className="option-requirement">{group.minimum ? 'Required' : 'Optional'}{count >= group.minimum && count > 0 ? ' ✓' : ''}</span></legend>
      {group.options.map((option, oi) => {
        const path = optionPath(gp, oi), quantity = choices[path] || 0;
        const single = group.maximum === 1;
        const Row = single ? 'label' : 'div';
        return <div className={`dish-option${quantity ? ' selected' : ''}`} key={path}>
          <Row className="dish-option-row">
            {option.image && <img src={option.image} alt="" width="72" height="72" loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }} />}
            <div className="dish-option-copy"><strong>{option.name}</strong>{(option.units ?? 1) > 1 && <small>× {option.units} included</small>}{option.description && <p>{option.description}</p>}{option.priceSen !== 0 && <small>{option.priceSen > 0 ? '+' : '−'}{money(Math.abs(option.priceSen) * (option.units ?? 1))}</small>}{!option.available && <small>Unavailable</small>}</div>
            {single ? <input type="radio" name={gp} aria-label={option.name} checked={quantity > 0} disabled={!option.available} onChange={() => onChange(setOption(groups, choices, prefix, gi, oi, 1))} /> : <div className="quantity-control"><button type="button" aria-label={`Remove one ${option.name}`} disabled={!quantity} onClick={() => onChange(setOption(groups, choices, prefix, gi, oi, quantity - 1))}>−</button><span>{quantity}</span><button type="button" aria-label={`Add one ${option.name}`} disabled={!option.available || (option.maximum > 0 && quantity >= option.maximum) || (group.maximum > 0 && count >= group.maximum)} onClick={() => onChange(setOption(groups, choices, prefix, gi, oi, quantity + 1))}>+</button></div>}
          </Row>
          {single && !group.minimum && quantity > 0 && <button type="button" className="clear-option" onClick={() => onChange(setOption(groups, choices, prefix, gi, oi, 0))}>Clear selection</button>}
          {quantity > 0 && option.groups.length > 0 && <div className="nested-options"><p>Customise {option.name}</p><OptionGroups groups={option.groups} choices={choices} onChange={onChange} prefix={`${path}/`} /></div>}
        </div>;
      })}
    </fieldset>;
  })}</div>;
}
