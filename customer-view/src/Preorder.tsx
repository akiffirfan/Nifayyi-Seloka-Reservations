import ChoiceLines from './ChoiceLines';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Minus, Plus, RefreshCw, Search, ShoppingBag, Trash2, X } from 'lucide-react';
import { basketLines, money, fromPriceSen } from './menu';
import { getMenu } from './nifayyi-menu';
import type { Basket, MenuItem } from './menu';
import CategoryBar from './CategoryBar';
import OptionGroups from './OptionGroups';
import { evaluateChoices, initialChoices } from './options';
import type { Choices } from './options';
import { getPhotoStyle } from './photo-framing';
import ConfirmDialog from './ConfirmDialog';

// FE-129: categories arrive in capitals from the POS; shown in title case (all-caps labels read as template design)
const titleCase = (text: string) => text.toLowerCase().replace(/(^|[\s(/-])(\p{L})/gu, (_, gap: string, letter: string) => gap + letter.toUpperCase());

export default function Preorder({ outlet, outletName, basket, onQuantity, onReplace, onClear, basketOpen, onBasketClose, onContinue }: {
  outlet: string; outletName: string; basket: Basket; onQuantity: (item: MenuItem, delta: number, choices?: Choices, note?: string) => void;
  onClear: () => void; basketOpen: boolean; onBasketClose: () => void; onContinue: () => void;
  // FE-104: Update swaps a basket line in one step, so a rejected new line never deletes the old one
  onReplace: (item: MenuItem, from: { choices: Choices; quantity: number; note: string }, to: { choices: Choices; quantity: number; note: string }) => void;
}) {
  const [search, setSearch] = useState('');
  // FE-140 (Odaring cart): minus at 1 turns that line's stepper into Cancel / Remove; the bin asks before clearing all
  const [removing, setRemoving] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  // FE-141: pressing Update on a dish already in the basket asks first when something changed
  const [confirmUpdate, setConfirmUpdate] = useState(false);
  // FE-106 (Odaring): search lives in the sticky menu header; the icon opens it, X clears and closes it
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => { if (searchOpen) searchInput.current?.focus(); }, [searchOpen]);
  // FE-124: the basket screen (below 1024px). It joins the browser history so the phone's Back button closes it
  // instead of leaving the site; the page behind does not scroll; Escape closes it; focus moves in and back out.
  const basketHeading = useRef<HTMLHeadingElement>(null);
  const basketReturn = useRef<HTMLElement | null>(null);
  const isBasketScreen = () => window.matchMedia('(max-width: 1023px)').matches;
  function closeBasket() {
    if (history.state?.nifayyiBasket) history.back(); else onBasketClose();
  }
  useEffect(() => {
    if (!basketOpen || !isBasketScreen()) return;
    basketReturn.current = document.activeElement as HTMLElement | null;
    history.pushState({ ...history.state, nifayyiBasket: true }, '');
    const onPop = () => onBasketClose();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !dialog.current?.open) closeBasket(); };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => basketHeading.current?.focus({ preventScroll: true }));
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
      // closed by Continue or a step change rather than Back: remove our history entry so Back is not needed twice
      if (history.state?.nifayyiBasket) history.back();
      basketReturn.current?.focus({ preventScroll: true });
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basketOpen]);
  // FE-204 (user, 18 Nov 2026; foodpanda): a card's quantity pill stays open about 3 seconds after the last tap, then
  // shrinks to a black circle with the count; tapping the circle opens the pill again. One open pill at a time.
  const [openPill, setOpenPill] = useState<string | null>(null);
  const pillTimer = useRef<number | undefined>(undefined);
  function showPill(id: string) {
    setOpenPill(id);
    window.clearTimeout(pillTimer.current);
    pillTimer.current = window.setTimeout(() => setOpenPill(null), 3000);
  }
  useEffect(() => () => window.clearTimeout(pillTimer.current), []);
  const [detail, setDetail] = useState<MenuItem | null>(null);
  const [choices, setChoices] = useState<Choices>({});
  const [draftQuantity, setDraftQuantity] = useState(1);
  const [showErrors, setShowErrors] = useState(false);
  // FE-086: "Change some plates" opens the dish with an existing line's choices; saving moves those plates to a new line
  // FE-098 (Odaring): tapping a basket line reopens the item with its choices; Update replaces that line
  const [splitFrom, setSplitFrom] = useState<{ choices: Choices; quantity: number; note: string } | null>(null);
  const [note, setNote] = useState('');
  function openDetail(item: MenuItem, from?: { choices: Choices; quantity: number; note: string }) {
    setNote(from?.note ?? '');
    setChoices(from ? { ...from.choices } : initialChoices(item.groups)); setDraftQuantity(from ? from.quantity : 1); setShowErrors(false); setSplitFrom(from ?? null); setDetail(item);
  }
  // FE-087: one set of choices per plate; tick options counted "on N plates" apply to the first N plates
  // FE-096 (Odaring style): the chosen options apply to every item in the quantity
  const plates = detail ? Array.from({ length: draftQuantity }, () => evaluateChoices(detail.groups, choices)) : [];
  // FE-101 (Odaring): one description at the top. Items whose own text is just "from" (hot/cold choices)
  // use the chosen option's description, or the first option's until one is chosen.
  const detailDescription = (() => {
    if (!detail) return '';
    if (detail.description && detail.description.trim().toLowerCase() !== 'from') return detail.description;
    const group = detail.groups.find(entry => entry.maximum === 1 && entry.options.some(option => option.description));
    if (!group) return '';
    const gi = detail.groups.indexOf(group);
    const chosen = group.options.find((_, oi) => choices[`g${gi}/o${oi}`]) ?? group.options.find(option => option.description);
    return chosen?.description ?? '';
  })();
  function changeQuantityDraft(delta: number) {
    setDraftQuantity(value => Math.max(1, value + delta));
  }
  const evaluated = plates[0] ?? evaluateChoices(detail?.groups ?? [], choices);
  const plateErrors = [...new Set(plates.flatMap(plate => plate.errors))];
  const plateTotalSen = plates.reduce((sum, plate) => sum + (detail?.priceSen ?? 0) + plate.priceSen, 0);
  // FE-103: until required choices are made, show the same "from" price as the menu card instead of RM 0.00
  const fromSen = detail && plateErrors.length ? fromPriceSen(detail) : null;
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!detail) return;
    dialog.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [detail]);
  function closeDetail() { dialog.current?.close(); setDetail(null); setSplitFrom(null); }
  const menu = getMenu(outlet);
  const browsingMenu = menu.filter(item => item.category !== 'CHEF RECOMMENDATION');
  const visible = browsingMenu.filter(item => `${item.name} ${item.category}`.toLowerCase().includes(search.trim().toLowerCase()));
  const groups = [...new Set(visible.map(item => item.category))].map(name => ({ name, items: visible.filter(item => item.category === name) }));
  const lines = basketLines(menu, basket);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  function controls(item: MenuItem, selectedChoices: Choices, quantity: number, lineNote: string, key: string) {
    const stepper = <div className="quantity-control" aria-label={`Quantity for ${item.name}`}>
      <button type="button" onClick={() => { if (quantity === 1) setRemoving(key); else onQuantity(item, -1, selectedChoices, lineNote); }} aria-label={quantity === 1 ? `Remove ${item.name}` : `Remove one ${item.name}`}>−</button>
      <span aria-label={`${quantity} selected`}>{quantity}</span>
      <button type="button" onClick={() => { setRemoving(null); onQuantity(item, 1, selectedChoices, lineNote); }} aria-label={`Add one ${item.name}`}>+</button>
    </div>;
    // FE-196 (user, 18 Nov 2026): the pills are wider than the stepper and squeezed the dish name onto more lines, and
    // laying them over the stepper looked cramped. The stepper's place is kept (invisible) so the name does not move,
    // and the question with Cancel / Remove gets its own row under the dish.
    if (removing === key) return <><div className="line-remove-slot" aria-hidden="true">{stepper}</div><div className="line-remove" role="group" aria-label={`Remove ${item.name}?`}>
      <span className="line-remove-question">Remove this dish?</span>
      <button type="button" className="line-remove-cancel" onClick={() => setRemoving(null)} autoFocus>Cancel</button>
      <button type="button" className="line-remove-go" onClick={() => { setRemoving(null); onQuantity(item, -1, selectedChoices, lineNote); }}>Remove</button>
    </div></>;
    return stepper;
  }
  return <div className="preorder-step">
    <div className="preorder-menu">
    {/* FE-183: the "À la carte menu" heading is removed (user, 18 Nov 2026); the menu bar follows the visit strip */}
    {/* FE-181: the "Prices as of ..." note is removed (user, 18 Nov 2026) */}
    {/* FE-106 (Odaring): one sticky panel = outlet name + search icon, then the category tabs */}
    <div className="menu-sticky" id="menu-top">
      <div className="menu-sticky-head">
        {searchOpen
          ? <div className="search-box menu-sticky-search"><Search className="search-icon" size={18} strokeWidth={1.8} aria-hidden="true" /><input ref={searchInput} id="menu-search" type="search" aria-label="Search the menu" value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') { setSearch(''); setSearchOpen(false); } }} placeholder="Search the menu…" /></div>
          : <p className="menu-sticky-title">{outletName}</p>}
        <button type="button" className="menu-sticky-icon" aria-label={searchOpen ? 'Close search' : 'Search the menu'} aria-expanded={searchOpen} aria-controls={searchOpen ? 'menu-search' : undefined} onClick={() => { if (searchOpen) setSearch(''); setSearchOpen(open => !open); }}>{searchOpen ? <X size={20} strokeWidth={1.8} aria-hidden="true" /> : <Search size={20} strokeWidth={1.8} aria-hidden="true" />}</button>
      </div>
      <CategoryBar categories={groups.map((group, index) => ({ name: titleCase(group.name), id: `menu-group-${index}` }))} />
    </div>
    <div className="menu-results-heading"><span role="status" className="visually-hidden">{visible.length} {visible.length === 1 ? 'item' : 'items'}</span></div>
    {groups.map((group, index) => <section className="menu-category-section" key={group.name} aria-labelledby={group.name === 'CHEF RECOMMENDATION' ? undefined : `menu-group-${index}`}>
    {group.name !== 'CHEF RECOMMENDATION' && <h3 className="menu-category-title" id={`menu-group-${index}`}>{titleCase(group.name)}</h3>}
    <div className="menu-grid">{group.items.map(item => {
      // FE-201 (user, 18 Nov 2026; foodpanda): a round + on the photo. A dish with no choices to make is added straight
      // away and the + becomes bin/− 1 + (the count of the plain line, no options or note); a dish with options opens
      // its pop-up so the customer can choose.
      const orderable = item.available && item.verified && item.priceSen !== null;
      const needsInput = item.groups.length > 0;
      const plainQuantity = needsInput ? 0 : basket[item.id] ?? 0;
      // FE-202 (user: one kind of feedback): every dish in the basket shows its count in the bottom-right pill and a dark
      // card border; dishes with options show count + (the + opens the pop-up), since their lines may differ.
      const itemLines = lines.filter(line => line.item.id === item.id);
      const totalQuantity = itemLines.reduce((sum, line) => sum + line.quantity, 0);
      // FE-203 (user: where is the −?): − on a dish with options takes one off its most recently added line (the basket
      // keeps lines in the order they were added); bin at 1 like plain dishes
      const lastLine = itemLines[itemLines.length - 1];
      return <article className={`menu-card${totalQuantity ? ' is-in-basket' : ''}`} key={item.id} onClick={event => { if (!(event.target as HTMLElement).closest('button')) openDetail(item); }}>
      <div className="dish-photo-wrap">
      <button type="button" className="dish-photo-button" onClick={() => openDetail(item)} aria-label={`View photo and details for ${item.name}`}>
        {item.image && <img src={item.image} style={getPhotoStyle(item.image)} alt={item.name} width="360" height="360" loading="lazy" decoding="async" />}
      </button>
      {orderable && (totalQuantity && openPill !== item.id
        ? <button type="button" className="card-count" onClick={() => showPill(item.id)} aria-label={`${totalQuantity} ${item.name} in your preorder. Change quantity`}>{totalQuantity}</button>
        : plainQuantity
        ? <div className="card-stepper" role="group" aria-label={`Quantity for ${item.name}`}>
            <button type="button" onClick={() => { onQuantity(item, -1); showPill(item.id); }} aria-label={plainQuantity === 1 ? `Remove ${item.name}` : `Remove one ${item.name}`}>{plainQuantity === 1 ? <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" /> : <Minus size={16} strokeWidth={2} aria-hidden="true" />}</button>
            <span aria-live="polite">{plainQuantity}</span>
            <button type="button" onClick={() => { onQuantity(item, 1); showPill(item.id); }} aria-label={`Add one ${item.name}`}><Plus size={16} strokeWidth={2} aria-hidden="true" /></button>
          </div>
        : needsInput && totalQuantity
        ? <div className="card-stepper" role="group" aria-label={`${item.name}: ${totalQuantity} in your preorder`}>
            <button type="button" onClick={() => { onQuantity(item, -1, lastLine.choices, lastLine.note); showPill(item.id); }} aria-label={totalQuantity === 1 ? `Remove ${item.name}` : `Remove one ${item.name} (the last one added)`}>{totalQuantity === 1 ? <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" /> : <Minus size={16} strokeWidth={2} aria-hidden="true" />}</button>
            <span aria-live="polite">{totalQuantity}</span>
            <button type="button" onClick={() => openDetail(item)} aria-label={`Add another ${item.name}`}><Plus size={16} strokeWidth={2} aria-hidden="true" /></button>
          </div>
        : <button type="button" className="card-add" onClick={() => { if (needsInput) openDetail(item); else { onQuantity(item, 1); showPill(item.id); } }} aria-label={needsInput ? `Choose options for ${item.name}` : `Add ${item.name}`}><Plus size={18} strokeWidth={2} aria-hidden="true" /></button>)}
      </div>
      <div className="menu-card-body"><h4>{item.name}</h4>
        <div className="menu-card-actions"><strong>{item.priceSen === null ? 'Price to be confirmed' : item.groups.length && item.priceSen === 0 ? `from ${money(fromPriceSen(item) ?? 0)}` : money(item.priceSen)}</strong>
          {!item.available ? <span className="menu-unavailable">Unavailable</span> : !item.verified ? <span className="menu-unavailable">Details need confirmation</span> : item.priceSen === null ? <span className="menu-unavailable">Not selectable yet</span> : null}
        </div>
      </div>
    </article>; })}</div>
    </section>)}
    {!visible.length && <div className="menu-no-results"><h3>No dishes found</h3><p>Try another search.</p><button className="strip-edit" type="button" onClick={() => { setSearch(''); setSearchOpen(false); }}>Show all items</button></div>}
    </div>
    <section id="preorder-basket" className={`preorder-basket${basketOpen ? ' is-open' : ''}`} aria-labelledby="basket-heading">
      <div className="basket-head">
        <button type="button" className="basket-back" onClick={closeBasket} aria-label="Back to menu"><ArrowLeft size={22} strokeWidth={1.8} aria-hidden="true" /></button>
        <h2 id="basket-heading" ref={basketHeading} tabIndex={-1}>Your preorder</h2>
        <span className="basket-head-count" role="status">{count} {count === 1 ? 'item' : 'items'}</span>
        {lines.length > 0 && <button type="button" className="basket-clear" onClick={() => setClearing(true)} aria-label="Remove all dishes"><Trash2 size={18} strokeWidth={1.8} aria-hidden="true" /></button>}
      </div>
      <div className="basket-body">
        {lines.length ? <ul className="basket-lines">{lines.map(({ key, item, choices: selectedChoices, parts, note: lineNote, quantity, totalSen }) => <li key={key}><div className="basket-line-edit" role="button" tabIndex={0} aria-label={`Edit ${item.name}`} onClick={() => openDetail(item, { choices: selectedChoices, quantity, note: lineNote })} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openDetail(item, { choices: selectedChoices, quantity, note: lineNote }); } }}>{item.image && <span className="basket-line-photo" aria-hidden="true"><img src={item.image} style={getPhotoStyle(item.image)} alt="" width="64" height="64" loading="lazy" decoding="async" /></span>}<span className="basket-line-text"><strong>{item.name}</strong><ChoiceLines parts={parts} note={lineNote} />
            {/* FE-158: the line total sits under the text; the small stepper is at the line's right edge */}
            <span className="basket-line-price">{money(totalSen)}</span></span></div>{controls(item, selectedChoices, quantity, lineNote, key)}</li>)}</ul> : <div className="basket-empty"><ShoppingBag size={44} strokeWidth={1.4} aria-hidden="true" /><p>Choose something delicious. Your selected dishes will appear here.</p></div>}
      </div>
      <div className="basket-foot">
        <div className="basket-subtotal"><span>Menu subtotal</span><strong>{money(lines.reduce((sum, line) => sum + line.totalSen, 0))}</strong></div>
        <button type="button" className="primary-button basket-continue" onClick={onContinue}><span>Continue to Review</span></button>
      </div>
    </section>
    {confirmUpdate && detail && splitFrom && <ConfirmDialog icon={<RefreshCw size={22} strokeWidth={1.8} />}
      question={`Do you want to update ${detail.name} in your preorder? It will be ${draftQuantity} × ${money(plateTotalSen / draftQuantity)} = ${money(plateTotalSen)}.`}
      confirmLabel="Update dish" onCancel={() => setConfirmUpdate(false)}
      onConfirm={() => { setConfirmUpdate(false); onReplace(detail, splitFrom, { choices, quantity: draftQuantity, note }); closeDetail(); }} />}
    {clearing && <ConfirmDialog icon={<Trash2 size={22} strokeWidth={1.8} />} question="Do you want to remove all dishes from your preorder?"
      danger confirmLabel="Remove all" onCancel={() => setClearing(false)} onConfirm={() => { setClearing(false); onClear(); }} />}
    <dialog ref={dialog} className="dish-dialog" aria-labelledby="dish-detail-name" onCancel={() => setDetail(null)} onClose={() => setDetail(null)} onClick={event => { if (event.target === event.currentTarget) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeDetail(); } }}>
      {detail && <>
        <button type="button" className="dish-detail-close" onClick={closeDetail} aria-label="Close dish details" autoFocus><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
        {detail.image && <img className="dish-detail-photo" src={detail.image} alt={detail.name} />}
        <div className="dish-detail-content">
          <div className="dish-detail-heading"><h2 id="dish-detail-name">{detail.name}</h2><strong>{detail.priceSen === null ? 'Price to be confirmed' : fromSen !== null ? `from ${money(fromSen)}` : money(detail.priceSen + evaluated.priceSen)}</strong></div>
          {detailDescription && <p className="dish-detail-description">{detailDescription}</p>}
          
          {detail.verified && <OptionGroups groups={detail.groups} choices={choices} onChange={setChoices} showErrors={showErrors} />}
          {detail.verified && detail.available && detail.priceSen !== null && <div className="field dish-note"><label htmlFor="dish-note">Note to restaurant</label><textarea id="dish-note" rows={2} maxLength={200} value={note} onChange={event => setNote(event.target.value)} placeholder="Add your request (subject to restaurant's discretion)" /></div>}
          {showErrors && plateErrors.length > 0 && <div className="visually-hidden" role="alert">Complete the required selections: {plateErrors.join(' ')}</div>}
          <div className="dish-add-footer">
            <div className="dish-detail-order"><span>Quantity</span><div className="quantity-control"><button type="button" aria-label="Decrease dish quantity" disabled={draftQuantity <= 1} onClick={() => changeQuantityDraft(-1)}>−</button><span>{draftQuantity}</span><button type="button" aria-label="Increase dish quantity" onClick={() => changeQuantityDraft(1)}>+</button></div></div>
            
            {!detail.available ? <span className="menu-unavailable">Unavailable</span> : !detail.verified ? <p>Menu details need restaurant confirmation before this item can be selected.</p> : detail.priceSen === null ? <span className="menu-unavailable">Price to be confirmed</span> : <button type="button" className={`primary-button${plateErrors.length ? ' is-incomplete' : ''}`} aria-disabled={plateErrors.length ? true : undefined} onClick={() => { if (plateErrors.length) { setShowErrors(true); requestAnimationFrame(() => { const group = dialog.current?.querySelector<HTMLElement>('.dish-option-group.is-missing'); if (!group) return; group.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); group.querySelector<HTMLElement>('input:not(:disabled), [role="button"], button:not(:disabled)')?.focus({ preventScroll: true }); }); return; } if (splitFrom) { const same = JSON.stringify(splitFrom.choices) === JSON.stringify(choices) && splitFrom.quantity === draftQuantity && splitFrom.note.trim() === note.trim(); if (same) { closeDetail(); return; } setConfirmUpdate(true); return; } onQuantity(detail, draftQuantity, choices, note); closeDetail(); }}>{fromSen !== null ? `${splitFrom ? 'Update' : 'Add'} from ${money(fromSen * draftQuantity)}` : splitFrom ? `Update ${money(plateTotalSen)}` : `Add for ${money(plateTotalSen)}`}</button>}
          </div>
        </div>
      </>}
    </dialog>
  </div>;
}
