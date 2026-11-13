import { useEffect, useRef, useState } from 'react';

/** Sticky category tabs for the menu, similar to Odaring:
 *  - clicking a tab scrolls to that category's section;
 *  - while the customer scrolls, the tab of the section in view is highlighted
 *    and kept visible inside the horizontally scrolling bar;
 *  - the arrow button opens a list of every category. */
export default function CategoryBar({ categories }: { categories: { name: string; id: string }[] }) {
  const [active, setActive] = useState(categories[0]?.id ?? '');
  const [open, setOpen] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({});
  const jumping = useRef(false); // ignore scroll updates while a click-scroll is running
  const key = categories.map(category => category.id).join('|');

  // Highlight the last section whose heading has passed under the sticky bar.
  useEffect(() => {
    function update() {
      if (jumping.current) return;
      const offset = (bar.current?.getBoundingClientRect().bottom ?? 0) + 24;
      let current = categories[0]?.id ?? '';
      for (const { id } of categories) {
        const heading = document.getElementById(id);
        if (heading && heading.getBoundingClientRect().top <= offset) current = id;
      }
      setActive(current);
    }
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { window.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, [key]); // categories only matter when their ids change

  // Keep the highlighted tab visible inside the bar (scrolls the bar only, not the page).
  useEffect(() => {
    const tab = tabs.current[active], strip = tab?.parentElement;
    if (tab && strip) strip.scrollTo({ left: tab.offsetLeft - strip.clientWidth / 2 + tab.clientWidth / 2, behavior: 'smooth' });
  }, [active]);

  // Close the full category list with Escape or a click outside it.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    const onClick = (event: MouseEvent) => { if (!bar.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('keydown', onKey); document.addEventListener('click', onClick);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('click', onClick); };
  }, [open]);

  function go(id: string) {
    setOpen(false); setActive(id); jumping.current = true;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    window.setTimeout(() => { jumping.current = false; }, smooth ? 800 : 0);
  }

  if (!categories.length) return null;
  return <nav ref={bar} className="category-bar" aria-label="Menu categories">
    <div className="category-tabs">
      {categories.map(({ name, id }) => <button key={id} ref={element => { tabs.current[id] = element; }} type="button"
        className={id === active ? 'category-tab active' : 'category-tab'} aria-current={id === active ? 'true' : undefined} onClick={() => go(id)}
        // FE-105: keyboard focus on a tab also scrolls the page so the tab clears the bottom order bar (WCAG 2.4.11)
        onFocus={event => { if (event.currentTarget.matches(':focus-visible')) event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }}>{name}</button>)}
    </div>
    <button type="button" className="category-more" aria-expanded={open} aria-label="Show all categories" onClick={() => setOpen(value => !value)}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
    {open && <ul className="category-list">{categories.map(({ name, id }) => <li key={id}>
      <button type="button" className={id === active ? 'active' : undefined} onClick={() => go(id)}>{name}</button></li>)}</ul>}
  </nav>;
}
