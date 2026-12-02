import ChoiceLines from './ChoiceLines';
import { Fragment, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Minus, Plus, RefreshCw, Search, ShoppingBag, Trash2, X } from 'lucide-react';
import { basketLines, money, fromPriceSen } from './menu';
import type { Basket, MenuItem } from './menu';
import CategoryBar from './CategoryBar';
import OptionGroups from './OptionGroups';
import { evaluateChoices, finishedGroups, initialChoices } from './options';
import type { Choices } from './options';
import { dishSrcSet, dishThumb, getPhotoStyle } from './photo-framing';
import ConfirmDialog from './ConfirmDialog';

// FE-129: categories arrive in capitals from the POS; shown in title case (all-caps labels read as template design)
const titleCase = (text: string) => text.toLowerCase().replace(/(^|[\s(/-])(\p{L})/gu, (_, gap: string, letter: string) => gap + letter.toUpperCase());

// FE-240 (user, 23 Nov 2026): every dish opens in place, in a full-width panel under its row of cards (first built as
// FE-211 on the inline-menu branch for the supervisor); the dish pop-up is gone. Editing a basket line opens the same
// panel under that dish's card. Inside the panel, finishing a "Pick 1" group moves the page on to the next section
// once, and optional groups are folded behind a chevron (OptionGroups.tsx).
// FE-249: a dish's own description, or for dishes whose text is just "from" (priced by a choice) the first option's
const cardDescription = (item: MenuItem) => {
  if (item.description && item.description.trim().toLowerCase() !== 'from') return item.description;
  return item.groups.find(group => group.maximum === 1)?.options.find(option => option.description)?.description ?? '';
};
// FE-253: the part of the screen not covered by the sticky menu bar (top) or the phone order bar (bottom)
const visibleArea = () => {
  const sticky = document.querySelector('.menu-sticky')?.getBoundingClientRect();
  const bar = document.querySelector('.order-bar')?.getBoundingClientRect();
  return { top: sticky && sticky.height ? Math.max(0, sticky.bottom) : 0, bottom: bar && bar.height ? bar.top : window.innerHeight };
};
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function Preorder({ menu, outletName, basket, onQuantity, onReplace, onClear, basketOpen, onBasketClose, onContinue, editKey, onEditOpened }: {
  // FE-246: Edit on a review-step line comes back here with that basket line's key; it opens in place once
  editKey?: string | null; onEditOpened?: () => void;
  menu: MenuItem[]; outletName: string; basket: Basket; onQuantity: (item: MenuItem, delta: number, choices?: Choices, note?: string) => void;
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
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') closeBasket(); };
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
  // FE-211: the note box stays folded behind "Add a note" so an open dish stays short
  const [noteOpen, setNoteOpen] = useState(false);
  const inlinePanel = useRef<HTMLDivElement>(null);
  // FE-240: groups that already moved the page on (once each per opened dish)
  const movedOn = useRef(new Set<string>());
  function openDetail(item: MenuItem, from?: { choices: Choices; quantity: number; note: string }) {
    movedOn.current = new Set(); setNoteOpen(Boolean(from?.note));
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
  // FE-211: bring the opened panel into view (below the sticky menu bar) and move focus to its heading
  useEffect(() => {
    if (!detail) return;
    requestAnimationFrame(() => {
      const panel = inlinePanel.current;
      if (!panel) return;
      // FE-253 (user, 23 Nov 2026: forced scrolling is annoying): scroll only when the dish row is hidden under the
      // menu bar or the start of its choices is below the visible screen (also when opened from the basket or step 3);
      // then the row goes to the top, just under the sticky menu bar (scroll-margin-top)
      const card = panel.previousElementSibling as HTMLElement | null;
      const { top, bottom } = visibleArea();
      const needsScroll = !card || card.getBoundingClientRect().top < top || panel.getBoundingClientRect().top + 120 > bottom;
      if (needsScroll) card?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
      panel.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    });
  }, [detail]);
  function closeDetail() {
    // FE-211: closing a panel returns focus to its dish so keyboard users keep their place
    if (detail) document.querySelector<HTMLElement>(`[data-dish="${detail.id}"] .dish-photo-button`)?.focus({ preventScroll: true });
    setDetail(null); setSplitFrom(null);
    // FE-258 (QA-025, 23 Nov 2026): after Add (or Update, or close) the panel folds away and everything below it moves
    // up, so the screen showed a later section. Keep the dish's row in view: when the row is not fully on screen, it
    // goes just under the sticky menu bar at once (the fold is instant too). No scroll when it is already visible (FE-253).
    const id = detail?.id;
    if (id) requestAnimationFrame(() => {
      const card = document.querySelector<HTMLElement>(`[data-dish="${id}"]`);
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const { top, bottom } = visibleArea();
      if (rect.top < top || rect.bottom > bottom) window.scrollBy({ top: rect.top - top - 8, behavior: 'instant' });
    });
  }
  // FE-211: a card opens its panel in place; tapping the same card again closes it
  function openFromCard(item: MenuItem) {
    if (detail?.id === item.id && !splitFrom) closeDetail(); else openDetail(item);
  }
  // FE-240: tapping a basket line opens that line in the panel under its dish. On phones the basket screen closes first;
  // the panel opens once the basket's Back entry is gone, so the browser does not restore the old scroll position.
  const pendingEdit = useRef<{ item: MenuItem; from: { choices: Choices; quantity: number; note: string } } | null>(null);
  function editLine(item: MenuItem, from: { choices: Choices; quantity: number; note: string }) {
    if (!visible.some(entry => entry.id === item.id)) { setSearch(''); setSearchOpen(false); }
    if (basketOpen && isBasketScreen()) { basketReturn.current = null; pendingEdit.current = { item, from }; closeBasket(); }
    else openDetail(item, from);
  }
  useEffect(() => {
    if (basketOpen || !pendingEdit.current) return;
    const { item, from } = pendingEdit.current;
    pendingEdit.current = null;
    openDetail(item, from);
  }, [basketOpen]);
  // FE-240 (user, 23 Nov 2026): when a choice finishes a "Pick 1" group, the page moves on to the next section (the next
  // group, or the quantity and Add bar after the last one) if it is not already on screen (FE-253). Once per group per
  // opened dish, so changing a pick later does not jump.
  function changeChoices(next: Choices) {
    if (!detail) return;
    const before = finishedGroups(detail.groups, choices);
    const fresh = finishedGroups(detail.groups, next).find(path => !before.includes(path) && !movedOn.current.has(path));
    setChoices(next);
    if (!fresh) return;
    movedOn.current.add(fresh);
    requestAnimationFrame(() => {
      const panel = inlinePanel.current;
      if (!panel) return;
      const sections = [...panel.querySelectorAll<HTMLElement>('.dish-option-group')];
      const index = sections.findIndex(section => section.dataset.group === fresh);
      const target = sections[index + 1] ?? panel.querySelector<HTMLElement>('.dish-add-footer');
      if (!target) return;
      const isFooter = target.classList.contains('dish-add-footer');
      const rect = target.getBoundingClientRect();
      // FE-253: no scroll when the next part is already on screen (a group's title and first option, or the whole Add
      // area above the order bar, FE-241)
      const { top, bottom } = visibleArea();
      const onScreen = isFooter ? rect.top >= top && rect.bottom <= bottom : rect.top >= top && rect.top + Math.min(rect.height, 110) <= bottom;
      if (!onScreen) target.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: isFooter ? 'end' : 'start' });
    });
  }
  function submitDetail() {
    if (!detail) return;
    if (plateErrors.length) {
      setShowErrors(true);
      requestAnimationFrame(() => {
        const group = inlinePanel.current?.querySelector<HTMLElement>('.dish-option-group.is-missing');
        if (!group) return;
        group.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'center' });
        group.querySelector<HTMLElement>('input:not(:disabled), [role="button"], button:not(:disabled)')?.focus({ preventScroll: true });
      });
      return;
    }
    if (splitFrom) {
      const same = JSON.stringify(splitFrom.choices) === JSON.stringify(choices) && splitFrom.quantity === draftQuantity && splitFrom.note.trim() === note.trim();
      if (same) { closeDetail(); return; }
      setConfirmUpdate(true); return;
    }
    onQuantity(detail, draftQuantity, choices, note);
    showPill(detail.id);
    closeDetail();
  }
  // The open dish's choices, note, quantity and Add button, shown in place under its card (FE-211)
  function detailBody() {
    if (!detail) return null;
    const price = detail.priceSen === null ? 'Price to be confirmed' : fromSen !== null ? `from ${money(fromSen)}` : money(detail.priceSen + evaluated.priceSen);
    const orderable = detail.verified && detail.available && detail.priceSen !== null;
    return <div className="dish-detail-content">
      <div className="dish-detail-heading"><h2 id="dish-detail-name" tabIndex={-1}>{detail.name}</h2><strong>{price}</strong>
        <button type="button" className="dish-inline-close" onClick={closeDetail} aria-label={`Close ${detail.name}`}><X size={20} strokeWidth={1.8} aria-hidden="true" /></button>
      </div>
      {detailDescription && <p className="dish-detail-description">{detailDescription}</p>}
      {detail.verified && <OptionGroups key={`${detail.id}${splitFrom ? '/edit' : ''}`} groups={detail.groups} choices={choices} onChange={changeChoices} showErrors={showErrors} priceIsChoice={detail.priceSen === 0} />}
      {orderable && (noteOpen
        ? <div className="field dish-note"><label htmlFor="dish-note">Note to restaurant</label><textarea id="dish-note" rows={2} maxLength={200} value={note} onChange={event => setNote(event.target.value)} placeholder="Add your request (subject to restaurant's discretion)" autoFocus={!splitFrom} /></div>
        : <button type="button" className="dish-note-toggle" onClick={() => setNoteOpen(true)}><Plus size={16} strokeWidth={2} aria-hidden="true" />Add a note to the restaurant</button>)}
      {showErrors && plateErrors.length > 0 && <div className="visually-hidden" role="alert">Complete the required selections: {plateErrors.join(' ')}</div>}
      <div className="dish-add-footer">
        <div className="dish-detail-order"><span>Quantity</span><div className="quantity-control"><button type="button" aria-label="Decrease dish quantity" disabled={draftQuantity <= 1} onClick={() => changeQuantityDraft(-1)}>−</button><span>{draftQuantity}</span><button type="button" aria-label="Increase dish quantity" onClick={() => changeQuantityDraft(1)}>+</button></div></div>
        {!detail.available ? <span className="menu-unavailable">Unavailable</span> : !detail.verified ? <p>Menu details need restaurant confirmation before this item can be selected.</p> : detail.priceSen === null ? <span className="menu-unavailable">Price to be confirmed</span> : <button type="button" className={`primary-button${plateErrors.length ? ' is-incomplete' : ''}`} aria-disabled={plateErrors.length ? true : undefined} onClick={submitDetail}>{fromSen !== null ? `${splitFrom ? 'Update' : 'Add'} from ${money(fromSen * draftQuantity)}` : splitFrom ? `Update ${money(plateTotalSen)}` : `Add for ${money(plateTotalSen)}`}</button>}
      </div>
    </div>;
  }
  const browsingMenu = menu.filter(item => item.category !== 'CHEF RECOMMENDATION');
  const visible = browsingMenu.filter(item => `${item.name} ${item.category}`.toLowerCase().includes(search.trim().toLowerCase()));
  const groups = [...new Set(visible.map(item => item.category))].map(name => ({ name, items: visible.filter(item => item.category === name) }));
  const lines = basketLines(menu, basket);
  // FE-258 (QA-025, 23 Nov 2026): after typing in the search, the first result comes up just under the sticky menu bar
  // (the screen otherwise stayed far down, among the last results). No scroll when it is already in view.
  useEffect(() => {
    if (!search.trim()) return;
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>('.preorder-menu .menu-category-section, .preorder-menu .menu-no-results');
      if (!first) return;
      const rect = first.getBoundingClientRect();
      const { top, bottom } = visibleArea();
      if (rect.top < top || rect.top + 120 > bottom) window.scrollBy({ top: rect.top - top, behavior: 'instant' });
    });
  }, [search]);
  useEffect(() => {
    if (!editKey) return;
    const line = lines.find(entry => entry.key === editKey);
    if (line) editLine(line.item, { choices: line.choices, quantity: line.quantity, note: line.note });
    // FE-258: the review step left the scrolling to this dish; with no such line, show the top of the step instead
    else document.getElementById('reservation')?.scrollIntoView({ block: 'start' });
    onEditOpened?.();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editKey]);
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
    <div className={`menu-grid${group.items.some(entry => entry.id === detail?.id) ? ' has-inline' : ''}`}>{group.items.map(item => {
      // FE-201 (user, 18 Nov 2026; foodpanda): a round + on the photo. A dish with no choices to make is added straight
      // away and the + becomes bin/− 1 + (the count of the plain line, no options or note); a dish with options opens
      // its panel so the customer can choose (FE-240: in place, no pop-up).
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
      const isOpen = detail?.id === item.id;
      return <Fragment key={item.id}><article className={`menu-card${totalQuantity ? ' is-in-basket' : ''}${isOpen ? ' is-expanded' : ''}`} data-dish={item.id} onClick={event => { if (!(event.target as HTMLElement).closest('button')) openFromCard(item); }}>
      <div className="dish-photo-wrap">
      <button type="button" className="dish-photo-button" onClick={() => openFromCard(item)} aria-label={`${isOpen ? 'Close' : 'Open'} ${item.name}`} aria-expanded={isOpen} aria-controls={isOpen ? `dish-inline-${item.id}` : undefined}>
        {item.image && <img src={dishThumb(item.image)} srcSet={dishSrcSet(item.image)} sizes="(max-width: 760px) 104px, 300px" style={getPhotoStyle(item.image)} alt={item.name} width="360" height="360" loading="lazy" decoding="async" />}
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
        : <button type="button" className="card-add" onClick={() => { if (needsInput) openFromCard(item); else { onQuantity(item, 1); showPill(item.id); } }} aria-label={needsInput ? `Choose options for ${item.name}` : `Add ${item.name}`}><Plus size={18} strokeWidth={2} aria-hidden="true" /></button>)}
      </div>
      {/* FE-249: phones show the menu as a Grab-style list with two lines of description; hidden on wider screens */}
      <div className="menu-card-body"><h4>{item.name}</h4>{cardDescription(item) && <p className="menu-card-description">{cardDescription(item)}</p>}
        <div className="menu-card-actions"><strong>{item.priceSen === null ? 'Price to be confirmed' : item.groups.length && item.priceSen === 0 ? `from ${money(fromPriceSen(item) ?? 0)}` : money(item.priceSen)}</strong>
          {!item.available ? <span className="menu-unavailable">Unavailable</span> : !item.verified ? <span className="menu-unavailable">Details need confirmation</span> : item.priceSen === null ? <span className="menu-unavailable">Not selectable yet</span> : null}
        </div>
      </div>
    </article>
    {isOpen && <div className="dish-inline" id={`dish-inline-${item.id}`} ref={inlinePanel} role="region" aria-labelledby="dish-detail-name" onKeyDown={event => { if (event.key === 'Escape') closeDetail(); }}>{detailBody()}</div>}
    </Fragment>; })}</div>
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
        {lines.length ? <ul className="basket-lines">{lines.map(({ key, item, choices: selectedChoices, parts, note: lineNote, quantity, totalSen }) => <li key={key}><div className="basket-line-edit" role="button" tabIndex={0} aria-label={`Edit ${item.name}`} onClick={() => editLine(item, { choices: selectedChoices, quantity, note: lineNote })} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); editLine(item, { choices: selectedChoices, quantity, note: lineNote }); } }}>{item.image && <span className="basket-line-photo" aria-hidden="true"><img src={dishThumb(item.image)} style={getPhotoStyle(item.image)} alt="" width="64" height="64" loading="lazy" decoding="async" /></span>}<span className="basket-line-text"><span className="basket-line-head"><strong>{item.name}</strong><span className="basket-line-price">{money(totalSen)}</span></span><ChoiceLines parts={parts} note={lineNote} />
            {/* FE-246 (user, 23 Nov 2026; Grab): the line total sits beside the name; a visible "Edit" under the choices
                (every line, FE-260) says the line can be changed; the stepper keeps its own row on the right */}
            <span className="basket-line-foot"><span className="basket-line-edit-link" aria-hidden="true">Edit</span></span></span></div>{controls(item, selectedChoices, quantity, lineNote, key)}</li>)}</ul> : <div className="basket-empty"><ShoppingBag size={44} strokeWidth={1.4} aria-hidden="true" /><p>Choose something delicious. Your selected dishes will appear here.</p></div>}
      </div>
      <div className="basket-foot">
        <div className="basket-subtotal"><span>Menu subtotal</span><strong>{money(lines.reduce((sum, line) => sum + line.totalSen, 0))}</strong></div>
        {/* FE-255: an empty basket cannot be submitted */}<button type="button" className="primary-button basket-continue" disabled={!lines.length} onClick={onContinue}><span>Continue to Review</span></button>
      </div>
    </section>
    {confirmUpdate && detail && splitFrom && <ConfirmDialog icon={<RefreshCw size={22} strokeWidth={1.8} />}
      question={`Do you want to update ${detail.name} in your preorder? It will be ${draftQuantity} × ${money(plateTotalSen / draftQuantity)} = ${money(plateTotalSen)}.`}
      confirmLabel="Update dish" onCancel={() => setConfirmUpdate(false)}
      onConfirm={() => { setConfirmUpdate(false); onReplace(detail, splitFrom, { choices, quantity: draftQuantity, note }); closeDetail(); }} />}
    {clearing && <ConfirmDialog icon={<Trash2 size={22} strokeWidth={1.8} />} question="Do you want to remove all dishes from your preorder?"
      danger confirmLabel="Remove all" onCancel={() => setClearing(false)} onConfirm={() => { setClearing(false); onClear(); }} />}
  </div>;
}
