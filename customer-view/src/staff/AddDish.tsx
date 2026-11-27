// FE-280 (user, 24 Nov 2026: "edit all things, add missing menu"): staff add a dish to a request from the outlet's
// menu, priced at today's menu price. FE-281 (user: "copy the customer viewing side"): the choices are the customer
// site's own OptionGroups component, styled by dish-options.css (copied from the customer styles, scoped).
import { useState } from 'react';
import { Search } from 'lucide-react';
import { money } from '../menu.ts';
import { evaluateChoices, initialChoices } from '../options.ts';
import type { Choices } from '../options.ts';
import OptionGroups from '../OptionGroups';
import './dish-options.css';
import { addableMenu } from './edit-request.ts';
import type { AddedLine } from './edit-request.ts';
import Stepper from './Stepper';

export default function AddDish({ outletId, onAdd }: { outletId: string; onAdd: (line: AddedLine) => void }) {
  const [query, setQuery] = useState('');
  const [pickedId, setPickedId] = useState('');
  const [choices, setChoices] = useState<Choices>({});
  const [quantity, setQuantity] = useState('1');
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const menu = addableMenu(outletId);
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const results = words.length ? menu.filter(item => words.every(word => `${item.name} ${item.category} ${item.code ?? ''}`.toLowerCase().includes(word))).slice(0, 30) : [];
  const picked = menu.find(item => item.id === pickedId);
  const evaluated = picked ? evaluateChoices(picked.groups, choices) : null;
  const count = Number(quantity);
  const quantityOk = /^\d+$/.test(quantity) && count >= 1 && count <= 9999;

  const pick = (id: string) => {
    const item = menu.find(entry => entry.id === id);
    setPickedId(id); setChoices(item ? initialChoices(item.groups) : {}); setQuantity('1'); setNote(''); setTried(false);
  };
  const add = () => {
    setTried(true);
    if (!picked || !evaluated || evaluated.errors.length || !quantityOk) return;
    onAdd({ itemId: picked.id, choices: evaluated.canonical, note: note.trim(), quantity: String(count) });
    setPickedId(''); setQuery(''); setChoices({}); setTried(false);
  };

  return <div className="add-dish">
    {!picked && <>
      <label className="filter filter-search add-search"><span>Search the menu</span>
        <Search size={18} aria-hidden="true" className="search-icon" />
        <input type="search" value={query} placeholder="Search by dish, category or code" onChange={event => setQuery(event.target.value)} autoComplete="off"
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); if (results.length === 1) pick(results[0].id); } }} /></label>
      {words.length > 0 && (results.length
        ? <ul className="add-results">{results.map(item => <li key={item.id}>
            <button type="button" onClick={() => pick(item.id)}><span>{item.name}<span className="edit-help">{item.category.toLowerCase().replace(/(^|[\s(])\w/g, c => c.toUpperCase())}</span></span><span className="muted nowrap">{money(item.priceSen ?? 0)}{item.groups.length ? ', with choices' : ''}</span></button></li>)}</ul>
        : <p className="edit-help">Nothing on this outlet's menu matches "{query.trim()}".</p>)}
    </>}
    {picked && evaluated && <div className="add-panel">
      <p className="add-title"><strong>{picked.name}</strong> <span className="muted">{money((picked.priceSen ?? 0) + evaluated.priceSen)} each, today's menu price</span></p>
      {/* The same wrappers as the customer's dish panel, so its copied styles apply here and nowhere else */}
      <div className="customer-look"><div className="preorder-menu"><div className="dish-inline"><div className="dish-detail-content">
        <OptionGroups key={picked.id} groups={picked.groups} choices={choices} onChange={setChoices} showErrors={tried} priceIsChoice={picked.priceSen === 0} />
      </div></div></div></div>
      <div className="edit-terms">
        <div className="edit-field"><label htmlFor="add-quantity">Quantity</label>
          <Stepper id="add-quantity" label={picked.name} min={1} value={quantity} onChange={setQuantity} /></div>
        <div className="edit-field"><label htmlFor="add-note">Note for the kitchen (optional)</label>
          <input id="add-note" maxLength={200} value={note} onChange={event => setNote(event.target.value)} /></div>
      </div>
      {tried && (evaluated.errors[0] || (!quantityOk && 'Enter a quantity from 1 to 9999.')) && <p className="field-error" role="alert">{evaluated.errors[0] || 'Enter a quantity from 1 to 9999.'}</p>}
      <div className="dialog-actions">
        <button type="button" className="secondary-button" onClick={() => setPickedId('')}>Back to search</button>
        <button type="button" className="primary-button" onClick={add}>Add to order</button>
      </div>
    </div>}
  </div>;
}
