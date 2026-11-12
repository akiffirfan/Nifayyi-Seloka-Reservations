import { useEffect, useRef, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { basketLines, getMenu, money } from './menu';
import type { Basket, MenuItem } from './menu';
import CategoryBar from './CategoryBar';
import OptionGroups from './OptionGroups';
import { evaluateChoices, initialChoices } from './options';
import type { Choices } from './options';
import { getPhotoStyle } from './photo-framing';

export default function Preorder({ outlet, outletName, basket, onQuantity }: {
  outlet: string; outletName: string; basket: Basket; onQuantity: (item: MenuItem, delta: number, choices?: Choices) => void;
}) {
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<MenuItem | null>(null);
  const [choices, setChoices] = useState<Choices>({});
  const [draftQuantity, setDraftQuantity] = useState(1);
  const [showErrors, setShowErrors] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  function openDetail(item: MenuItem) {
    setChoices(initialChoices(item.groups)); setDraftQuantity(1); setShowErrors(false); setDetail(item);
  }
  const evaluated = evaluateChoices(detail?.groups ?? [], choices);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!detail) return;
    dialog.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [detail]);
  function closeDetail() { dialog.current?.close(); setDetail(null); }
  const menu = getMenu(outlet);
  const browsingMenu = menu.filter(item => item.category !== 'CHEF RECOMMENDATION');
  const visible = browsingMenu.filter(item => `${item.name} ${item.category}`.toLowerCase().includes(search.trim().toLowerCase()));
  const groups = [...new Set(visible.map(item => item.category))].map(name => ({ name, items: visible.filter(item => item.category === name) }));
  const lines = basketLines(menu, basket);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  function controls(item: MenuItem, selectedChoices: Choices = {}, quantity = basket[item.id] ?? 0) {
    return <div className="quantity-control" aria-label={`Quantity for ${item.name}`}>
      <button type="button" disabled={!quantity} onClick={() => onQuantity(item, -1, selectedChoices)} aria-label={`Remove one ${item.name}`}>−</button>
      <span aria-label={`${quantity} selected`}>{quantity}</span>
      <button type="button" onClick={() => onQuantity(item, 1, selectedChoices)} aria-label={`Add one ${item.name}`}>+</button>
    </div>;
  }
  return <div className="preorder-step">
    <div className="menu-heading"><div><p className="menu-eyebrow">A meal worth sharing</p><h2>À la carte menu</h2></div><a className="menu-basket-link" href="#preorder-basket"><ShoppingBag size={16} strokeWidth={1.8} aria-hidden="true" />Your preorder<span className="basket-count" aria-label={`${count} ${count === 1 ? 'item' : 'items'}`}>{count}</span></a></div>
    <p className="menu-source-note">Menu for {outletName}. Choices and prices follow the outlet’s menu snapshot and are subject to restaurant confirmation.</p>
    <div className="menu-filters">
      <div className="field"><label htmlFor="menu-search">Find a dish or drink</label><input id="menu-search" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search the menu…" /></div>
    </div>
    <CategoryBar categories={groups.map((group, index) => ({ name: group.name, id: `menu-group-${index}` }))} />
    <div className="menu-results-heading"><span role="status">{visible.length} items</span></div>
    {groups.map((group, index) => <section className="menu-category-section" key={group.name} aria-labelledby={group.name === 'CHEF RECOMMENDATION' ? undefined : `menu-group-${index}`}>
    {group.name !== 'CHEF RECOMMENDATION' && <h3 className="menu-category-title" id={`menu-group-${index}`}>{group.name}</h3>}
    <div className="menu-grid">{group.items.map(item => <article className="menu-card" key={item.id}>
      <button type="button" className="dish-photo-button" onClick={() => openDetail(item)} aria-label={`View photo and details for ${item.name}`}>
        {item.image && <img src={item.image} style={getPhotoStyle(item.image)} alt={item.name} width="360" height="360" loading="lazy" decoding="async" />}
        {lines.some(line => line.item.id === item.id) && <span className="photo-quantity">×{lines.filter(line => line.item.id === item.id).reduce((sum, line) => sum + line.quantity, 0)}</span>}
      </button>
      <div className="menu-card-body"><h4>{item.name}</h4>
        <div className="menu-card-actions"><strong>{item.priceSen === null ? 'Price to be confirmed' : item.groups.length && item.priceSen === 0 ? 'Choose options for price' : money(item.priceSen)}</strong>
          {!item.available ? <span className="menu-unavailable">Unavailable</span> : !item.verified ? <span className="menu-unavailable">Details need confirmation</span> : item.priceSen === null ? <span className="menu-unavailable">Not selectable yet</span> : null}
        </div>
      </div>
    </article>)}</div>
    </section>)}
    {!visible.length && <div className="menu-no-results"><h3>No dishes found</h3><p>Try another search.</p><button className="strip-edit" type="button" onClick={() => { setSearch(''); }}>Show all items</button></div>}
    <section id="preorder-basket" className="preorder-basket" aria-labelledby="basket-heading"><div className="menu-heading"><h2 id="basket-heading">Your preorder</h2><div className="basket-heading-actions"><span role="status">{count} {count === 1 ? 'item' : 'items'}</span><button type="button" className="back-to-menu-top" onClick={() => { const top = document.getElementById('menu-search'); top?.focus({ preventScroll: true }); top?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }}>Back to top <span aria-hidden="true">↑</span></button></div></div>
      {lines.length ? <ul className="basket-lines">{lines.map(({ key, item, choices: selectedChoices, summary, quantity, unitPriceSen, totalSen }) => <li key={key}><div><strong>{item.name}</strong>{summary.length > 0 && <ul className="basket-options">{summary.map((text, index) => <li key={index}>{text}</li>)}</ul>}<small>{money(unitPriceSen)} each</small></div>{controls(item, selectedChoices, quantity)}<strong>{money(totalSen)}</strong></li>)}</ul> : <p>Choose something delicious. Your selected dishes will appear here.</p>}
      <div className="basket-subtotal"><span>Menu subtotal</span><strong>{money(lines.reduce((sum, line) => sum + line.totalSen, 0))}</strong></div>
    </section>
    <dialog ref={dialog} className="dish-dialog" aria-labelledby="dish-detail-name" onCancel={() => setDetail(null)} onClose={() => setDetail(null)} onClick={event => { if (event.target === event.currentTarget) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeDetail(); } }}>
      {detail && <>
        <button type="button" className="dish-detail-close" onClick={closeDetail} aria-label="Close dish details" autoFocus><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
        {detail.image && <img className="dish-detail-photo" src={detail.image} alt={detail.name} />}
        <div className="dish-detail-content">
          {detail.category !== 'CHEF RECOMMENDATION' && <p className="menu-eyebrow">{detail.category}</p>}
          <div className="dish-detail-heading"><h2 id="dish-detail-name">{detail.name}</h2><strong>{detail.priceSen === null ? 'Price to be confirmed' : money(detail.priceSen + evaluated.priceSen)}</strong></div>
          {detail.description && <p className="dish-detail-description">{detail.description}</p>}
          {detail.verified && <OptionGroups groups={detail.groups} choices={choices} onChange={setChoices} />}
          {showErrors && evaluated.errors.length > 0 && <div ref={errorRef} className="option-errors" role="alert" tabIndex={-1}><p>Complete the required selections:</p><ul>{evaluated.errors.map((error, index) => <li key={index}>{error}</li>)}</ul></div>}
          <div className="dish-add-footer">
            <div className="dish-detail-order"><span>Quantity</span><div className="quantity-control"><button type="button" aria-label="Decrease dish quantity" disabled={draftQuantity <= 1} onClick={() => setDraftQuantity(value => value - 1)}>−</button><span>{draftQuantity}</span><button type="button" aria-label="Increase dish quantity" onClick={() => setDraftQuantity(value => value + 1)}>+</button></div></div>
            {!detail.available ? <span className="menu-unavailable">Unavailable</span> : !detail.verified ? <p>Menu details need restaurant confirmation before this item can be selected.</p> : detail.priceSen === null ? <span className="menu-unavailable">Price to be confirmed</span> : <button type="button" className="primary-button" onClick={() => { if (evaluated.errors.length) { setShowErrors(true); requestAnimationFrame(() => { errorRef.current?.focus(); errorRef.current?.scrollIntoView({ block: 'center' }); }); return; } onQuantity(detail, draftQuantity, choices); closeDetail(); }}>Add for {money((detail.priceSen + evaluated.priceSen) * draftQuantity)}</button>}
          </div>
        </div>
      </>}
    </dialog>
  </div>;
}
