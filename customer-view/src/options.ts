export interface OptionGroup {
  title: string; minimum: number; maximum: number; options: DishOption[];
}
export interface DishOption {
  code: string; name: string; description: string; priceSen: number; available: boolean;
  maximum: number; units?: number; image: string | null; groups: OptionGroup[];
}
export type Choices = Record<string, number>;
// One chosen option for display: depth 0 is a direct choice, 1+ is inside a chosen set item; priceSen is per piece
export interface ChoicePart { depth: number; count: number; name: string; priceSen: number }
export const groupPath = (prefix: string, index: number) => `${prefix}g${index}`;
export const optionPath = (group: string, index: number) => `${group}/o${index}`;
// FE-193: a group that is one thing counted (e.g. "Quantity of sharing glass") gets − 1 +; other add-ons are tick boxes (FE-191)
export const isQuantityOnly = (group: OptionGroup) => group.maximum !== 1 && group.options.length === 1 && group.options[0].maximum !== 1;

// `fillCounts` also fills counted-only groups to their minimum: a complete default order for sample data and tests,
// never for the customer's dish panel (FE-254).
export function initialChoices(groups: OptionGroup[], prefix = '', fillCounts = false): Choices {
  const result: Choices = {};
  groups.forEach((group, gi) => {
    const active = group.options.map((option, oi) => ({ option, oi })).filter(({ option }) => option.available);
    // FE-254 (user, 23 Nov 2026): a group that is one thing counted ("Quantity of sharing glass") is not filled in; it
    // starts at 0 so the customer chooses how many, and a blocked Add points at it
    if (active.length === 1 && group.minimum > 0 && (fillCounts || !isQuantityOnly(group))) {
      const { option, oi } = active[0];
      const path = optionPath(groupPath(prefix, gi), oi);
      if ((!option.maximum || option.maximum >= group.minimum) && (!group.maximum || group.maximum >= group.minimum)) {
        result[path] = group.minimum;
        Object.assign(result, initialChoices(option.groups, `${path}/`, fillCounts));
      }
    }
  });
  return result;
}

export function setOption(groups: OptionGroup[], choices: Choices, prefix: string, gi: number, oi: number, quantity: number): Choices {
  const group = groups[gi];
  const option = group?.options[oi];
  if (!option?.available || !Number.isSafeInteger(quantity) || quantity < 0 || (option.maximum > 0 && quantity > option.maximum)) return choices;
  const gp = groupPath(prefix, gi), path = optionPath(gp, oi);
  const next = { ...choices };
  if (group.maximum === 1 && quantity > 0) {
    Object.keys(next).filter(key => key.startsWith(`${gp}/`)).forEach(key => delete next[key]);
  }
  const others = group.options.reduce((sum, _, index) => sum + (index === oi ? 0 : next[optionPath(gp, index)] || 0), 0);
  if (group.maximum > 0 && others + quantity > group.maximum) return choices;
  if (!quantity) {
    Object.keys(next).filter(key => key === path || key.startsWith(`${path}/`)).forEach(key => delete next[key]);
  } else {
    next[path] = quantity;
    if (!choices[path] || group.maximum === 1) Object.assign(next, initialChoices(option.groups, `${path}/`));
  }
  return next;
}

// FE-240: paths of the "Pick N" groups (exactly N to choose) that have their N choices, including groups inside a
// chosen option. The dish panel compares this before and after a tap to move on to the next section once.
export function finishedGroups(groups: OptionGroup[], choices: Choices, prefix = ''): string[] {
  return groups.flatMap((group, gi) => {
    const gp = groupPath(prefix, gi);
    const count = group.options.reduce((sum, _, oi) => sum + (choices[optionPath(gp, oi)] || 0), 0);
    const own = group.minimum > 0 && group.maximum === group.minimum && count >= group.minimum ? [gp] : [];
    const inner = group.options.flatMap((option, oi) => choices[optionPath(gp, oi)] ? finishedGroups(option.groups, choices, `${optionPath(gp, oi)}/`) : []);
    return [...own, ...inner];
  });
}

export function evaluateChoices(groups: OptionGroup[], choices: Choices, prefix = '') {
  const errors: string[] = [], summary: string[] = [], canonical: Choices = {};
  // FE-197: the same choices as structured rows for the basket (Odaring style); `summary` stays the text sent to staff
  const parts: ChoicePart[] = [];
  let priceSen = 0;
  groups.forEach((group, gi) => {
    const gp = groupPath(prefix, gi);
    let count = 0;
    group.options.forEach((option, oi) => {
      const path = optionPath(gp, oi), quantity = choices[path] || 0;
      if (!quantity) return;
      // F2 (test plan, 1 Dec 2026): only a counter group (one option, such as sharing glasses) can hold more than one;
      // a pick-one or tick-box option is 0 or 1, exactly as the dish panel lets customers choose (OptionGroups.tsx).
      if (!option.available || !Number.isSafeInteger(quantity) || quantity < 0 || (option.maximum > 0 && quantity > option.maximum)
          || (quantity > 1 && !isQuantityOnly(group))) {
        errors.push(`Check ${option.name}.`); return;
      }
      count += quantity;
      canonical[path] = quantity;
      const child = evaluateChoices(option.groups, choices, `${path}/`);
      errors.push(...child.errors);
      Object.assign(canonical, child.canonical);
      priceSen += quantity * (option.units ?? 1) * option.priceSen + child.priceSen;
      parts.push({ depth: prefix.split('/o').length - 1, count: quantity * (option.units ?? 1), name: option.name, priceSen: option.priceSen }, ...child.parts);
      summary.push(`${quantity * (option.units ?? 1) > 1 ? `${quantity * (option.units ?? 1)} × ` : ''}${option.name}`, ...child.summary.map(line => `  ${line}`));
    });
    if (count < group.minimum) errors.push(`${group.title}: choose at least ${group.minimum}.`);
    if (group.maximum > 0 && count > group.maximum) errors.push(`${group.title}: choose no more than ${group.maximum}.`);
  });
  return { errors, summary, parts, canonical, priceSen };
}
